import type { Employee } from '../types/employee';

interface EmployeeTableProps {
  employees: Employee[];
  selectedId: number | null;
  onSelect: (employee: Employee) => void;
}

export function EmployeeTable({ employees, selectedId, onSelect }: EmployeeTableProps) {
  if (employees.length === 0) {
    return <div className="empty-state"><span className="empty-icon">⌕</span><h3>No employees found</h3><p>Try another search, or add a team member to get started.</p></div>;
  }

  return (
    <div className="table-scroll">
      <table>
        <thead><tr><th>Employee</th><th>Department</th><th>Email</th><th className="align-right">Annual salary</th><th><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>
          {employees.map((employee) => (
            <tr key={employee.id} className={selectedId === employee.id ? 'is-selected' : ''}>
              <td><button className="employee-name" onClick={() => onSelect(employee)}><span className="avatar">{employee.name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</span><span><strong>{employee.name}</strong><small>EMP-{String(employee.id).padStart(4, '0')}</small></span></button></td>
              <td><span className="department-pill">{employee.department}</span></td>
              <td className="muted-cell">{employee.email}</td>
              <td className="align-right salary-cell">{new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(employee.salary)}</td>
              <td><button className="row-action" aria-label={`View ${employee.name}`} onClick={() => onSelect(employee)}>→</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
