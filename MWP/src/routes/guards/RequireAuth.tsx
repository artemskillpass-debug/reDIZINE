import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { authService } from '@/lib/authService';

export function RequireAuth({ children }: { children: JSX.Element }) {
  const [ready, setReady] = useState(false);
  const [isAuthed, setIsAuthed] = useState(false);
  const location = useLocation();

  useEffect(() => {
    let mounted = true;

    async function check() {
      if (!authService.isAuthenticated()) {
        if (mounted) { setIsAuthed(false); setReady(true); }
        return;
      }

      const result = await authService.me();
      if (!mounted) return;
      setIsAuthed(result.ok);
      setReady(true);
    }

    check();
    return () => { mounted = false; };
  }, []);

  if (!ready) return <div style={{ padding: 24 }}>Загрузка…</div>;
  if (!isAuthed) return <Navigate to="/login" state={{ from: location }} replace />;

  return children;
}
