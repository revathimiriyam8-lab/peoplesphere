export type {
  Role,
  SafeUser,
  Department,
  EmploymentStatus,
  Employee,
  JobOpening,
  CandidateStage,
  Candidate,
  OnboardingTask,
  OnboardingRecord,
  AttendanceStatus,
  AttendanceRecord,
  LeaveType,
  LeaveStatus,
  LeaveRequest,
  ReviewGoal,
  PerformanceReview,
  TrainingEnrollment,
  TrainingCourse,
  PayrollRecord,
  HRDocument,
  OrgSettings,
  BackupEntry,
} from '../server/types.ts';

export interface DashboardSummary {
  role: string;
  kpis: {
    totalEmployees: number;
    onboardingCount: number;
    openPositions: number;
    activeCandidates: number;
    attendanceRate: number;
    latestAttendanceDate: string;
    pendingLeaves: number;
    avgReviewRating: number;
    trainingCompletionRate: number;
    monthlyPayrollNet: number;
  };
  departmentBreakdown: {
    id: string;
    name: string;
    code: string;
    headcount: number;
    budget: number;
    openJobs: number;
  }[];
  recruitmentSummary: { stage: string; count: number }[];
  recentAttendanceTrend: { date: string; present: number; total: number; rate: number }[];
  pendingLeaveItems: {
    id: string;
    employeeId: string;
    employeeName: string;
    departmentName: string;
    type: string;
    startDate: string;
    endDate: string;
    days: number;
    reason: string;
    status: string;
  }[];
  upcomingOnboarding: {
    id: string;
    employeeId: string;
    employeeName: string;
    jobTitle: string;
    startDate: string;
    completedTasks: number;
    totalTasks: number;
    status: string;
  }[];
}

export interface ReportsSummary {
  workforceByDept: {
    department: string;
    headcount: number;
    attendanceRate: number;
    avgSalary: number;
    budget: number;
    leaveRequests: number;
  }[];
  leaveByType: { type: string; count: number; days: number }[];
  recruitmentByJob: {
    jobTitle: string;
    status: string;
    applicants: number;
    interviews: number;
    offers: number;
  }[];
  payrollPeriods: {
    period: string;
    employees: number;
    grossTotal: number;
    netTotal: number;
  }[];
}

export interface StorageInfo {
  dataDir: string;
  collections: { name: string; count: number; sizeBytes: number }[];
}
// Blueprint PR #025: verified module slice
// Blueprint PR #026: verified module slice
