import { Router } from 'express';
import { requireAuth, requireRole } from '../auth.ts';
import type { AuthenticatedRequest } from '../auth.ts';
import {
  createSnapshotBackup,
  generateId,
  getDataDirectoryInfo,
  listBackups,
  readCollection,
  resetDemoData,
  restoreFromBackup,
  updateCollection,
} from '../storage.ts';
import type {
  AttendanceRecord,
  Candidate,
  CandidateStage,
  Department,
  Employee,
  HRDocument,
  JobOpening,
  LeaveRequest,
  LeaveType,
  OnboardingRecord,
  PayrollRecord,
  PerformanceReview,
  Role,
  TrainingCourse,
} from '../types.ts';

export const hrRouter = Router();

hrRouter.use(requireAuth);

function roleOf(req: AuthenticatedRequest): Role {
  return req.effectiveRole ?? req.user!.role;
}

function isOrgAdmin(role: Role): boolean {
  return role === 'admin' || role === 'hr_manager';
}

function csvCell(value: unknown): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replaceAll('"', '""')}"`;
}

function toCsv(headers: string[], rows: unknown[][]): string {
  const headLine = headers.map(csvCell).join(',');
  const body = rows.map((r) => r.map(csvCell).join(',')).join('\n');
  return `${headLine}\n${body}\n`;
}

function daysBetweenInclusive(start: string, end: string): number {
  const s = new Date(start);
  const e = new Date(end);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) return 0;
  let count = 0;
  const cursor = new Date(s);
  while (cursor <= e) {
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) count += 1;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return Math.max(count, 1);
}

// 1. HR Dashboard Summary
hrRouter.get('/dashboard', (req: AuthenticatedRequest, res) => {
  const role = roleOf(req);
  const employees = readCollection('employees');
  const departments = readCollection('departments');
  const jobs = readCollection('jobs');
  const candidates = readCollection('candidates');
  const onboarding = readCollection('onboarding');
  const attendance = readCollection('attendance');
  const leaves = readCollection('leaves');
  const reviews = readCollection('reviews');
  const courses = readCollection('courses');
  const payroll = readCollection('payroll');

  const scopedEmployees = isOrgAdmin(role)
    ? employees
    : role === 'department_manager'
      ? employees.filter((e) => e.departmentId === req.user?.departmentId)
      : employees.filter((e) => e.id === req.user?.employeeId);

  const scopedEmpIds = new Set(scopedEmployees.map((e) => e.id));
  const latestDate = attendance.reduce((max, r) => (r.date > max ? r.date : max), '');
  const latestLogs = attendance.filter((a) => a.date === latestDate && scopedEmpIds.has(a.employeeId));
  const presentCount = latestLogs.filter((a) => a.status === 'Present' || a.status === 'Remote' || a.status === 'Late').length;
  const attendanceRate = latestLogs.length > 0 ? Number(((presentCount / latestLogs.length) * 100).toFixed(1)) : 0;

  const pendingLeaves = leaves.filter((l) => l.status === 'Pending' && (isOrgAdmin(role) || scopedEmpIds.has(l.employeeId)));
  const activeOnboarding = onboarding.filter((o) => o.status !== 'Completed' && (isOrgAdmin(role) || scopedEmpIds.has(o.employeeId)));
  const totalPayrollNet = isOrgAdmin(role)
    ? Number(payroll.reduce((acc, p) => acc + p.netPay, 0).toFixed(2))
    : Number(payroll.filter((p) => p.employeeId === req.user?.employeeId).reduce((acc, p) => acc + p.netPay, 0).toFixed(2));

  const departmentBreakdown = departments.map((dept) => {
    const deptMembers = employees.filter((e) => e.departmentId === dept.id && e.status !== 'Offboarded');
    const deptOpenJobs = jobs.filter((j) => j.departmentId === dept.id && j.status === 'Open').length;
    return {
      id: dept.id,
      name: dept.name,
      code: dept.code,
      headcount: deptMembers.length,
      budget: dept.budget,
      openJobs: deptOpenJobs,
    };
  });

  const pipelineStages: CandidateStage[] = ['Applied', 'Screening', 'Interview', 'Offer', 'Hired', 'Declined'];
  const recruitmentSummary = pipelineStages.map((stage) => ({
    stage,
    count: candidates.filter((c) => c.stage === stage).length,
  }));

  const recentAttendanceTrend = Array.from(new Set(attendance.map((a) => a.date)))
    .sort()
    .slice(-7)
    .map((date) => {
      const dayLogs = attendance.filter((a) => a.date === date && scopedEmpIds.has(a.employeeId));
      const ok = dayLogs.filter((a) => a.status === 'Present' || a.status === 'Remote' || a.status === 'Late').length;
      const rate = dayLogs.length ? Number(((ok / dayLogs.length) * 100).toFixed(1)) : 0;
      return { date, present: ok, total: dayLogs.length, rate };
    });

  const trainingEnrollments = courses.flatMap((c) =>
    c.enrollments.filter((e) => isOrgAdmin(role) || scopedEmpIds.has(e.employeeId))
  );
  const completedTraining = trainingEnrollments.filter((e) => e.status === 'Completed').length;

  res.json({
    role,
    kpis: {
      totalEmployees: scopedEmployees.filter((e) => e.status !== 'Offboarded').length,
      onboardingCount: activeOnboarding.length,
      openPositions: jobs.filter((j) => j.status === 'Open').reduce((s, j) => s + j.openings, 0),
      activeCandidates: candidates.filter((c) => !['Hired', 'Declined'].includes(c.stage)).length,
      attendanceRate,
      latestAttendanceDate: latestDate,
      pendingLeaves: pendingLeaves.length,
      avgReviewRating: reviews.length
        ? Number((reviews.reduce((s, r) => s + r.overallRating, 0) / reviews.length).toFixed(2))
        : 0,
      trainingCompletionRate: trainingEnrollments.length
        ? Number(((completedTraining / trainingEnrollments.length) * 100).toFixed(1))
        : 0,
      monthlyPayrollNet: totalPayrollNet,
    },
    departmentBreakdown,
    recruitmentSummary,
    recentAttendanceTrend,
    pendingLeaveItems: pendingLeaves.slice(0, 5).map((l) => {
      const emp = employees.find((e) => e.id === l.employeeId);
      return {
        ...l,
        employeeName: emp ? `${emp.firstName} ${emp.lastName}` : l.employeeId,
        departmentName: departments.find((d) => d.id === emp?.departmentId)?.name ?? '',
      };
    }),
    upcomingOnboarding: activeOnboarding.slice(0, 4).map((o) => {
      const emp = employees.find((e) => e.id === o.employeeId);
      const done = o.tasks.filter((t) => t.completed).length;
      return {
        id: o.id,
        employeeId: o.employeeId,
        employeeName: emp ? `${emp.firstName} ${emp.lastName}` : o.employeeId,
        jobTitle: emp?.jobTitle ?? '',
        startDate: o.startDate,
        completedTasks: done,
        totalTasks: o.tasks.length,
        status: o.status,
      };
    }),
  });
});

// 2. Employee Directory
hrRouter.get('/employees', (req: AuthenticatedRequest, res) => {
  const role = roleOf(req);
  const employees = readCollection('employees');
  const visible = isOrgAdmin(role)
    ? employees
    : role === 'department_manager'
      ? employees.filter((e) => e.departmentId === req.user?.departmentId)
      : employees.filter((e) => e.id === req.user?.employeeId);

  const sanitized = visible.map((e) =>
    isOrgAdmin(role) || e.id === req.user?.employeeId
      ? e
      : { ...e, salaryAnnual: 0 }
  );
  res.json({ employees: sanitized });
});

hrRouter.post('/employees', requireRole('admin', 'hr_manager'), async (req, res) => {
  const firstName = String(req.body?.firstName ?? '').trim();
  const lastName = String(req.body?.lastName ?? '').trim();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const departmentId = String(req.body?.departmentId ?? '').trim();
  const jobTitle = String(req.body?.jobTitle ?? '').trim();
  const salaryAnnual = Number(req.body?.salaryAnnual ?? 85000);

  if (!firstName || !lastName || !email || !departmentId || !jobTitle) {
    res.status(400).json({ error: 'Complete all required employee profile fields.' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Enter a valid work email address.' });
    return;
  }
  const existing = readCollection('employees');
  if (existing.some((e) => e.email.toLowerCase() === email)) {
    res.status(409).json({ error: 'An employee with this email already exists.' });
    return;
  }

  const settings = readCollection('settings');
  const status = (req.body?.status ?? 'Onboarding') as Employee['status'];
  const joinDate = String(req.body?.joinDate ?? new Date().toISOString().slice(0, 10));
  const emp: Employee = {
    id: generateId('EMP'),
    firstName,
    lastName,
    email,
    phone: String(req.body?.phone ?? '').trim(),
    departmentId,
    jobTitle,
    managerId: req.body?.managerId ? String(req.body.managerId) : null,
    status,
    employmentType: (req.body?.employmentType ?? 'Full time') as Employee['employmentType'],
    location: String(req.body?.location ?? settings.primaryLocation).trim(),
    joinDate,
    salaryAnnual: Number.isFinite(salaryAnnual) && salaryAnnual >= 0 ? salaryAnnual : 85000,
    leaveBalanceAnnual: settings.annualLeaveDefault,
    leaveBalanceSick: settings.sickLeaveDefault,
    leaveBalancePersonal: settings.personalLeaveDefault,
    emergencyContact: String(req.body?.emergencyContact ?? '').trim(),
    notes: String(req.body?.notes ?? '').trim(),
  };

  await updateCollection('employees', (curr) => [...curr, emp]);

  if (emp.status === 'Onboarding') {
    const newOnboarding: OnboardingRecord = {
      id: generateId('ONB'),
      employeeId: emp.id,
      startDate: joinDate,
      mentorId: emp.managerId,
      status: 'In Progress',
      tasks: [
        { id: generateId('TSK'), title: 'Upload signed employment agreement', category: 'Documents', dueDate: joinDate, owner: 'People Operations', completed: false, completedAt: null },
        { id: generateId('TSK'), title: 'Collect tax and emergency contact details', category: 'Documents', dueDate: joinDate, owner: 'Payroll Specialist', completed: false, completedAt: null },
        { id: generateId('TSK'), title: 'Provision workspace accounts and permissions', category: 'Access', dueDate: joinDate, owner: 'IT Support', completed: false, completedAt: null },
        { id: generateId('TSK'), title: 'Schedule manager welcome and goal alignment', category: 'Orientation', dueDate: joinDate, owner: 'Department Manager', completed: false, completedAt: null },
      ],
    };
    await updateCollection('onboarding', (curr) => [newOnboarding, ...curr]);
  }

  res.status(201).json({ employee: emp });
});

hrRouter.patch('/employees/:id', requireRole('admin', 'hr_manager', 'department_manager'), async (req: AuthenticatedRequest, res) => {
  const role = roleOf(req);
  const employees = readCollection('employees');
  const existing = employees.find((e) => e.id === req.params.id);
  if (!existing) {
    res.status(404).json({ error: 'Employee record not found.' });
    return;
  }
  if (role === 'department_manager' && existing.departmentId !== req.user?.departmentId) {
    res.status(403).json({ error: 'You can only update employees within your department.' });
    return;
  }

  const updated: Employee = {
    ...existing,
    firstName: req.body?.firstName ? String(req.body.firstName).trim() : existing.firstName,
    lastName: req.body?.lastName ? String(req.body.lastName).trim() : existing.lastName,
    phone: req.body?.phone !== undefined ? String(req.body.phone).trim() : existing.phone,
    jobTitle: req.body?.jobTitle ? String(req.body.jobTitle).trim() : existing.jobTitle,
    departmentId: isOrgAdmin(role) && req.body?.departmentId ? String(req.body.departmentId) : existing.departmentId,
    managerId: isOrgAdmin(role) && req.body?.managerId !== undefined ? (req.body.managerId ? String(req.body.managerId) : null) : existing.managerId,
    status: isOrgAdmin(role) && req.body?.status ? (req.body.status as Employee['status']) : existing.status,
    employmentType: isOrgAdmin(role) && req.body?.employmentType ? (req.body.employmentType as Employee['employmentType']) : existing.employmentType,
    location: req.body?.location !== undefined ? String(req.body.location).trim() : existing.location,
    salaryAnnual: isOrgAdmin(role) && req.body?.salaryAnnual !== undefined ? Math.max(0, Number(req.body.salaryAnnual)) : existing.salaryAnnual,
    emergencyContact: req.body?.emergencyContact !== undefined ? String(req.body.emergencyContact).trim() : existing.emergencyContact,
    notes: req.body?.notes !== undefined ? String(req.body.notes).trim() : existing.notes,
  };

  await updateCollection('employees', (curr) => curr.map((e) => (e.id === existing.id ? updated : e)));
  res.json({ employee: updated });
});

hrRouter.delete('/employees/:id', requireRole('admin'), async (req, res) => {
  const existing = readCollection('employees').find((e) => e.id === req.params.id);
  if (!existing) {
    res.status(404).json({ error: 'Employee record not found.' });
    return;
  }
  await updateCollection('employees', (curr) => curr.filter((e) => e.id !== req.params.id));
  res.json({ ok: true });
});

// 3. Departments
hrRouter.get('/departments', (_req, res) => {
  res.json({ departments: readCollection('departments') });
});

hrRouter.post('/departments', requireRole('admin', 'hr_manager'), async (req, res) => {
  const name = String(req.body?.name ?? '').trim();
  const code = String(req.body?.code ?? '').trim().toUpperCase().slice(0, 6);
  if (!name || !code) {
    res.status(400).json({ error: 'Department name and short code are required.' });
    return;
  }
  const dept: Department = {
    id: generateId('DEPT'),
    name,
    code,
    description: String(req.body?.description ?? '').trim(),
    managerId: req.body?.managerId ? String(req.body.managerId) : null,
    budget: Math.max(0, Number(req.body?.budget ?? 0)),
    location: String(req.body?.location ?? 'Portland').trim(),
    designations: Array.isArray(req.body?.designations)
      ? req.body.designations.map((s: unknown) => String(s).trim()).filter(Boolean)
      : String(req.body?.designations ?? '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
    createdAt: new Date().toISOString().slice(0, 10),
  };
  await updateCollection('departments', (curr) => [...curr, dept]);
  res.status(201).json({ department: dept });
});

hrRouter.patch('/departments/:id', requireRole('admin', 'hr_manager'), async (req, res) => {
  const departments = readCollection('departments');
  const existing = departments.find((d) => d.id === req.params.id);
  if (!existing) {
    res.status(404).json({ error: 'Department not found.' });
    return;
  }
  const updated: Department = {
    ...existing,
    name: req.body?.name ? String(req.body.name).trim() : existing.name,
    code: req.body?.code ? String(req.body.code).trim().toUpperCase().slice(0, 6) : existing.code,
    description: req.body?.description !== undefined ? String(req.body.description).trim() : existing.description,
    managerId: req.body?.managerId !== undefined ? (req.body.managerId ? String(req.body.managerId) : null) : existing.managerId,
    budget: req.body?.budget !== undefined ? Math.max(0, Number(req.body.budget)) : existing.budget,
    location: req.body?.location !== undefined ? String(req.body.location).trim() : existing.location,
    designations: Array.isArray(req.body?.designations)
      ? req.body.designations.map((s: unknown) => String(s).trim()).filter(Boolean)
      : existing.designations,
  };
  await updateCollection('departments', (curr) => curr.map((d) => (d.id === existing.id ? updated : d)));
  res.json({ department: updated });
});

// 4. Recruitment (Jobs & Candidates)
hrRouter.get('/recruitment', requireRole('admin', 'hr_manager', 'department_manager'), (_req, res) => {
  res.json({
    jobs: readCollection('jobs'),
    candidates: readCollection('candidates'),
  });
});

hrRouter.post('/jobs', requireRole('admin', 'hr_manager'), async (req, res) => {
  const title = String(req.body?.title ?? '').trim();
  const departmentId = String(req.body?.departmentId ?? '').trim();
  if (!title || !departmentId) {
    res.status(400).json({ error: 'Job title and department are required.' });
    return;
  }
  const job: JobOpening = {
    id: generateId('JOB'),
    title,
    departmentId,
    location: String(req.body?.location ?? 'Remote').trim(),
    employmentType: (req.body?.employmentType ?? 'Full time') as JobOpening['employmentType'],
    openings: Math.max(1, Number(req.body?.openings ?? 1)),
    salaryRange: String(req.body?.salaryRange ?? 'Competitive').trim(),
    status: 'Open',
    postedDate: new Date().toISOString().slice(0, 10),
    hiringManagerId: String(req.body?.hiringManagerId ?? 'EMP-1001'),
    description: String(req.body?.description ?? '').trim(),
  };
  await updateCollection('jobs', (curr) => [job, ...curr]);
  res.status(201).json({ job });
});

hrRouter.patch('/jobs/:id', requireRole('admin', 'hr_manager'), async (req, res) => {
  const jobs = readCollection('jobs');
  const existing = jobs.find((j) => j.id === req.params.id);
  if (!existing) {
    res.status(404).json({ error: 'Job opening not found.' });
    return;
  }
  const updated: JobOpening = {
    ...existing,
    status: req.body?.status ? (req.body.status as JobOpening['status']) : existing.status,
    openings: req.body?.openings !== undefined ? Math.max(1, Number(req.body.openings)) : existing.openings,
    salaryRange: req.body?.salaryRange !== undefined ? String(req.body.salaryRange).trim() : existing.salaryRange,
  };
  await updateCollection('jobs', (curr) => curr.map((j) => (j.id === existing.id ? updated : j)));
  res.json({ job: updated });
});

hrRouter.post('/candidates', requireRole('admin', 'hr_manager', 'department_manager'), async (req, res) => {
  const fullName = String(req.body?.fullName ?? '').trim();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const jobId = String(req.body?.jobId ?? '').trim();
  if (!fullName || !email || !jobId) {
    res.status(400).json({ error: 'Candidate name, email, and job opening are required.' });
    return;
  }
  const candidate: Candidate = {
    id: generateId('CAN'),
    jobId,
    fullName,
    email,
    phone: String(req.body?.phone ?? '').trim(),
    stage: 'Applied',
    source: String(req.body?.source ?? 'Direct').trim(),
    appliedDate: new Date().toISOString().slice(0, 10),
    interviewDate: req.body?.interviewDate ? String(req.body.interviewDate) : null,
    interviewerId: req.body?.interviewerId ? String(req.body.interviewerId) : null,
    rating: Math.min(5, Math.max(0, Number(req.body?.rating ?? 0))),
    notes: String(req.body?.notes ?? '').trim(),
    convertedEmployeeId: null,
  };
  await updateCollection('candidates', (curr) => [candidate, ...curr]);
  res.status(201).json({ candidate });
});

hrRouter.patch('/candidates/:id', requireRole('admin', 'hr_manager', 'department_manager'), async (req, res) => {
  const candidates = readCollection('candidates');
  const existing = candidates.find((c) => c.id === req.params.id);
  if (!existing) {
    res.status(404).json({ error: 'Candidate not found.' });
    return;
  }
  const nextStage = req.body?.stage ? (req.body.stage as CandidateStage) : existing.stage;
  const updated: Candidate = {
    ...existing,
    stage: nextStage,
    interviewDate: req.body?.interviewDate !== undefined ? (req.body.interviewDate ? String(req.body.interviewDate) : null) : existing.interviewDate,
    interviewerId: req.body?.interviewerId !== undefined ? (req.body.interviewerId ? String(req.body.interviewerId) : null) : existing.interviewerId,
    rating: req.body?.rating !== undefined ? Math.min(5, Math.max(0, Number(req.body.rating))) : existing.rating,
    notes: req.body?.notes !== undefined ? String(req.body.notes).trim() : existing.notes,
  };
  await updateCollection('candidates', (curr) => curr.map((c) => (c.id === existing.id ? updated : c)));
  res.json({ candidate: updated });
});

hrRouter.post('/candidates/:id/hire', requireRole('admin', 'hr_manager'), async (req, res) => {
  const candidates = readCollection('candidates');
  const candidate = candidates.find((c) => c.id === req.params.id);
  if (!candidate) {
    res.status(404).json({ error: 'Candidate not found.' });
    return;
  }
  if (candidate.convertedEmployeeId) {
    res.status(409).json({ error: 'Candidate has already been converted into an employee record.' });
    return;
  }
  const job = readCollection('jobs').find((j) => j.id === candidate.jobId);
  const settings = readCollection('settings');
  const joinDate = String(req.body?.joinDate ?? new Date().toISOString().slice(0, 10));
  const salaryAnnual = Number(req.body?.salaryAnnual ?? 108000);
  const parts = candidate.fullName.trim().split(/\s+/);
  const empId = generateId('EMP');

  const newEmployee: Employee = {
    id: empId,
    firstName: parts[0] || candidate.fullName,
    lastName: parts.slice(1).join(' ') || 'Hire',
    email: candidate.email.replace('@mail.example', '@harborline.example'),
    phone: candidate.phone,
    departmentId: job?.departmentId ?? 'DEPT-01',
    jobTitle: job?.title ?? 'Specialist',
    managerId: job?.hiringManagerId ?? 'EMP-1001',
    status: 'Onboarding',
    employmentType: job?.employmentType ?? 'Full time',
    location: job?.location.split('·')[0].trim() ?? settings.primaryLocation,
    joinDate,
    salaryAnnual: Number.isFinite(salaryAnnual) && salaryAnnual > 0 ? salaryAnnual : 108000,
    leaveBalanceAnnual: settings.annualLeaveDefault,
    leaveBalanceSick: settings.sickLeaveDefault,
    leaveBalancePersonal: settings.personalLeaveDefault,
    emergencyContact: '',
    notes: `Hired from recruitment opening ${job?.id ?? candidate.jobId}.`,
  };

  const newOnboarding: OnboardingRecord = {
    id: generateId('ONB'),
    employeeId: empId,
    startDate: joinDate,
    mentorId: newEmployee.managerId,
    status: 'In Progress',
    tasks: [
      { id: generateId('TSK'), title: 'Signed offer letter and contract archived', category: 'Documents', dueDate: joinDate, owner: 'People Operations', completed: false, completedAt: null },
      { id: generateId('TSK'), title: 'Identity and tax withholding verification', category: 'Documents', dueDate: joinDate, owner: 'Payroll Specialist', completed: false, completedAt: null },
      { id: generateId('TSK'), title: 'Workstation and security key delivery', category: 'Equipment', dueDate: joinDate, owner: 'IT Support', completed: false, completedAt: null },
      { id: generateId('TSK'), title: 'Department introduction and 30 day plan', category: 'Orientation', dueDate: joinDate, owner: 'Hiring Manager', completed: false, completedAt: null },
    ],
  };

  await updateCollection('employees', (curr) => [...curr, newEmployee]);
  await updateCollection('onboarding', (curr) => [newOnboarding, ...curr]);
  await updateCollection('candidates', (curr) =>
    curr.map((c) => (c.id === candidate.id ? { ...c, stage: 'Hired', convertedEmployeeId: empId } : c))
  );

  res.status(201).json({ employee: newEmployee, onboarding: newOnboarding });
});

// 5. Onboarding
hrRouter.get('/onboarding', (req: AuthenticatedRequest, res) => {
  const role = roleOf(req);
  const records = readCollection('onboarding');
  const employees = readCollection('employees');
  if (isOrgAdmin(role)) {
    res.json({ onboarding: records });
    return;
  }
  const allowedIds = new Set(
    employees
      .filter((e) => (role === 'department_manager' ? e.departmentId === req.user?.departmentId : e.id === req.user?.employeeId))
      .map((e) => e.id)
  );
  res.json({ onboarding: records.filter((o) => allowedIds.has(o.employeeId)) });
});

hrRouter.patch('/onboarding/:id/tasks/:taskId', async (req: AuthenticatedRequest, res) => {
  const records = readCollection('onboarding');
  const record = records.find((r) => r.id === req.params.id);
  if (!record) {
    res.status(404).json({ error: 'Onboarding checklist not found.' });
    return;
  }
  const role = roleOf(req);
  if (!isOrgAdmin(role) && record.employeeId !== req.user?.employeeId && role !== 'department_manager') {
    res.status(403).json({ error: 'You cannot update this onboarding checklist.' });
    return;
  }

  const completed = Boolean(req.body?.completed);
  const updatedTasks = record.tasks.map((t) =>
    t.id === req.params.taskId
      ? { ...t, completed, completedAt: completed ? new Date().toISOString().slice(0, 10) : null }
      : t
  );
  const doneCount = updatedTasks.filter((t) => t.completed).length;
  const nextStatus: OnboardingRecord['status'] =
    doneCount === 0 ? 'Not Started' : doneCount === updatedTasks.length ? 'Completed' : 'In Progress';

  const updated: OnboardingRecord = { ...record, tasks: updatedTasks, status: nextStatus };
  await updateCollection('onboarding', (curr) => curr.map((r) => (r.id === record.id ? updated : r)));

  if (nextStatus === 'Completed') {
    await updateCollection('employees', (curr) =>
      curr.map((e) => (e.id === record.employeeId && e.status === 'Onboarding' ? { ...e, status: 'Active' } : e))
    );
  }

  res.json({ onboarding: updated });
});

hrRouter.post('/onboarding/:id/tasks', requireRole('admin', 'hr_manager', 'department_manager'), async (req, res) => {
  const title = String(req.body?.title ?? '').trim();
  if (!title) {
    res.status(400).json({ error: 'Task title is required.' });
    return;
  }
  const records = readCollection('onboarding');
  const record = records.find((r) => r.id === req.params.id);
  if (!record) {
    res.status(404).json({ error: 'Onboarding checklist not found.' });
    return;
  }
  const newTask = {
    id: generateId('TSK'),
    title,
    category: (req.body?.category ?? 'Orientation') as OnboardingRecord['tasks'][number]['category'],
    dueDate: String(req.body?.dueDate ?? new Date().toISOString().slice(0, 10)),
    owner: String(req.body?.owner ?? 'People Operations').trim(),
    completed: false,
    completedAt: null,
  };
  const updated: OnboardingRecord = {
    ...record,
    status: 'In Progress',
    tasks: [...record.tasks, newTask],
  };
  await updateCollection('onboarding', (curr) => curr.map((r) => (r.id === record.id ? updated : r)));
  res.status(201).json({ onboarding: updated });
});

// 6. Attendance
hrRouter.get('/attendance', (req: AuthenticatedRequest, res) => {
  const role = roleOf(req);
  const logs = readCollection('attendance');
  const employees = readCollection('employees');
  const allowedIds = new Set(
    employees
      .filter((e) =>
        isOrgAdmin(role)
          ? true
          : role === 'department_manager'
            ? e.departmentId === req.user?.departmentId
            : e.id === req.user?.employeeId
      )
      .map((e) => e.id)
  );
  res.json({ attendance: logs.filter((l) => allowedIds.has(l.employeeId)).sort((a, b) => b.date.localeCompare(a.date)) });
});

hrRouter.post('/attendance/clock', async (req: AuthenticatedRequest, res) => {
  const role = roleOf(req);
  const employeeId = isOrgAdmin(role) && req.body?.employeeId ? String(req.body.employeeId) : (req.user?.employeeId ?? '');
  if (!employeeId) {
    res.status(400).json({ error: 'No employee profile is linked to your account.' });
    return;
  }
  const action = String(req.body?.action ?? 'in');
  const today = new Date().toISOString().slice(0, 10);
  const nowTime = new Date().toISOString().slice(11, 16);
  const mode = req.body?.remote ? 'Remote' : 'Present';

  const logs = readCollection('attendance');
  const existing = logs.find((l) => l.employeeId === employeeId && l.date === today);

  if (action === 'in') {
    if (existing && existing.checkIn) {
      res.status(409).json({ error: 'Already checked in for today.' });
      return;
    }
    const rec: AttendanceRecord = {
      id: existing?.id ?? generateId('ATT'),
      employeeId,
      date: today,
      checkIn: nowTime,
      checkOut: null,
      hoursWorked: 0,
      status: mode,
      notes: mode === 'Remote' ? 'Remote check in' : 'Workspace check in',
    };
    await updateCollection('attendance', (curr) =>
      existing ? curr.map((l) => (l.id === existing.id ? rec : l)) : [rec, ...curr]
    );
    res.json({ record: rec });
    return;
  }

  if (!existing || !existing.checkIn) {
    res.status(400).json({ error: 'Please check in before recording check out.' });
    return;
  }
  const [inH, inM] = existing.checkIn.split(':').map(Number);
  const [outH, outM] = nowTime.split(':').map(Number);
  const hoursWorked = Math.max(0.1, Number(((outH * 60 + outM - (inH * 60 + inM)) / 60).toFixed(2)));
  const updated: AttendanceRecord = { ...existing, checkOut: nowTime, hoursWorked };
  await updateCollection('attendance', (curr) => curr.map((l) => (l.id === existing.id ? updated : l)));
  res.json({ record: updated });
});

hrRouter.post('/attendance', requireRole('admin', 'hr_manager', 'department_manager'), async (req, res) => {
  const employeeId = String(req.body?.employeeId ?? '').trim();
  const date = String(req.body?.date ?? '').trim();
  const status = (req.body?.status ?? 'Present') as AttendanceRecord['status'];
  if (!employeeId || !date) {
    res.status(400).json({ error: 'Employee and date are required.' });
    return;
  }
  const checkIn = req.body?.checkIn ? String(req.body.checkIn) : null;
  const checkOut = req.body?.checkOut ? String(req.body.checkOut) : null;
  let hoursWorked = Number(req.body?.hoursWorked ?? 0);
  if (checkIn && checkOut && !req.body?.hoursWorked) {
    const [inH, inM] = checkIn.split(':').map(Number);
    const [outH, outM] = checkOut.split(':').map(Number);
    hoursWorked = Math.max(0, Number(((outH * 60 + outM - (inH * 60 + inM)) / 60).toFixed(2)));
  }
  const rec: AttendanceRecord = {
    id: generateId('ATT'),
    employeeId,
    date,
    checkIn,
    checkOut,
    hoursWorked,
    status,
    notes: String(req.body?.notes ?? '').trim(),
  };
  await updateCollection('attendance', (curr) => [rec, ...curr]);
  res.status(201).json({ record: rec });
});

// 7. Leave Management
hrRouter.get('/leaves', (req: AuthenticatedRequest, res) => {
  const role = roleOf(req);
  const leaves = readCollection('leaves');
  const employees = readCollection('employees');
  const allowedIds = new Set(
    employees
      .filter((e) =>
        isOrgAdmin(role)
          ? true
          : role === 'department_manager'
            ? e.departmentId === req.user?.departmentId
            : e.id === req.user?.employeeId
      )
      .map((e) => e.id)
  );
  res.json({ leaves: leaves.filter((l) => allowedIds.has(l.employeeId)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) });
});

hrRouter.post('/leaves', async (req: AuthenticatedRequest, res) => {
  const role = roleOf(req);
  const employeeId = isOrgAdmin(role) && req.body?.employeeId ? String(req.body.employeeId) : (req.user?.employeeId ?? '');
  const type = String(req.body?.type ?? 'Annual') as LeaveType;
  const startDate = String(req.body?.startDate ?? '').trim();
  const endDate = String(req.body?.endDate ?? '').trim();
  const reason = String(req.body?.reason ?? '').trim();

  if (!employeeId || !startDate || !endDate || !reason) {
    res.status(400).json({ error: 'Select leave type, dates, and a brief reason.' });
    return;
  }
  const days = daysBetweenInclusive(startDate, endDate);
  if (days <= 0) {
    res.status(400).json({ error: 'End date must be on or after the start date.' });
    return;
  }
  const emp = readCollection('employees').find((e) => e.id === employeeId);
  if (!emp) {
    res.status(404).json({ error: 'Employee profile not found.' });
    return;
  }
  if (type === 'Annual' && days > emp.leaveBalanceAnnual) {
    res.status(400).json({ error: `Requested ${days} days exceeds remaining annual balance (${emp.leaveBalanceAnnual} days).` });
    return;
  }
  if (type === 'Sick' && days > emp.leaveBalanceSick) {
    res.status(400).json({ error: `Requested ${days} days exceeds remaining sick balance (${emp.leaveBalanceSick} days).` });
    return;
  }

  const leave: LeaveRequest = {
    id: generateId('LV'),
    employeeId,
    type,
    startDate,
    endDate,
    days,
    reason,
    status: 'Pending',
    approverId: null,
    decisionNote: '',
    createdAt: new Date().toISOString().slice(0, 10),
    decidedAt: null,
  };
  await updateCollection('leaves', (curr) => [leave, ...curr]);
  res.status(201).json({ leave });
});

hrRouter.patch('/leaves/:id/decision', requireRole('admin', 'hr_manager', 'department_manager'), async (req: AuthenticatedRequest, res) => {
  const decision = String(req.body?.status ?? '');
  if (!['Approved', 'Rejected'].includes(decision)) {
    res.status(400).json({ error: 'Decision must be Approved or Rejected.' });
    return;
  }
  const leaves = readCollection('leaves');
  const leave = leaves.find((l) => l.id === req.params.id);
  if (!leave) {
    res.status(404).json({ error: 'Leave request not found.' });
    return;
  }
  if (leave.status !== 'Pending') {
    res.status(409).json({ error: 'Only pending requests can be decided.' });
    return;
  }

  const role = roleOf(req);
  const emp = readCollection('employees').find((e) => e.id === leave.employeeId);
  if (role === 'department_manager' && emp?.departmentId !== req.user?.departmentId) {
    res.status(403).json({ error: 'Managers can only decide leave requests inside their department.' });
    return;
  }

  const updated: LeaveRequest = {
    ...leave,
    status: decision as LeaveRequest['status'],
    approverId: req.user?.employeeId ?? req.user?.id ?? null,
    decisionNote: String(req.body?.decisionNote ?? '').trim(),
    decidedAt: new Date().toISOString().slice(0, 10),
  };

  await updateCollection('leaves', (curr) => curr.map((l) => (l.id === leave.id ? updated : l)));

  if (decision === 'Approved' && emp) {
    await updateCollection('employees', (curr) =>
      curr.map((e) => {
        if (e.id !== emp.id) return e;
        if (leave.type === 'Annual') return { ...e, leaveBalanceAnnual: Math.max(0, e.leaveBalanceAnnual - leave.days) };
        if (leave.type === 'Sick') return { ...e, leaveBalanceSick: Math.max(0, e.leaveBalanceSick - leave.days) };
        if (leave.type === 'Personal') return { ...e, leaveBalancePersonal: Math.max(0, e.leaveBalancePersonal - leave.days) };
        return e;
      })
    );
  }
  res.json({ leave: updated });
});

hrRouter.patch('/leaves/:id/cancel', async (req: AuthenticatedRequest, res) => {
  const leaves = readCollection('leaves');
  const leave = leaves.find((l) => l.id === req.params.id);
  if (!leave) {
    res.status(404).json({ error: 'Leave request not found.' });
    return;
  }
  const role = roleOf(req);
  if (!isOrgAdmin(role) && leave.employeeId !== req.user?.employeeId) {
    res.status(403).json({ error: 'You can only cancel your own leave requests.' });
    return;
  }
  if (leave.status !== 'Pending') {
    res.status(409).json({ error: 'Only pending requests can be cancelled.' });
    return;
  }
  const updated: LeaveRequest = { ...leave, status: 'Cancelled', decidedAt: new Date().toISOString().slice(0, 10) };
  await updateCollection('leaves', (curr) => curr.map((l) => (l.id === leave.id ? updated : l)));
  res.json({ leave: updated });
});

// 8. Performance Management
hrRouter.get('/reviews', (req: AuthenticatedRequest, res) => {
  const role = roleOf(req);
  const reviews = readCollection('reviews');
  const employees = readCollection('employees');
  const allowedIds = new Set(
    employees
      .filter((e) =>
        isOrgAdmin(role)
          ? true
          : role === 'department_manager'
            ? e.departmentId === req.user?.departmentId
            : e.id === req.user?.employeeId
      )
      .map((e) => e.id)
  );
  res.json({ reviews: reviews.filter((r) => allowedIds.has(r.employeeId)) });
});

hrRouter.post('/reviews', requireRole('admin', 'hr_manager', 'department_manager'), async (req: AuthenticatedRequest, res) => {
  const employeeId = String(req.body?.employeeId ?? '').trim();
  const cycle = String(req.body?.cycle ?? 'Q1 2027').trim();
  if (!employeeId) {
    res.status(400).json({ error: 'Select an employee for this performance review.' });
    return;
  }
  const clamp = (v: unknown) => Math.min(5, Math.max(1, Number(v ?? 4)));
  const criteria = {
    execution: clamp(req.body?.execution),
    collaboration: clamp(req.body?.collaboration),
    communication: clamp(req.body?.communication),
    growth: clamp(req.body?.growth),
  };
  const overallRating = Number(
    ((criteria.execution + criteria.collaboration + criteria.communication + criteria.growth) / 4).toFixed(2)
  );
  const review: PerformanceReview = {
    id: generateId('REV'),
    employeeId,
    reviewerId: req.user?.employeeId ?? 'EMP-1001',
    cycle,
    overallRating,
    criteria,
    summary: String(req.body?.summary ?? '').trim(),
    status: (req.body?.status ?? 'Submitted') as PerformanceReview['status'],
    goals: req.body?.goalTitle
      ? [{ id: generateId('G'), title: String(req.body.goalTitle).trim(), progress: 0, status: 'On Track' }]
      : [],
    updatedAt: new Date().toISOString().slice(0, 10),
  };
  await updateCollection('reviews', (curr) => [review, ...curr]);
  res.status(201).json({ review });
});

hrRouter.patch('/reviews/:id', async (req: AuthenticatedRequest, res) => {
  const reviews = readCollection('reviews');
  const existing = reviews.find((r) => r.id === req.params.id);
  if (!existing) {
    res.status(404).json({ error: 'Performance review not found.' });
    return;
  }
  const role = roleOf(req);
  if (!isOrgAdmin(role) && role !== 'department_manager' && existing.employeeId !== req.user?.employeeId) {
    res.status(403).json({ error: 'You cannot modify this review.' });
    return;
  }
  const updated: PerformanceReview = {
    ...existing,
    status: req.body?.status ? (req.body.status as PerformanceReview['status']) : existing.status,
    goals: Array.isArray(req.body?.goals) ? req.body.goals : existing.goals,
    updatedAt: new Date().toISOString().slice(0, 10),
  };
  await updateCollection('reviews', (curr) => curr.map((r) => (r.id === existing.id ? updated : r)));
  res.json({ review: updated });
});

// 9. Training Management
hrRouter.get('/training', (_req, res) => {
  res.json({ courses: readCollection('courses') });
});

hrRouter.post('/training', requireRole('admin', 'hr_manager'), async (req, res) => {
  const title = String(req.body?.title ?? '').trim();
  if (!title) {
    res.status(400).json({ error: 'Course title is required.' });
    return;
  }
  const course: TrainingCourse = {
    id: generateId('CRS'),
    title,
    category: String(req.body?.category ?? 'Operations').trim(),
    instructor: String(req.body?.instructor ?? 'People Operations').trim(),
    durationHours: Math.max(0.5, Number(req.body?.durationHours ?? 2)),
    delivery: (req.body?.delivery ?? 'Self Paced') as TrainingCourse['delivery'],
    mandatory: Boolean(req.body?.mandatory),
    description: String(req.body?.description ?? '').trim(),
    enrollments: [],
  };
  await updateCollection('courses', (curr) => [course, ...curr]);
  res.status(201).json({ course });
});

hrRouter.post('/training/:id/enroll', async (req: AuthenticatedRequest, res) => {
  const role = roleOf(req);
  const employeeId = isOrgAdmin(role) && req.body?.employeeId ? String(req.body.employeeId) : (req.user?.employeeId ?? '');
  if (!employeeId) {
    res.status(400).json({ error: 'Select an employee to enroll.' });
    return;
  }
  const courses = readCollection('courses');
  const course = courses.find((c) => c.id === req.params.id);
  if (!course) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }
  if (course.enrollments.some((e) => e.employeeId === employeeId)) {
    res.status(409).json({ error: 'Employee is already enrolled in this course.' });
    return;
  }
  const updated: TrainingCourse = {
    ...course,
    enrollments: [
      ...course.enrollments,
      { employeeId, enrolledDate: new Date().toISOString().slice(0, 10), progress: 0, status: 'Enrolled', completedDate: null },
    ],
  };
  await updateCollection('courses', (curr) => curr.map((c) => (c.id === course.id ? updated : c)));
  res.json({ course: updated });
});

hrRouter.patch('/training/:id/progress', async (req: AuthenticatedRequest, res) => {
  const role = roleOf(req);
  const employeeId = isOrgAdmin(role) && req.body?.employeeId ? String(req.body.employeeId) : (req.user?.employeeId ?? '');
  const progress = Math.min(100, Math.max(0, Number(req.body?.progress ?? 0)));
  const courses = readCollection('courses');
  const course = courses.find((c) => c.id === req.params.id);
  if (!course) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }
  const updated: TrainingCourse = {
    ...course,
    enrollments: course.enrollments.map((e) =>
      e.employeeId === employeeId
        ? {
            ...e,
            progress,
            status: progress >= 100 ? 'Completed' : progress > 0 ? 'In Progress' : 'Enrolled',
            completedDate: progress >= 100 ? new Date().toISOString().slice(0, 10) : null,
          }
        : e
    ),
  };
  await updateCollection('courses', (curr) => curr.map((c) => (c.id === course.id ? updated : c)));
  res.json({ course: updated });
});

// 10. Payroll Records (Simulated Only)
hrRouter.get('/payroll', (req: AuthenticatedRequest, res) => {
  const role = roleOf(req);
  const records = readCollection('payroll');
  const visible = isOrgAdmin(role) ? records : records.filter((p) => p.employeeId === req.user?.employeeId);
  res.json({ payroll: visible });
});

hrRouter.post('/payroll/generate', requireRole('admin', 'hr_manager'), async (req, res) => {
  const payPeriod = String(req.body?.payPeriod ?? '').trim();
  if (!payPeriod) {
    res.status(400).json({ error: 'Specify a pay period label, for example January 2027.' });
    return;
  }
  const existing = readCollection('payroll');
  if (existing.some((p) => p.payPeriod.toLowerCase() === payPeriod.toLowerCase())) {
    res.status(409).json({ error: `Simulated payroll records for ${payPeriod} already exist.` });
    return;
  }
  const employees = readCollection('employees').filter((e) => e.status !== 'Offboarded');
  const generated: PayrollRecord[] = employees.map((emp) => {
    const baseMonthly = Number((emp.salaryAnnual / 12).toFixed(2));
    const allowances = emp.employmentType === 'Part time' ? 280 : 560;
    const deductions = 235;
    const taxEstimated = Number((baseMonthly * 0.215).toFixed(2));
    const netPay = Number((baseMonthly + allowances - deductions - taxEstimated).toFixed(2));
    return {
      id: generateId('PAY'),
      employeeId: emp.id,
      payPeriod,
      baseMonthly,
      allowances,
      deductions,
      taxEstimated,
      netPay,
      status: 'Draft',
      notes: 'Simulated payroll calculation only. No payment system connected.',
      generatedAt: new Date().toISOString().slice(0, 10),
    };
  });
  await updateCollection('payroll', (curr) => [...generated, ...curr]);
  res.status(201).json({ generatedCount: generated.length, payroll: generated });
});

hrRouter.patch('/payroll/:id', requireRole('admin', 'hr_manager'), async (req, res) => {
  const records = readCollection('payroll');
  const existing = records.find((p) => p.id === req.params.id);
  if (!existing) {
    res.status(404).json({ error: 'Payroll record not found.' });
    return;
  }
  const allowances = req.body?.allowances !== undefined ? Math.max(0, Number(req.body.allowances)) : existing.allowances;
  const deductions = req.body?.deductions !== undefined ? Math.max(0, Number(req.body.deductions)) : existing.deductions;
  const netPay = Number((existing.baseMonthly + allowances - deductions - existing.taxEstimated).toFixed(2));
  const updated: PayrollRecord = {
    ...existing,
    allowances,
    deductions,
    netPay,
    status: req.body?.status ? (req.body.status as PayrollRecord['status']) : existing.status,
  };
  await updateCollection('payroll', (curr) => curr.map((p) => (p.id === existing.id ? updated : p)));
  res.json({ record: updated });
});

// 11. Document Center
hrRouter.get('/documents', (req: AuthenticatedRequest, res) => {
  const role = roleOf(req);
  const docs = readCollection('documents');
  const visible = docs.filter((d) => {
    if (isOrgAdmin(role)) return true;
    if (role === 'department_manager') {
      return d.accessLevel === 'All Employees' || d.accessLevel === 'Managers & HR';
    }
    return d.accessLevel === 'All Employees' || d.employeeId === req.user?.employeeId;
  });
  res.json({ documents: visible });
});

hrRouter.post('/documents', requireRole('admin', 'hr_manager'), async (req: AuthenticatedRequest, res) => {
  const title = String(req.body?.title ?? '').trim();
  const fileName = String(req.body?.fileName ?? '').trim();
  if (!title || !fileName) {
    res.status(400).json({ error: 'Document title and file name are required.' });
    return;
  }
  const doc: HRDocument = {
    id: generateId('DOC'),
    title,
    category: (req.body?.category ?? 'Policy') as HRDocument['category'],
    employeeId: req.body?.employeeId ? String(req.body.employeeId) : null,
    departmentId: req.body?.departmentId ? String(req.body.departmentId) : null,
    accessLevel: (req.body?.accessLevel ?? 'All Employees') as HRDocument['accessLevel'],
    fileName,
    fileSizeKb: Math.max(1, Number(req.body?.fileSizeKb ?? 128)),
    uploadedBy: req.user?.employeeId ?? req.user?.name ?? 'Admin',
    uploadedAt: new Date().toISOString().slice(0, 10),
    description: String(req.body?.description ?? '').trim(),
  };
  await updateCollection('documents', (curr) => [doc, ...curr]);
  res.status(201).json({ document: doc });
});

hrRouter.delete('/documents/:id', requireRole('admin', 'hr_manager'), async (req, res) => {
  await updateCollection('documents', (curr) => curr.filter((d) => d.id !== req.params.id));
  res.json({ ok: true });
});

// 12. Reports & CSV Exports
hrRouter.get('/reports/summary', requireRole('admin', 'hr_manager', 'department_manager'), (_req, res) => {
  const employees = readCollection('employees');
  const departments = readCollection('departments');
  const attendance = readCollection('attendance');
  const leaves = readCollection('leaves');
  const candidates = readCollection('candidates');
  const jobs = readCollection('jobs');
  const payroll = readCollection('payroll');

  const workforceByDept = departments.map((d) => {
    const members = employees.filter((e) => e.departmentId === d.id && e.status !== 'Offboarded');
    const deptIds = new Set(members.map((m) => m.id));
    const deptAtt = attendance.filter((a) => deptIds.has(a.employeeId));
    const present = deptAtt.filter((a) => ['Present', 'Remote', 'Late'].includes(a.status)).length;
    const attRate = deptAtt.length ? Number(((present / deptAtt.length) * 100).toFixed(1)) : 0;
    const avgSalary = members.length
      ? Math.round(members.reduce((s, m) => s + m.salaryAnnual, 0) / members.length)
      : 0;
    return {
      department: d.name,
      headcount: members.length,
      attendanceRate: attRate,
      avgSalary,
      budget: d.budget,
      leaveRequests: leaves.filter((l) => deptIds.has(l.employeeId)).length,
    };
  });

  const leaveByType = ['Annual', 'Sick', 'Personal', 'Parental'].map((t) => ({
    type: t,
    count: leaves.filter((l) => l.type === t).length,
    days: leaves.filter((l) => l.type === t).reduce((s, l) => s + l.days, 0),
  }));

  const recruitmentByJob = jobs.map((j) => ({
    jobTitle: j.title,
    status: j.status,
    applicants: candidates.filter((c) => c.jobId === j.id).length,
    interviews: candidates.filter((c) => c.jobId === j.id && ['Interview', 'Offer', 'Hired'].includes(c.stage)).length,
    offers: candidates.filter((c) => c.jobId === j.id && ['Offer', 'Hired'].includes(c.stage)).length,
  }));

  const payrollPeriods = Array.from(new Set(payroll.map((p) => p.payPeriod))).map((period) => {
    const rows = payroll.filter((p) => p.payPeriod === period);
    return {
      period,
      employees: rows.length,
      grossTotal: Number(rows.reduce((s, r) => s + r.baseMonthly + r.allowances, 0).toFixed(2)),
      netTotal: Number(rows.reduce((s, r) => s + r.netPay, 0).toFixed(2)),
    };
  });

  res.json({ workforceByDept, leaveByType, recruitmentByJob, payrollPeriods });
});

hrRouter.get('/exports/:dataset', requireRole('admin', 'hr_manager', 'department_manager'), (req: AuthenticatedRequest, res) => {
  const dataset = req.params.dataset;
  const employees = readCollection('employees');
  const departments = readCollection('departments');
  const empName = (id: string) => {
    const e = employees.find((x) => x.id === id);
    return e ? `${e.firstName} ${e.lastName}` : id;
  };
  const deptName = (id: string) => departments.find((d) => d.id === id)?.name ?? id;

  let csv = '';
  const filename = `${dataset}.csv`;

  if (dataset === 'employees') {
    csv = toCsv(
      ['ID', 'First Name', 'Last Name', 'Email', 'Department', 'Job Title', 'Status', 'Type', 'Location', 'Join Date'],
      employees.map((e) => [e.id, e.firstName, e.lastName, e.email, deptName(e.departmentId), e.jobTitle, e.status, e.employmentType, e.location, e.joinDate])
    );
  } else if (dataset === 'attendance') {
    const logs = readCollection('attendance');
    csv = toCsv(
      ['ID', 'Date', 'Employee', 'Check In', 'Check Out', 'Hours', 'Status', 'Notes'],
      logs.map((a) => [a.id, a.date, empName(a.employeeId), a.checkIn ?? '', a.checkOut ?? '', a.hoursWorked, a.status, a.notes])
    );
  } else if (dataset === 'leaves') {
    const leaves = readCollection('leaves');
    csv = toCsv(
      ['ID', 'Employee', 'Type', 'Start Date', 'End Date', 'Days', 'Status', 'Reason'],
      leaves.map((l) => [l.id, empName(l.employeeId), l.type, l.startDate, l.endDate, l.days, l.status, l.reason])
    );
  } else if (dataset === 'payroll') {
    if (!isOrgAdmin(roleOf(req))) {
      res.status(403).json({ error: 'Only HR Managers and Administrators can export organization payroll.' });
      return;
    }
    const payroll = readCollection('payroll');
    csv = toCsv(
      ['ID', 'Period', 'Employee', 'Base Monthly', 'Allowances', 'Deductions', 'Est Tax', 'Net Pay', 'Status'],
      payroll.map((p) => [p.id, p.payPeriod, empName(p.employeeId), p.baseMonthly, p.allowances, p.deductions, p.taxEstimated, p.netPay, p.status])
    );
  } else {
    res.status(404).json({ error: 'Export dataset not found.' });
    return;
  }

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="peoplesphere-${filename}"`);
  res.send(csv);
});

// 13. Settings & JSON Backups
hrRouter.get('/settings', (_req, res) => {
  res.json({
    settings: readCollection('settings'),
    storage: getDataDirectoryInfo(),
    backups: listBackups(),
  });
});

hrRouter.patch('/settings', requireRole('admin', 'hr_manager'), async (req, res) => {
  const updated = await updateCollection('settings', (curr) => ({
    ...curr,
    organizationName: req.body?.organizationName ? String(req.body.organizationName).trim() : curr.organizationName,
    tagline: req.body?.tagline ? String(req.body.tagline).trim() : curr.tagline,
    industry: req.body?.industry ? String(req.body.industry).trim() : curr.industry,
    primaryLocation: req.body?.primaryLocation ? String(req.body.primaryLocation).trim() : curr.primaryLocation,
    currency: req.body?.currency ? String(req.body.currency).trim().toUpperCase().slice(0, 4) : curr.currency,
    workweekHours: req.body?.workweekHours !== undefined ? Math.min(60, Math.max(20, Number(req.body.workweekHours))) : curr.workweekHours,
    annualLeaveDefault: req.body?.annualLeaveDefault !== undefined ? Math.max(0, Number(req.body.annualLeaveDefault)) : curr.annualLeaveDefault,
    sickLeaveDefault: req.body?.sickLeaveDefault !== undefined ? Math.max(0, Number(req.body.sickLeaveDefault)) : curr.sickLeaveDefault,
    personalLeaveDefault: req.body?.personalLeaveDefault !== undefined ? Math.max(0, Number(req.body.personalLeaveDefault)) : curr.personalLeaveDefault,
    payrollDay: req.body?.payrollDay !== undefined ? Math.min(28, Math.max(1, Number(req.body.payrollDay))) : curr.payrollDay,
    updatedAt: new Date().toISOString().slice(0, 10),
  }));
  res.json({ settings: updated });
});

hrRouter.post('/backups', requireRole('admin'), (_req, res) => {
  const entry = createSnapshotBackup('manual');
  res.status(201).json({ backup: entry, backups: listBackups() });
});

hrRouter.post('/backups/restore', requireRole('admin'), async (req, res) => {
  const fileName = String(req.body?.fileName ?? '');
  try {
    createSnapshotBackup('pre-restore');
    await restoreFromBackup(fileName);
    res.json({ ok: true, backups: listBackups() });
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to restore backup.' });
  }
});

hrRouter.post('/backups/reset-demo', requireRole('admin'), (_req, res) => {
  resetDemoData();
  res.json({ ok: true, backups: listBackups() });
});
// Blueprint PR #029: verified module slice
// Blueprint PR #030: verified module slice
// Blueprint PR #031: verified module slice
// Blueprint PR #032: verified module slice
// Blueprint PR #033: verified module slice
// Blueprint PR #034: verified module slice
// Blueprint PR #035: verified module slice
// Blueprint PR #036: verified module slice
// Blueprint PR #037: verified module slice
// Blueprint PR #038: verified module slice
// Blueprint PR #039: verified module slice
// Blueprint PR #040: verified module slice
// Blueprint PR #041: verified module slice
