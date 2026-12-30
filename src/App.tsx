import React, { useCallback, useEffect, useState } from 'react';
import {
  Books,
  Buildings,
  CalendarBlank,
  ChartBar,
  Clock,
  CurrencyDollar,
  FolderOpen,
  Gear,
  House,
  List,
  ListChecks,
  SignOut,
  Target,
  UserPlus,
  Users,
  X,
} from '@phosphor-icons/react';
import { apiRequest, formatRoleLabel, setPreviewRoleHeader } from './lib/api.ts';
import type {
  AttendanceRecord,
  BackupEntry,
  Candidate,
  DashboardSummary,
  Department,
  Employee,
  HRDocument,
  JobOpening,
  LeaveRequest,
  OnboardingRecord,
  OrgSettings,
  PayrollRecord,
  PerformanceReview,
  ReportsSummary,
  Role,
  SafeUser,
  StorageInfo,
  TrainingCourse,
} from './types.ts';
import { AuthView } from './components/AuthView.tsx';
import { LandingPage } from './components/LandingPage.tsx';
import { BrandMark, ErrorBanner } from './components/ui.tsx';
import {
  DashboardModule,
  DepartmentsModule,
  EmployeesModule,
  type ModuleKey,
} from './modules/DashboardAndDirectory.tsx';
import { OnboardingModule, RecruitmentModule } from './modules/TalentModules.tsx';
import { AttendanceModule, LeaveModule } from './modules/TimeModules.tsx';
import { PerformanceModule, TrainingModule } from './modules/GrowthModules.tsx';
import {
  DocumentsModule,
  PayrollModule,
  ReportsModule,
  SettingsModule,
} from './modules/AdminModules.tsx';

interface NavItem {
  key: ModuleKey;
  label: string;
  icon: React.ReactNode;
  roles: Role[];
  group: 'Core' | 'Operations' | 'Growth' | 'Administration';
}

const ALL_ROLES: Role[] = ['admin', 'hr_manager', 'department_manager', 'employee'];
const MANAGER_UP: Role[] = ['admin', 'hr_manager', 'department_manager'];

const NAV_ITEMS: NavItem[] = [
  { key: 'dashboard', label: 'Dashboard', icon: <House size={18} weight="regular" />, roles: ALL_ROLES, group: 'Core' },
  { key: 'employees', label: 'Directory', icon: <Users size={18} weight="regular" />, roles: ALL_ROLES, group: 'Core' },
  { key: 'departments', label: 'Departments', icon: <Buildings size={18} weight="regular" />, roles: ALL_ROLES, group: 'Core' },
  { key: 'recruitment', label: 'Recruitment', icon: <UserPlus size={18} weight="regular" />, roles: MANAGER_UP, group: 'Operations' },
  { key: 'onboarding', label: 'Onboarding', icon: <ListChecks size={18} weight="regular" />, roles: ALL_ROLES, group: 'Operations' },
  { key: 'attendance', label: 'Attendance', icon: <Clock size={18} weight="regular" />, roles: ALL_ROLES, group: 'Operations' },
  { key: 'leaves', label: 'Leave', icon: <CalendarBlank size={18} weight="regular" />, roles: ALL_ROLES, group: 'Operations' },
  { key: 'performance', label: 'Performance', icon: <Target size={18} weight="regular" />, roles: ALL_ROLES, group: 'Growth' },
  { key: 'training', label: 'Training', icon: <Books size={18} weight="regular" />, roles: ALL_ROLES, group: 'Growth' },
  { key: 'payroll', label: 'Payroll', icon: <CurrencyDollar size={18} weight="regular" />, roles: ALL_ROLES, group: 'Administration' },
  { key: 'documents', label: 'Documents', icon: <FolderOpen size={18} weight="regular" />, roles: ALL_ROLES, group: 'Administration' },
  { key: 'reports', label: 'Reports', icon: <ChartBar size={18} weight="regular" />, roles: MANAGER_UP, group: 'Administration' },
  { key: 'settings', label: 'Settings', icon: <Gear size={18} weight="regular" />, roles: ALL_ROLES, group: 'Administration' },
];

export default function App() {
  const [view, setView] = useState<'landing' | 'auth' | 'workspace'>('landing');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [booting, setBooting] = useState(true);
  const [hasAdmin, setHasAdmin] = useState(false);
  const [user, setUser] = useState<SafeUser | null>(null);
  const [effectiveRole, setEffectiveRole] = useState<Role>('employee');
  const [activeModule, setActiveModule] = useState<ModuleKey>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Workspace state
  const [loadingData, setLoadingData] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [dashboard, setDashboard] = useState<DashboardSummary | null>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [jobs, setJobs] = useState<JobOpening[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [onboarding, setOnboarding] = useState<OnboardingRecord[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [reviews, setReviews] = useState<PerformanceReview[]>([]);
  const [courses, setCourses] = useState<TrainingCourse[]>([]);
  const [payroll, setPayroll] = useState<PayrollRecord[]>([]);
  const [documents, setDocuments] = useState<HRDocument[]>([]);
  const [reports, setReports] = useState<ReportsSummary | null>(null);
  const [settings, setSettings] = useState<OrgSettings | null>(null);
  const [storage, setStorage] = useState<StorageInfo | null>(null);
  const [backups, setBackups] = useState<BackupEntry[]>([]);
  const [accounts, setAccounts] = useState<SafeUser[]>([]);

  const checkSession = useCallback(async () => {
    try {
      const res = await apiRequest<{
        hasAdmin: boolean;
        authenticated: boolean;
        user: SafeUser | null;
        effectiveRole: Role | null;
      }>('/auth/status');
      setHasAdmin(res.hasAdmin);
      if (res.authenticated && res.user && res.effectiveRole) {
        setUser(res.user);
        setEffectiveRole(res.effectiveRole);
        setView('workspace');
      }
    } catch {
      // keep landing page available
    } finally {
      setBooting(false);
    }
  }, []);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  const loadWorkspaceData = useCallback(async (roleOverride?: Role) => {
    const activeRole = roleOverride ?? effectiveRole;
    setLoadingData(true);
    setLoadError('');
    try {
      const canSeeManager = activeRole !== 'employee';
      const canSeeUsers = activeRole === 'admin' || activeRole === 'hr_manager';

      const [
        dashRes,
        empRes,
        deptRes,
        onbRes,
        attRes,
        lvRes,
        revRes,
        trnRes,
        payRes,
        docRes,
        setRes,
      ] = await Promise.all([
        apiRequest<DashboardSummary>('/dashboard'),
        apiRequest<{ employees: Employee[] }>('/employees'),
        apiRequest<{ departments: Department[] }>('/departments'),
        apiRequest<{ onboarding: OnboardingRecord[] }>('/onboarding'),
        apiRequest<{ attendance: AttendanceRecord[] }>('/attendance'),
        apiRequest<{ leaves: LeaveRequest[] }>('/leaves'),
        apiRequest<{ reviews: PerformanceReview[] }>('/reviews'),
        apiRequest<{ courses: TrainingCourse[] }>('/training'),
        apiRequest<{ payroll: PayrollRecord[] }>('/payroll'),
        apiRequest<{ documents: HRDocument[] }>('/documents'),
        apiRequest<{ settings: OrgSettings; storage: StorageInfo; backups: BackupEntry[] }>('/settings'),
      ]);

      setDashboard(dashRes);
      setEmployees(empRes.employees);
      setDepartments(deptRes.departments);
      setOnboarding(onbRes.onboarding);
      setAttendance(attRes.attendance);
      setLeaves(lvRes.leaves);
      setReviews(revRes.reviews);
      setCourses(trnRes.courses);
      setPayroll(payRes.payroll);
      setDocuments(docRes.documents);
      setSettings(setRes.settings);
      setStorage(setRes.storage);
      setBackups(setRes.backups);

      if (canSeeManager) {
        const [recRes, repRes] = await Promise.all([
          apiRequest<{ jobs: JobOpening[]; candidates: Candidate[] }>('/recruitment'),
          apiRequest<ReportsSummary>('/reports/summary'),
        ]);
        setJobs(recRes.jobs);
        setCandidates(recRes.candidates);
        setReports(repRes);
      } else {
        setJobs([]);
        setCandidates([]);
        setReports(null);
      }

      if (canSeeUsers) {
        const usrRes = await apiRequest<{ users: SafeUser[] }>('/auth/users');
        setAccounts(usrRes.users);
      } else {
        setAccounts([]);
      }
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load workspace data.');
    } finally {
      setLoadingData(false);
    }
  }, [effectiveRole]);

  useEffect(() => {
    if (view === 'workspace' && user) {
      loadWorkspaceData(effectiveRole);
    }
  }, [view, user, effectiveRole, loadWorkspaceData]);

  const handleAuthSuccess = (nextUser: SafeUser, nextRole: Role) => {
    setHasAdmin(true);
    setUser(nextUser);
    setEffectiveRole(nextRole);
    setPreviewRoleHeader(null);
    setActiveModule('dashboard');
    setView('workspace');
  };

  const handleLogout = async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // clear local session regardless
    }
    setUser(null);
    setPreviewRoleHeader(null);
    setView('landing');
  };

  const handlePreviewRole = (nextRole: Role) => {
    if (user?.role !== 'admin') return;
    setPreviewRoleHeader(nextRole);
    setEffectiveRole(nextRole);
    const allowed = NAV_ITEMS.filter((i) => i.roles.includes(nextRole)).map((i) => i.key);
    if (!allowed.includes(activeModule)) {
      setActiveModule('dashboard');
    }
  };

  const handleDecideLeaveFromDash = async (id: string, status: 'Approved' | 'Rejected') => {
    await apiRequest(`/leaves/${id}/decision`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await loadWorkspaceData();
  };

  if (booting) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--surface-canvas)] p-6">
        <div className="flex flex-col items-center gap-3">
          <BrandMark size={36} />
          <p className="body-5 text-[var(--text-secondary)]">Loading PeopleSphere...</p>
        </div>
      </div>
    );
  }

  if (view === 'landing') {
    return (
      <LandingPage
        isAuthenticated={Boolean(user)}
        onEnterWorkspace={() => setView('workspace')}
        onOpenAuth={(mode) => {
          setAuthMode(mode);
          setView('auth');
        }}
      />
    );
  }

  if (view === 'auth' || !user) {
    return (
      <AuthView
        hasAdmin={hasAdmin}
        initialMode={authMode}
        onBack={() => setView('landing')}
        onSuccess={handleAuthSuccess}
      />
    );
  }

  const visibleNav = NAV_ITEMS.filter((i) => i.roles.includes(effectiveRole));
  const groups = ['Core', 'Operations', 'Growth', 'Administration'] as const;
  const activeNav = NAV_ITEMS.find((i) => i.key === activeModule);

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-5 py-5">
        <button
          type="button"
          onClick={() => setView('landing')}
          className="flex items-center gap-2 title-3 font-semibold text-[var(--text-primary)] whitespace-nowrap"
        >
          <BrandMark size={26} />
          <span>PeopleSphere</span>
        </button>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-primary)] lg:hidden"
        >
          <X size={18} weight="regular" />
        </button>
      </div>

      <nav aria-label="Workspace navigation" className="flex-1 overflow-y-auto px-3 pb-4">
        {groups.map((group) => {
          const items = visibleNav.filter((i) => i.group === group);
          if (items.length === 0) return null;
          return (
            <div key={group} className="mb-5">
              <p className="px-3 pb-1.5 caption-4 text-[var(--text-tertiary)]">{group}</p>
              <div className="flex flex-col gap-0.5">
                {items.map((item) => {
                  const isActive = activeModule === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        setActiveModule(item.key);
                        setSidebarOpen(false);
                      }}
                      aria-current={isActive ? 'page' : undefined}
                      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left body-5 transition-colors duration-200 whitespace-nowrap ${
                        isActive
                          ? 'bg-[var(--surface-primary-selected)] text-[var(--text-brand)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <span className="shrink-0">{item.icon}</span>
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-[var(--border-primary)] p-4">
        <p className="body-5 truncate text-[var(--text-primary)]">{user.name}</p>
        <p className="caption-5 truncate text-[var(--text-tertiary)]">
          {formatRoleLabel(effectiveRole)}
        </p>
        <button
          type="button"
          onClick={handleLogout}
          className="mt-3 flex w-full items-center gap-2 rounded-lg border border-[var(--border-primary)] bg-[var(--surface-primary)] px-3 py-2 button-sm text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)]"
        >
          <SignOut size={16} weight="regular" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[var(--surface-canvas)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden w-[248px] shrink-0 border-r border-[var(--border-primary)] bg-[var(--surface-primary-subtle)] lg:sticky lg:top-0 lg:block lg:h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div className="w-[268px] border-r border-[var(--border-primary)] bg-[var(--surface-primary-subtle)]">
            {renderSidebarContent()}
          </div>
          <button
            type="button"
            aria-label="Close navigation overlay"
            className="flex-1 bg-[#292d2a]/40"
            onClick={() => setSidebarOpen(false)}
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-[var(--border-primary)] bg-[var(--surface-canvas)]/90 px-4 py-3 backdrop-blur-md md:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border-primary)] bg-[var(--surface-primary)] lg:hidden"
            >
              <List size={20} weight="regular" />
            </button>
            <div className="flex items-center gap-2 min-w-0 body-5">
              <span className="hidden text-[var(--text-tertiary)] sm:inline whitespace-nowrap">
                {settings?.organizationName ?? 'PeopleSphere'}
              </span>
              <span className="hidden text-[var(--text-tertiary)] sm:inline" aria-hidden="true">/</span>
              <span className="truncate text-[var(--text-primary)]">{activeNav?.label ?? 'Dashboard'}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {user.role === 'admin' && (
              <select
                value={effectiveRole}
                onChange={(e) => handlePreviewRole(e.target.value as Role)}
                aria-label="Preview workspace role"
                className="rounded-lg border border-[var(--border-primary)] bg-[var(--surface-primary)] px-2.5 py-1.5 caption-3 text-[var(--text-primary)]"
              >
                <option value="admin">View: Administrator</option>
                <option value="hr_manager">View: HR Manager</option>
                <option value="department_manager">View: Dept Manager</option>
                <option value="employee">View: Employee</option>
              </select>
            )}
          </div>
        </header>

        <main id="main-content" className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 md:px-8 md:py-8">
          {loadError && (
            <div className="mb-6">
              <ErrorBanner message={loadError} onDismiss={() => setLoadError('')} />
            </div>
          )}

          {activeModule === 'dashboard' && (
            <DashboardModule
              data={dashboard}
              loading={loadingData}
              error={loadError}
              role={effectiveRole}
              onNavigate={setActiveModule}
              onDecideLeave={handleDecideLeaveFromDash}
            />
          )}

          {activeModule === 'employees' && (
            <EmployeesModule
              employees={employees}
              departments={departments}
              role={effectiveRole}
              onRefresh={() => loadWorkspaceData()}
            />
          )}

          {activeModule === 'departments' && (
            <DepartmentsModule
              departments={departments}
              employees={employees}
              role={effectiveRole}
              onRefresh={() => loadWorkspaceData()}
            />
          )}

          {activeModule === 'recruitment' && (
            <RecruitmentModule
              jobs={jobs}
              candidates={candidates}
              departments={departments}
              employees={employees}
              role={effectiveRole}
              onRefresh={() => loadWorkspaceData()}
            />
          )}

          {activeModule === 'onboarding' && (
            <OnboardingModule
              records={onboarding}
              employees={employees}
              role={effectiveRole}
              onRefresh={() => loadWorkspaceData()}
            />
          )}

          {activeModule === 'attendance' && (
            <AttendanceModule
              records={attendance}
              employees={employees}
              user={user}
              role={effectiveRole}
              onRefresh={() => loadWorkspaceData()}
            />
          )}

          {activeModule === 'leaves' && (
            <LeaveModule
              leaves={leaves}
              employees={employees}
              user={user}
              role={effectiveRole}
              onRefresh={() => loadWorkspaceData()}
            />
          )}

          {activeModule === 'performance' && (
            <PerformanceModule
              reviews={reviews}
              employees={employees}
              role={effectiveRole}
              onRefresh={() => loadWorkspaceData()}
            />
          )}

          {activeModule === 'training' && (
            <TrainingModule
              courses={courses}
              employees={employees}
              user={user}
              role={effectiveRole}
              onRefresh={() => loadWorkspaceData()}
            />
          )}

          {activeModule === 'payroll' && (
            <PayrollModule
              records={payroll}
              employees={employees}
              role={effectiveRole}
              onRefresh={() => loadWorkspaceData()}
            />
          )}

          {activeModule === 'documents' && (
            <DocumentsModule
              documents={documents}
              departments={departments}
              employees={employees}
              role={effectiveRole}
              onRefresh={() => loadWorkspaceData()}
            />
          )}

          {activeModule === 'reports' && (
            <ReportsModule summary={reports} role={effectiveRole} />
          )}

          {activeModule === 'settings' && (
            <SettingsModule
              settings={settings}
              storage={storage}
              backups={backups}
              users={accounts}
              employees={employees}
              departments={departments}
              role={effectiveRole}
              onRefresh={() => loadWorkspaceData()}
            />
          )}
        </main>
      </div>
    </div>
  );
}
// Blueprint PR #141: verified module slice
// Blueprint PR #142: verified module slice
// Blueprint PR #143: verified module slice
// Blueprint PR #144: verified module slice
// Blueprint PR #145: verified module slice
// Blueprint PR #146: verified module slice
// Blueprint PR #147: verified module slice
// Blueprint PR #148: verified module slice
