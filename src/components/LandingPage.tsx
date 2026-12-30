import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CaretDown,
  Check,
  List,
  X,
} from '@phosphor-icons/react';
import { BrandMark, Button, Modal } from './ui.tsx';

interface LandingPageProps {
  onOpenAuth: (mode: 'login' | 'register') => void;
  isAuthenticated: boolean;
  onEnterWorkspace: () => void;
}

const BENEFITS = [
  {
    index: '01',
    title: 'One connected employee record',
    summary:
      'Hire a candidate once and watch their employee profile, onboarding checklist, leave balances, and payroll draft link together without manual retyping.',
    metric: '13 modules synced via shared IDs',
  },
  {
    index: '02',
    title: 'Calm daily approvals for managers',
    summary:
      'Department managers review team leave requests, submit quarterly criteria ratings, and verify attendance exceptions from one scoped queue.',
    metric: '4 distinct role scopes enforced',
  },
  {
    index: '03',
    title: 'Structured hiring through first 30 days',
    summary:
      'Move applicants cleanly from screening and interview to offer, then convert accepted hires directly into department onboarding checklists.',
    metric: '26.5 days median mock hiring cycle',
  },
  {
    index: '04',
    title: 'Auditable reports without spreadsheets',
    summary:
      'Search, sort, filter, paginate, print clean summaries, and download safe CSV exports for employees, attendance logs, leave histories, and payroll runs.',
    metric: '4 exportable HR datasets',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Recruit and convert hires',
    detail:
      'Post open roles by department, score interview notes, and promote candidates at offer stage straight into the employee directory.',
  },
  {
    step: '02',
    title: 'Onboard and track daily operations',
    detail:
      'Assign document, equipment, and orientation tasks. Track daily check ins, remote attendance hours, and leave approvals against live balances.',
  },
  {
    step: '03',
    title: 'Grow, review, and report',
    detail:
      'Run structured review cycles, monitor mandatory training completion, prepare simulated monthly payroll sheets, and export clean department reports.',
  },
];

const MODULES_LIST = [
  { name: 'HR Dashboard', desc: 'Workforce totals, attendance trends, pending approvals, and onboarding status.' },
  { name: 'Employee Directory', desc: 'Profiles, contact details, departments, reporting lines, and joining dates.' },
  { name: 'Recruitment', desc: 'Job openings, candidate pipeline, interviews, and one click hire conversion.' },
  { name: 'Onboarding', desc: 'Checklists, document tracking, equipment handoffs, and completion status.' },
  { name: 'Attendance', desc: 'Daily check in and check out, remote mode, hours worked, and logs.' },
  { name: 'Leave Management', desc: 'Applications, balance validation, manager approvals, and history.' },
  { name: 'Departments', desc: 'Teams, budgets, reporting managers, locations, and designations.' },
  { name: 'Performance', desc: 'Review cycles, four criteria scores, overall ratings, and team goals.' },
  { name: 'Training', desc: 'Course catalog, mandatory tracking, enrollments, and progress updates.' },
  { name: 'Payroll Records', desc: 'Salary structures, allowances, deductions, and simulated pay summaries.' },
  { name: 'Document Center', desc: 'Policies, contracts, handbooks, and role restricted access controls.' },
  { name: 'Reports & Analytics', desc: 'Department summaries, CSV exports, and print friendly reporting.' },
  { name: 'Settings & Backups', desc: 'Organization defaults, user accounts, JSON snapshots, and recovery.' },
];

const FAQS = [
  {
    q: 'Who is PeopleSphere built for?',
    a: 'PeopleSphere serves HR administrators, people operations leads, department managers, and employees who want a calm single workspace for everyday workforce records instead of scattered spreadsheets.',
  },
  {
    q: 'How are permissions separated between roles?',
    a: 'Employees see their own profile, attendance check in, leave balances, assigned training, and public handbooks. Department managers add visibility and approvals for their assigned team. HR managers and administrators govern organization wide records and configuration.',
  },
  {
    q: 'Does PeopleSphere connect to a real payment processor?',
    a: 'No. The Payroll Records module calculates monthly base pay, allowances, deductions, and estimated withholding purely as simulated records for planning and portfolio demonstration. No banking or external payment transfer takes place.',
  },
  {
    q: 'Where are records stored in this environment?',
    a: 'All records live locally in structured JSON files inside the server data directory, using atomic temp file writes, write locking, and rolling backups so updates remain consistent and recoverable.',
  },
  {
    q: 'Is local JSON storage recommended for production employee data?',
    a: 'No. As documented clearly inside the workspace settings and README, local JSON persistence and local session authentication are intended for local portfolio evaluation rather than storing sensitive production personnel information.',
  },
  {
    q: 'What happens when a candidate is hired in Recruitment?',
    a: 'Promoting a candidate creates a linked employee profile with onboarding status and automatically generates a starter onboarding checklist with document, equipment, and orientation tasks.',
  },
  {
    q: 'Can leave balances update automatically after approval?',
    a: 'Yes. Submitting a request validates the requested working days against the employee balance. Once a manager or HR administrator approves the request, the balance deducts automatically.',
  },
  {
    q: 'Can I export reports or print clean summaries?',
    a: 'Yes. Workforce reports include printable layouts designed to hide navigation chrome when printed, plus one click CSV downloads for employees, attendance, leave requests, and payroll records.',
  },
];

function RevealBlock({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setVisible(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            obs.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.14 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div ref={ref} className={`reveal-section ${visible ? 'is-visible' : ''} ${className}`}>
      {children}
    </div>
  );
}

function TaglineReveal() {
  const containerRef = useRef<HTMLDivElement>(null);
  const sentence =
    'Clear employee records bring calm to every hiring decision, approval queue, and quarterly review across your team.';
  const words = sentence.split(' ');
  const [litCount, setLitCount] = useState(0);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setLitCount(words.length);
      return;
    }

    let rafId = 0;
    const update = () => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const start = vh * 0.85;
      const end = vh * 0.25;
      const progress = Math.min(1, Math.max(0, (start - rect.top) / (start - end)));
      setLitCount(Math.round(progress * words.length));
    };

    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [words.length]);

  return (
    <section
      ref={containerRef}
      className="mx-auto max-w-[1200px] px-4 py-20 md:px-8 md:py-24"
      aria-label="Core philosophy"
    >
      <div className="mx-auto max-w-[680px]">
        <p className="heading-2 leading-[1.12] text-left">
          {words.map((word, idx) => (
            <span
              key={`${word}-${idx}`}
              className={`tagline-word ${idx < litCount ? 'is-lit' : ''}`}
            >
              {word}{' '}
            </span>
          ))}
        </p>
        <p className="body-3 mt-6 text-[var(--text-secondary)]">
          People First. Work Better.
        </p>
      </div>
    </section>
  );
}

export function LandingPage({
  onOpenAuth,
  isAuthenticated,
  onEnterWorkspace,
}: LandingPageProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);

  const primaryAction = () => {
    if (isAuthenticated) {
      onEnterWorkspace();
    } else {
      onOpenAuth('login');
    }
  };

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--text-primary)]">
      {/* Floating Top Bar */}
      <div className="sticky top-0 z-40 px-4 pt-4">
        <header className="mx-auto flex max-w-[1040px] items-center justify-between gap-8 rounded-2xl border border-[var(--border-primary)] bg-[var(--surface-canvas)]/85 px-4 py-2 backdrop-blur-md">
          <a
            href="#top"
            className="flex items-center gap-2 whitespace-nowrap shrink-0 title-3 font-semibold text-[var(--text-primary)]"
          >
            <BrandMark size={26} />
            <span>PeopleSphere</span>
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-6 md:flex"
          >
            <a href="#benefits" className="body-5 text-[var(--text-secondary)] transition-colors duration-200 hover:text-[var(--text-primary)] whitespace-nowrap shrink-0">
              Benefits
            </a>
            <a href="#workflow" className="body-5 text-[var(--text-secondary)] transition-colors duration-200 hover:text-[var(--text-primary)] whitespace-nowrap shrink-0">
              Workflow
            </a>
            <a href="#modules" className="body-5 text-[var(--text-secondary)] transition-colors duration-200 hover:text-[var(--text-primary)] whitespace-nowrap shrink-0">
              Modules
            </a>
            <a href="#faq" className="body-5 text-[var(--text-secondary)] transition-colors duration-200 hover:text-[var(--text-primary)] whitespace-nowrap shrink-0">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              size="sm"
              onClick={primaryAction}
              className="hidden sm:inline-flex"
            >
              {isAuthenticated ? 'Enter workspace' : 'Open workspace'}
            </Button>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-primary)] bg-[var(--surface-primary)] text-[var(--text-primary)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] md:hidden"
            >
              {menuOpen ? <X size={20} weight="regular" /> : <List size={20} weight="regular" />}
            </button>
          </div>
        </header>
      </div>

      {/* Full-height Mobile Menu Panel */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-between bg-[var(--surface-canvas)]/95 p-6 backdrop-blur-xl md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 title-3 font-semibold text-[var(--text-primary)]">
              <BrandMark size={26} />
              <span>PeopleSphere</span>
            </span>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Close menu"
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-primary)] bg-[var(--surface-primary)]"
            >
              <X size={22} weight="regular" />
            </button>
          </div>

          <nav className="flex flex-col gap-6">
            {['Benefits', 'Workflow', 'Modules', 'FAQ'].map((label, i) => (
              <a
                key={label}
                href={`#${label.toLowerCase()}`}
                onClick={() => setMenuOpen(false)}
                className="heading-4 text-[var(--text-primary)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{ transitionDelay: `${Math.min(i * 60, 240)}ms` }}
              >
                {label}
              </a>
            ))}
          </nav>

          <div className="flex flex-col gap-3">
            <Button
              size="lg"
              className="w-full"
              onClick={() => {
                setMenuOpen(false);
                primaryAction();
              }}
            >
              {isAuthenticated ? 'Enter workspace' : 'Open workspace'}
            </Button>
          </div>
        </div>
      )}

      <main id="main-content">
        {/* Hero Section */}
        <section id="top" className="mx-auto max-w-[1200px] px-4 pt-16 pb-16 md:px-8 md:pt-24 md:pb-20">
          <div className="max-w-[680px]">
            <h1 className="heading-1 hero-heading-gradient">
              Run every stage of<br />
              workforce care in<br />
              one calm workspace
            </h1>
            <p className="body-3 mt-6 max-w-[680px] text-[var(--text-secondary)]">
              PeopleSphere connects recruitment, onboarding, attendance, leave approvals, performance reviews, training, and simulated payroll for growing teams.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Button size="lg" onClick={primaryAction}>
                <span>{isAuthenticated ? 'Enter workspace' : 'Open PeopleSphere'}</span>
                <ArrowRight size={18} weight="regular" />
              </Button>
              <a
                href="#workflow"
                className="body-5 text-[var(--text-secondary)] underline decoration-[var(--border-strong)] underline-offset-4 transition-colors hover:text-[var(--text-primary)]"
              >
                See how modules connect
              </a>
            </div>
            <p className="caption-2 mt-6 text-[var(--text-tertiary)]">
              Built for local portfolio review · Sample data included · No external database required
            </p>
          </div>

          {/* Product Preview Composition */}
          <div className="mt-16 rounded-2xl border border-[var(--border-primary)] bg-[var(--surface-primary)] p-4 md:p-6">
            <div className="grid gap-4 lg:grid-cols-12">
              <div className="rounded-xl border border-[var(--border-secondary)] bg-[var(--surface-primary-subtle)] p-5 lg:col-span-8">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="caption-4 text-[var(--text-tertiary)]">Harborline Collective · December 2026</p>
                    <h2 className="title-1 mt-1 text-[var(--text-primary)]">Workforce overview</h2>
                  </div>
                  <span className="caption-3 text-[var(--text-success)]">94.6% present today</span>
                </div>

                <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
                  {[
                    { label: 'Active staff', value: '16' },
                    { label: 'Open roles', value: '5' },
                    { label: 'Onboarding', value: '2' },
                    { label: 'Pending leave', value: '3' },
                  ].map((item) => (
                    <div key={item.label} className="border-t border-[var(--border-primary)] pt-3">
                      <p className="caption-4 text-[var(--text-tertiary)]">{item.label}</p>
                      <p className="heading-5 tabular-nums mt-1 text-[var(--text-primary)]">{item.value}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-8">
                  <p className="caption-4 text-[var(--text-tertiary)]">Department distribution</p>
                  <div className="mt-3 flex flex-col gap-3">
                    {[
                      { name: 'Engineering', count: 4, pct: 80 },
                      { name: 'People Operations', count: 3, pct: 60 },
                      { name: 'Product Design', count: 3, pct: 60 },
                      { name: 'Finance & Legal', count: 3, pct: 60 },
                      { name: 'Customer Operations', count: 3, pct: 60 },
                    ].map((dept) => (
                      <div key={dept.name} className="grid grid-cols-[150px_1fr_32px] items-center gap-3">
                        <span className="body-6 truncate text-[var(--text-secondary)]">{dept.name}</span>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--core-secondary-200)]">
                          <div
                            className="h-full rounded-full bg-[var(--core-primary-500)]"
                            style={{ width: `${dept.pct}%` }}
                          />
                        </div>
                        <span className="caption-3 tabular-nums text-right text-[var(--text-primary)]">
                          {dept.count}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-4 lg:col-span-4">
                <div className="rounded-xl border border-[var(--border-secondary)] bg-[var(--surface-forest)] p-5 text-[var(--text-inverted)]">
                  <p className="caption-4 text-[var(--core-primary-150)]">Connected workflow</p>
                  <p className="title-2 mt-2">Aisha Patel at offer stage</p>
                  <p className="body-6 mt-2 text-[var(--core-primary-100)]">
                    Convert once to create an employee profile and starter onboarding checklist automatically.
                  </p>
                </div>
                <div className="flex-1 rounded-xl border border-[var(--border-secondary)] bg-[var(--surface-primary-subtle)] p-5">
                  <p className="caption-4 text-[var(--text-tertiary)]">Queue snapshot</p>
                  <div className="mt-4 flex flex-col gap-3">
                    {[
                      { who: 'Tomas Herrera', detail: 'Annual · 3 days', state: 'Pending' },
                      { who: 'Fatima Zahra', detail: 'Sick · 2 days', state: 'Pending' },
                      { who: 'Samuel Mensah', detail: 'Personal · 1 day', state: 'Pending' },
                    ].map((row) => (
                      <div key={row.who} className="flex items-center justify-between border-t border-[var(--border-primary)] pt-3">
                        <div>
                          <p className="body-5 text-[var(--text-primary)]">{row.who}</p>
                          <p className="caption-5 text-[var(--text-tertiary)]">{row.detail}</p>
                        </div>
                        <span className="caption-3 text-[var(--text-warning)]">{row.state}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Benefits Section */}
        <section id="benefits" className="mx-auto max-w-[1200px] px-4 py-16 md:px-8 md:py-24">
          <RevealBlock>
            <div className="max-w-[680px]">
              <h2 className="heading-3 text-[var(--text-primary)]">
                Built so everyday HR work stays connected and predictable
              </h2>
              <p className="body-3 mt-4 text-[var(--text-secondary)]">
                Instead of keeping separate files for recruiting, attendance, leave balances, and payroll reviews, every module reads and updates the same underlying workforce record.
              </p>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-12">
              {BENEFITS.map((b, i) => (
                <article
                  key={b.index}
                  className={`rounded-2xl border border-[var(--border-primary)] bg-[var(--surface-primary)] p-6 ${
                    i === 0 || i === 3 ? 'md:col-span-7' : 'md:col-span-5'
                  }`}
                >
                  <p className="caption-3 tabular-nums text-[var(--text-brand)]">{b.index}</p>
                  <h3 className="heading-5 mt-3 text-[var(--text-primary)]">{b.title}</h3>
                  <p className="body-3 mt-3 text-[var(--text-secondary)]">{b.summary}</p>
                  <p className="caption-2 mt-6 border-t border-[var(--border-secondary)] pt-4 text-[var(--text-tertiary)]">
                    {b.metric}
                  </p>
                </article>
              ))}
            </div>
          </RevealBlock>
        </section>

        {/* Mandatory Tagline Reveal Section */}
        <TaglineReveal />

        {/* Workflow Section */}
        <section id="workflow" className="mx-auto max-w-[1200px] px-4 py-16 md:px-8 md:py-24">
          <RevealBlock>
            <div className="max-w-[680px]">
              <h2 className="heading-3 text-[var(--text-primary)]">
                How the employee lifecycle flows inside PeopleSphere
              </h2>
            </div>
            <div className="mt-12 grid gap-8 md:grid-cols-3">
              {WORKFLOW_STEPS.map((item) => (
                <div key={item.step} className="border-t border-[var(--border-strong)] pt-6">
                  <span className="caption-3 tabular-nums text-[var(--text-brand)]">Step {item.step}</span>
                  <h3 className="heading-6 mt-3 text-[var(--text-primary)]">{item.title}</h3>
                  <p className="body-6 mt-3 text-[var(--text-secondary)]">{item.detail}</p>
                </div>
              ))}
            </div>
          </RevealBlock>
        </section>

        {/* All 13 Modules Grid */}
        <section id="modules" className="mx-auto max-w-[1200px] px-4 py-16 md:px-8 md:py-24">
          <RevealBlock>
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div className="max-w-[680px]">
                <h2 className="heading-3 text-[var(--text-primary)]">
                  Thirteen modules designed around real HR routines
                </h2>
                <p className="body-3 mt-3 text-[var(--text-secondary)]">
                  Every navigation item connects to live records persisted locally with role based access control.
                </p>
              </div>
              <Button variant="secondary" onClick={primaryAction}>
                Explore modules
              </Button>
            </div>

            <div className="mt-12 divide-y divide-[var(--border-primary)] rounded-2xl border border-[var(--border-primary)] bg-[var(--surface-primary)]">
              {MODULES_LIST.map((mod, idx) => (
                <div
                  key={mod.name}
                  className="grid gap-2 px-6 py-4 sm:grid-cols-[48px_220px_1fr] sm:items-center sm:gap-6"
                >
                  <span className="caption-4 tabular-nums text-[var(--text-tertiary)]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <h3 className="title-3 text-[var(--text-primary)]">{mod.name}</h3>
                  <p className="body-6 text-[var(--text-secondary)]">{mod.desc}</p>
                </div>
              ))}
            </div>
          </RevealBlock>
        </section>

        {/* FAQ Section */}
        <section id="faq" className="mx-auto max-w-[1200px] px-4 py-16 md:px-8 md:py-24">
          <RevealBlock>
            <div className="grid gap-12 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <h2 className="heading-3 text-[var(--text-primary)]">
                  Frequently asked questions
                </h2>
                <p className="body-6 mt-4 text-[var(--text-secondary)]">
                  Clear answers on role access, local JSON persistence, simulated payroll, and exporting data.
                </p>
              </div>
              <div className="lg:col-span-8">
                <div className="divide-y divide-[var(--border-primary)] rounded-2xl border border-[var(--border-primary)] bg-[var(--surface-primary)]">
                  {FAQS.map((item, idx) => {
                    const isOpen = openFaq === idx;
                    return (
                      <div key={item.q}>
                        <button
                          type="button"
                          onClick={() => setOpenFaq(isOpen ? null : idx)}
                          aria-expanded={isOpen}
                          className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left transition-colors hover:bg-[var(--surface-primary-subtle)]"
                        >
                          <span className="title-3 text-[var(--text-primary)]">{item.q}</span>
                          <CaretDown
                            size={18}
                            weight="regular"
                            className={`shrink-0 text-[var(--text-secondary)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        {isOpen && (
                          <div className="px-6 pb-5">
                            <p className="body-6 text-[var(--text-secondary)]">{item.a}</p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </RevealBlock>
        </section>

        {/* Final CTA Section */}
        <section className="mx-auto max-w-[1200px] px-4 py-16 md:px-8 md:py-24">
          <div className="rounded-2xl border border-[var(--core-primary-600)] bg-[var(--surface-forest)] p-8 text-[var(--text-inverted)] md:p-12">
            <div className="max-w-[640px]">
              <h2 className="heading-2 text-[var(--text-inverted)]">
                Bring clarity to your workforce operations today
              </h2>
              <p className="body-3 mt-4 text-[var(--core-primary-100)]">
                Sign in or complete the first run administrator setup to explore all thirteen HR modules with preloaded sample records.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={primaryAction}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-[var(--surface-accent)] px-6 py-3 button-lg text-[var(--core-grayscale-800)] transition-all duration-200 hover:bg-[var(--core-accent-300)] active:scale-[0.98]"
                >
                  <span>{isAuthenticated ? 'Enter workspace' : 'Open PeopleSphere'}</span>
                  <ArrowRight size={18} weight="regular" />
                </button>
                <div className="flex items-center gap-2 caption-2 text-[var(--core-primary-100)]">
                  <Check size={16} weight="regular" />
                  <span>Local JSON storage · Instant setup</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[var(--border-primary)] bg-[var(--surface-primary-subtle)]">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 py-10 md:flex-row md:items-center md:justify-between md:px-8">
          <div className="flex items-center gap-3">
            <BrandMark size={24} />
            <span className="body-4 text-[var(--text-primary)]">PeopleSphere</span>
            <span aria-hidden="true" className="text-[var(--text-tertiary)]">·</span>
            <span className="caption-2 text-[var(--text-secondary)]">People First. Work Better.</span>
          </div>
          <div className="flex flex-wrap items-center gap-6 caption-2 text-[var(--text-secondary)]">
            <button
              type="button"
              onClick={() => setLegalModal('privacy')}
              className="hover:text-[var(--text-primary)]"
            >
              Privacy policy
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('terms')}
              className="hover:text-[var(--text-primary)]"
            >
              Terms of use
            </button>
            <span className="text-[var(--text-tertiary)]">
              Local portfolio application · Sample data only
            </span>
          </div>
        </div>
      </footer>

      <Modal
        open={legalModal !== null}
        title={legalModal === 'privacy' ? 'Privacy policy' : 'Terms of use'}
        onClose={() => setLegalModal(null)}
      >
        <div className="flex flex-col gap-4 body-6 text-[var(--text-secondary)]">
          {legalModal === 'privacy' ? (
            <>
              <p>
                PeopleSphere is a local portfolio human resource management application. All records, including accounts, attendance logs, leave requests, and simulated payroll sheets, are stored locally in JSON files inside the application workspace.
              </p>
              <p>
                No third party analytics trackers, advertising cookies, or external AI services receive data entered in this workspace. Do not store real sensitive employee personal data inside local JSON storage.
              </p>
            </>
          ) : (
            <>
              <p>
                All organization names, employee profiles, salaries, and payroll figures shipped by default are fictional sample records provided to demonstrate interconnected HR workflows.
              </p>
              <p>
                Payroll calculations are simulations only and do not initiate bank transfers, statutory filings, or live compensation disbursements.
              </p>
            </>
          )}
          <div className="pt-2">
            <Button variant="secondary" onClick={() => setLegalModal(null)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
// Blueprint PR #088: verified module slice
// Blueprint PR #089: verified module slice
// Blueprint PR #090: verified module slice
// Blueprint PR #091: verified module slice
// Blueprint PR #092: verified module slice
// Blueprint PR #093: verified module slice
// Blueprint PR #094: verified module slice
// Blueprint PR #095: verified module slice
// Blueprint PR #096: verified module slice
