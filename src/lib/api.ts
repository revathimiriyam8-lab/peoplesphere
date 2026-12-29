import type { Role } from '../types.ts';

let previewRoleHeader: Role | null = null;

export function setPreviewRoleHeader(role: Role | null): void {
  previewRoleHeader = role;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'PeopleSphere',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (previewRoleHeader) {
    headers['X-Preview-Role'] = previewRoleHeader;
  }

  const res = await fetch(`/api${path}`, {
    ...options,
    credentials: 'include',
    headers,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status}).`;
    try {
      const errBody = (await res.json()) as { error?: string };
      if (errBody?.error) message = errBody.error;
    } catch {
      // keep default message
    }
    throw new ApiError(message, res.status);
  }

  return (await res.json()) as T;
}

export function formatCurrency(value: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
}

export function formatRoleLabel(role: Role): string {
  if (role === 'admin') return 'Administrator';
  if (role === 'hr_manager') return 'HR Manager';
  if (role === 'department_manager') return 'Department Manager';
  return 'Employee';
}

export function csvExportUrl(dataset: 'employees' | 'attendance' | 'leaves' | 'payroll'): string {
  return `/api/exports/${dataset}`;
}
// Blueprint PR #042: verified module slice
// Blueprint PR #043: verified module slice
