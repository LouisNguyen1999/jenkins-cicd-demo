import type { Employee } from '../types/employee';

interface EmployeeDetailsProps {
  employee: Employee;
  onEdit: () => void;
  onDelete: () => void;
  onClose: () => void;
}

export function EmployeeDetails({ employee, onEdit, onDelete, onClose }: EmployeeDetailsProps) {
  return (
    <aside className="details-panel" aria-label={`Details for ${employee.name}`}>
      <div className="details-top"><span className="eyebrow">EMPLOYEE PROFILE</span><button className="icon-button" aria-label="Close details" onClick={onClose}>×</button></div>
      <div className="profile-block"><span className="avatar avatar-large">{employee.name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</span><h2>{employee.name}</h2><p>{employee.department}</p><span className="id-tag">EMP-{String(employee.id).padStart(4, '0')}</span></div>
      <div className="detail-divider" />
      <dl className="detail-list"><div><dt>Email address</dt><dd>{employee.email}</dd></div><div><dt>Department</dt><dd>{employee.department}</dd></div><div><dt>Annual salary</dt><dd>{new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(employee.salary)}</dd></div></dl>
      <div className="details-actions"><button className="button button-primary" onClick={onEdit}>Edit employee</button><button className="button button-danger-quiet" onClick={onDelete}>Delete employee</button></div>
    </aside>
  );
}
