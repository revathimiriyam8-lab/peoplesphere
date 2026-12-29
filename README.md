# PeopleSphere — Human Resource Management Platform

**People First. Work Better.**

PeopleSphere is a full-stack employee and workforce management platform with 13 interconnected modules, role-based access control, local JSON persistence with atomic writes and backups, CSV exports, and printable reports.

## Modules

1. **HR Dashboard** — Role-scoped totals, attendance trend, department breakdown, recruitment pipeline, and pending leave approvals.
2. **Employee Directory** — Search, sorting, filtering, pagination, employee profiles, and automatic onboarding creation.
3. **Recruitment** — Job openings, candidate pipeline stages, interview schedules, and one-click candidate-to-employee hire conversion.
4. **Onboarding** — New hire checklists that automatically move employees to `Active` once all tasks complete.
5. **Attendance** — Daily check-in/check-out, remote work marker, hours calculation, and manual entry logs.
6. **Leave Management** — Balance-validated applications, manager approvals, rejections, cancellations, and automatic balance deductions.
7. **Departments** — Organizational units, budgets, locations, reporting leads, and designations.
8. **Performance Management** — Quarterly review cycles, four-criteria scoring, summaries, and goals.
9. **Training Management** — Course catalog, mandatory tracking, self-enrollment, and completion progress.
10. **Payroll Records (Simulated)** — Salary structure breakdown, allowances, deductions, estimated withholding, and Draft -> Reviewed -> Paid workflow. No real payment system is connected.
11. **Document Center** — Categorized HR records with role-scoped visibility (`All Employees`, `Managers & HR`, `HR & Admin Only`).
12. **Reports & Analytics** — Printable summaries and formula-safe CSV exports for employees, attendance, leave requests, and payroll.
13. **Settings & Backups** — Organization defaults, role matrix, user account administration, JSON file overview, snapshot backups, restore, and sample data reset.

## Runtime Note

In this AI Studio environment, PeopleSphere runs directly on the managed Node.js/Express + Vite/React runtime (port `3000`) with modular Express route modules mirroring Blueprint separation (`server/routes/authRoutes.ts` and `server/routes/hrRoutes.ts`) and atomic local JSON persistence (`data/*.json` with rolling backups in `data/backups/`).

```bash
npm run dev
```

## Security Notice

This is a **local portfolio application**. All seeded organizations, employees, and payroll records are fictional sample data. Local JSON file storage and local session authentication are **not production-grade** for storing sensitive real-world employee personal information.

<!-- PeopleSphere Blueprint: Core documentation & module overview -->
<!-- PeopleSphere Blueprint: Runtime & security notes -->
