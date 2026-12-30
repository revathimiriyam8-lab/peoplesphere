import React, { useMemo, useState } from 'react';
import { Plus } from '@phosphor-icons/react';
import { apiRequest } from '../lib/api.ts';
import type {
  Employee,
  PerformanceReview,
  Role,
  SafeUser,
  TrainingCourse,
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

export function PerformanceModule({
  reviews,
  employees,
  role,
  onRefresh,
}: {
  reviews: PerformanceReview[];
  employees: Employee[];
  role: Role;
  onRefresh: () => Promise<void>;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [form, setForm] = useState({
    employeeId: employees[0]?.id ?? '',
    cycle: 'Q1 2027',
    execution: '4',
    collaboration: '4',
    communication: '4',
    growth: '4',
    summary: '',
    goalTitle: '',
  });

  const canCreate = role === 'admin' || role === 'hr_manager' || role === 'department_manager';
  const empName = useMemo(() => {
    const map = new Map(employees.map((e) => [e.id, `${e.firstName} ${e.lastName}`]));
    return (id: string) => map.get(id) ?? id;
  }, [employees]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/reviews', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          employeeId: form.employeeId || employees[0]?.id,
          execution: Number(form.execution),
          collaboration: Number(form.collaboration),
          communication: Number(form.communication),
          growth: Number(form.growth),
        }),
      });
      setModalOpen(false);
      setSuccess('Performance review submitted.');
      setForm({ ...form, summary: '', goalTitle: '' });
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save review.');
    }
  };

  const handleAcknowledge = async (reviewId: string) => {
    setError('');
    try {
      await apiRequest(`/reviews/${reviewId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'Acknowledged' }),
      });
      setSuccess('Review marked as acknowledged.');
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to update review.');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Performance Management"
        description="Structured review cycles, four criteria scores, written feedback, and measurable team goals."
        actions={
          canCreate ? (
            <Button size="sm" onClick={() => setModalOpen(true)}>
              <Plus size={16} weight="regular" />
              <span>New review</span>
            </Button>
          ) : undefined
        }
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess('')} />}

      {reviews.length === 0 ? (
        <EmptyState
          title="No reviews recorded"
          description="Create a review cycle evaluation to track criteria ratings and quarterly goals."
        />
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {reviews.map((rev) => (
            <Card key={rev.id} className="flex flex-col gap-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="caption-4 text-[var(--text-tertiary)]">
                    {rev.cycle} · Reviewer: {empName(rev.reviewerId)}
                  </p>
                  <h2 className="heading-6 mt-1 text-[var(--text-primary)]">{empName(rev.employeeId)}</h2>
                </div>
                <div className="text-right">
                  <p className="heading-5 tabular-nums text-[var(--text-brand)]">{rev.overallRating.toFixed(2)}</p>
                  <StatusLabel status={rev.status} tone={statusTone(rev.status)} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 border-t border-[var(--border-secondary)] pt-4 sm:grid-cols-4">
                {[
                  { label: 'Execution', val: rev.criteria.execution },
                  { label: 'Collab', val: rev.criteria.collaboration },
                  { label: 'Comm', val: rev.criteria.communication },
                  { label: 'Growth', val: rev.criteria.growth },
                ].map((c) => (
                  <div key={c.label}>
                    <p className="caption-5 text-[var(--text-tertiary)]">{c.label}</p>
                    <p className="body-4 tabular-nums text-[var(--text-primary)]">{c.val.toFixed(1)} / 5</p>
                  </div>
                ))}
              </div>

              <p className="body-6 text-[var(--text-secondary)]">{rev.summary}</p>

              {rev.goals.length > 0 && (
                <div className="border-t border-[var(--border-secondary)] pt-4 flex flex-col gap-3">
                  <p className="caption-4 text-[var(--text-tertiary)]">Goals</p>
                  {rev.goals.map((g) => (
                    <div key={g.id} className="flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="body-6 text-[var(--text-primary)]">{g.title}</span>
                        <span className="caption-4 tabular-nums text-[var(--text-secondary)]">{g.progress}%</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-[var(--core-secondary-200)]">
                        <div className="h-full rounded-full bg-[var(--core-primary-500)]" style={{ width: `${g.progress}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {rev.status !== 'Acknowledged' && (
                <div className="flex justify-end border-t border-[var(--border-secondary)] pt-3">
                  <Button variant="secondary" size="sm" onClick={() => handleAcknowledge(rev.id)}>
                    Acknowledge review
                  </Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      <Modal open={modalOpen} title="Submit performance review" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Employee" htmlFor="rev-emp">
              <select id="rev-emp" value={form.employeeId || employees[0]?.id || ''} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} className={inputClass}>
                {employees.map((e) => <option key={e.id} value={e.id}>{e.firstName} {e.lastName}</option>)}
              </select>
            </Field>
            <Field label="Cycle" htmlFor="rev-cyc">
              <input id="rev-cyc" required value={form.cycle} onChange={(e) => setForm({ ...form, cycle: e.target.value })} className={inputClass} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Field label="Execution" htmlFor="rev-ex">
              <input id="rev-ex" type="number" min="1" max="5" step="0.1" value={form.execution} onChange={(e) => setForm({ ...form, execution: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Collab" htmlFor="rev-co">
              <input id="rev-co" type="number" min="1" max="5" step="0.1" value={form.collaboration} onChange={(e) => setForm({ ...form, collaboration: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Comm" htmlFor="rev-cm">
              <input id="rev-cm" type="number" min="1" max="5" step="0.1" value={form.communication} onChange={(e) => setForm({ ...form, communication: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Growth" htmlFor="rev-gr">
              <input id="rev-gr" type="number" min="1" max="5" step="0.1" value={form.growth} onChange={(e) => setForm({ ...form, growth: e.target.value })} className={inputClass} />
            </Field>
          </div>
          <Field label="Review summary" htmlFor="rev-sum">
            <textarea id="rev-sum" required rows={3} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} className={inputClass} />
          </Field>
          <Field label="Next cycle goal (optional)" htmlFor="rev-goal">
            <input id="rev-goal" placeholder="Standardize quarterly team handoff notes" value={form.goalTitle} onChange={(e) => setForm({ ...form, goalTitle: e.target.value })} className={inputClass} />
          </Field>
          <div className="mt-2 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Submit review</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function TrainingModule({
  courses,
  employees,
  user,
  role,
  onRefresh,
}: {
  courses: TrainingCourse[];
  employees: Employee[];
  user: SafeUser;
  role: Role;
  onRefresh: () => Promise<void>;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [form, setForm] = useState({
    title: '',
    category: 'Compliance',
    instructor: 'People Operations',
    durationHours: '2',
    delivery: 'Self Paced',
    mandatory: false,
    description: '',
  });

  const canManage = role === 'admin' || role === 'hr_manager';
  const empName = useMemo(() => {
    const map = new Map(employees.map((e) => [e.id, `${e.firstName} ${e.lastName}`]));
    return (id: string) => map.get(id) ?? id;
  }, [employees]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/training', {
        method: 'POST',
        body: JSON.stringify({ ...form, durationHours: Number(form.durationHours) }),
      });
      setModalOpen(false);
      setSuccess(`Created course ${form.title}.`);
      setForm({ title: '', category: 'Compliance', instructor: 'People Operations', durationHours: '2', delivery: 'Self Paced', mandatory: false, description: '' });
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to create course.');
    }
  };

  const handleEnrollSelf = async (courseId: string) => {
    setError('');
    try {
      await apiRequest(`/training/${courseId}/enroll`, {
        method: 'POST',
        body: JSON.stringify({ employeeId: user.employeeId }),
      });
      setSuccess('Enrolled in course.');
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to enroll.');
    }
  };

  const handleProgress = async (courseId: string, employeeId: string, progress: number) => {
    setError('');
    try {
      await apiRequest(`/training/${courseId}/progress`, {
        method: 'PATCH',
        body: JSON.stringify({ employeeId, progress }),
      });
      setSuccess(progress >= 100 ? 'Course marked complete.' : `Updated progress to ${progress}%.`);
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to update progress.');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Training Management"
        description="Assign courses, track mandatory learning completion, and record employee progress."
        actions={
          canManage ? (
            <Button size="sm" onClick={() => setModalOpen(true)}>
              <Plus size={16} weight="regular" />
              <span>Add course</span>
            </Button>
          ) : undefined
        }
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess('')} />}

      <div className="grid gap-6 md:grid-cols-2">
        {courses.map((course) => {
          const completed = course.enrollments.filter((e) => e.status === 'Completed').length;
          const myEnroll = course.enrollments.find((e) => e.employeeId === user.employeeId);
          return (
            <Card key={course.id} className="flex flex-col gap-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="caption-4 text-[var(--text-tertiary)]">
                    {course.category} · {course.delivery} · {course.durationHours} hrs
                  </p>
                  <h2 className="heading-6 mt-1 text-[var(--text-primary)]">{course.title}</h2>
                </div>
                {course.mandatory && <StatusLabel status="Mandatory" tone="warning" />}
              </div>
              <p className="body-6 text-[var(--text-secondary)]">{course.description}</p>
              <p className="caption-2 text-[var(--text-tertiary)]">
                Instructor: {course.instructor} · {completed} of {course.enrollments.length} completed
              </p>

              <div className="border-t border-[var(--border-secondary)] pt-4 flex flex-col gap-3">
                {myEnroll ? (
                  <div className="flex items-center justify-between gap-3">
                    <span className="body-5 text-[var(--text-primary)]">
                      Your progress: <span className="tabular-nums">{myEnroll.progress}%</span>
                    </span>
                    <div className="flex items-center gap-2">
                      {myEnroll.progress < 100 ? (
                        <Button size="sm" onClick={() => handleProgress(course.id, myEnroll.employeeId, 100)}>
                          Mark complete
                        </Button>
                      ) : (
                        <StatusLabel status="Completed" tone="success" />
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <span className="caption-2 text-[var(--text-tertiary)]">Not enrolled yet</span>
                    <Button variant="secondary" size="sm" onClick={() => handleEnrollSelf(course.id)}>
                      Enroll me
                    </Button>
                  </div>
                )}

                {canManage && course.enrollments.length > 0 && (
                  <div className="mt-1 divide-y divide-[var(--border-secondary)] border-t border-[var(--border-secondary)] pt-2">
                    {course.enrollments.slice(0, 4).map((en) => (
                      <div key={en.employeeId} className="flex items-center justify-between py-2 caption-2">
                        <span className="text-[var(--text-primary)]">{empName(en.employeeId)}</span>
                        <span className="tabular-nums text-[var(--text-secondary)]">
                          {en.progress}% · {en.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      <Modal open={modalOpen} title="Add training course" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreate} className="flex flex-col gap-4">
          <Field label="Course title" htmlFor="crs-title">
            <input id="crs-title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputClass} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category" htmlFor="crs-cat">
              <input id="crs-cat" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Instructor" htmlFor="crs-ins">
              <input id="crs-ins" value={form.instructor} onChange={(e) => setForm({ ...form, instructor: e.target.value })} className={inputClass} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Duration (hours)" htmlFor="crs-hrs">
              <input id="crs-hrs" type="number" min="0.5" step="0.5" value={form.durationHours} onChange={(e) => setForm({ ...form, durationHours: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Delivery format" htmlFor="crs-del">
              <select id="crs-del" value={form.delivery} onChange={(e) => setForm({ ...form, delivery: e.target.value })} className={inputClass}>
                <option value="Self Paced">Self Paced</option>
                <option value="Live Cohort">Live Cohort</option>
                <option value="Workshop">Workshop</option>
              </select>
            </Field>
          </div>
          <label className="inline-flex items-center gap-2 body-6 text-[var(--text-primary)]">
            <input type="checkbox" checked={form.mandatory} onChange={(e) => setForm({ ...form, mandatory: e.target.checked })} className="h-4 w-4 accent-[#315c49]" />
            <span>Mark as mandatory course</span>
          </label>
          <Field label="Description" htmlFor="crs-desc">
            <textarea id="crs-desc" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={inputClass} />
          </Field>
          <div className="mt-2 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Create course</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
// Blueprint PR #121: verified module slice
// Blueprint PR #122: verified module slice
// Blueprint PR #123: verified module slice
// Blueprint PR #124: verified module slice
// Blueprint PR #125: verified module slice
