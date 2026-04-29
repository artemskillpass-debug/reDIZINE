import { useEffect, useState, useRef, useSyncExternalStore } from 'react';
import {
  authService,
  subscribeAuthStorage,
  getAuthEpoch,
} from '@/lib/authService';
import { normalizeRole } from '@/shared/lib/rbac';

export type UserRole = 'super_admin'|'org_admin'|'user'|'employee'|'vendor'|'pending'|'suspended';

export function useAuthInfo() {
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState<string | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const isInitialLoadRef = useRef(true);

  const authEpoch = useSyncExternalStore(
    subscribeAuthStorage,
    getAuthEpoch,
    getAuthEpoch
  );

  useEffect(() => {
    let mounted = true;

    async function load() {
      if (isInitialLoadRef.current) {
        setLoading(true);
      }

      if (!authService.isAuthenticated()) {
        if (mounted) {
          setEmail(null);
          setRole(null);
          setUserId(null);
          setLoading(false);
          isInitialLoadRef.current = false;
        }
        return;
      }

      setLoading(true);
      const result = await authService.me();

      if (!mounted) return;

      if (!result.ok || !result.user) {
        setEmail(null);
        setRole(null);
        setUserId(null);
        setLoading(false);
        isInitialLoadRef.current = false;
        return;
      }

      const userEmail = result.user.email;
      const normalizedRole = normalizeRole(userEmail, result.user.role);

      setEmail(userEmail);
      setRole(normalizedRole);
      setUserId(result.user.user_id);
      setLoading(false);
      isInitialLoadRef.current = false;
    }

    load();

    return () => {
      mounted = false;
    };
  }, [authEpoch]);

  return { loading, email, role, userId };
}
