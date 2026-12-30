import React, { useMemo, useState } from 'react';
import { Clock, DownloadSimple, Plus } from '@phosphor-icons/react';
import { apiRequest, csvExportUrl } from '../lib/api.ts';
import type {
  AttendanceRecord,
  Employee,
  LeaveRequest,
  LeaveType,
  Role,
  SafeUser,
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

export function AttendanceModule({
  records,
  employees,
  user,
  role,
  onRefresh,
}: {
  records: AttendanceRecord[];
  employees: Employee[];
  user: SafeUser;
  role: Role;
  onRefresh: () => Promise<void>;
}) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [remoteMode, setRemoteMode] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 12;

  const [manualOpen, setManualOpen] = useState(false);
  const [manualForm, setManualForm] = useState({
    employeeId: employees[0]?.id ?? '',
    date: new Date().toISOString().slice(0, 10),
    checkIn: '09:00',
    checkOut: '17:30',
    status: 'Present',
    notes: '',
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const canManage = role === 'admin' || role === 'hr_manager' || role === 'department_manager';
  const empMap = useMemo(
    () => new Map(employees.map((e) => [e.id, `${e.firstName} ${e.lastName}`])),
    [employees]
  );

  const today = new Date().toISOString().slice(0, 10);
  const myToday = records.find(
    (r) => r.employeeId === user.employeeId && r.date === today
  );

  const filtered = records.filter((r) => {
    if (statusFilter !== 'all' && r.status !== statusFilter) return false;
    if (dateFilter && r.date !== dateFilter) return false;
    return true;
  });
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const avgHours = useMemo(() => {
    const worked = filtered.filter((r) => r.hoursWorked > 0);
    if (!worked.length) return '0.0';
    return (worked.reduce((s, r) => s + r.hoursWorked, 0) / worked.length).toFixed(1);
  }, [filtered]);

  const handleClock = async (action: 'in' | 'out') => {
    setError('');
    try {
      await apiRequest('/attendance/clock', {
        method: 'POST',
        body: JSON.stringify({ action, remote: remoteMode }),
      });
      setSuccess(
        action === 'in'
          ? `Checked in for ${today}${remoteMode ? ' (Remote)' : ''}.`
          : `Checked out and updated working hours for ${today}.`
      );
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to record attendance.');
    }
  };

  const handleManualAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/attendance', {
        method: 'POST',
        body: JSON.stringify({
          ...manualForm,
          employeeId: manualForm.employeeId || employees[0]?.id,
        }),
      });
      setManualOpen(false);
      setSuccess('Added attendance entry.');
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save entry.');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Attendance"
        description="Daily check in and check out tracking, remote work markers, hours worked, and exportable logs."
        actions={
          <>
            {canManage && (
              <>
                <a
                  href={csvExportUrl('attendance')}
                  className="inline-flex min-h-[36px] items-center gap-2 rounded-lg border border-[var(--border-primary)] bg-[var(--surface-primary)] px-3 py-2 button-sm text-[var(--text-primary)] hover:bg-[var(--surface-secondary)]"
                >
                  <DownloadSimple size={16} weight="regular" />
                  <span>Export CSV</span>
                </a>
                <Button size="sm" onClick={() => setManualOpen(true)}>
                  <Plus size={16} weight="regular" />
                  <span>Log entry</span>
                </Button>
              </>
            )}
          </>
        }
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess('')} />}

      {/* Live Check In / Out Card */}
      <Card className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-primary-selected)] text-[var(--text-brand)]">
            <Clock size={22} weight="regular" />
          </div>
          <div>
            <h2 className="title-2 text-[var(--text-primary)]">Today · {today}</h2>
            <p className="body-6 text-[var(--text-secondary)]">
              {myToday?.checkIn
                ? myToday.checkOut
                  ? `Checked in at ${myToday.checkIn} · Checked out at ${myToday.checkOut} · ${myToday.hoursWorked} hrs`
                  : `Checked in at ${myToday.checkIn} (${myToday.status}). Check out when your shift ends.`
                : 'No check in recorded yet for your linked employee profile today.'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {!myToday?.checkIn && (
            <label className="inline-flex items-center gap-2 caption-2 text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={remoteMode}
                onChange={(e) => setRemoteMode(e.target.checked)}
                className="h-4 w-4 accent-[#315c49]"
              />
              <span>Remote day</span>
            </label>
          )}
          {!myToday?.checkIn ? (
            <Button size="sm" onClick={() => handleClock('in')}>
              Check in
            </Button>
          ) : !myToday?.checkOut ? (
            <Button variant="secondary" size="sm" onClick={() => handleClock('out')}>
              Check out
            </Button>
          ) : (
            <StatusLabel status="Shift complete" tone="success" />
          )}
        </div>
      </Card>

      {/* Filters + Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by status"
            className={`${inputClass} w-auto min-w-[160px]`}
          >
            <option value="all">All statuses</option>
            <option value="Present">Present</option>
            <option value="Remote">Remote</option>
            <option value="Late">Late</option>
            <option value="On Leave">On Leave</option>
            <option value="Absent">Absent</option>
          </select>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => {
              setDateFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by date"
            className={`${inputClass} w-auto`}
          />
          {dateFilter && (
            <Button variant="tertiary" size="sm" onClick={() => setDateFilter('')}>
              Clear date
            </Button>
          )}
        </div>
        <p className="caption-2 tabular-nums text-[var(--text-secondary)]">
          Average shift: {avgHours} hrs · {filtered.length} records
        </p>
      </div>

      {paged.length === 0 ? (
        <EmptyState
          title="No attendance logs match"
          description="Adjust your status or date filter to inspect earlier working days."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[var(--border-primary)] bg-[var(--surface-primary)]">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-primary)] bg-[var(--surface-primary-subtle)]">
                  <th className="px-4 py-3 caption-3 text-[var(--text-secondary)]">Date</th>
                  <th className="px-4 py-3 caption-3 text-[var(--text-secondary)]">Employee</th>
                  <th className="px-4 py-3 caption-3 text-[var(--text-secondary)]">Check in</th>
                  <th className="px-4 py-3 caption-3 text-[var(--text-secondary)]">Check out</th>
                  <th className="px-4 py-3 caption-3 text-right text-[var(--text-secondary)]">Hours</th>
                  <th className="px-4 py-3 caption-3 text-[var(--text-secondary)]">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-secondary)]">
                {paged.map((row) => (
                  <tr key={row.id} className="hover:bg-[var(--surface-primary-subtle)]">
                    <td className="px-4 py-3 caption-2 tabular-nums text-[var(--text-secondary)]">{row.date}</td>
                    <td className="px-4 py-3 body-5 text-[var(--text-primary)]">{empMap.get(row.employeeId) ?? row.employeeId}</td>
                    <td className="px-4 py-3 caption-2 tabular-nums text-[var(--text-primary)]">{row.checkIn ?? '—'}</td>
                    <td className="px-4 py-3 caption-2 tabular-nums text-[var(--text-primary)]">{row.checkOut ?? '—'}</td>
                    <td className="px-4 py-3 caption-3 tabular-nums text-right text-[var(--text-primary)]">{row.hoursWorked.toFixed(1)}</td>
                    <td className="px-4 py-3">
                      <StatusLabel status={row.status} tone={statusTone(row.status)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-[var(--border-secondary)] px-4 py-3">
            <span className="caption-2 tabular-nums text-[var(--text-tertiary)]">
              Page {page} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
              <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          </div>
        </div>
      )}

      <Modal open={manualOpen} title="Log manual attendance" onClose={() => setManualOpen(false)}>
        <form onSubmit={handleManualAdd} className="flex flex-col gap-4">
          <Field label="Employee" htmlFor="att-emp">
            <select id="att-emp" value={manualForm.employeeId || employees[0]?.id || ''} onChange={(e) => setManualForm({ ...manualForm, employeeId: e.target.value })} className={inputClass}>
              {employees.map((e) => <option key={e.id} value={e.id}>{e.firstName} {e.lastName}</option>)}
            </select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Date" htmlFor="att-date">
              <input id="att-date" type="date" required value={manualForm.date} onChange={(e) => setManualForm({ ...manualForm, date: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Status" htmlFor="att-st">
              <select id="att-st" value={manualForm.status} onChange={(e) => setManualForm({ ...manualForm, status: e.target.value })} className={inputClass}>
                <option value="Present">Present</option>
                <option value="Remote">Remote</option>
                <option value="Late">Late</option>
                <option value="Absent">Absent</option>
                <option value="On Leave">On Leave</option>
              </select>
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Check in" htmlFor="att-in">
              <input id="att-in" type="time" value={manualForm.checkIn} onChange={(e) => setManualForm({ ...manualForm, checkIn: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Check out" htmlFor="att-out">
              <input id="att-out" type="time" value={manualForm.checkOut} onChange={(e) => setManualForm({ ...manualForm, checkOut: e.target.value })} className={inputClass} />
            </Field>
          </div>
          <Field label="Notes" htmlFor="att-notes">
            <input id="att-notes" value={manualForm.notes} onChange={(e) => setManualForm({ ...manualForm, notes: e.target.value })} className={inputClass} />
          </Field>
          <div className="mt-2 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setManualOpen(false)}>Cancel</Button>
            <Button type="submit">Save log</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function LeaveModule({
  leaves,
  employees,
  user,
  role,
  onRefresh,
}: {
  leaves: LeaveRequest[];
  employees: Employee[];
  user: SafeUser;
  role: Role;
  onRefresh: () => Promise<void>;
}) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [form, setForm] = useState({
    employeeId: user.employeeId ?? employees[0]?.id ?? '',
    type: 'Annual' as LeaveType,
    startDate: '2027-01-12',
    endDate: '2027-01-14',
    reason: '',
  });

  const canApprove = role === 'admin' || role === 'hr_manager' || role === 'department_manager';
  const empMap = useMemo(() => new Map(employees.map((e) => [e.id, e])), [employees]);
  const myProfile = user.employeeId ? empMap.get(user.employeeId) : undefined;

  const filtered = leaves.filter((l) => statusFilter === 'all' || l.status === statusFilter);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/leaves', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setModalOpen(false);
      setSuccess('Leave application submitted for review.');
      setForm({ ...form, reason: '' });
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to submit leave request.');
    }
  };

  const handleDecision = async (id: string, status: 'Approved' | 'Rejected') => {
    setError('');
    try {
      await apiRequest(`/leaves/${id}/decision`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          decisionNote: status === 'Approved' ? 'Approved in PeopleSphere queue.' : 'Unable to approve for requested dates.',
        }),
      });
      setSuccess(`Leave request ${status.toLowerCase()}.`);
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to update leave request.');
    }
  };

  const handleCancel = async (id: string) => {
    setError('');
    try {
      await apiRequest(`/leaves/${id}/cancel`, { method: 'PATCH' });
      setSuccess('Leave request cancelled.');
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to cancel request.');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Leave Management"
        description="Apply for time off, review live balances, and process approvals that deduct automatically."
        actions={
          <>
            {canApprove && (
              <a
                href={csvExportUrl('leaves')}
                className="inline-flex min-h-[36px] items-center gap-2 rounded-lg border border-[var(--border-primary)] bg-[var(--surface-primary)] px-3 py-2 button-sm text-[var(--text-primary)] hover:bg-[var(--surface-secondary)]"
              >
                <DownloadSimple size={16} weight="regular" />
                <span>Export CSV</span>
              </a>
            )}
            <Button size="sm" onClick={() => setModalOpen(true)}>
              <Plus size={16} weight="regular" />
              <span>Request leave</span>
            </Button>
          </>
        }
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess('')} />}

      {myProfile && (
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { label: 'Annual balance', days: myProfile.leaveBalanceAnnual },
            { label: 'Sick balance', days: myProfile.leaveBalanceSick },
            { label: 'Personal balance', days: myProfile.leaveBalancePersonal },
          ].map((b) => (
            <Card key={b.label} className="p-5">
              <p className="caption-4 text-[var(--text-tertiary)]">{b.label}</p>
              <p className="heading-4 tabular-nums mt-1 text-[var(--text-primary)]">{b.days} days</p>
            </Card>
          ))}
        </div>
      )}

      <div className="flex items-center gap-3">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter leave requests"
          className={`${inputClass} w-auto min-w-[180px]`}
        >
          <option value="all">All statuses</option>
          <option value="Pending">Pending</option>
          <option value="Approved">Approved</option>
          <option value="Rejected">Rejected</option>
          <option value="Cancelled">Cancelled</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No leave requests found"
          description="Submit a new leave request or select a different status filter."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[var(--border-primary)] bg-[var(--surface-primary)]">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-primary)] bg-[var(--surface-primary-subtle)]">
                  <th className="px-4 py-3 caption-3 text-[var(--text-secondary)]">Employee</th>
                  <th className="px-4 py-3 caption-3 text-[var(--text-secondary)]">Type</th>
                  <th className="px-4 py-3 caption-3 text-[var(--text-secondary)]">Dates</th>
                  <th className="px-4 py-3 caption-3 text-right text-[var(--text-secondary)]">Days</th>
                  <th className="px-4 py-3 caption-3 text-[var(--text-secondary)]">Status</th>
                  <th className="px-4 py-3 caption-3 text-right text-[var(--text-secondary)]">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-secondary)]">
                {filtered.map((lv) => {
                  const emp = empMap.get(lv.employeeId);
                  return (
                    <tr key={lv.id} className="hover:bg-[var(--surface-primary-subtle)]">
                      <td className="px-4 py-3">
                        <p className="body-4 text-[var(--text-primary)]">
                          {emp ? `${emp.firstName} ${emp.lastName}` : lv.employeeId}
                        </p>
                        <p className="caption-5 text-[var(--text-tertiary)] max-w-[240px] truncate">{lv.reason}</p>
                      </td>
                      <td className="px-4 py-3 body-6 text-[var(--text-primary)]">{lv.type}</td>
                      <td className="px-4 py-3 caption-2 tabular-nums text-[var(--text-secondary)] whitespace-nowrap">
                        {lv.startDate} to {lv.endDate}
                      </td>
                      <td className="px-4 py-3 caption-3 tabular-nums text-right text-[var(--text-primary)]">{lv.days}</td>
                      <td className="px-4 py-3">
                        <StatusLabel status={lv.status} tone={statusTone(lv.status)} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        {lv.status === 'Pending' ? (
                          <div className="inline-flex items-center gap-2">
                            {canApprove ? (
                              <>
                                <Button size="sm" onClick={() => handleDecision(lv.id, 'Approved')}>Approve</Button>
                                <Button variant="secondary" size="sm" onClick={() => handleDecision(lv.id, 'Rejected')}>Decline</Button>
                              </>
                            ) : (
                              <Button variant="secondary" size="sm" onClick={() => handleCancel(lv.id)}>Cancel</Button>
                            )}
                          </div>
                        ) : (
                          <span className="caption-5 tabular-nums text-[var(--text-tertiary)]">{lv.decidedAt ?? 'Recorded'}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={modalOpen} title="Submit leave request" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleApply} className="flex flex-col gap-4">
          {(role === 'admin' || role === 'hr_manager') && (
            <Field label="Employee" htmlFor="lv-emp">
              <select id="lv-emp" value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} className={inputClass}>
                {employees.map((e) => <option key={e.id} value={e.id}>{e.firstName} {e.lastName}</option>)}
              </select>
            </Field>
          )}
          <Field label="Leave type" htmlFor="lv-type">
            <select id="lv-type" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as LeaveType })} className={inputClass}>
              <option value="Annual">Annual</option>
              <option value="Sick">Sick</option>
              <option value="Personal">Personal</option>
              <option value="Parental">Parental</option>
            </select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Start date" htmlFor="lv-start">
              <input id="lv-start" type="date" required value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className={inputClass} />
            </Field>
            <Field label="End date" htmlFor="lv-end">
              <input id="lv-end" type="date" required value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} className={inputClass} />
            </Field>
          </div>
          <Field label="Reason" htmlFor="lv-reason">
            <textarea id="lv-reason" required rows={3} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} className={inputClass} />
          </Field>
          <div className="mt-2 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Submit request</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
// Blueprint PR #133: verified module slice
// Blueprint PR #134: verified module slice
// Blueprint PR #135: verified module slice
// Blueprint PR #136: verified module slice
// Blueprint PR #137: verified module slice
// Blueprint PR #138: verified module slice
// Blueprint PR #139: verified module slice
// Blueprint PR #140: verified module slice
