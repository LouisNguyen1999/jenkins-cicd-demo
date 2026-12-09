import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import EmployeeDashboard from './EmployeeDashboard';
import { employeeApi } from '../services/employeeApi';
import type { Employee } from '../types/employee';

vi.mock('../services/employeeApi', () => ({
  employeeApi: { list: vi.fn(), get: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() },
}));

const sampleEmployees: Employee[] = [
  { id: 1, name: 'Alex Morgan', email: 'alex@example.com', department: 'Engineering', salary: 95000 },
  { id: 2, name: 'Jamie Lee', email: 'jamie@example.com', department: 'People', salary: 72000 },
];

describe('EmployeeDashboard', () => {
  beforeEach(() => {
    vi.mocked(employeeApi.list).mockResolvedValue(sampleEmployees);
    vi.mocked(employeeApi.create).mockReset();
  });

  it('renders the dashboard and employee list', async () => {
    render(<EmployeeDashboard />);
    expect(await screen.findByRole('heading', { name: 'People directory' })).toBeInTheDocument();
    expect(await screen.findByText('Alex Morgan')).toBeInTheDocument();
    expect(screen.getByText('Jamie Lee')).toBeInTheDocument();
    expect(screen.getByText('Engineering')).toBeInTheDocument();
    expect(screen.getByText('$95,000')).toBeInTheDocument();
    expect(screen.getByText('Total employees').closest('article')).toHaveTextContent('2');
  });

  it('shows a loading state while the API request is pending', () => {
    vi.mocked(employeeApi.list).mockReturnValue(new Promise(() => undefined));
    render(<EmployeeDashboard />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading your team');
  });

  it('shows an API error state', async () => {
    vi.mocked(employeeApi.list).mockRejectedValue(new Error('Service unavailable'));
    render(<EmployeeDashboard />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Service unavailable');
  });

  it('filters employees by name, email, or department', async () => {
    const user = userEvent.setup();
    render(<EmployeeDashboard />);
    await screen.findByText('Alex Morgan');
    await user.type(screen.getByRole('textbox', { name: 'Search employees' }), 'people');
    expect(screen.getByText('Jamie Lee')).toBeInTheDocument();
    expect(screen.queryByText('Alex Morgan')).not.toBeInTheDocument();
  });

  it('validates required employee fields before submit', async () => {
    const user = userEvent.setup();
    render(<EmployeeDashboard />);
    await screen.findByText('Alex Morgan');
    await user.click(screen.getByRole('button', { name: /add employee/i }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Add employee' }));
    expect(screen.getByRole('textbox', { name: 'Full name' })).toBeInvalid();
    expect(employeeApi.create).not.toHaveBeenCalled();
  });

  it('creates an employee through the API and adds them to the list', async () => {
    const user = userEvent.setup();
    const created: Employee = { id: 3, name: 'Taylor Kim', email: 'taylor@example.com', department: 'Platform', salary: 88000 };
    vi.mocked(employeeApi.create).mockResolvedValue(created);
    render(<EmployeeDashboard />);
    await screen.findByText('Alex Morgan');
    await user.click(screen.getByRole('button', { name: /add employee/i }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByRole('textbox', { name: 'Full name' }), created.name);
    await user.type(within(dialog).getByRole('textbox', { name: 'Email address' }), created.email);
    await user.type(within(dialog).getByRole('textbox', { name: 'Department' }), created.department);
    await user.type(within(dialog).getByRole('spinbutton', { name: 'Annual salary' }), String(created.salary));
    fireEvent.submit(within(dialog).getByRole('button', { name: 'Add employee' }).closest('form')!);
    await waitFor(() => expect(employeeApi.create).toHaveBeenCalledWith({ name: created.name, email: created.email, department: created.department, salary: created.salary }));
    expect(await screen.findByRole('heading', { name: 'Taylor Kim' })).toBeInTheDocument();
  });
});
