export type Role = 'admin' | 'hr_manager' | 'department_manager' | 'employee';

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  role: Role;
  employeeId: string | null;
  departmentId: string | null;
  passwordHash: string;
  passwordSalt: string;
  active: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface SafeUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  employeeId: string | null;
  departmentId: string | null;
  active: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface Department {
  id: string;
  name: string;
  code: string;
  description: string;
  managerId: string | null;
  budget: number;
  location: string;
  designations: string[];
  createdAt: string;
}

export type EmploymentStatus = 'Active' | 'Onboarding' | 'On Leave' | 'Offboarded';

export interface Employee {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  departmentId: string;
  jobTitle: string;
  managerId: string | null;
  status: EmploymentStatus;
  employmentType: 'Full time' | 'Part time' | 'Contract';
  location: string;
  joinDate: string;
  salaryAnnual: number;
  leaveBalanceAnnual: number;
  leaveBalanceSick: number;
  leaveBalancePersonal: number;
  emergencyContact: string;
  notes: string;
}

export interface JobOpening {
  id: string;
  title: string;
  departmentId: string;
  location: string;
  employmentType: 'Full time' | 'Part time' | 'Contract';
  openings: number;
  salaryRange: string;
  status: 'Open' | 'Paused' | 'Closed';
  postedDate: string;
  hiringManagerId: string;
  description: string;
}

export type CandidateStage = 'Applied' | 'Screening' | 'Interview' | 'Offer' | 'Hired' | 'Declined';

export interface Candidate {
  id: string;
  jobId: string;
  fullName: string;
  email: string;
  phone: string;
  stage: CandidateStage;
  source: string;
  appliedDate: string;
  interviewDate: string | null;
  interviewerId: string | null;
  rating: number;
  notes: string;
  convertedEmployeeId: string | null;
}

export interface OnboardingTask {
  id: string;
  title: string;
  category: 'Documents' | 'Access' | 'Orientation' | 'Equipment';
  dueDate: string;
  owner: string;
  completed: boolean;
  completedAt: string | null;
}

export interface OnboardingRecord {
  id: string;
  employeeId: string;
  startDate: string;
  mentorId: string | null;
  status: 'Not Started' | 'In Progress' | 'Completed';
  tasks: OnboardingTask[];
}

export type AttendanceStatus = 'Present' | 'Late' | 'Remote' | 'Absent' | 'On Leave';

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  date: string;
  checkIn: string | null;
  checkOut: string | null;
  hoursWorked: number;
  status: AttendanceStatus;
  notes: string;
}

export type LeaveType = 'Annual' | 'Sick' | 'Personal' | 'Parental';
export type LeaveStatus = 'Pending' | 'Approved' | 'Rejected' | 'Cancelled';

export interface LeaveRequest {
  id: string;
  employeeId: string;
  type: LeaveType;
  startDate: string;
  endDate: string;
  days: number;
  reason: string;
  status: LeaveStatus;
  approverId: string | null;
  decisionNote: string;
  createdAt: string;
  decidedAt: string | null;
}

export interface ReviewGoal {
  id: string;
  title: string;
  progress: number;
  status: 'On Track' | 'At Risk' | 'Completed';
}

export interface PerformanceReview {
  id: string;
  employeeId: string;
  reviewerId: string;
  cycle: string;
  overallRating: number;
  criteria: {
    execution: number;
    collaboration: number;
    communication: number;
    growth: number;
  };
  summary: string;
  status: 'Draft' | 'Submitted' | 'Acknowledged';
  goals: ReviewGoal[];
  updatedAt: string;
}

export interface TrainingEnrollment {
  employeeId: string;
  enrolledDate: string;
  progress: number;
  status: 'Enrolled' | 'In Progress' | 'Completed';
  completedDate: string | null;
}

export interface TrainingCourse {
  id: string;
  title: string;
  category: string;
  instructor: string;
  durationHours: number;
  delivery: 'Live Cohort' | 'Self Paced' | 'Workshop';
  mandatory: boolean;
  description: string;
  enrollments: TrainingEnrollment[];
}

export interface PayrollRecord {
  id: string;
  employeeId: string;
  payPeriod: string;
  baseMonthly: number;
  allowances: number;
  deductions: number;
  taxEstimated: number;
  netPay: number;
  status: 'Draft' | 'Reviewed' | 'Paid';
  notes: string;
  generatedAt: string;
}

export interface HRDocument {
  id: string;
  title: string;
  category: 'Policy' | 'Contract' | 'Handbook' | 'Compliance' | 'Tax Form';
  employeeId: string | null;
  departmentId: string | null;
  accessLevel: 'All Employees' | 'Managers & HR' | 'HR & Admin Only';
  fileName: string;
  fileSizeKb: number;
  uploadedBy: string;
  uploadedAt: string;
  description: string;
}

export interface OrgSettings {
  organizationName: string;
  tagline: string;
  industry: string;
  primaryLocation: string;
  currency: string;
  workweekHours: number;
  annualLeaveDefault: number;
  sickLeaveDefault: number;
  personalLeaveDefault: number;
  fiscalYearStart: string;
  payrollDay: number;
  dateFormat: string;
  rolesMatrix: {
    role: Role;
    label: string;
    scope: string;
    permissions: string[];
  }[];
  updatedAt: string;
}

export interface BackupEntry {
  name: string;
  createdAt: string;
  sizeBytes: number;
}

export interface StoreCollections {
  users: UserRecord[];
  departments: Department[];
  employees: Employee[];
  jobs: JobOpening[];
  candidates: Candidate[];
  onboarding: OnboardingRecord[];
  attendance: AttendanceRecord[];
  leaves: LeaveRequest[];
  reviews: PerformanceReview[];
  courses: TrainingCourse[];
  payroll: PayrollRecord[];
  documents: HRDocument[];
  settings: OrgSettings;
}

export type CollectionName = keyof StoreCollections;
// Blueprint PR #015: verified module slice
// Blueprint PR #016: verified module slice
// Blueprint PR #017: verified module slice
// Blueprint PR #018: verified module slice
