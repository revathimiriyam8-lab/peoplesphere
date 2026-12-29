import { Router } from 'express';
import {
  attachUser,
  clearSessionCookie,
  hashPassword,
  requireAuth,
  requireRole,
  setSessionCookie,
  toSafeUser,
  verifyPassword,
} from '../auth.ts';
import type { AuthenticatedRequest } from '../auth.ts';
import { generateId, readCollection, updateCollection } from '../storage.ts';
import type { Role, UserRecord } from '../types.ts';

export const authRouter = Router();

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

authRouter.get('/status', (req: AuthenticatedRequest, res) => {
  const users = readCollection('users');
  const hasAdmin = users.some((u) => u.role === 'admin' && u.active);
  const settings = readCollection('settings');
  res.json({
    hasAdmin,
    authenticated: Boolean(req.user),
    user: req.user ?? null,
    effectiveRole: req.effectiveRole ?? req.user?.role ?? null,
    organizationName: settings.organizationName,
  });
});

// One-time bootstrap endpoint to claim the first Administrator account.
// Locks itself automatically once an active admin exists in users.json.
authRouter.post('/setup', async (req, res) => {
  const existingUsers = readCollection('users');
  if (existingUsers.some((u) => u.role === 'admin' && u.active)) {
    res.status(409).json({ error: 'Administrator account is already configured. Please sign in.' });
    return;
  }

  const name = String(req.body?.name ?? '').trim();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');

  if (name.length < 2) {
    res.status(400).json({ error: 'Enter your full name (at least 2 characters).' });
    return;
  }
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Enter a valid email address.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Choose a password with at least 8 characters.' });
    return;
  }

  const { hash, salt } = hashPassword(password);
  const now = new Date().toISOString();
  const newUser: UserRecord = {
    id: generateId('USR'),
    email,
    name,
    role: 'admin',
    employeeId: 'EMP-1001',
    departmentId: 'DEPT-02',
    passwordHash: hash,
    passwordSalt: salt,
    active: true,
    createdAt: now,
    lastLoginAt: now,
  };

  try {
    await updateCollection('users', (current) => {
      if (current.some((u) => u.role === 'admin' && u.active)) {
        throw new Error('ADMIN_ALREADY_EXISTS');
      }
      return [...current, newUser];
    });
  } catch (err: unknown) {
    if (err instanceof Error && err.message === 'ADMIN_ALREADY_EXISTS') {
      res.status(409).json({ error: 'Administrator account is already configured.' });
      return;
    }
    throw err;
  }

  setSessionCookie(req, res, newUser.id);
  res.status(201).json({ user: toSafeUser(newUser), effectiveRole: newUser.role });
});

// Self registration creates a standard employee role account only.
authRouter.post('/register', async (req, res) => {
  const name = String(req.body?.name ?? '').trim();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');
  const departmentId = String(req.body?.departmentId ?? '').trim();

  if (name.length < 2) {
    res.status(400).json({ error: 'Enter your full name (at least 2 characters).' });
    return;
  }
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Enter a valid email address.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    return;
  }

  const users = readCollection('users');
  if (users.some((u) => u.email === email)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const departments = readCollection('departments');
  const validDept = departments.find((d) => d.id === departmentId) ?? departments[0];
  const employees = readCollection('employees');
  const matchedEmployee = employees.find((e) => e.email.toLowerCase() === email);

  let linkedEmployeeId = matchedEmployee?.id ?? null;
  if (!linkedEmployeeId && validDept) {
    const parts = name.split(/\s+/);
    const firstName = parts[0] || name;
    const lastName = parts.slice(1).join(' ') || 'Member';
    const settings = readCollection('settings');
    linkedEmployeeId = generateId('EMP');
    await updateCollection('employees', (curr) => [
      ...curr,
      {
        id: linkedEmployeeId!,
        firstName,
        lastName,
        email,
        phone: '',
        departmentId: validDept.id,
        jobTitle: 'Team Member',
        managerId: validDept.managerId,
        status: 'Active',
        employmentType: 'Full time',
        location: validDept.location,
        joinDate: new Date().toISOString().slice(0, 10),
        salaryAnnual: 78000,
        leaveBalanceAnnual: settings.annualLeaveDefault,
        leaveBalanceSick: settings.sickLeaveDefault,
        leaveBalancePersonal: settings.personalLeaveDefault,
        emergencyContact: '',
        notes: 'Created via self service registration.',
      },
    ]);
  }

  const { hash, salt } = hashPassword(password);
  const now = new Date().toISOString();
  const newUser: UserRecord = {
    id: generateId('USR'),
    email,
    name,
    role: 'employee',
    employeeId: linkedEmployeeId,
    departmentId: validDept?.id ?? null,
    passwordHash: hash,
    passwordSalt: salt,
    active: true,
    createdAt: now,
    lastLoginAt: now,
  };

  await updateCollection('users', (curr) => [...curr, newUser]);
  setSessionCookie(req, res, newUser.id);
  res.status(201).json({ user: toSafeUser(newUser), effectiveRole: newUser.role });
});

authRouter.post('/login', async (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');

  if (!email || !password) {
    res.status(400).json({ error: 'Enter both your email address and password.' });
    return;
  }

  const users = readCollection('users');
  const found = users.find((u) => u.email === email && u.active);
  if (!found || !verifyPassword(password, found.passwordHash, found.passwordSalt)) {
    res.status(401).json({ error: 'Email or password is incorrect. Please check and try again.' });
    return;
  }

  const now = new Date().toISOString();
  await updateCollection('users', (curr) =>
    curr.map((u) => (u.id === found.id ? { ...u, lastLoginAt: now } : u))
  );

  setSessionCookie(req, res, found.id);
  res.json({ user: toSafeUser({ ...found, lastLoginAt: now }), effectiveRole: found.role });
});

authRouter.post('/logout', (req, res) => {
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

authRouter.get('/me', attachUser, requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user, effectiveRole: req.effectiveRole });
});

authRouter.get('/users', requireRole('admin', 'hr_manager'), (_req, res) => {
  const users = readCollection('users').map(toSafeUser);
  res.json({ users });
});

authRouter.post('/users', requireRole('admin'), async (req, res) => {
  const name = String(req.body?.name ?? '').trim();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');
  const role = String(req.body?.role ?? 'employee') as Role;
  const employeeId = req.body?.employeeId ? String(req.body.employeeId) : null;
  const departmentId = req.body?.departmentId ? String(req.body.departmentId) : null;

  const allowedRoles: Role[] = ['admin', 'hr_manager', 'department_manager', 'employee'];
  if (!allowedRoles.includes(role)) {
    res.status(400).json({ error: 'Select a valid user role.' });
    return;
  }
  if (name.length < 2 || !isValidEmail(email) || password.length < 8) {
    res.status(400).json({ error: 'Provide a valid name, email, and password (minimum 8 characters).' });
    return;
  }
  const existing = readCollection('users');
  if (existing.some((u) => u.email === email)) {
    res.status(409).json({ error: 'That email address is already registered.' });
    return;
  }

  const { hash, salt } = hashPassword(password);
  const user: UserRecord = {
    id: generateId('USR'),
    email,
    name,
    role,
    employeeId,
    departmentId,
    passwordHash: hash,
    passwordSalt: salt,
    active: true,
    createdAt: new Date().toISOString(),
    lastLoginAt: null,
  };
  await updateCollection('users', (curr) => [...curr, user]);
  res.status(201).json({ user: toSafeUser(user) });
});

authRouter.patch('/users/:id', requireRole('admin'), async (req: AuthenticatedRequest, res) => {
  const targetId = req.params.id;
  const users = readCollection('users');
  const existing = users.find((u) => u.id === targetId);
  if (!existing) {
    res.status(404).json({ error: 'User account not found.' });
    return;
  }

  const allowedRoles: Role[] = ['admin', 'hr_manager', 'department_manager', 'employee'];
  const nextRole = req.body?.role ? (String(req.body.role) as Role) : existing.role;
  if (!allowedRoles.includes(nextRole)) {
    res.status(400).json({ error: 'Invalid role specified.' });
    return;
  }

  const nextActive = typeof req.body?.active === 'boolean' ? req.body.active : existing.active;
  if (existing.id === req.user?.id && !nextActive) {
    res.status(400).json({ error: 'You cannot deactivate your own active account.' });
    return;
  }

  let nextHash = existing.passwordHash;
  let nextSalt = existing.passwordSalt;
  if (req.body?.password && String(req.body.password).length > 0) {
    const pw = String(req.body.password);
    if (pw.length < 8) {
      res.status(400).json({ error: 'New password must be at least 8 characters.' });
      return;
    }
    const hashed = hashPassword(pw);
    nextHash = hashed.hash;
    nextSalt = hashed.salt;
  }

  const updated: UserRecord = {
    ...existing,
    role: nextRole,
    active: nextActive,
    departmentId: req.body?.departmentId !== undefined ? (req.body.departmentId ? String(req.body.departmentId) : null) : existing.departmentId,
    employeeId: req.body?.employeeId !== undefined ? (req.body.employeeId ? String(req.body.employeeId) : null) : existing.employeeId,
    passwordHash: nextHash,
    passwordSalt: nextSalt,
  };

  await updateCollection('users', (curr) => curr.map((u) => (u.id === targetId ? updated : u)));
  res.json({ user: toSafeUser(updated) });
});
// Blueprint PR #047: verified module slice
// Blueprint PR #048: verified module slice
// Blueprint PR #049: verified module slice
// Blueprint PR #050: verified module slice
