import React, { useMemo, useState } from 'react';
import {
  DownloadSimple,
  Plus,
  Printer,
  Trash,
} from '@phosphor-icons/react';
import { apiRequest, csvExportUrl, formatCurrency, formatRoleLabel } from '../lib/api.ts';
import type {
  BackupEntry,
  Department,
  Employee,
  HRDocument,
  OrgSettings,
  PayrollRecord,
  ReportsSummary,
  Role,
  SafeUser,
  StorageInfo,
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
  inputClass,
  statusTone,
} from '../components/ui.tsx';

// ---------------------------------------------------------------------------
// 10. Payroll Records (Simulated Only)
// ---------------------------------------------------------------------------
export function PayrollModule({
  records,
  employees,
  role,
  onRefresh,
}: {
  records: PayrollRecord[];
  employees: Employee[];
  role: Role;
  onRefresh: () => Promise<void>;
}) {
  const [periodFilter, setPeriodFilter] = useState('all');
  const [genPeriod, setGenPeriod] = useState('January 2027');
  const [genOpen, setGenOpen] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const canManage = role === 'admin' || role === 'hr_manager';
  const empMap = useMemo(
    () => new Map(employees.map((e) => [e.id, `${e.firstName} ${e.lastName}`])),
    [employees]
  );
  const periods = useMemo(() => Array.from(new Set(records.map((r) => r.payPeriod))), [records]);
  const visible = records.filter((r) => periodFilter === 'all' || r.payPeriod === periodFilter);

  const totals = useMemo(() => ({
    gross: visible.reduce((s, r) => s + r.baseMonthly + r.allowances, 0),
    deductions: visible.reduce((s, r) => s + r.deductions + r.taxEstimated, 0),
    net: visible.reduce((s, r) => s + r.netPay, 0),
  }), [visible]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiRequest<{ generatedCount: number }>('/payroll/generate', {
        method: 'POST',
        body: JSON.stringify({ payPeriod: genPeriod }),
      });
      setGenOpen(false);
      setSuccess(`Generated ${res.generatedCount} simulated payroll records for ${genPeriod}.`);
      setPeriodFilter(genPeriod);
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to generate payroll.');
    }
  };

  const advanceStatus = async (rec: PayrollRecord, nextStatus: PayrollRecord['status']) => {
    setError('');
    try {
      await apiRequest(`/payroll/${rec.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setSuccess(`Updated ${rec.id} status to ${nextStatus}.`);
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to update payroll status.');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Payroll Records"
        description="Simulated monthly salary structures, allowances, deductions, and estimated withholding. No real payment system is connected."
        actions={
          canManage ? (
            <>
              <a
                href={csvExportUrl('payroll')}
                className="inline-flex min-h-[36px] items-center gap-2 rounded-lg border border-[var(--border-primary)] bg-[var(--surface-primary)] px-3 py-2 button-sm text-[var(--text-primary)] hover:bg-[var(--surface-secondary)]"
              >
                <DownloadSimple size={16} weight="regular" />
                <span>Export CSV</span>
              </a>
              <Button size="sm" onClick={() => setGenOpen(true)}>
                <Plus size={16} weight="regular" />
                <span>Generate period</span>
              </Button>
            </>
          ) : undefined
        }
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess('')} />}

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="caption-4 text-[var(--text-tertiary)]">Gross pay (simulated)</p>
          <p className="heading-5 tabular-nums mt-1 text-[var(--text-primary)]">{formatCurrency(totals.gross)}</p>
        </Card>
        <Card className="p-5">
          <p className="caption-4 text-[var(--text-tertiary)]">Deductions & est. tax</p>
          <p className="heading-5 tabular-nums mt-1 text-[var(--text-primary)]">{formatCurrency(totals.deductions)}</p>
        </Card>
        <Card className="p-5">
          <p className="caption-4 text-[var(--text-tertiary)]">Net summary (simulated)</p>
          <p className="heading-5 tabular-nums mt-1 text-[var(--text-brand)]">{formatCurrency(totals.net)}</p>
        </Card>
      </div>

      <div className="flex items-center justify-between gap-3">
        <select
          value={periodFilter}
          onChange={(e) => setPeriodFilter(e.target.value)}
          aria-label="Filter by pay period"
          className={`${inputClass} w-auto min-w-[200px]`}
        >
          <option value="all">All pay periods</option>
          {periods.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <span className="caption-2 text-[var(--text-tertiary)]">Simulation only · No transfers initiated</span>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title="No payroll records available"
          description="Generate a simulated pay period to calculate monthly totals from employee salary records."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[var(--border-primary)] bg-[var(--surface-primary)]">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-primary)] bg-[var(--surface-primary-subtle)]">
                  <th className="px-4 py-3 caption-3 text-[var(--text-secondary)]">Employee</th>
                  <th className="px-4 py-3 caption-3 text-[var(--text-secondary)]">Period</th>
                  <th className="px-4 py-3 caption-3 text-right text-[var(--text-secondary)]">Base</th>
                  <th className="px-4 py-3 caption-3 text-right text-[var(--text-secondary)]">Allowances</th>
                  <th className="px-4 py-3 caption-3 text-right text-[var(--text-secondary)]">Deductions</th>
                  <th className="px-4 py-3 caption-3 text-right text-[var(--text-secondary)]">Net pay</th>
                  <th className="px-4 py-3 caption-3 text-[var(--text-secondary)]">Status</th>
                  {canManage && <th className="px-4 py-3 caption-3 text-right text-[var(--text-secondary)]">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-secondary)]">
                {visible.map((rec) => (
                  <tr key={rec.id} className="hover:bg-[var(--surface-primary-subtle)]">
                    <td className="px-4 py-3 body-5 text-[var(--text-primary)]">{empMap.get(rec.employeeId) ?? rec.employeeId}</td>
                    <td className="px-4 py-3 caption-2 text-[var(--text-secondary)] whitespace-nowrap">{rec.payPeriod}</td>
                    <td className="px-4 py-3 caption-2 tabular-nums text-right text-[var(--text-primary)]">{formatCurrency(rec.baseMonthly)}</td>
                    <td className="px-4 py-3 caption-2 tabular-nums text-right text-[var(--text-primary)]">{formatCurrency(rec.allowances)}</td>
                    <td className="px-4 py-3 caption-2 tabular-nums text-right text-[var(--text-secondary)]">{formatCurrency(rec.deductions + rec.taxEstimated)}</td>
                    <td className="px-4 py-3 body-4 tabular-nums text-right text-[var(--text-primary)]">{formatCurrency(rec.netPay)}</td>
                    <td className="px-4 py-3">
                      <StatusLabel status={rec.status} tone={statusTone(rec.status)} />
                    </td>
                    {canManage && (
                      <td className="px-4 py-3 text-right">
                        {rec.status === 'Draft' ? (
                          <button type="button" onClick={() => advanceStatus(rec, 'Reviewed')} className="caption-3 text-[var(--text-brand)] hover:underline">
                            Mark reviewed
                          </button>
                        ) : rec.status === 'Reviewed' ? (
                          <button type="button" onClick={() => advanceStatus(rec, 'Paid')} className="caption-3 text-[var(--text-brand)] hover:underline">
                            Mark paid
                          </button>
                        ) : (
                          <span className="caption-5 text-[var(--text-tertiary)]">Complete</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={genOpen} title="Generate simulated payroll" onClose={() => setGenOpen(false)}>
        <form onSubmit={handleGenerate} className="flex flex-col gap-4">
          <Field label="Pay period label" htmlFor="pay-period" hint="Creates simulated draft entries for all non offboarded employees.">
            <input id="pay-period" required value={genPeriod} onChange={(e) => setGenPeriod(e.target.value)} className={inputClass} />
          </Field>
          <div className="mt-2 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setGenOpen(false)}>Cancel</Button>
            <Button type="submit">Generate drafts</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 11. Document Center
// ---------------------------------------------------------------------------
export function DocumentsModule({
  documents,
  departments,
  employees,
  role,
  onRefresh,
}: {
  documents: HRDocument[];
  departments: Department[];
  employees: Employee[];
  role: Role;
  onRefresh: () => Promise<void>;
}) {
  const [catFilter, setCatFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [form, setForm] = useState({
    title: '',
    category: 'Policy',
    accessLevel: 'All Employees',
    fileName: '',
    departmentId: '',
    description: '',
  });

  const canManage = role === 'admin' || role === 'hr_manager';
  const visible = documents.filter((d) => catFilter === 'all' || d.category === catFilter);
  const deptName = (id: string | null) => departments.find((d) => d.id === id)?.name ?? 'All departments';
  const empName = (id: string) => {
    const found = employees.find((e) => e.id === id);
    return found ? `${found.firstName} ${found.lastName}` : id;
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/documents', {
        method: 'POST',
        body: JSON.stringify({ ...form, departmentId: form.departmentId || null }),
      });
      setModalOpen(false);
      setSuccess(`Registered document ${form.title}.`);
      setForm({ title: '', category: 'Policy', accessLevel: 'All Employees', fileName: '', departmentId: '', description: '' });
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save document.');
    }
  };

  const handleDelete = async (doc: HRDocument) => {
    setError('');
    try {
      await apiRequest(`/documents/${doc.id}`, { method: 'DELETE' });
      setSuccess(`Removed ${doc.title}.`);
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to delete document.');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Document Center"
        description="Organize workplace policies, contracts, handbooks, and compliance records with role based visibility."
        actions={
          canManage ? (
            <Button size="sm" onClick={() => setModalOpen(true)}>
              <Plus size={16} weight="regular" />
              <span>Register document</span>
            </Button>
          ) : undefined
        }
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess('')} />}

      <select
        value={catFilter}
        onChange={(e) => setCatFilter(e.target.value)}
        aria-label="Filter documents by category"
        className={`${inputClass} w-auto min-w-[200px]`}
      >
        <option value="all">All categories</option>
        <option value="Policy">Policy</option>
        <option value="Handbook">Handbook</option>
        <option value="Contract">Contract</option>
        <option value="Compliance">Compliance</option>
        <option value="Tax Form">Tax Form</option>
      </select>

      <div className="divide-y divide-[var(--border-primary)] rounded-2xl border border-[var(--border-primary)] bg-[var(--surface-primary)]">
        {visible.length === 0 ? (
          <div className="p-8 text-center body-6 text-[var(--text-tertiary)]">
            No documents available in this category for your access level.
          </div>
        ) : (
          visible.map((doc) => (
            <div key={doc.id} className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="caption-4 text-[var(--text-tertiary)]">
                  {doc.category} · {doc.accessLevel} · {deptName(doc.departmentId)}
                </p>
                <h2 className="title-3 mt-0.5 text-[var(--text-primary)]">{doc.title}</h2>
                <p className="caption-2 mt-1 text-[var(--text-secondary)]">
                  {doc.fileName} · {doc.fileSizeKb} KB · Uploaded {doc.uploadedAt} by {empName(doc.uploadedBy)}
                </p>
              </div>
              {canManage && (
                <button
                  type="button"
                  onClick={() => handleDelete(doc)}
                  aria-label={`Delete ${doc.title}`}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-transparent text-[var(--text-tertiary)] hover:bg-[var(--surface-error-subtle)] hover:text-[var(--text-error)]"
                >
                  <Trash size={18} weight="regular" />
                </button>
              )}
            </div>
          ))
        )}
      </div>

      <Modal open={modalOpen} title="Register document" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleAdd} className="flex flex-col gap-4">
          <Field label="Title" htmlFor="doc-title">
            <input id="doc-title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputClass} />
          </Field>
          <Field label="File name" htmlFor="doc-file">
            <input id="doc-file" required placeholder="remote-work-policy-2027.pdf" value={form.fileName} onChange={(e) => setForm({ ...form, fileName: e.target.value })} className={inputClass} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category" htmlFor="doc-cat">
              <select id="doc-cat" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={inputClass}>
                <option value="Policy">Policy</option>
                <option value="Handbook">Handbook</option>
                <option value="Contract">Contract</option>
                <option value="Compliance">Compliance</option>
                <option value="Tax Form">Tax Form</option>
              </select>
            </Field>
            <Field label="Access level" htmlFor="doc-acc">
              <select id="doc-acc" value={form.accessLevel} onChange={(e) => setForm({ ...form, accessLevel: e.target.value })} className={inputClass}>
                <option value="All Employees">All Employees</option>
                <option value="Managers & HR">Managers & HR</option>
                <option value="HR & Admin Only">HR & Admin Only</option>
              </select>
            </Field>
          </div>
          <Field label="Department scope" htmlFor="doc-dept">
            <select id="doc-dept" value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })} className={inputClass}>
              <option value="">All departments</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </Field>
          <Field label="Description" htmlFor="doc-desc">
            <textarea id="doc-desc" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={inputClass} />
          </Field>
          <div className="mt-2 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Save document</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 12. Reports & Analytics
// ---------------------------------------------------------------------------
export function ReportsModule({
  summary,
  role,
}: {
  summary: ReportsSummary | null;
  role: Role;
}) {
  if (!summary) {
    return (
      <EmptyState
        title="Reports restricted"
        description="Department managers, HR managers, and administrators can generate workforce analytics and CSV exports."
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Reports and Analytics"
        description="Printable workforce summaries, attendance rates, leave distributions, recruitment conversion, and CSV downloads."
        actions={
          <Button variant="secondary" size="sm" onClick={() => window.print()}>
            <Printer size={16} weight="regular" />
            <span>Print report</span>
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 no-print">
        {[
          { label: 'Employees CSV', ds: 'employees' as const, show: true },
          { label: 'Attendance CSV', ds: 'attendance' as const, show: true },
          { label: 'Leave Requests CSV', ds: 'leaves' as const, show: true },
          { label: 'Payroll CSV', ds: 'payroll' as const, show: role === 'admin' || role === 'hr_manager' },
        ]
          .filter((x) => x.show)
          .map((item) => (
            <a
              key={item.ds}
              href={csvExportUrl(item.ds)}
              className="flex items-center justify-between rounded-xl border border-[var(--border-primary)] bg-[var(--surface-primary)] px-4 py-3 button-sm text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-primary-subtle)]"
            >
              <span>{item.label}</span>
              <DownloadSimple size={16} weight="regular" className="text-[var(--text-brand)]" />
            </a>
          ))}
      </div>

      <Card>
        <h2 className="title-1 text-[var(--text-primary)]">Workforce by department</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--border-primary)]">
                <th className="py-2.5 caption-3 text-[var(--text-secondary)]">Department</th>
                <th className="py-2.5 caption-3 text-right text-[var(--text-secondary)]">Headcount</th>
                <th className="py-2.5 caption-3 text-right text-[var(--text-secondary)]">Attendance</th>
                <th className="py-2.5 caption-3 text-right text-[var(--text-secondary)]">Leave reqs</th>
                <th className="py-2.5 caption-3 text-right text-[var(--text-secondary)]">Avg salary</th>
                <th className="py-2.5 caption-3 text-right text-[var(--text-secondary)]">Budget</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-secondary)]">
              {summary.workforceByDept.map((row) => (
                <tr key={row.department}>
                  <td className="py-3 body-5 text-[var(--text-primary)]">{row.department}</td>
                  <td className="py-3 caption-2 tabular-nums text-right text-[var(--text-primary)]">{row.headcount}</td>
                  <td className="py-3 caption-2 tabular-nums text-right text-[var(--text-primary)]">{row.attendanceRate}%</td>
                  <td className="py-3 caption-2 tabular-nums text-right text-[var(--text-secondary)]">{row.leaveRequests}</td>
                  <td className="py-3 caption-2 tabular-nums text-right text-[var(--text-primary)]">{formatCurrency(row.avgSalary)}</td>
                  <td className="py-3 caption-2 tabular-nums text-right text-[var(--text-secondary)]">{formatCurrency(row.budget)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="title-1 text-[var(--text-primary)]">Recruitment funnel by opening</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-primary)]">
                  <th className="py-2 caption-3 text-[var(--text-secondary)]">Opening</th>
                  <th className="py-2 caption-3 text-right text-[var(--text-secondary)]">Applicants</th>
                  <th className="py-2 caption-3 text-right text-[var(--text-secondary)]">Interviews</th>
                  <th className="py-2 caption-3 text-right text-[var(--text-secondary)]">Offers</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-secondary)]">
                {summary.recruitmentByJob.map((r) => (
                  <tr key={r.jobTitle}>
                    <td className="py-2.5 body-6 text-[var(--text-primary)]">{r.jobTitle}</td>
                    <td className="py-2.5 caption-2 tabular-nums text-right">{r.applicants}</td>
                    <td className="py-2.5 caption-2 tabular-nums text-right">{r.interviews}</td>
                    <td className="py-2.5 caption-2 tabular-nums text-right">{r.offers}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <h2 className="title-1 text-[var(--text-primary)]">Leave usage summary</h2>
          <div className="mt-4 divide-y divide-[var(--border-secondary)]">
            {summary.leaveByType.map((item) => (
              <div key={item.type} className="flex items-center justify-between py-3">
                <span className="body-5 text-[var(--text-primary)]">{item.type}</span>
                <span className="caption-2 tabular-nums text-[var(--text-secondary)]">
                  {item.count} requests · {item.days} days
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 13. Settings, Roles & Local JSON Backups
// ---------------------------------------------------------------------------
export function SettingsModule({
  settings,
  storage,
  backups,
  users,
  employees,
  departments,
  role,
  onRefresh,
}: {
  settings: OrgSettings | null;
  storage: StorageInfo | null;
  backups: BackupEntry[];
  users: SafeUser[];
  employees: Employee[];
  departments: Department[];
  role: Role;
  onRefresh: () => Promise<void>;
}) {
  const [form, setForm] = useState({
    organizationName: settings?.organizationName ?? '',
    industry: settings?.industry ?? '',
    primaryLocation: settings?.primaryLocation ?? '',
    currency: settings?.currency ?? 'USD',
    workweekHours: String(settings?.workweekHours ?? 40),
    annualLeaveDefault: String(settings?.annualLeaveDefault ?? 20),
    sickLeaveDefault: String(settings?.sickLeaveDefault ?? 10),
    personalLeaveDefault: String(settings?.personalLeaveDefault ?? 5),
  });
  const [userModal, setUserModal] = useState(false);
  const [newUser, setNewUser] = useState({
    name: '',
    email: '',
    password: '',
    role: 'hr_manager' as Role,
    departmentId: departments[0]?.id ?? 'DEPT-01',
    employeeId: '',
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const canEdit = role === 'admin' || role === 'hr_manager';
  const isAdmin = role === 'admin';

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          ...form,
          workweekHours: Number(form.workweekHours),
          annualLeaveDefault: Number(form.annualLeaveDefault),
          sickLeaveDefault: Number(form.sickLeaveDefault),
          personalLeaveDefault: Number(form.personalLeaveDefault),
        }),
      });
      setSuccess('Organization settings updated.');
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    }
  };

  const handleBackup = async () => {
    setError('');
    try {
      await apiRequest('/backups', { method: 'POST' });
      setSuccess('Created atomic JSON backup snapshot.');
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Backup failed.');
    }
  };

  const handleRestore = async (fileName: string) => {
    setError('');
    try {
      await apiRequest('/backups/restore', {
        method: 'POST',
        body: JSON.stringify({ fileName }),
      });
      setSuccess(`Restored records from ${fileName}.`);
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Restore failed.');
    }
  };

  const handleResetDemo = async () => {
    setError('');
    try {
      await apiRequest('/backups/reset-demo', { method: 'POST' });
      setSuccess('Sample records restored. Existing login accounts were preserved.');
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to reset sample data.');
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/auth/users', {
        method: 'POST',
        body: JSON.stringify({
          ...newUser,
          employeeId: newUser.employeeId || null,
        }),
      });
      setUserModal(false);
      setSuccess(`Created account for ${newUser.name}.`);
      setNewUser({ name: '', email: '', password: '', role: 'hr_manager', departmentId: departments[0]?.id ?? 'DEPT-01', employeeId: '' });
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to create account.');
    }
  };

  const handleRoleChange = async (userId: string, nextRole: Role) => {
    setError('');
    try {
      await apiRequest(`/auth/users/${userId}`, {
        method: 'PATCH',
        body: JSON.stringify({ role: nextRole }),
      });
      setSuccess('Updated user role permissions.');
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to update role.');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Settings and Storage"
        description="Configure organization defaults, manage role permissions, and inspect local JSON persistence backups."
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess('')} />}

      <Card>
        <p className="body-5 text-[var(--text-warning)]">
          Security notice: This local portfolio application stores records in JSON files and uses local session authentication. Do not use it to store sensitive production employee data.
        </p>
      </Card>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <h2 className="title-1 text-[var(--text-primary)]">Organization profile</h2>
          <form onSubmit={saveSettings} className="mt-5 flex flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Organization name" htmlFor="set-name">
                <input id="set-name" disabled={!canEdit} value={form.organizationName} onChange={(e) => setForm({ ...form, organizationName: e.target.value })} className={inputClass} />
              </Field>
              <Field label="Industry" htmlFor="set-ind">
                <input id="set-ind" disabled={!canEdit} value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} className={inputClass} />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Location" htmlFor="set-loc">
                <input id="set-loc" disabled={!canEdit} value={form.primaryLocation} onChange={(e) => setForm({ ...form, primaryLocation: e.target.value })} className={inputClass} />
              </Field>
              <Field label="Currency" htmlFor="set-cur">
                <input id="set-cur" disabled={!canEdit} maxLength={4} value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} className={inputClass} />
              </Field>
              <Field label="Workweek hours" htmlFor="set-hrs">
                <input id="set-hrs" disabled={!canEdit} type="number" value={form.workweekHours} onChange={(e) => setForm({ ...form, workweekHours: e.target.value })} className={inputClass} />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Annual leave default" htmlFor="set-ann">
                <input id="set-ann" disabled={!canEdit} type="number" value={form.annualLeaveDefault} onChange={(e) => setForm({ ...form, annualLeaveDefault: e.target.value })} className={inputClass} />
              </Field>
              <Field label="Sick leave default" htmlFor="set-sick">
                <input id="set-sick" disabled={!canEdit} type="number" value={form.sickLeaveDefault} onChange={(e) => setForm({ ...form, sickLeaveDefault: e.target.value })} className={inputClass} />
              </Field>
              <Field label="Personal default" htmlFor="set-per">
                <input id="set-per" disabled={!canEdit} type="number" value={form.personalLeaveDefault} onChange={(e) => setForm({ ...form, personalLeaveDefault: e.target.value })} className={inputClass} />
              </Field>
            </div>
            {canEdit && (
              <div className="pt-2">
                <Button type="submit" size="sm">Save preferences</Button>
              </div>
            )}
          </form>
        </Card>

        <Card className="lg:col-span-5">
          <h2 className="title-1 text-[var(--text-primary)]">Roles matrix</h2>
          <div className="mt-4 divide-y divide-[var(--border-secondary)]">
            {(settings?.rolesMatrix ?? []).map((rm) => (
              <div key={rm.role} className="py-3">
                <div className="flex items-center justify-between">
                  <span className="body-4 text-[var(--text-primary)]">{rm.label}</span>
                  <span className="caption-5 text-[var(--text-tertiary)]">{rm.scope}</span>
                </div>
                <p className="caption-2 mt-1 text-[var(--text-secondary)]">
                  {rm.permissions.join(' · ')}
                </p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {isAdmin && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="title-1 text-[var(--text-primary)]">User accounts</h2>
              <p className="caption-2 text-[var(--text-secondary)]">Assign Administrator, HR Manager, Department Manager, or Employee access.</p>
            </div>
            <Button size="sm" onClick={() => setUserModal(true)}>
              <Plus size={16} weight="regular" />
              <span>Add user</span>
            </Button>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-primary)]">
                  <th className="py-2 caption-3 text-[var(--text-secondary)]">User</th>
                  <th className="py-2 caption-3 text-[var(--text-secondary)]">Email</th>
                  <th className="py-2 caption-3 text-[var(--text-secondary)]">Role</th>
                  <th className="py-2 caption-3 text-[var(--text-secondary)]">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-secondary)]">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 body-5 text-[var(--text-primary)]">{u.name}</td>
                    <td className="py-3 caption-2 text-[var(--text-secondary)]">{u.email}</td>
                    <td className="py-3">
                      <select
                        value={u.role}
                        onChange={(e) => handleRoleChange(u.id, e.target.value as Role)}
                        aria-label={`Role for ${u.name}`}
                        className="rounded-lg border border-[var(--border-primary)] bg-[var(--surface-primary)] px-2 py-1 caption-3"
                      >
                        {(['admin', 'hr_manager', 'department_manager', 'employee'] as Role[]).map((r) => (
                          <option key={r} value={r}>{formatRoleLabel(r)}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3">
                      <StatusLabel status={u.active ? 'Active' : 'Disabled'} tone={u.active ? 'success' : 'error'} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {storage && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-6">
            <h2 className="title-1 text-[var(--text-primary)]">JSON storage files</h2>
            <p className="caption-2 text-[var(--text-secondary)]">Atomic writes in {storage.dataDir}</p>
            <div className="mt-4 divide-y divide-[var(--border-secondary)]">
              {storage.collections.map((c) => (
                <div key={c.name} className="flex items-center justify-between py-2 caption-2">
                  <span className="text-[var(--text-primary)]">{c.name}</span>
                  <span className="tabular-nums text-[var(--text-tertiary)]">{c.count} items · {c.sizeBytes} B</span>
                </div>
              ))}
            </div>
          </Card>

          <Card className="lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="title-1 text-[var(--text-primary)]">Backups and recovery</h2>
                <p className="caption-2 text-[var(--text-secondary)]">Snapshot and restore local JSON data</p>
              </div>
              {isAdmin && (
                <div className="flex items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={handleResetDemo}>Reset sample</Button>
                  <Button size="sm" onClick={handleBackup}>Create backup</Button>
                </div>
              )}
            </div>
            <div className="mt-4 divide-y divide-[var(--border-secondary)]">
              {backups.length === 0 ? (
                <p className="py-4 caption-2 text-[var(--text-tertiary)]">No manual backups created yet.</p>
              ) : (
                backups.slice(0, 8).map((b) => (
                  <div key={b.name} className="flex items-center justify-between gap-2 py-2.5">
                    <div>
                      <p className="caption-3 text-[var(--text-primary)] break-all">{b.name}</p>
                      <p className="caption-5 tabular-nums text-[var(--text-tertiary)]">{(b.sizeBytes / 1024).toFixed(1)} KB</p>
                    </div>
                    {isAdmin && (
                      <button type="button" onClick={() => handleRestore(b.name)} className="caption-3 text-[var(--text-brand)] hover:underline whitespace-nowrap">
                        Restore
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      )}

      <Modal open={userModal} title="Create user account" onClose={() => setUserModal(false)}>
        <form onSubmit={handleCreateUser} className="flex flex-col gap-4">
          <Field label="Full name" htmlFor="nu-name">
            <input id="nu-name" required value={newUser.name} onChange={(e) => setNewUser({ ...newUser, name: e.target.value })} className={inputClass} />
          </Field>
          <Field label="Email" htmlFor="nu-email">
            <input id="nu-email" type="email" required value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} className={inputClass} />
          </Field>
          <Field label="Temporary password" htmlFor="nu-pw">
            <input id="nu-pw" type="password" minLength={8} required value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} className={inputClass} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Role" htmlFor="nu-role">
              <select id="nu-role" value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value as Role })} className={inputClass}>
                <option value="admin">Administrator</option>
                <option value="hr_manager">HR Manager</option>
                <option value="department_manager">Department Manager</option>
                <option value="employee">Employee</option>
              </select>
            </Field>
            <Field label="Department" htmlFor="nu-dept">
              <select id="nu-dept" value={newUser.departmentId} onChange={(e) => setNewUser({ ...newUser, departmentId: e.target.value })} className={inputClass}>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Link employee profile (optional)" htmlFor="nu-emp">
            <select id="nu-emp" value={newUser.employeeId} onChange={(e) => setNewUser({ ...newUser, employeeId: e.target.value })} className={inputClass}>
              <option value="">None</option>
              {employees.map((e) => <option key={e.id} value={e.id}>{e.firstName} {e.lastName} ({e.id})</option>)}
            </select>
          </Field>
          <div className="mt-2 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setUserModal(false)}>Cancel</Button>
            <Button type="submit">Create user</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
// Blueprint PR #097: verified module slice
// Blueprint PR #098: verified module slice
// Blueprint PR #099: verified module slice
// Blueprint PR #100: verified module slice
// Blueprint PR #101: verified module slice
// Blueprint PR #102: verified module slice
// Blueprint PR #103: verified module slice
// Blueprint PR #104: verified module slice
// Blueprint PR #105: verified module slice
// Blueprint PR #106: verified module slice
// Blueprint PR #107: verified module slice
// Blueprint PR #108: verified module slice
