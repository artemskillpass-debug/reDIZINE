import { useAuthInfo } from '@/hooks/useAuthInfo';
import { isSuperAdminEmail } from '@/shared/lib/rbac';

export function useIsSuperAdmin() {
  const { loading, email, role } = useAuthInfo();

  const superEmail = (import.meta.env.VITE_SUPERADMIN_EMAIL as string | undefined)?.toLowerCase();
  const byRole = role === 'super_admin';
  const byEmail = !!email && !!superEmail && email.toLowerCase() === superEmail;

  return {
    loading,
    isSuper: byRole || byEmail || isSuperAdminEmail(email),
    role,
  };
}
