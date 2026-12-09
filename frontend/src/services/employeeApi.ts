import type { Employee, EmployeeInput } from '../types/employee';

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = (await response.json()) as { error?: string; message?: string };
      message = body.error ?? body.message ?? message;
    } catch {
      // Keep the status message when the server response is not JSON.
    }
    throw new Error(message);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export const employeeApi = {
  list: () => request<Employee[]>('/api/employees'),
  get: (id: number) => request<Employee>(`/api/employees/${id}`),
  create: (employee: EmployeeInput) => request<Employee>('/api/employees', {
    method: 'POST', body: JSON.stringify(employee),
  }),
  update: (id: number, employee: EmployeeInput) => request<Employee>(`/api/employees/${id}`, {
    method: 'PUT', body: JSON.stringify(employee),
  }),
  remove: (id: number) => request<void>(`/api/employees/${id}`, { method: 'DELETE' }),
};
