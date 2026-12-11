import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';

const Dashboard = lazy(() => import('@/pages/Dashboard'));
const Atendimento = lazy(() => import('@/pages/Atendimento'));
const FilaTV = lazy(() => import('@/pages/FilaTV'));
const FilaTVKiosk = lazy(() => import('@/pages/FilaTV').then((m) => ({ default: m.FilaTVKiosk })));
const Configuracoes = lazy(() => import('@/pages/Configuracoes'));
const Parear = lazy(() => import('@/pages/Parear'));
import { useSettings } from '@/stores/settingsStore';
import { LiveData } from '@/components/layout/LiveData';
import { AccessGate } from '@/components/layout/AccessGate';

export default function App() {
  const theme = useSettings((s) => s.theme);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.classList.toggle('light', theme === 'light');
  }, [theme]);

  return (
    <Suspense fallback={null}>
    <Routes>
      <Route element={<AccessGate><LiveData><AppLayout /></LiveData></AccessGate>}>
        <Route index element={<Navigate to="/visao-geral" replace />} />
        <Route path="/visao-geral" element={<Dashboard />} />
        <Route path="/atendimento" element={<Atendimento />} />
        <Route path="/fila" element={<FilaTV />} />
        <Route path="/configuracoes" element={<Configuracoes />} />
      </Route>
      <Route path="/tv" element={<FilaTVKiosk />} />
      <Route path="/parear" element={<Parear />} />
      <Route path="*" element={<Navigate to="/visao-geral" replace />} />
    </Routes>
    </Suspense>
  );
}
