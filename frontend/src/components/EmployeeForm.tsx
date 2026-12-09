import { useState, type FormEvent } from 'react';
import type { Employee, EmployeeInput } from '../types/employee';

interface EmployeeFormProps {
  employee?: Employee;
  onCancel: () => void;
  onSubmit: (employee: EmployeeInput) => Promise<void>;
}

export function EmployeeForm({ employee, onCancel, onSubmit }: EmployeeFormProps) {
  const [name, setName] = useState(employee?.name ?? '');
  const [email, setEmail] = useState(employee?.email ?? '');
  const [department, setDepartment] = useState(employee?.department ?? '');
  const [salary, setSalary] = useState(employee ? String(employee.salary) : '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      await onSubmit({ name: name.trim(), email: email.trim(), department: department.trim(), salary: Number(salary) });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Could not save employee.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="employee-form" onSubmit={handleSubmit}>
      <label>Full name<input autoFocus name="name" value={name} onChange={(event) => setName(event.target.value)} required minLength={2} /></label>
      <label>Email address<input name="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
      <label>Department<input name="department" value={department} onChange={(event) => setDepartment(event.target.value)} required /></label>
      <label>Annual salary<input name="salary" type="number" value={salary} onChange={(event) => setSalary(event.target.value)} required min="0" step="0.01" /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-actions">
        <button className="button button-quiet" type="button" onClick={onCancel}>Cancel</button>
        <button className="button button-primary" type="submit" disabled={saving}>{saving ? 'Saving…' : employee ? 'Save changes' : 'Add employee'}</button>
      </div>
    </form>
  );
}
