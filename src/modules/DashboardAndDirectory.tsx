import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  DownloadSimple,
  MagnifyingGlass,
  Plus,
} from '@phosphor-icons/react';
import { apiRequest, csvExportUrl, formatCurrency } from '../lib/api.ts';
import type {
  DashboardSummary,
  Department,
  Employee,
  Role,
} from '../types.ts';
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Field,
  Modal,
  PageHeader,
  StatusLabel,
  SuccessBanner,
  TableSkeleton,
  inputClass,
  statusTone,
} from '../components/ui.tsx';

export type ModuleKey =
  | 'dashboard'
  | 'employees'
  | 'recruitment'
  | 'onboarding'
  | 'attendance'
  | 'leaves'
  | 'departments'
  | 'performance'
  | 'training'
  | 'payroll'
  | 'documents'
  | 'reports'
  | 'settings';

export function DashboardModule({
  data,
  loading,
  error,
  role,
  onNavigate,
  onDecideLeave,
}: {
  data: DashboardSummary | null;
  loading: boolean;
  error: string;
  role: Role;
  onNavigate: (mod: ModuleKey) => void;
  onDecideLeave: (id: string, status: 'Approved' | 'Rejected') => Promise<void>;
}) {
  if (error) return <ErrorBanner message={error} />;
  if (loading || !data) {
    return (
      <div className="flex flex-col gap-6">
        <div className="skeleton-bar h-10 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="skeleton-bar h-28 w-full rounded-2xl" />
          ))}
        </div>
        <TableSkeleton rows={5} cols={4} />
      </div>
    );
  }

  const maxHeadcount = Math.max(1, ...data.departmentBreakdown.map((d) => d.headcount));
  const maxStage = Math.max(1, ...data.recruitmentSummary.map((r) => r.count));
  const canApprove = role === 'admin' || role === 'hr_manager' || role === 'department_manager';

  const kpiCards = [
    {
      label: role === 'employee' ? 'My profile status' : 'Active employees',
      value: role === 'employee' ? 'Active' : String(data.kpis.totalEmployees),
      sub: `${data.kpis.onboardingCount} onboarding`,
      target: 'employees' as ModuleKey,
    },
    {
      label: 'Attendance rate',
      value: `${data.kpis.attendanceRate}%`,
      sub: data.kpis.latestAttendanceDate || 'Latest cycle',
      target: 'attendance' as ModuleKey,
    },
    {
      label: 'Pending leave',
      value: String(data.kpis.pendingLeaves),
      sub: 'Awaiting decision',
      target: 'leaves' as ModuleKey,
    },
    {
      label: role === 'employee' ? 'Training completion' : 'Open roles',
      value:
        role === 'employee'
          ? `${data.kpis.trainingCompletionRate}%`
          : String(data.kpis.openPositions),
      sub:
        role === 'employee'
          ? 'Assigned learning'
          : `${data.kpis.activeCandidates} active candidates`,
      target: (role === 'employee' ? 'training' : 'recruitment') as ModuleKey,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="HR Dashboard"
        description={
          role === 'employee'
            ? 'Your attendance summary, pending requests, onboarding tasks, and training progress.'
            : 'Workforce totals, attendance trends, recruitment pipeline, and pending approvals across your scope.'
        }
        actions={
          canApprove ? (
            <Button variant="secondary" size="sm" onClick={() => onNavigate('reports')}>
              View reports
            </Button>
          ) : (
            <Button size="sm" onClick={() => onNavigate('attendance')}>
              Open check in
            </Button>
          )
        }
      />

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => onNavigate(item.target)}
            className="flex flex-col items-start rounded-2xl border border-[var(--border-primary)] bg-[var(--surface-primary)] p-5 text-left transition-colors duration-200 hover:border-[var(--border-strong)] hover:bg-[var(--surface-primary-subtle)]"
          >
            <span className="caption-4 text-[var(--text-tertiary)]">{item.label}</span>
            <span className="heading-4 tabular-nums mt-2 text-[var(--text-primary)]">{item.value}</span>
            <span className="caption-5 mt-2 text-[var(--text-secondary)]">{item.sub}</span>
          </button>
        ))}
      </div>

      {/* Main Analytics Row */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="title-1 text-[var(--text-primary)]">Attendance trend</h2>
              <p className="caption-2 text-[var(--text-secondary)]">Seven most recent working dates</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="caption-3 inline-flex items-center gap-1 text-[var(--text-brand)] hover:underline"
            >
              <span>Attendance log</span>
              <ArrowRight size={14} weight="regular" />
            </button>
          </div>
          <div className="mt-6 flex h-48 items-end gap-3">
            {data.recentAttendanceTrend.map((day) => (
              <div key={day.date} className="flex flex-1 flex-col items-center gap-2">
                <span className="caption-5 tabular-nums text-[var(--text-secondary)]">
                  {day.rate}%
                </span>
                <div className="flex h-32 w-full items-end rounded-lg bg-[var(--surface-primary-subtle)] p-1">
                  <div
                    className="w-full rounded-md bg-[var(--core-primary-500)] transition-all duration-300"
                    style={{ height: `${Math.max(8, day.rate)}%` }}
                    title={`${day.date}: ${day.present} of ${day.total}`}
                  />
                </div>
                <span className="caption-5 tabular-nums text-[var(--text-tertiary)]">
                  {day.date.slice(5)}
                </span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="lg:col-span-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="title-1 text-[var(--text-primary)]">Departments</h2>
              <p className="caption-2 text-[var(--text-secondary)]">Active headcount and open roles</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('departments')}
              className="caption-3 text-[var(--text-brand)] hover:underline"
            >
              Manage
            </button>
          </div>
          <div className="mt-6 flex flex-col gap-4">
            {data.departmentBreakdown.map((dept) => (
              <div key={dept.id} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="body-5 text-[var(--text-primary)]">{dept.name}</span>
                  <span className="caption-4 tabular-nums text-[var(--text-secondary)]">
                    {dept.headcount} staff · {dept.openJobs} open
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--core-secondary-200)]">
                  <div
                    className="h-full rounded-full bg-[var(--core-primary-500)]"
                    style={{ width: `${Math.max(8, (dept.headcount / maxHeadcount) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Operational Queues */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="title-1 text-[var(--text-primary)]">Pending leave requests</h2>
              <p className="caption-2 text-[var(--text-secondary)]">Requests waiting on review</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('leaves')}
              className="caption-3 text-[var(--text-brand)] hover:underline"
            >
              View all
            </button>
          </div>

          {data.pendingLeaveItems.length === 0 ? (
            <p className="body-6 mt-6 text-[var(--text-tertiary)]">
              No pending leave requests in your queue right now.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-[var(--border-secondary)]">
              {data.pendingLeaveItems.map((req) => (
                <div
                  key={req.id}
                  className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="body-4 text-[var(--text-primary)]">{req.employeeName}</p>
                    <p className="caption-2 text-[var(--text-secondary)]">
                      {req.type} · {req.startDate} to {req.endDate} · {req.days} days
                    </p>
                  </div>
                  {canApprove ? (
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        size="sm"
                        onClick={() => onDecideLeave(req.id, 'Approved')}
                      >
                        Approve
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onDecideLeave(req.id, 'Rejected')}
                      >
                        Decline
                      </Button>
                    </div>
                  ) : (
                    <StatusLabel status="Pending" tone="warning" />
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="title-1 text-[var(--text-primary)]">
                {canApprove ? 'Recruitment pipeline' : 'My onboarding'}
              </h2>
              <p className="caption-2 text-[var(--text-secondary)]">
                {canApprove ? 'Candidate distribution by stage' : 'Active checklist progress'}
              </p>
            </div>
          </div>

          {canApprove ? (
            <div className="mt-5 flex flex-col gap-3">
              {data.recruitmentSummary.map((item) => (
                <div key={item.stage} className="grid grid-cols-[88px_1fr_28px] items-center gap-3">
                  <span className="body-6 text-[var(--text-secondary)]">{item.stage}</span>
                  <div className="h-2.5 overflow-hidden rounded-full bg-[var(--core-secondary-200)]">
                    <div
                      className="h-full rounded-full bg-[var(--core-accent-500)]"
                      style={{ width: `${Math.max(item.count ? 12 : 0, (item.count / maxStage) * 100)}%` }}
                    />
                  </div>
                  <span className="caption-3 tabular-nums text-right text-[var(--text-primary)]">
                    {item.count}
                  </span>
                </div>
              ))}
              <div className="mt-4 border-t border-[var(--border-secondary)] pt-4 flex items-center justify-between">
                <span className="caption-2 text-[var(--text-secondary)]">
                  Simulated monthly payroll net
                </span>
                <span className="body-4 tabular-nums text-[var(--text-primary)]">
                  {formatCurrency(data.kpis.monthlyPayrollNet)}
                </span>
              </div>
            </div>
          ) : (
            <div className="mt-4 flex flex-col gap-3">
              {data.upcomingOnboarding.length === 0 ? (
                <p className="body-6 text-[var(--text-tertiary)]">
                  All onboarding tasks are complete.
                </p>
              ) : (
                data.upcomingOnboarding.map((item) => (
                  <div key={item.id} className="border-t border-[var(--border-secondary)] pt-3">
                    <p className="body-4 text-[var(--text-primary)]">{item.employeeName}</p>
                    <p className="caption-4 tabular-nums text-[var(--text-secondary)]">
                      {item.completedTasks} of {item.totalTasks} tasks complete
                    </p>
                  </div>
                ))
              )}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

export function EmployeesModule({
  employees,
  departments,
  role,
  onRefresh,
}: {
  employees: Employee[];
  departments: Department[];
  role: Role;
  onRefresh: () => Promise<void>;
}) {
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortKey, setSortKey] = useState<'name' | 'joinDate' | 'department'>('name');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [selected, setSelected] = useState<Employee | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    departmentId: departments[0]?.id ?? 'DEPT-01',
    jobTitle: '',
    employmentType: 'Full time',
    status: 'Onboarding',
    location: 'Portland',
    salaryAnnual: '95000',
    joinDate: new Date().toISOString().slice(0, 10),
  });

  const canManage = role === 'admin' || role === 'hr_manager';
  const deptMap = useMemo(
    () => new Map(departments.map((d) => [d.id, d.name])),
    [departments]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees
      .filter((e) => {
        if (deptFilter !== 'all' && e.departmentId !== deptFilter) return false;
        if (statusFilter !== 'all' && e.status !== statusFilter) return false;
        if (!q) return true;
        return (
          `${e.firstName} ${e.lastName}`.toLowerCase().includes(q) ||
          e.email.toLowerCase().includes(q) ||
          e.jobTitle.toLowerCase().includes(q) ||
          e.id.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortKey === 'joinDate') return b.joinDate.localeCompare(a.joinDate);
        if (sortKey === 'department') {
          return (deptMap.get(a.departmentId) ?? '').localeCompare(deptMap.get(b.departmentId) ?? '');
        }
        return `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`);
      });
  }, [employees, search, deptFilter, statusFilter, sortKey, deptMap]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await apiRequest('/employees', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          salaryAnnual: Number(form.salaryAnnual),
        }),
      });
      setModalOpen(false);
      setSuccess(
        form.status === 'Onboarding'
          ? `Added ${form.firstName} ${form.lastName} and created an onboarding checklist.`
          : `Added ${form.firstName} ${form.lastName} to the directory.`
      );
      setForm({
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        departmentId: departments[0]?.id ?? 'DEPT-01',
        jobTitle: '',
        employmentType: 'Full time',
        status: 'Onboarding',
        location: 'Portland',
        salaryAnnual: '95000',
        joinDate: new Date().toISOString().slice(0, 10),
      });
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save employee.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusUpdate = async (emp: Employee, nextStatus: Employee['status']) => {
    setError('');
    try {
      await apiRequest(`/employees/${emp.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setSuccess(`Updated ${emp.firstName} ${emp.lastName} to ${nextStatus}.`);
      setSelected(null);
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to update employee status.');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Employee Directory"
        description="Search employee profiles, reporting lines, employment statuses, and department assignments."
        actions={
          <>
            {(canManage || role === 'department_manager') && (
              <a
                href={csvExportUrl('employees')}
                className="inline-flex min-h-[36px] items-center gap-2 rounded-lg border border-[var(--border-primary)] bg-[var(--surface-primary)] px-3 py-2 button-sm text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-secondary)]"
              >
                <DownloadSimple size={16} weight="regular" />
                <span>Export CSV</span>
              </a>
            )}
            {canManage && (
              <Button size="sm" onClick={() => setModalOpen(true)}>
                <Plus size={16} weight="regular" />
                <span>Add employee</span>
              </Button>
            )}
          </>
        }
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess('')} />}

      {/* Search & Filters */}
      <div className="grid gap-3 md:grid-cols-12">
        <div className="relative md:col-span-5">
          <MagnifyingGlass
            size={18}
            weight="regular"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)]"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, email, role, or ID"
            aria-label="Search employees"
            className={`${inputClass} pl-10`}
          />
        </div>
        <select
          value={deptFilter}
          onChange={(e) => {
            setDeptFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by department"
          className={`${inputClass} md:col-span-3`}
        >
          <option value="all">All departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by status"
          className={`${inputClass} md:col-span-2`}
        >
          <option value="all">All statuses</option>
          <option value="Active">Active</option>
          <option value="Onboarding">Onboarding</option>
          <option value="On Leave">On Leave</option>
          <option value="Offboarded">Offboarded</option>
        </select>
        <select
          value={sortKey}
          onChange={(e) => setSortKey(e.target.value as 'name' | 'joinDate' | 'department')}
          aria-label="Sort employees"
          className={`${inputClass} md:col-span-2`}
        >
          <option value="name">Sort: Name</option>
          <option value="department">Sort: Department</option>
          <option value="joinDate">Sort: Newest</option>
        </select>
      </div>

      {paged.length === 0 ? (
        <EmptyState
          title="No matching employees"
          description="Try clearing your search or selecting a different department filter."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setSearch('');
                setDeptFilter('all');
                setStatusFilter('all');
              }}
            >
              Reset filters
            </Button>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[var(--border-primary)] bg-[var(--surface-primary)]">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-primary)] bg-[var(--surface-primary-subtle)]">
                  <th className="px-4 py-3 caption-3 text-[var(--text-secondary)]">Employee</th>
                  <th className="px-4 py-3 caption-3 text-[var(--text-secondary)]">Role</th>
                  <th className="px-4 py-3 caption-3 text-[var(--text-secondary)]">Department</th>
                  <th className="px-4 py-3 caption-3 text-[var(--text-secondary)]">Joined</th>
                  <th className="px-4 py-3 caption-3 text-[var(--text-secondary)]">Status</th>
                  <th className="px-4 py-3 caption-3 text-right text-[var(--text-secondary)]">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-secondary)]">
                {paged.map((emp) => (
                  <tr
                    key={emp.id}
                    className="transition-colors hover:bg-[var(--surface-primary-subtle)]"
                  >
                    <td className="px-4 py-3">
                      <p className="body-4 text-[var(--text-primary)]">
                        {emp.firstName} {emp.lastName}
                      </p>
                      <p className="caption-5 text-[var(--text-tertiary)]">
                        {emp.id} · {emp.email}
                      </p>
                    </td>
                    <td className="px-4 py-3 body-6 text-[var(--text-primary)]">
                      {emp.jobTitle}
                    </td>
                    <td className="px-4 py-3 body-6 text-[var(--text-secondary)]">
                      {deptMap.get(emp.departmentId) ?? emp.departmentId}
                    </td>
                    <td className="px-4 py-3 caption-2 tabular-nums text-[var(--text-secondary)] whitespace-nowrap">
                      {emp.joinDate}
                    </td>
                    <td className="px-4 py-3">
                      <StatusLabel status={emp.status} tone={statusTone(emp.status)} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelected(emp)}
                        className="caption-3 text-[var(--text-brand)] hover:underline whitespace-nowrap"
                      >
                        View profile
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-[var(--border-secondary)] px-4 py-3">
            <span className="caption-2 tabular-nums text-[var(--text-tertiary)]">
              Showing {paged.length} of {filtered.length} records
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </Button>
              <span className="caption-4 tabular-nums px-2 text-[var(--text-secondary)]">
                {page} / {totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Employee Profile Modal */}
      <Modal
        open={selected !== null}
        title={selected ? `${selected.firstName} ${selected.lastName}` : ''}
        description={selected ? `${selected.jobTitle} · ${deptMap.get(selected.departmentId) ?? ''}` : ''}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <div className="flex flex-col gap-5">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="caption-4 text-[var(--text-tertiary)]">Employee ID</p>
                <p className="body-5 tabular-nums mt-0.5 text-[var(--text-primary)]">{selected.id}</p>
              </div>
              <div>
                <p className="caption-4 text-[var(--text-tertiary)]">Status</p>
                <div className="mt-0.5">
                  <StatusLabel status={selected.status} tone={statusTone(selected.status)} />
                </div>
              </div>
              <div>
                <p className="caption-4 text-[var(--text-tertiary)]">Email</p>
                <p className="body-6 mt-0.5 text-[var(--text-primary)] break-all">{selected.email}</p>
              </div>
              <div>
                <p className="caption-4 text-[var(--text-tertiary)]">Phone</p>
                <p className="body-6 tabular-nums mt-0.5 text-[var(--text-primary)]">{selected.phone || 'Not listed'}</p>
              </div>
              <div>
                <p className="caption-4 text-[var(--text-tertiary)]">Location</p>
                <p className="body-6 mt-0.5 text-[var(--text-primary)]">{selected.location}</p>
              </div>
              <div>
                <p className="caption-4 text-[var(--text-tertiary)]">Join date</p>
                <p className="body-6 tabular-nums mt-0.5 text-[var(--text-primary)]">{selected.joinDate}</p>
              </div>
              <div>
                <p className="caption-4 text-[var(--text-tertiary)]">Employment type</p>
                <p className="body-6 mt-0.5 text-[var(--text-primary)]">{selected.employmentType}</p>
              </div>
              <div>
                <p className="caption-4 text-[var(--text-tertiary)]">Annual base (simulated)</p>
                <p className="body-5 tabular-nums mt-0.5 text-[var(--text-primary)]">
                  {selected.salaryAnnual > 0 ? formatCurrency(selected.salaryAnnual) : 'Restricted'}
                </p>
              </div>
            </div>

            <div className="border-t border-[var(--border-secondary)] pt-4">
              <p className="caption-4 text-[var(--text-tertiary)]">Remaining leave balances</p>
              <p className="body-5 tabular-nums mt-1 text-[var(--text-primary)]">
                Annual: {selected.leaveBalanceAnnual} days · Sick: {selected.leaveBalanceSick} days · Personal: {selected.leaveBalancePersonal} days
              </p>
            </div>

            {selected.notes && (
              <div className="border-t border-[var(--border-secondary)] pt-4">
                <p className="caption-4 text-[var(--text-tertiary)]">Notes</p>
                <p className="body-6 mt-1 text-[var(--text-secondary)]">{selected.notes}</p>
              </div>
            )}

            {canManage && (
              <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-secondary)] pt-4">
                {selected.status !== 'Active' && (
                  <Button size="sm" onClick={() => handleStatusUpdate(selected, 'Active')}>
                    Mark Active
                  </Button>
                )}
                {selected.status !== 'On Leave' && (
                  <Button variant="secondary" size="sm" onClick={() => handleStatusUpdate(selected, 'On Leave')}>
                    Mark On Leave
                  </Button>
                )}
                {selected.status !== 'Offboarded' && (
                  <Button variant="error" size="sm" onClick={() => handleStatusUpdate(selected, 'Offboarded')}>
                    Offboard
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Add Employee Modal */}
      <Modal
        open={modalOpen}
        title="Add employee"
        description="Setting status to Onboarding automatically creates a starter checklist."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleCreate} className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="First name" htmlFor="emp-fn">
              <input id="emp-fn" required value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Last name" htmlFor="emp-ln">
              <input id="emp-ln" required value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} className={inputClass} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Work email" htmlFor="emp-email">
              <input id="emp-email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Phone" htmlFor="emp-phone">
              <input id="emp-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputClass} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Department" htmlFor="emp-dept">
              <select id="emp-dept" value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })} className={inputClass}>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Job title" htmlFor="emp-title">
              <input id="emp-title" required value={form.jobTitle} onChange={(e) => setForm({ ...form, jobTitle: e.target.value })} className={inputClass} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Status" htmlFor="emp-status">
              <select id="emp-status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className={inputClass}>
                <option value="Onboarding">Onboarding</option>
                <option value="Active">Active</option>
              </select>
            </Field>
            <Field label="Type" htmlFor="emp-type">
              <select id="emp-type" value={form.employmentType} onChange={(e) => setForm({ ...form, employmentType: e.target.value })} className={inputClass}>
                <option value="Full time">Full time</option>
                <option value="Part time">Part time</option>
                <option value="Contract">Contract</option>
              </select>
            </Field>
            <Field label="Join date" htmlFor="emp-join">
              <input id="emp-join" type="date" value={form.joinDate} onChange={(e) => setForm({ ...form, joinDate: e.target.value })} className={inputClass} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Location" htmlFor="emp-loc">
              <input id="emp-loc" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Annual salary (USD)" htmlFor="emp-sal">
              <input id="emp-sal" type="number" min="0" value={form.salaryAnnual} onChange={(e) => setForm({ ...form, salaryAnnual: e.target.value })} className={inputClass} />
            </Field>
          </div>
          <div className="mt-2 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Create employee'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function DepartmentsModule({
  departments,
  employees,
  role,
  onRefresh,
}: {
  departments: Department[];
  employees: Employee[];
  role: Role;
  onRefresh: () => Promise<void>;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [form, setForm] = useState({
    name: '',
    code: '',
    location: 'Portland',
    budget: '350000',
    managerId: '',
    designations: '',
    description: '',
  });

  const canManage = role === 'admin' || role === 'hr_manager';
  const empName = (id: string | null) => {
    const found = employees.find((e) => e.id === id);
    return found ? `${found.firstName} ${found.lastName}` : 'Unassigned';
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/departments', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          budget: Number(form.budget),
          managerId: form.managerId || null,
        }),
      });
      setModalOpen(false);
      setSuccess(`Created department ${form.name}.`);
      setForm({ name: '', code: '', location: 'Portland', budget: '350000', managerId: '', designations: '', description: '' });
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to create department.');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Departments"
        description="Organizational units, reporting managers, budgets, locations, and active designations."
        actions={
          canManage ? (
            <Button size="sm" onClick={() => setModalOpen(true)}>
              <Plus size={16} weight="regular" />
              <span>Add department</span>
            </Button>
          ) : undefined
        }
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess('')} />}

      <div className="grid gap-6 md:grid-cols-2">
        {departments.map((dept) => {
          const members = employees.filter((e) => e.departmentId === dept.id && e.status !== 'Offboarded');
          return (
            <Card key={dept.id} className="flex flex-col gap-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="caption-4 text-[var(--text-tertiary)]">{dept.code} · {dept.location}</p>
                  <h2 className="heading-6 mt-1 text-[var(--text-primary)]">{dept.name}</h2>
                </div>
                <span className="body-4 tabular-nums text-[var(--text-brand)]">
                  {members.length} staff
                </span>
              </div>
              <p className="body-6 text-[var(--text-secondary)]">{dept.description}</p>
              <div className="grid grid-cols-2 gap-4 border-t border-[var(--border-secondary)] pt-4">
                <div>
                  <p className="caption-4 text-[var(--text-tertiary)]">Department lead</p>
                  <p className="body-5 mt-0.5 text-[var(--text-primary)]">{empName(dept.managerId)}</p>
                </div>
                <div>
                  <p className="caption-4 text-[var(--text-tertiary)]">Annual budget</p>
                  <p className="body-5 tabular-nums mt-0.5 text-[var(--text-primary)]">
                    {formatCurrency(dept.budget)}
                  </p>
                </div>
              </div>
              <div className="border-t border-[var(--border-secondary)] pt-4">
                <p className="caption-4 text-[var(--text-tertiary)]">Designations</p>
                <p className="caption-2 mt-1 text-[var(--text-secondary)]">
                  {dept.designations.join(' · ') || 'No designations listed'}
                </p>
              </div>
            </Card>
          );
        })}
      </div>

      <Modal open={modalOpen} title="Add department" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreate} className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <Field label="Department name" htmlFor="dept-name">
                <input id="dept-name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} />
              </Field>
            </div>
            <Field label="Code" htmlFor="dept-code">
              <input id="dept-code" required maxLength={6} placeholder="SUP" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className={inputClass} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Location" htmlFor="dept-loc">
              <input id="dept-loc" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Annual budget (USD)" htmlFor="dept-bud">
              <input id="dept-bud" type="number" min="0" value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} className={inputClass} />
            </Field>
          </div>
          <Field label="Department lead" htmlFor="dept-mgr">
            <select id="dept-mgr" value={form.managerId} onChange={(e) => setForm({ ...form, managerId: e.target.value })} className={inputClass}>
              <option value="">Unassigned</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>{e.firstName} {e.lastName}</option>
              ))}
            </select>
          </Field>
          <Field label="Designations" htmlFor="dept-des" hint="Separate role titles with commas">
            <input id="dept-des" placeholder="Team Lead, Specialist, Coordinator" value={form.designations} onChange={(e) => setForm({ ...form, designations: e.target.value })} className={inputClass} />
          </Field>
          <Field label="Description" htmlFor="dept-desc">
            <textarea id="dept-desc" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={inputClass} />
          </Field>
          <div className="mt-2 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Create department</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
// Blueprint PR #109: verified module slice
// Blueprint PR #110: verified module slice
// Blueprint PR #111: verified module slice
// Blueprint PR #112: verified module slice
// Blueprint PR #113: verified module slice
// Blueprint PR #114: verified module slice
// Blueprint PR #115: verified module slice
// Blueprint PR #116: verified module slice
// Blueprint PR #117: verified module slice
// Blueprint PR #118: verified module slice
// Blueprint PR #119: verified module slice
// Blueprint PR #120: verified module slice
