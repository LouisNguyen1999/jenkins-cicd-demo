import { useEffect, useMemo, useState } from 'react';
import { EmployeeDetails } from '../components/EmployeeDetails';
import { EmployeeForm } from '../components/EmployeeForm';
import { EmployeeTable } from '../components/EmployeeTable';
import { employeeApi } from '../services/employeeApi';
import type { Employee, EmployeeInput } from '../types/employee';

type DialogMode = 'create' | 'edit' | null;

export default function EmployeeDashboard() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Employee | null>(null);
  const [dialog, setDialog] = useState<DialogMode>(null);
  const [deletePending, setDeletePending] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    let active = true;
    employeeApi.list()
      .then((data) => { if (active) setEmployees(data); })
      .catch((requestError: unknown) => { if (active) setError(requestError instanceof Error ? requestError.message : 'Could not load employees.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const visibleEmployees = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return employees;
    return employees.filter((employee) => [employee.name, employee.email, employee.department, String(employee.id)].some((value) => value.toLowerCase().includes(term)));
  }, [employees, search]);

  async function saveEmployee(input: EmployeeInput) {
    if (dialog === 'edit' && selected) {
      const updated = await employeeApi.update(selected.id, input);
      setEmployees((current) => current.map((employee) => employee.id === updated.id ? updated : employee));
      setSelected(updated);
    } else {
      const created = await employeeApi.create(input);
      setEmployees((current) => [...current, created]);
      setSelected(created);
    }
    setDialog(null);
  }

  async function deleteEmployee() {
    if (!selected) return;
    setDeletePending(true);
    setDeleteError('');
    try {
      await employeeApi.remove(selected.id);
      setEmployees((current) => current.filter((employee) => employee.id !== selected.id));
      setSelected(null);
    } catch (requestError) {
      setDeleteError(requestError instanceof Error ? requestError.message : 'Could not delete employee.');
    } finally {
      setDeletePending(false);
    }
  }

  const averageSalary = employees.length ? employees.reduce((sum, employee) => sum + employee.salary, 0) / employees.length : 0;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="/" aria-label="Northstar home"><span className="brand-mark">N</span><span>northstar<small>PEOPLE OPERATIONS</small></span></a>
        <div className="nav-label">WORKSPACE</div>
        <nav><a className="nav-item active" href="#employees"><span className="nav-icon">▦</span>People directory</a><a className="nav-item muted-nav" href="#overview"><span className="nav-icon">◷</span>Overview</a></nav>
        <div className="sidebar-bottom"><span className="help-orb">?</span><span><strong>Need a hand?</strong><small>Visit the help center</small></span></div>
      </aside>

      <main className="main-content" id="employees">
        <header className="topbar"><div className="breadcrumb">Workspace <span>/</span> <strong>People directory</strong></div><div className="user-menu"><span className="status-dot" /> Team workspace <span className="user-avatar">JD</span></div></header>
        <section className="page-heading"><div><div className="eyebrow">YOUR TEAM, AT A GLANCE</div><h1>People directory</h1><p>Manage your people and keep the team moving forward.</p></div><button className="button button-primary add-button" onClick={() => setDialog('create')}><span>＋</span> Add employee</button></section>

        <section className="metrics-grid" aria-label="Team overview">
          <article className="metric-card"><div className="metric-top"><span>Total employees</span><span className="metric-icon violet">♧</span></div><strong>{loading ? '—' : employees.length}</strong><small>Across your organization</small></article>
          <article className="metric-card"><div className="metric-top"><span>Departments</span><span className="metric-icon blue">▤</span></div><strong>{loading ? '—' : new Set(employees.map((employee) => employee.department)).size}</strong><small>Teams represented</small></article>
          <article className="metric-card"><div className="metric-top"><span>Average salary</span><span className="metric-icon green">↗</span></div><strong>{loading ? '—' : new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 }).format(averageSalary)}</strong><small>Annual compensation</small></article>
        </section>

        <section className="directory-card">
          <div className="directory-heading"><div><h2>All employees <span className="count-badge">{loading ? '…' : visibleEmployees.length}</span></h2><p>A complete list of people in your workspace.</p></div><label className="search-box"><span>⌕</span><input aria-label="Search employees" placeholder="Search people..." value={search} onChange={(event) => setSearch(event.target.value)} /><kbd>⌘ K</kbd></label></div>
          {loading ? <div className="loading-state" role="status"><span className="spinner" />Loading your team…</div> : error ? <div className="error-state" role="alert"><strong>We couldn’t load the directory.</strong><p>{error}</p><button className="button button-quiet" onClick={() => window.location.reload()}>Try again</button></div> : <EmployeeTable employees={visibleEmployees} selectedId={selected?.id ?? null} onSelect={setSelected} />}
          {!loading && !error && <div className="table-footer">Showing <strong>{visibleEmployees.length}</strong> of <strong>{employees.length}</strong> employees <span>Updated just now</span></div>}
        </section>
        <footer className="page-footer">© 2025 Northstar People <span>Built for better teams</span></footer>
      </main>

      {selected && !dialog && <EmployeeDetails employee={selected} onEdit={() => setDialog('edit')} onDelete={() => { setDeleteError(''); setDeletePending(true); }} onClose={() => setSelected(null)} />}

      {dialog && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setDialog(null); }}>
        <section className="dialog-card" role="dialog" aria-modal="true" aria-labelledby="employee-dialog-title">
          <div className="dialog-heading"><div><span className="eyebrow">PEOPLE DIRECTORY</span><h2 id="employee-dialog-title">{dialog === 'edit' ? 'Edit employee' : 'Add an employee'}</h2><p>{dialog === 'edit' ? 'Update this employee’s information.' : 'Add someone new to your organization.'}</p></div><button className="icon-button" aria-label="Close dialog" onClick={() => setDialog(null)}>×</button></div>
          <EmployeeForm key={`${dialog}-${selected?.id ?? 'new'}`} employee={dialog === 'edit' ? selected ?? undefined : undefined} onCancel={() => setDialog(null)} onSubmit={saveEmployee} />
        </section>
      </div>}

      {deletePending && <div className="modal-backdrop"><section className="dialog-card confirm-card" role="alertdialog" aria-modal="true" aria-labelledby="delete-title"><span className="confirm-icon">!</span><h2 id="delete-title">Remove {selected?.name}?</h2><p>This employee will be removed from the directory. This action cannot be undone.</p>{deleteError && <p className="form-error" role="alert">{deleteError}</p>}<div className="dialog-actions"><button className="button button-quiet" onClick={() => setDeletePending(false)}>Cancel</button><button className="button button-danger" onClick={deleteEmployee}>Delete employee</button></div></section></div>}
      {deleteError && !deletePending && <div className="toast-error" role="alert">{deleteError}<button aria-label="Dismiss error" onClick={() => setDeleteError('')}>×</button></div>}
    </div>
  );
}
