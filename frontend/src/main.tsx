import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import EmployeeDashboard from './pages/EmployeeDashboard';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <EmployeeDashboard />
  </StrictMode>,
);
