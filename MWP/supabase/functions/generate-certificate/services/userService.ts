// @ts-nocheck
import { SupabaseClient } from "jsr:@supabase/supabase-js@2";

export type CallerInfo = {
  id: string;
  role: string;
  organizationId: string | null;
  email: string | null;
};

export type EmployeeInfo = {
  id: string;
  fullName: string;
  organizationId: string;
};

export type OrganizationInfo = {
  id: string;
  name: string;
};

/**
 * Получение информации о вызывающем пользователе
 */
export async function getCallerInfo(
  userClient: SupabaseClient,
  srv: SupabaseClient,
  callerId: string,
): Promise<CallerInfo> {
  const { data: callerProfile, error: profileError } = await srv
    .from("profiles")
    .select("role, organization_id, email")
    .eq("id", callerId)
    .maybeSingle();

  if (profileError || !callerProfile) {
    throw new Error("Profile not found");
  }

  const callerRole = callerProfile.role;
  const isSuperAdmin = callerRole === "super_admin";
  const isOrgAdmin = callerRole === "org_admin";

  if (!isSuperAdmin && !isOrgAdmin) {
    throw new Error("Forbidden (not super_admin or org_admin)");
  }

  let callerOrgId: string | null = callerProfile.organization_id;

  // Проверка через SUPER_ADMIN_EMAILS (если есть)
  if (!isSuperAdmin && !callerOrgId) {
    const allow = (Deno.env.get("SUPER_ADMIN_EMAILS") || "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (allow.includes((callerProfile.email ?? "").toLowerCase())) {
      // супер-админ по email, но без org_id - пропускаем
    } else {
      throw new Error("org_admin has no organization_id");
    }
  }

  return {
    id: callerId,
    role: callerRole,
    organizationId: callerOrgId,
    email: callerProfile.email ?? null,
  };
}

/**
 * Получение информации о сотруднике
 */
export async function getEmployeeInfo(
  srv: SupabaseClient,
  employeeId: string,
): Promise<EmployeeInfo> {
  const { data: employeeProfile, error: employeeError } = await srv
    .from("profiles")
    .select("id, full_name, organization_id")
    .eq("id", employeeId)
    .maybeSingle();

  if (employeeError || !employeeProfile) {
    throw new Error("Employee not found");
  }

  const employeeOrgId = employeeProfile.organization_id;
  const employeeName = employeeProfile.full_name || "Не указано";

  if (!employeeOrgId) {
    throw new Error("Employee has no organization_id");
  }

  return {
    id: employeeProfile.id,
    fullName: employeeName,
    organizationId: employeeOrgId,
  };
}

/**
 * Проверка совпадения организации между вызывающим и сотрудником
 */
export function validateOrgMatch(callerInfo: CallerInfo, employeeOrgId: string): void {
  const isSuperAdmin = callerInfo.role === "super_admin";
  const isOrgAdmin = callerInfo.role === "org_admin";

  if (isOrgAdmin && !isSuperAdmin) {
    if (!callerInfo.organizationId || callerInfo.organizationId !== employeeOrgId) {
      throw new Error("Employee belongs to different organization");
    }
  }
}

/**
 * Получение информации об организации
 */
export async function getOrganizationInfo(
  srv: SupabaseClient,
  organizationId: string,
): Promise<OrganizationInfo> {
  const { data: organization, error: orgError } = await srv
    .from("organizations")
    .select("id, name")
    .eq("id", organizationId)
    .maybeSingle();

  if (orgError || !organization) {
    throw new Error("Organization not found");
  }

  return {
    id: organization.id,
    name: organization.name || "Организация",
  };
}

