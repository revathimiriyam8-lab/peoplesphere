import React, { useMemo, useState } from 'react';
import { CheckSquare, Plus, Square } from '@phosphor-icons/react';
import { apiRequest } from '../lib/api.ts';
import type {
  Candidate,
  CandidateStage,
  Department,
  Employee,
  JobOpening,
  OnboardingRecord,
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
  inputClass,
  statusTone,
} from '../components/ui.tsx';

export function RecruitmentModule({
  jobs,
  candidates,
  departments,
  employees,
  role,
  onRefresh,
}: {
  jobs: JobOpening[];
  candidates: Candidate[];
  departments: Department[];
  employees: Employee[];
  role: Role;
  onRefresh: () => Promise<void>;
}) {
  const [tab, setTab] = useState<'pipeline' | 'jobs'>('pipeline');
  const [stageFilter, setStageFilter] = useState('all');
  const [jobModal, setJobModal] = useState(false);
  const [candModal, setCandModal] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [jobForm, setJobForm] = useState({
    title: '',
    departmentId: departments[0]?.id ?? 'DEPT-01',
    location: 'Portland · Hybrid',
    employmentType: 'Full time',
    openings: '1',
    salaryRange: '$100,000 to $120,000',
    description: '',
  });
  const [candForm, setCandForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    jobId: jobs[0]?.id ?? '',
    source: 'Direct',
    notes: '',
  });

  const canManage = role === 'admin' || role === 'hr_manager';
  const deptMap = useMemo(() => new Map(departments.map((d) => [d.id, d.name])), [departments]);
  const jobMap = useMemo(() => new Map(jobs.map((j) => [j.id, j.title])), [jobs]);
  const stages: CandidateStage[] = ['Applied', 'Screening', 'Interview', 'Offer', 'Hired', 'Declined'];

  const visibleCandidates = candidates.filter((c) => stageFilter === 'all' || c.stage === stageFilter);

  const handleStageChange = async (candidate: Candidate, stage: CandidateStage) => {
    setError('');
    try {
      await apiRequest(`/candidates/${candidate.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ stage }),
      });
      setSuccess(`Moved ${candidate.fullName} to ${stage}.`);
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to update candidate stage.');
    }
  };

  const handleHire = async (candidate: Candidate) => {
    setError('');
    try {
      await apiRequest(`/candidates/${candidate.id}/hire`, {
        method: 'POST',
        body: JSON.stringify({ joinDate: new Date().toISOString().slice(0, 10) }),
      });
      setSuccess(`${candidate.fullName} converted into an employee profile with an onboarding checklist.`);
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to hire candidate.');
    }
  };

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/jobs', {
        method: 'POST',
        body: JSON.stringify({
          ...jobForm,
          openings: Number(jobForm.openings),
          hiringManagerId: employees[0]?.id ?? 'EMP-1001',
        }),
      });
      setJobModal(false);
      setSuccess(`Published job opening ${jobForm.title}.`);
      setJobForm({ title: '', departmentId: departments[0]?.id ?? 'DEPT-01', location: 'Portland · Hybrid', employmentType: 'Full time', openings: '1', salaryRange: '$100,000 to $120,000', description: '' });
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to create job opening.');
    }
  };

  const handleCreateCandidate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/candidates', {
        method: 'POST',
        body: JSON.stringify({ ...candForm, jobId: candForm.jobId || jobs[0]?.id }),
      });
      setCandModal(false);
      setSuccess(`Added candidate ${candForm.fullName} to the pipeline.`);
      setCandForm({ fullName: '', email: '', phone: '', jobId: jobs[0]?.id ?? '', source: 'Direct', notes: '' });
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to add candidate.');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Recruitment"
        description="Manage open positions, interview schedules, and promote offer stage candidates directly into onboarding."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => setCandModal(true)}>
              <Plus size={16} weight="regular" />
              <span>Add candidate</span>
            </Button>
            {canManage && (
              <Button size="sm" onClick={() => setJobModal(true)}>
                <Plus size={16} weight="regular" />
                <span>Post opening</span>
              </Button>
            )}
          </>
        }
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess('')} />}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex rounded-lg border border-[var(--border-primary)] bg-[var(--surface-primary-subtle)] p-1">
          <button
            type="button"
            onClick={() => setTab('pipeline')}
            className={`rounded-md px-3 py-1.5 button-sm transition-colors ${
              tab === 'pipeline'
                ? 'bg-[var(--surface-primary)] text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Candidates ({candidates.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('jobs')}
            className={`rounded-md px-3 py-1.5 button-sm transition-colors ${
              tab === 'jobs'
                ? 'bg-[var(--surface-primary)] text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Job openings ({jobs.length})
          </button>
        </div>

        {tab === 'pipeline' && (
          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            aria-label="Filter by stage"
            className={`${inputClass} w-auto min-w-[180px]`}
          >
            <option value="all">All stages</option>
            {stages.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        )}
      </div>

      {tab === 'pipeline' ? (
        visibleCandidates.length === 0 ? (
          <EmptyState
            title="No candidates in this stage"
            description="Choose another stage filter or add a new candidate profile."
          />
        ) : (
          <div className="overflow-hidden rounded-2xl border border-[var(--border-primary)] bg-[var(--surface-primary)]">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border-primary)] bg-[var(--surface-primary-subtle)]">
                    <th className="px-4 py-3 caption-3 text-[var(--text-secondary)]">Candidate</th>
                    <th className="px-4 py-3 caption-3 text-[var(--text-secondary)]">Opening</th>
                    <th className="px-4 py-3 caption-3 text-[var(--text-secondary)]">Interview</th>
                    <th className="px-4 py-3 caption-3 text-[var(--text-secondary)]">Score</th>
                    <th className="px-4 py-3 caption-3 text-[var(--text-secondary)]">Stage</th>
                    <th className="px-4 py-3 caption-3 text-right text-[var(--text-secondary)]">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-secondary)]">
                  {visibleCandidates.map((c) => (
                    <tr key={c.id} className="hover:bg-[var(--surface-primary-subtle)]">
                      <td className="px-4 py-3">
                        <p className="body-4 text-[var(--text-primary)]">{c.fullName}</p>
                        <p className="caption-5 text-[var(--text-tertiary)]">{c.source} · {c.email}</p>
                      </td>
                      <td className="px-4 py-3 body-6 text-[var(--text-primary)]">
                        {jobMap.get(c.jobId) ?? c.jobId}
                      </td>
                      <td className="px-4 py-3 caption-2 tabular-nums text-[var(--text-secondary)]">
                        {c.interviewDate || 'Unscheduled'}
                      </td>
                      <td className="px-4 py-3 caption-3 tabular-nums text-[var(--text-primary)]">
                        {c.rating > 0 ? `${c.rating.toFixed(1)} / 5` : 'Pending'}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={c.stage}
                          disabled={c.convertedEmployeeId !== null}
                          onChange={(e) => handleStageChange(c, e.target.value as CandidateStage)}
                          aria-label={`Stage for ${c.fullName}`}
                          className="rounded-lg border border-[var(--border-primary)] bg-[var(--surface-primary)] px-2 py-1 caption-3 text-[var(--text-primary)]"
                        >
                          {stages.map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {c.convertedEmployeeId ? (
                          <StatusLabel status={`Hired (${c.convertedEmployeeId})`} tone="success" />
                        ) : canManage && c.stage === 'Offer' ? (
                          <Button size="sm" onClick={() => handleHire(c)}>
                            Hire & onboard
                          </Button>
                        ) : (
                          <span className="caption-5 text-[var(--text-tertiary)]">In pipeline</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {jobs.map((job) => {
            const count = candidates.filter((c) => c.jobId === job.id).length;
            return (
              <Card key={job.id} className="flex flex-col gap-3">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="caption-4 text-[var(--text-tertiary)]">
                      {job.id} · {deptMap.get(job.departmentId) ?? job.departmentId}
                    </p>
                    <h3 className="heading-6 mt-1 text-[var(--text-primary)]">{job.title}</h3>
                  </div>
                  <StatusLabel status={job.status} tone={statusTone(job.status)} />
                </div>
                <p className="body-6 text-[var(--text-secondary)]">{job.description}</p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-secondary)] pt-3 caption-2 text-[var(--text-secondary)]">
                  <span>{job.location} · {job.employmentType}</span>
                  <span className="tabular-nums">{count} applicants · {job.openings} seat(s)</span>
                </div>
                <p className="caption-3 text-[var(--text-primary)]">{job.salaryRange}</p>
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={jobModal} title="Post job opening" onClose={() => setJobModal(false)}>
        <form onSubmit={handleCreateJob} className="flex flex-col gap-4">
          <Field label="Job title" htmlFor="job-title">
            <input id="job-title" required value={jobForm.title} onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })} className={inputClass} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Department" htmlFor="job-dept">
              <select id="job-dept" value={jobForm.departmentId} onChange={(e) => setJobForm({ ...jobForm, departmentId: e.target.value })} className={inputClass}>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </Field>
            <Field label="Location" htmlFor="job-loc">
              <input id="job-loc" value={jobForm.location} onChange={(e) => setJobForm({ ...jobForm, location: e.target.value })} className={inputClass} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Type" htmlFor="job-type">
              <select id="job-type" value={jobForm.employmentType} onChange={(e) => setJobForm({ ...jobForm, employmentType: e.target.value })} className={inputClass}>
                <option value="Full time">Full time</option>
                <option value="Part time">Part time</option>
                <option value="Contract">Contract</option>
              </select>
            </Field>
            <Field label="Openings" htmlFor="job-cnt">
              <input id="job-cnt" type="number" min="1" value={jobForm.openings} onChange={(e) => setJobForm({ ...jobForm, openings: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Salary range" htmlFor="job-sal">
              <input id="job-sal" value={jobForm.salaryRange} onChange={(e) => setJobForm({ ...jobForm, salaryRange: e.target.value })} className={inputClass} />
            </Field>
          </div>
          <Field label="Description" htmlFor="job-desc">
            <textarea id="job-desc" rows={3} value={jobForm.description} onChange={(e) => setJobForm({ ...jobForm, description: e.target.value })} className={inputClass} />
          </Field>
          <div className="mt-2 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setJobModal(false)}>Cancel</Button>
            <Button type="submit">Publish opening</Button>
          </div>
        </form>
      </Modal>

      <Modal open={candModal} title="Add candidate" onClose={() => setCandModal(false)}>
        <form onSubmit={handleCreateCandidate} className="flex flex-col gap-4">
          <Field label="Full name" htmlFor="cand-name">
            <input id="cand-name" required value={candForm.fullName} onChange={(e) => setCandForm({ ...candForm, fullName: e.target.value })} className={inputClass} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Email" htmlFor="cand-email">
              <input id="cand-email" type="email" required value={candForm.email} onChange={(e) => setCandForm({ ...candForm, email: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Phone" htmlFor="cand-phone">
              <input id="cand-phone" value={candForm.phone} onChange={(e) => setCandForm({ ...candForm, phone: e.target.value })} className={inputClass} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Job opening" htmlFor="cand-job">
              <select id="cand-job" value={candForm.jobId || jobs[0]?.id || ''} onChange={(e) => setCandForm({ ...candForm, jobId: e.target.value })} className={inputClass}>
                {jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
              </select>
            </Field>
            <Field label="Source" htmlFor="cand-src">
              <input id="cand-src" value={candForm.source} onChange={(e) => setCandForm({ ...candForm, source: e.target.value })} className={inputClass} />
            </Field>
          </div>
          <Field label="Notes" htmlFor="cand-notes">
            <textarea id="cand-notes" rows={3} value={candForm.notes} onChange={(e) => setCandForm({ ...candForm, notes: e.target.value })} className={inputClass} />
          </Field>
          <div className="mt-2 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCandModal(false)}>Cancel</Button>
            <Button type="submit">Save candidate</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function OnboardingModule({
  records,
  employees,
  role,
  onRefresh,
}: {
  records: OnboardingRecord[];
  employees: Employee[];
  role: Role;
  onRefresh: () => Promise<void>;
}) {
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [taskModalId, setTaskModalId] = useState<string | null>(null);
  const [taskForm, setTaskForm] = useState({ title: '', category: 'Orientation', owner: 'People Operations', dueDate: new Date().toISOString().slice(0, 10) });

  const canAddTasks = role === 'admin' || role === 'hr_manager' || role === 'department_manager';
  const empById = useMemo(() => new Map(employees.map((e) => [e.id, e])), [employees]);

  const toggleTask = async (recordId: string, taskId: string, nextCompleted: boolean) => {
    setError('');
    try {
      const res = await apiRequest<{ onboarding: OnboardingRecord }>(`/onboarding/${recordId}/tasks/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify({ completed: nextCompleted }),
      });
      if (res.onboarding.status === 'Completed') {
        setSuccess('All onboarding tasks completed. Employee profile moved to Active.');
      }
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to update task.');
    }
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskModalId) return;
    setError('');
    try {
      await apiRequest(`/onboarding/${taskModalId}/tasks`, {
        method: 'POST',
        body: JSON.stringify(taskForm),
      });
      setTaskModalId(null);
      setTaskForm({ title: '', category: 'Orientation', owner: 'People Operations', dueDate: new Date().toISOString().slice(0, 10) });
      setSuccess('Added task to onboarding checklist.');
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to add task.');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Onboarding"
        description="Track joining documents, access provisioning, equipment, and orientation. Completing all tasks activates the employee."
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess('')} />}

      {records.length === 0 ? (
        <EmptyState
          title="No onboarding checklists"
          description="Hire a candidate from Recruitment or add a new employee with Onboarding status to start a checklist."
        />
      ) : (
        <div className="flex flex-col gap-6">
          {records.map((rec) => {
            const emp = empById.get(rec.employeeId);
            const done = rec.tasks.filter((t) => t.completed).length;
            const pct = rec.tasks.length ? Math.round((done / rec.tasks.length) * 100) : 0;
            return (
              <Card key={rec.id}>
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="caption-4 text-[var(--text-tertiary)]">
                      {rec.id} · Start date {rec.startDate}
                    </p>
                    <h2 className="heading-6 mt-1 text-[var(--text-primary)]">
                      {emp ? `${emp.firstName} ${emp.lastName}` : rec.employeeId}
                    </h2>
                    <p className="caption-2 text-[var(--text-secondary)]">{emp?.jobTitle ?? ''}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <StatusLabel status={rec.status} tone={statusTone(rec.status)} />
                      <p className="caption-4 tabular-nums text-[var(--text-secondary)]">
                        {done} of {rec.tasks.length} complete ({pct}%)
                      </p>
                    </div>
                    {canAddTasks && (
                      <Button variant="secondary" size="sm" onClick={() => setTaskModalId(rec.id)}>
                        Add task
                      </Button>
                    )}
                  </div>
                </div>

                <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[var(--core-secondary-200)]">
                  <div className="h-full rounded-full bg-[var(--core-primary-500)] transition-all duration-300" style={{ width: `${pct}%` }} />
                </div>

                <div className="mt-4 divide-y divide-[var(--border-secondary)]">
                  {rec.tasks.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => toggleTask(rec.id, t.id, !t.completed)}
                      className="flex w-full items-start justify-between gap-4 py-3 text-left transition-colors hover:bg-[var(--surface-primary-subtle)] px-2 rounded-lg"
                    >
                      <div className="flex items-start gap-3">
                        {t.completed ? (
                          <CheckSquare size={20} weight="regular" className="mt-0.5 shrink-0 text-[var(--text-brand)]" />
                        ) : (
                          <Square size={20} weight="regular" className="mt-0.5 shrink-0 text-[var(--text-tertiary)]" />
                        )}
                        <div>
                          <p className={`body-5 ${t.completed ? 'line-through text-[var(--text-tertiary)]' : 'text-[var(--text-primary)]'}`}>
                            {t.title}
                          </p>
                          <p className="caption-5 text-[var(--text-tertiary)]">
                            {t.category} · Owner: {t.owner} · Due {t.dueDate}
                          </p>
                        </div>
                      </div>
                      <span className="caption-4 text-[var(--text-secondary)] whitespace-nowrap">
                        {t.completed ? 'Done' : 'Open'}
                      </span>
                    </button>
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={taskModalId !== null} title="Add onboarding task" onClose={() => setTaskModalId(null)}>
        <form onSubmit={handleAddTask} className="flex flex-col gap-4">
          <Field label="Task title" htmlFor="onb-title">
            <input id="onb-title" required value={taskForm.title} onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })} className={inputClass} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category" htmlFor="onb-cat">
              <select id="onb-cat" value={taskForm.category} onChange={(e) => setTaskForm({ ...taskForm, category: e.target.value })} className={inputClass}>
                <option value="Documents">Documents</option>
                <option value="Access">Access</option>
                <option value="Equipment">Equipment</option>
                <option value="Orientation">Orientation</option>
              </select>
            </Field>
            <Field label="Due date" htmlFor="onb-due">
              <input id="onb-due" type="date" value={taskForm.dueDate} onChange={(e) => setTaskForm({ ...taskForm, dueDate: e.target.value })} className={inputClass} />
            </Field>
          </div>
          <Field label="Owner" htmlFor="onb-owner">
            <input id="onb-owner" value={taskForm.owner} onChange={(e) => setTaskForm({ ...taskForm, owner: e.target.value })} className={inputClass} />
          </Field>
          <div className="mt-2 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setTaskModalId(null)}>Cancel</Button>
            <Button type="submit">Add task</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
// Blueprint PR #126: verified module slice
// Blueprint PR #127: verified module slice
// Blueprint PR #128: verified module slice
// Blueprint PR #129: verified module slice
// Blueprint PR #130: verified module slice
// Blueprint PR #131: verified module slice
// Blueprint PR #132: verified module slice
