import { Routes, Route } from 'react-router-dom';
import Landing from './pages/Landing.jsx';
import Auth from './pages/Auth.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Analytics from './pages/Analytics.jsx';
import Stock from './pages/Stock.jsx';
import Udhaar from './pages/Udhaar.jsx';
import Alerts from './pages/Alerts.jsx';
import Reports from './pages/Reports.jsx';
import SystemHealth from './pages/SystemHealth.jsx';
import Ask from './pages/Ask.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/auth" element={<Auth />} />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/analytics" element={<Analytics />} />
      <Route path="/stock" element={<Stock />} />
      <Route path="/udhaar" element={<Udhaar />} />
      <Route path="/alerts" element={<Alerts />} />
      <Route path="/reports" element={<Reports />} />
      <Route path="/system-health" element={<SystemHealth />} />
      <Route path="/ask" element={<Ask />} />
    </Routes>
  );
}