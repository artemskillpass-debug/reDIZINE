import { useState, useEffect, useRef, useMemo } from "react";
import { createPortal } from "react-dom";
import { Users, UserPlus, Pencil, Trash2, Search } from "lucide-react";
import Card from "@/shared/ui/Card";
import Button from "@/shared/ui/Button";
import Input from "@/shared/ui/Input";
import Badge from "@/shared/ui/Badge";
import Modal, { ModalFooter } from "@/shared/ui/Modal";
import { PasswordStrengthMeter } from "@/shared/ui/PasswordStrengthMeter";
import {
  passwordPolicyHint,
  validatePasswordPolicy,
} from "@/shared/lib/passwordPolicy";
import {
  getOrganizations,
  getOrganizationsPaginated,
  getProfiles,
  getOrgAdminOrganizations,
} from "@/shared/api/backendReads";
import { authService } from "@/lib/authService";
import { useAuthInfo } from "@/hooks/useAuthInfo";
import {
  adminAddUser,
  adminDeleteUser,
  adminUpdateUser,
  adminDeleteOrganization,
} from "@/shared/api/usersApi";
import { apiClient } from "@/lib/apiClient";
import { handleApiError } from "@/lib/handleNotImplemented";
import { notify } from "@/lib/notify";
import { notifyEmailDelivery } from "@/lib/emailDeliveryStatus";

type Organization = {
  id: string;
  name: string;
  email: string | null;
  status?: string;
  created_at: string;
  bin?: string | null;
  type?: 'client' | 'vendor';
  org_kind?: string | null;
  ownership_form?: string | null;
  region?: string | null;
  address?: string | null;
  phone?: string | null;
  website?: string | null;
  contact_person?: string | null;
  employee_count?: number;
  industry?: string | null;
};

/** Подпись для типа организации (гос / частная / НКО) в UI и в модалке просмотра */
function formatOrgKindLabel(value: string | null | undefined): string {
  if (!value) return "—";
  const map: Record<string, string> = {
    state: "Государственная",
    private: "Частная",
    ngo: "НКО",
  };
  return map[value] ?? value;
}

const ORG_PROFILE_FORM_EMPTY = {
  org_kind: "" as "" | "state" | "private" | "ngo",
  ownership_form: "",
  region: "",
  address: "",
  phone: "",
  website: "",
  contact_person: "",
  employee_count: "",
  industry: "",
};

function orgKindToFormValue(
  v: string | null | undefined,
): (typeof ORG_PROFILE_FORM_EMPTY)["org_kind"] {
  if (v === "state" || v === "private" || v === "ngo") return v;
  return "";
}

/** org_admin с организацией из профиля (для поиска в модалке редактирования) */
interface OrgAdminOption {
  id: string;
  full_name: string;
  email: string;
  organization_id: string;
  organizations: { name: string } | null;
}

function normalizeOrgAdminRows(rows: unknown[] | null): OrgAdminOption[] {
  if (!rows?.length) return [];
  return rows.map((raw) => {
    const r = raw as Record<string, unknown>;
    const orgEmb = r.organizations;
    const orgSingle = Array.isArray(orgEmb) ? orgEmb[0] : orgEmb;
    const name =
      orgSingle &&
      typeof orgSingle === "object" &&
      orgSingle !== null &&
      "name" in orgSingle
        ? String((orgSingle as { name?: unknown }).name ?? "")
        : "";
    return {
      id: String(r.id ?? ""),
      full_name: (r.full_name as string | null) ?? "",
      email: (r.email as string | null) ?? "",
      organization_id: (r.organization_id as string | null) ?? "",
      organizations: name ? { name } : null,
    };
  }).filter((a) => a.id.length > 0);
}

export default function SuperAdminCompaniesClients() {
  const { role } = useAuthInfo();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isAddEmployeeModalOpen, setIsAddEmployeeModalOpen] = useState(false);
  const [isViewEmployeesModalOpen, setIsViewEmployeesModalOpen] = useState(false);
  const [selectedOrganization, setSelectedOrganization] = useState<Organization | null>(null);
  const [employees, setEmployees] = useState<any[]>([]);
  const [loadingEmployees, setLoadingEmployees] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<any | null>(null);
  const [isEditEmployeeModalOpen, setIsEditEmployeeModalOpen] = useState(false);
  const [editEmployeeFormData, setEditEmployeeFormData] = useState({
    full_name: "",
    role: "employee" as "employee" | "org_admin",
    responsibility_area: "",
    position: "",
    password: "",
  });
  const [showPasswordInEdit, setShowPasswordInEdit] = useState(false);
  const [updatingEmployee, setUpdatingEmployee] = useState(false);
  const [employeeSearchQuery, setEmployeeSearchQuery] = useState("");
  const [quickAssignEmail, setQuickAssignEmail] = useState("");
  const [quickAssignRole, setQuickAssignRole] = useState<"employee" | "org_admin">("org_admin");
  const [quickAssigning, setQuickAssigning] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(25);
  const [total, setTotal] = useState(0);
  const [isOrganizationDetailModalOpen, setIsOrganizationDetailModalOpen] = useState(false);
  const [organizationDetails, setOrganizationDetails] = useState<any>(null);
  const [organizationRecommendations, setOrganizationRecommendations] = useState<Array<{
    id: string;
    category_id: string;
    message: string;
    priority: number;
    status: string;
    created_at: string;
    valid_from: string | null;
    valid_to: string | null;
    category: { name: string; icon: string | null } | null;
    items?: Array<{ item: { title: string } }>;
  }>>([]);
  const [loadingRecommendations, setLoadingRecommendations] = useState(false);
  const [deletingRecommendation, setDeletingRecommendation] = useState<string | null>(null);
  const [deletingEmployee, setDeletingEmployee] = useState<string | null>(null);

  // Форма создания
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    bin: "",
    ...ORG_PROFILE_FORM_EMPTY,
  });
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [selectedOrgIds, setSelectedOrgIds] = useState<Set<string>>(new Set());
  const [bulkDeleting, setBulkDeleting] = useState(false);
  
  // Форма редактирования
  const [editFormData, setEditFormData] = useState({
    name: "",
    email: "",
    bin: "",
    status: "active" as string,
    ...ORG_PROFILE_FORM_EMPTY,
  });
  const [updating, setUpdating] = useState(false);

  /** Список org_admin для привязки к организациям (загружается при открытии модалки создания/редактирования) */
  const [orgAdmins, setOrgAdmins] = useState<OrgAdminOption[]>([]);
  const [orgAdminsLoading, setOrgAdminsLoading] = useState(false);
  const [orgAdminsLoadError, setOrgAdminsLoadError] = useState<string | null>(null);
  const [linkedAdminIdsCreate, setLinkedAdminIdsCreate] = useState<Set<string>>(new Set());
  /** Модалка «Редактировать организацию»: привязка org-admin */
  const [editOrgAdminSearchQuery, setEditOrgAdminSearchQuery] = useState("");
  const [selectedAdminIds, setSelectedAdminIds] = useState<string[]>([]);

  // Форма добавления сотрудника
  const [employeeFormData, setEmployeeFormData] = useState({
    email: "",
    full_name: "",
    password: "",
    hire_date: "",
    role: "employee" as "employee" | "org_admin",
    responsibility_area: "",
    position: "",
  });
  const [addingEmployee, setAddingEmployee] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      loadOrganizations();
    }, 250);
    return () => window.clearTimeout(timeoutId);
  }, [page, searchQuery]);

  useEffect(() => {
    if (!isEditModalOpen && !isCreateModalOpen) {
      return;
    }
    let cancelled = false;
    (async () => {
      setOrgAdminsLoading(true);
      setOrgAdminsLoadError(null);

      try {
        const profiles = await getProfiles({ role: "org_admin" });
        if (cancelled) return;
        const sorted = [...profiles].sort((a, b) =>
          (a.full_name ?? "").localeCompare(b.full_name ?? "", "ru"),
        );
        setOrgAdmins(normalizeOrgAdminRows(sorted as unknown[]));
      } catch (err: any) {
        if (cancelled) return;
        setOrgAdminsLoadError(err?.message ?? "Ошибка загрузки админов");
        setOrgAdmins([]);
      }
      setOrgAdminsLoading(false);
    })();
    return () => {
      cancelled = true;
      setOrgAdminsLoading(false);
    };
  }, [isEditModalOpen, isCreateModalOpen]);

  const toggleEditOrgAdmin = (id: string) => {
    setSelectedAdminIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const editLinkedAdmins = useMemo(
    () => orgAdmins.filter((a) => selectedAdminIds.includes(a.id)),
    [orgAdmins, selectedAdminIds]
  );

  const editOtherAdmins = useMemo(() => {
    const q = editOrgAdminSearchQuery.toLowerCase();
    return orgAdmins.filter((a) => {
      if (selectedAdminIds.includes(a.id)) return false;
      return (
        a.full_name.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q) ||
        (a.organizations?.name ?? "").toLowerCase().includes(q)
      );
    });
  }, [orgAdmins, selectedAdminIds, editOrgAdminSearchQuery]);

  async function saveOrgAdminLinks(orgId: string, selectedIds: Set<string>) {
    console.log("[DEBUG] saveOrgAdminLinks called, orgId:", orgId);
    console.log("[DEBUG] selectedIds:", [...selectedIds]);
    let existing: string[] = [];
    let links: unknown = null;
    try {
      links = await getOrgAdminOrganizations({ organization_id: orgId });
      console.log("[DEBUG] existing links response:", links);
      existing = (links ?? []).map((r: { user_id: string }) => r.user_id);
      console.log("[DEBUG] existing user_ids:", existing);
    } catch (err) {
      console.warn("Не удалось получить текущих org_admin:", err);
    }
    const next = Array.from(selectedIds);
    const toAdd = next.filter((id) => !existing.includes(id));
    const toRemove = existing.filter((id) => !next.includes(id));
    console.log("[DEBUG] toAdd:", toAdd);
    console.log("[DEBUG] toRemove:", toRemove);

    if (toAdd.length > 0) {
      console.log("[DEBUG] POST body:", {
        organization_id: orgId,
        user_ids: toAdd,
      });
      const result = await apiClient.post(
        "/functions/v1/org-admin-organizations",
        {
          organization_id: orgId,
          user_ids: toAdd,
        },
      );
      console.log("[DEBUG] POST response:", result);
    }
    if (toRemove.length > 0) {
      await apiClient.delete("/functions/v1/org-admin-organizations", {
        organization_id: orgId,
        user_ids: toRemove,
      });
    }
  }

  async function loadOrganizations() {
    setLoading(true);
    setError(null);
    try {
      const result = await getOrganizationsPaginated({
        type: "client",
        search: searchQuery.trim() || undefined,
        page,
        page_size: pageSize,
      });
      const sorted = [...result.items].sort((a, b) => {
        const ta = a.created_at ? new Date(a.created_at).getTime() : 0;
        const tb = b.created_at ? new Date(b.created_at).getTime() : 0;
        return tb - ta;
      });
      setOrganizations(
        sorted.map<Organization>((o) => ({
          id: o.id,
          name: o.name ?? "",
          email: o.email ?? null,
          status: o.status ?? undefined,
          created_at: o.created_at ?? "",
          bin: o.bin ?? null,
          type: (o.type as Organization["type"]) ?? "client",
          org_kind: o.org_kind ?? null,
          ownership_form: o.ownership_form ?? null,
          region: o.region ?? null,
          address: o.address ?? null,
          phone: o.phone ?? null,
          website: o.website ?? null,
          contact_person: o.contact_person ?? null,
          employee_count: o.employee_count,
          industry: o.industry ?? null,
        })),
      );
      setTotal(result.total);
    } catch (err: any) {
      if (err?.name === "AbortError" || err?.message?.includes("aborted")) {
        return;
      }
      console.error("Error loading organizations:", err);
      setError(err?.message || "Ошибка загрузки организаций");
      setOrganizations([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }

  // Создание организации (клиента)
  async function handleCreateOrganization() {
    if (!formData.name.trim()) {
      notify.warn("Введите название организации");
      return;
    }

    if (formData.employee_count.trim() !== "") {
      const n = parseInt(formData.employee_count.trim(), 10);
      if (Number.isNaN(n) || n < 0) {
        notify.warn("Укажите корректное количество сотрудников (целое число ≥ 0)");
        return;
      }
    }

    setCreating(true);
    try {
      const employeeCount =
        formData.employee_count.trim() !== ""
          ? parseInt(formData.employee_count.trim(), 10)
          : undefined;
      await apiClient.post("/functions/v1/organizations", {
        name: formData.name.trim(),
        email: formData.email.trim() || null,
        bin: formData.bin?.trim() || null,
        type: "client",
        org_kind: formData.org_kind || null,
        ownership_form: formData.ownership_form?.trim() || null,
        region: formData.region?.trim() || null,
        address: formData.address?.trim() || null,
        phone: formData.phone?.trim() || null,
        website: formData.website?.trim() || null,
        contact_person: formData.contact_person?.trim() || null,
        industry: formData.industry?.trim() || null,
        employee_count: employeeCount,
      });
      notify.success("Организация создана");
      setIsCreateModalOpen(false);
      await loadOrganizations();
    } catch (err: any) {
      handleApiError(err, "Не удалось создать организацию");
    } finally {
      setCreating(false);
    }
  }

  // Редактирование организации
  async function handleOpenEditModal(org: Organization) {
    setSelectedOrganization(org);
    setEditFormData({
      name: org.name,
      email: org.email || "",
      bin: org.bin?.trim() ? org.bin : "",
      status: org.status || "active",
      org_kind: orgKindToFormValue(org.org_kind ?? undefined),
      ownership_form: org.ownership_form ?? "",
      region: org.region ?? "",
      address: org.address ?? "",
      phone: org.phone ?? "",
      website: org.website ?? "",
      contact_person: org.contact_person ?? "",
      employee_count:
        org.employee_count !== undefined && org.employee_count !== null
          ? String(org.employee_count)
          : "",
      industry: org.industry ?? "",
    });
    setIsEditModalOpen(true);
    setEditOrgAdminSearchQuery("");
    setSelectedAdminIds([]);

    setLoadingEmployees(true);

    try {
      const adminLinks = await getOrgAdminOrganizations({ organization_id: org.id });
      setSelectedAdminIds(
        (adminLinks ?? []).map((r: { user_id: string }) => r.user_id),
      );
    } catch (err) {
      console.error("Error loading org admin links:", err);
      setSelectedAdminIds([]);
    }

    try {
      const employeesData = await getProfiles({ organization_id: org.id });
      setEmployees((employeesData || []) as any[]);
    } catch (err) {
      console.error("Error loading employees:", err);
      setEmployees([]);
    }

    setLoadingEmployees(false);
  }

  async function handleUpdateOrganization() {
    if (!selectedOrganization || !editFormData.name.trim()) {
      notify.warn("Введите название организации");
      return;
    }

    if (editFormData.employee_count.trim() !== "") {
      const n = parseInt(editFormData.employee_count.trim(), 10);
      if (Number.isNaN(n) || n < 0) {
        notify.warn("Укажите корректное количество сотрудников (целое число ≥ 0)");
        return;
      }
    }

    setUpdating(true);
    let organizationPatchDone = false;
    try {
      const employeeCount =
        editFormData.employee_count.trim() !== ""
          ? parseInt(editFormData.employee_count.trim(), 10)
          : undefined;
      console.log("[DEBUG] PATCH body:", {
        name: editFormData.name,
        bin: editFormData.bin,
        org_kind: editFormData.org_kind,
        ownership_form: editFormData.ownership_form,
      });
      const patchResult = await apiClient.patch(
        `/functions/v1/organizations/${selectedOrganization.id}`,
        {
          name: editFormData.name.trim(),
          email: editFormData.email.trim() || null,
          // Для этих полей шлём "" (а не null), чтобы бэк обновил значение:
          // *string != nil → Set=true → SQL nullif($,'') обнуляет колонку.
          // При null бэк считает, что поле не прислано, и пропускает UPDATE.
          bin: editFormData.bin?.trim() ?? "",
          status: editFormData.status || undefined,
          org_kind: editFormData.org_kind ?? "",
          ownership_form: editFormData.ownership_form?.trim() ?? "",
          region: editFormData.region?.trim() || null,
          address: editFormData.address?.trim() || null,
          phone: editFormData.phone?.trim() || null,
          website: editFormData.website?.trim() || null,
          contact_person: editFormData.contact_person?.trim() || null,
          industry: editFormData.industry?.trim() || null,
          employee_count: employeeCount,
        },
      );
      console.log("[DEBUG] PATCH response:", patchResult);
      organizationPatchDone = true;
      notify.success("Организация обновлена");

      await saveOrgAdminLinks(
        selectedOrganization.id,
        new Set(selectedAdminIds),
      );
      notify.success("Админы обновлены");

      setIsEditModalOpen(false);
      await loadOrganizations();
    } catch (err: any) {
      if (organizationPatchDone) {
        const msg =
          err instanceof Error
            ? err.message
            : "Не удалось сохранить привязку администраторов к организации";
        notify.error(msg);
      } else {
        handleApiError(err, "Не удалось обновить организацию");
      }
    } finally {
      setUpdating(false);
    }
  }

  // Просмотр сотрудников организации
  async function handleViewEmployees(org: Organization) {
    setSelectedOrganization(org);
    setIsViewEmployeesModalOpen(true);
    setLoadingEmployees(true);

    try {
      const data = await getProfiles({ organization_id: org.id });
      setEmployees((data || []) as any[]);
    } catch (err: any) {
      console.error("Error loading employees:", err);
      handleApiError(err, "Ошибка загрузки сотрудников");
      setEmployees([]);
    } finally {
      setLoadingEmployees(false);
    }
  }

  // Редактирование сотрудника
  async function handleOpenEditEmployeeModal(employee: any) {
    setEditingEmployee(employee);
    setEditEmployeeFormData({
      full_name: employee.full_name || "",
      role: (employee.role as "employee" | "org_admin") || "employee",
      responsibility_area: employee.responsibility_area || "",
      position: employee.position || "",
      password: "",
    });
    setShowPasswordInEdit(false);

    setIsEditEmployeeModalOpen(true);
  }

  // Удаление сотрудника
  async function handleDeleteEmployee(employeeId: string, employeeName: string, employeeEmail: string) {
    if (!confirm(`Вы уверены, что хотите удалить сотрудника "${employeeName || employeeEmail || 'Без имени'}"? Это действие нельзя отменить.`)) {
      return;
    }

    setDeletingEmployee(employeeId);
    try {
      const data = await adminDeleteUser(employeeId);

      if (!data?.ok) {
        const errorMsg = data?.error || 'Неизвестная ошибка';
        const errorWhere = data?.where || '';
        throw new Error(`Ошибка удаления (${errorWhere}): ${errorMsg}`);
      }

      // Обновляем список сотрудников
      if (selectedOrganization) {
        await handleViewEmployees(selectedOrganization);
      }
      notify.success('Сотрудник успешно удален');
      return;
    } catch (err: any) {
      console.error('Error deleting employee:', err);
      handleApiError(err, 'Ошибка удаления сотрудника');
    } finally {
      setDeletingEmployee(null);
    }
  }

  async function handleUpdateEmployee() {
    if (!editingEmployee || !selectedOrganization) return;

    setUpdatingEmployee(true);
    try {
      const data = await adminUpdateUser({
        user_id: editingEmployee.id,
        full_name: editEmployeeFormData.full_name.trim() || null,
        role: editEmployeeFormData.role,
        responsibility_area:
          editEmployeeFormData.role === "org_admin" && editEmployeeFormData.responsibility_area.trim()
            ? editEmployeeFormData.responsibility_area.trim()
            : null,
        position:
          editEmployeeFormData.role === "org_admin" && editEmployeeFormData.position.trim()
            ? editEmployeeFormData.position.trim()
            : null,
        password: editEmployeeFormData.password.trim() || undefined,
      });

      if (!data?.ok) {
        const errorMsg = data?.error || 'Неизвестная ошибка';
        const errorWhere = data?.where || '';
        throw new Error(`Ошибка обновления (${errorWhere}): ${errorMsg}`);
      }

      setIsEditEmployeeModalOpen(false);
      setEditingEmployee(null);
      setEditEmployeeFormData({
        full_name: "",
        role: "employee",
        responsibility_area: "",
        position: "",
        password: "",
      });
      setShowPasswordInEdit(false);
      await handleViewEmployees(selectedOrganization);
      notify.success("Сотрудник успешно обновлен");
    } catch (err: any) {
      console.error("Error updating employee:", err);
      handleApiError(err, "Ошибка обновления сотрудника");
    } finally {
      setUpdatingEmployee(false);
    }
  }

  // Генерация пароля (12 символов: буквы верхнего/нижнего регистра + специальные символы)
  function generatePassword(): string {
    const lowercase = "abcdefghijklmnopqrstuvwxyz";
    const uppercase = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const special = "!@#$%^&*()_+-=[]{}|;:,.<>?";
    const allChars = lowercase + uppercase + special;
    
    let password = "";
    
    // Гарантируем наличие хотя бы одного символа каждого типа
    password += lowercase[Math.floor(Math.random() * lowercase.length)];
    password += uppercase[Math.floor(Math.random() * uppercase.length)];
    password += special[Math.floor(Math.random() * special.length)];
    
    // Заполняем остальные 9 символов случайными символами из всех наборов
    for (let i = 0; i < 9; i++) {
      password += allChars[Math.floor(Math.random() * allChars.length)];
    }
    
    // Перемешиваем символы для случайного порядка
    return password
      .split("")
      .sort(() => Math.random() - 0.5)
      .join("");
  }

  // Добавление сотрудника к организации
  function handleOpenAddEmployeeModal(org: Organization) {
    setSelectedOrganization(org);
    setEmployeeFormData({
      email: "",
      full_name: "",
      password: "",
      hire_date: "",
      role: "employee",
      responsibility_area: "",
      position: "",
    });
    setShowPassword(false);
    setIsAddEmployeeModalOpen(true);
  }

  async function handleAddEmployee() {
    if (!selectedOrganization) return;

    if (!employeeFormData.email.trim() || !employeeFormData.password.trim()) {
      notify.warn("Введите email и пароль");
      return;
    }

    const passwordCheck = validatePasswordPolicy(employeeFormData.password);
    if (!passwordCheck.valid) {
      notify.warn(passwordPolicyHint());
      return;
    }

    setAddingEmployee(true);
    try {
      const requestBody: Record<string, any> = {
        email: employeeFormData.email.trim(),
        password: employeeFormData.password.trim(),
        org_id: selectedOrganization.id,
        make_org_admin: employeeFormData.role === "org_admin",
        role: employeeFormData.role,
        hire_date: employeeFormData.hire_date || null,
        responsibility_area:
          employeeFormData.role === "org_admin" && employeeFormData.responsibility_area.trim()
            ? employeeFormData.responsibility_area.trim()
            : null,
        position:
          employeeFormData.role === "org_admin" && employeeFormData.position.trim()
            ? employeeFormData.position.trim()
            : null,
      };

      const fullNameValue = employeeFormData.full_name.trim();
      if (fullNameValue) {
        requestBody.fullName = fullNameValue;
        requestBody.full_name = fullNameValue;
      }

      const data = await adminAddUser(requestBody);

      if (!data?.ok) {
        const errorMsg = data?.error || "Неизвестная ошибка";
        notify.error(`Ошибка создания сотрудника: ${errorMsg}`);
        return;
      }

      setIsAddEmployeeModalOpen(false);
      setSelectedOrganization(null);
      setEmployeeFormData({
        email: "",
        full_name: "",
        password: "",
        hire_date: "",
        role: "employee",
        responsibility_area: "",
        position: "",
      });
      setShowPassword(false);
      await loadOrganizations();
      notifyEmailDelivery("Сотрудник успешно создан", data);
    } catch (err: any) {
      console.error("Error creating employee:", err);
      handleApiError(err, "Ошибка создания сотрудника");
    } finally {
      setAddingEmployee(false);
    }
  }

  // Просмотр детальной информации об организации
  async function handleViewOrganizationDetails(org: Organization) {
    setSelectedOrganization(org);
    setIsOrganizationDetailModalOpen(true);

    try {
      const orgs = await getOrganizations();
      const orgData = orgs.find((o) => o.id === org.id) ?? null;
      setOrganizationDetails(orgData);

      try {
        const employeesData = await getProfiles({ organization_id: org.id });
        setEmployees((employeesData || []) as any[]);
      } catch (empErr) {
        console.error("Error loading employees for org details:", empErr);
      }

      await loadOrganizationRecommendations(org.id);
    } catch (err: any) {
      console.error("Error loading organization details:", err);
      handleApiError(err, "Ошибка загрузки информации об организации");
    }
  }

  async function loadOrganizationRecommendations(organizationId: string) {
    setLoadingRecommendations(true);
    try {
      const data = await apiClient.getWithParams<{ items?: any[]; Items?: any[] }>(
        "/functions/v1/category-recommendations",
        { organization_id: organizationId },
      );
      const items = data.items ?? data.Items ?? [];
      setOrganizationRecommendations(items as any);
    } catch (err: any) {
      handleApiError(err, "Ошибка загрузки рекомендаций");
      setOrganizationRecommendations([]);
    } finally {
      setLoadingRecommendations(false);
    }
  }

  async function handleDeleteRecommendation(recommendationId: string) {
    if (!confirm('Вы уверены, что хотите удалить эту рекомендацию?')) return;

    setDeletingRecommendation(recommendationId);
    try {
      await apiClient.delete(`/functions/v1/category-recommendations/${recommendationId}`);
      notify.success("Рекомендация удалена");
      setOrganizationRecommendations((prev) =>
        prev.filter((r: any) => r.id !== recommendationId),
      );
    } catch (err: any) {
      handleApiError(err, "Ошибка удаления рекомендации");
    } finally {
      setDeletingRecommendation(null);
    }
  }

  function toggleOrgSelection(id: string) {
    setSelectedOrgIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    if (selectedOrgIds.size === organizations.length) {
      setSelectedOrgIds(new Set());
    } else {
      setSelectedOrgIds(new Set(organizations.map((o) => o.id)));
    }
  }

  async function handleBulkDelete() {
    if (selectedOrgIds.size === 0) return;
    const ids = Array.from(selectedOrgIds);
    const namesPreview = ids
      .slice(0, 5)
      .map((id) => organizations.find((o) => o.id === id)?.name ?? "—")
      .join(", ");
    const more = ids.length > 5 ? ` и ещё ${ids.length - 5}...` : "";
    if (
      !confirm(
        `Удалить ${ids.length} организаций?\n\n${namesPreview}${more}\n\nЭто действие необратимо.`
      )
    )
      return;

    setBulkDeleting(true);
    let successCount = 0;
    let failCount = 0;
    try {
      if (!authService.getToken()) {
        throw new Error("Сессия истекла. Пожалуйста, войдите снова.");
      }

      for (const id of ids) {
        try {
          const data = await adminDeleteOrganization(id);
          if (!data?.ok) {
            failCount++;
          } else {
            successCount++;
          }
        } catch {
          failCount++;
        }
      }

      setSelectedOrgIds(new Set());
      await loadOrganizations();
      if (failCount > 0) {
        notify.warn(
          `Удалено: ${successCount}. Ошибок: ${failCount}. Проверьте консоль.`,
        );
      } else {
        notify.success(`Успешно удалено организаций: ${successCount}`);
      }
    } catch (err: any) {
      console.error("Bulk delete error:", err);
      handleApiError(err, "Не удалось выполнить массовое удаление");
    } finally {
      setBulkDeleting(false);
    }
  }

  // Удаление организации
  async function handleDeleteOrganization(id: string, name: string) {
    if (role !== "super_admin") {
      notify.warn("Недостаточно прав. Ваша роль: " + role);
      return;
    }

    setDeleting(id);
    try {
      if (!authService.getToken()) {
        throw new Error("Сессия истекла. Пожалуйста, войдите снова.");
      }

      const data = await adminDeleteOrganization(id);

      if (data && data.ok === false) {
        throw new Error(data.error || "Ошибка удаления");
      }

      if (data?.ok) {
        notify.success(`Организация "${name}" успешно удалена.`);
        await loadOrganizations();
      }
    } catch (err: any) {
      console.error("Error deleting organization:", err);
      handleApiError(err, "Ошибка удаления организации");
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className="p-6 md:p-10 max-w-container mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-8 gap-4">
        <div>
          <h1 className="h2 mb-2">Компании</h1>
          <p className="text-gray-600 dark:text-gray-400">
            Управление клиентскими организациями
          </p>
        </div>
        <div className="flex items-center gap-2">
          {selectedOrgIds.size > 0 && (
            <Button
              variant="outline"
              onClick={handleBulkDelete}
              disabled={bulkDeleting}
              className="border-red-300 dark:border-red-700 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20"
            >
              {bulkDeleting
                ? `Удаление... (${selectedOrgIds.size})`
                : `Удалить выбранные (${selectedOrgIds.size})`}
            </Button>
          )}
          <Button
            onClick={() => {
              setLinkedAdminIdsCreate(new Set());
              setIsCreateModalOpen(true);
            }}
          >
            + Добавить компанию
          </Button>
        </div>
      </div>

      {/* Search */}
      <div className="mb-6">
        <Input
          placeholder="Поиск по названию или email..."
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setPage(1);
            setSelectedOrgIds(new Set());
          }}
        />
      </div>

      {/* Organizations List */}
      <Card padding="none" className="overflow-hidden">
        <div className="overflow-hidden">
          <table className="w-full table-fixed">
            <colgroup>
              <col className="w-[48px]" />
              <col className="w-[320px]" />
              <col className="w-[220px]" />
              <col className="w-[140px]" />
              <col className="w-[160px]" />
              <col className="w-[64px]" />
            </colgroup>
            <thead className="bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
              <tr>
                <th className="px-4 py-4">
                  <input
                    type="checkbox"
                    checked={
                      organizations.length > 0 &&
                      selectedOrgIds.size === organizations.length
                    }
                    onChange={toggleSelectAll}
                    className="w-4 h-4 text-primary border-gray-300 dark:border-gray-600 rounded focus:ring-primary cursor-pointer"
                    title="Выбрать все"
                  />
                </th>
                <th className="px-4 py-4 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Название
                </th>
                <th className="px-4 py-4 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Email
                </th>
                <th className="px-4 py-4 text-center text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Пользователи
                </th>
                <th className="px-4 py-4 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Статус
                </th>
                <th className="px-4 py-4 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Действия
                </th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-900 divide-y divide-gray-200 dark:divide-gray-700">
              {loading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-gray-500"
                  >
                    Загрузка...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-red-500"
                  >
                    {error}
                  </td>
                </tr>
              ) : organizations.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-gray-500"
                  >
                    {searchQuery
                      ? "Клиенты не найдены"
                      : "Клиентов пока нет"}
                  </td>
                </tr>
              ) : (
                organizations.map((org) => (
                  <OrganizationRow
                    key={org.id}
                    org={org}
                    isSelected={selectedOrgIds.has(org.id)}
                    onSelectChange={() => toggleOrgSelection(org.id)}
                    onDelete={handleDeleteOrganization}
                    onEdit={handleOpenEditModal}
                    onAddEmployee={handleOpenAddEmployeeModal}
                    onViewEmployees={handleViewEmployees}
                    onViewDetails={handleViewOrganizationDetails}
                    isDeleting={deleting === org.id}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="mt-4 flex items-center justify-between gap-4">
        <p className="text-sm text-gray-600 dark:text-gray-400">
          Показано {organizations.length === 0 && total === 0 ? 0 : (page - 1) * pageSize + 1}
          {"–"}
          {(page - 1) * pageSize + organizations.length} из {total}
        </p>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1 || loading}
            onClick={() => {
              setSelectedOrgIds(new Set());
              setPage((prev) => Math.max(1, prev - 1));
            }}
          >
            Назад
          </Button>
          <span className="text-sm text-gray-600 dark:text-gray-400">
            Страница {page}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={loading || page * pageSize >= total}
            onClick={() => {
              setSelectedOrgIds(new Set());
              setPage((prev) => prev + 1);
            }}
          >
            Далее
          </Button>
        </div>
      </div>

      {/* Create Organization Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false);
          setOrgAdminsLoadError(null);
          setLinkedAdminIdsCreate(new Set());
          setFormData({ name: "", email: "", bin: "", ...ORG_PROFILE_FORM_EMPTY });
        }}
        title="Добавить клиента"
        size="lg"
      >
        <div className="space-y-4">
          <Input
            label="Название компании"
            placeholder="Введите название..."
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
          />
          <Input
            label="Email"
            type="email"
            placeholder="contact@example.com"
            value={formData.email}
            onChange={(e) =>
              setFormData({ ...formData, email: e.target.value })
            }
          />
          <Input
            label="ИНН / БИН"
            placeholder="000000000000"
            value={formData.bin}
            onChange={(e) => setFormData({ ...formData, bin: e.target.value })}
          />

          <div className="border-t border-gray-200 dark:border-gray-700 pt-4 space-y-4">
            <h3 className="text-base font-semibold text-gray-900 dark:text-white">
              Идентификация и тип организации
            </h3>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Тип организации
              </label>
              <select
                value={formData.org_kind}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    org_kind: e.target.value as typeof formData.org_kind,
                  })
                }
                className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 transition-colors bg-white dark:bg-gray-800 text-gray-900 dark:text-white border-gray-300 dark:border-gray-600 focus:border-primary focus:ring-primary"
              >
                <option value="">Не указано</option>
                <option value="state">Государственная</option>
                <option value="private">Частная</option>
                <option value="ngo">НКО</option>
              </select>
            </div>
            <Input
              label="Форма собственности"
              placeholder="ГУ, КГУ, АО, ТОО…"
              value={formData.ownership_form}
              onChange={(e) =>
                setFormData({ ...formData, ownership_form: e.target.value })
              }
            />
            <Input
              label="Регион / область / город"
              placeholder="Для фильтрации и отчётности"
              value={formData.region}
              onChange={(e) => setFormData({ ...formData, region: e.target.value })}
            />
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Юридический адрес
              </label>
              <textarea
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                placeholder="Полный юридический адрес"
                rows={3}
                className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 transition-colors bg-white dark:bg-gray-800 text-gray-900 dark:text-white border-gray-300 dark:border-gray-600 focus:border-primary focus:ring-primary placeholder-gray-400 dark:placeholder-gray-500"
              />
            </div>
          </div>

          <div className="border-t border-gray-200 dark:border-gray-700 pt-4 space-y-4">
            <h3 className="text-base font-semibold text-gray-900 dark:text-white">Контакты</h3>
            <Input
              label="Телефон"
              type="tel"
              placeholder="+7…"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
            />
            <Input
              label="Веб-сайт"
              type="url"
              placeholder="https://…"
              value={formData.website}
              onChange={(e) => setFormData({ ...formData, website: e.target.value })}
            />
            <Input
              label="Контактное лицо (ФИО)"
              placeholder="Ответственный со стороны организации"
              value={formData.contact_person}
              onChange={(e) =>
                setFormData({ ...formData, contact_person: e.target.value })
              }
            />
          </div>

          <div className="border-t border-gray-200 dark:border-gray-700 pt-4 space-y-4">
            <h3 className="text-base font-semibold text-gray-900 dark:text-white">
              Масштаб и отрасль
            </h3>
            <Input
              label="Количество сотрудников"
              type="number"
              min={0}
              step={1}
              placeholder="Целое число"
              value={formData.employee_count}
              onChange={(e) =>
                setFormData({ ...formData, employee_count: e.target.value })
              }
            />
            <Input
              label="Отрасль / сфера деятельности"
              placeholder="Образование, здравоохранение, госуправление…"
              value={formData.industry}
              onChange={(e) => setFormData({ ...formData, industry: e.target.value })}
            />
          </div>

          <div className="border-t border-gray-200 dark:border-gray-700 pt-4 space-y-3">
            <h3 className="text-base font-semibold text-gray-900 dark:text-white">
              Привязать org-admin
            </h3>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Выберите администраторов организаций, которым будет доступна эта компания.
            </p>
            {orgAdminsLoading ? (
              <p className="text-sm text-gray-500 dark:text-gray-400">Загрузка списка…</p>
            ) : orgAdminsLoadError ? (
              <p className="text-sm text-red-400 dark:text-red-300">{orgAdminsLoadError}</p>
            ) : orgAdmins.length === 0 ? (
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Нет пользователей с ролью org_admin. Назначьте роль «Администратор организации» сотруднику в
                этой или другой организации.
              </p>
            ) : (
              <div className="max-h-48 overflow-y-auto space-y-2 rounded-lg border border-gray-200 dark:border-gray-600 p-3">
                {orgAdmins.map((a) => (
                  <label key={a.id} className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={linkedAdminIdsCreate.has(a.id)}
                      onChange={() => {
                        setLinkedAdminIdsCreate((prev) => {
                          const next = new Set(prev);
                          if (next.has(a.id)) next.delete(a.id);
                          else next.add(a.id);
                          return next;
                        });
                      }}
                      className="mt-1 rounded border-gray-300 dark:border-gray-600"
                    />
                    <span className="text-sm text-gray-900 dark:text-white">
                      {a.full_name || a.email || a.id}
                      {a.email && a.full_name ? (
                        <span className="text-gray-500 dark:text-gray-400"> · {a.email}</span>
                      ) : null}
                    </span>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => {
              setIsCreateModalOpen(false);
              setOrgAdminsLoadError(null);
              setLinkedAdminIdsCreate(new Set());
              setFormData({ name: "", email: "", bin: "", ...ORG_PROFILE_FORM_EMPTY });
            }}
            disabled={creating}
          >
            Отмена
          </Button>
          <Button onClick={handleCreateOrganization} disabled={creating}>
            {creating ? "Создание..." : "Создать"}
          </Button>
        </ModalFooter>
      </Modal>

      {/* Edit Organization Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setOrgAdminsLoadError(null);
          setSelectedOrganization(null);
          setEmployees([]);
          setEditOrgAdminSearchQuery("");
          setSelectedAdminIds([]);
          setEmployeeSearchQuery("");
          setQuickAssignEmail("");
        }}
        title="Редактировать организацию"
        size="lg"
      >
        <div className="space-y-6">
          {/* Информация об организации */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
              Информация об организации
            </h3>
            <Input
              label="Название компании"
              placeholder="Введите название..."
              value={editFormData.name}
              onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
              required
            />
            <Input
              label="Email"
              type="email"
              placeholder="contact@example.com"
              value={editFormData.email}
              onChange={(e) =>
                setEditFormData({ ...editFormData, email: e.target.value })
              }
            />
            <Input
              label="ИНН / БИН"
              placeholder="000000000000"
              value={editFormData.bin}
              onChange={(e) => setEditFormData({ ...editFormData, bin: e.target.value })}
            />
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Статус
              </label>
              <select
                value={editFormData.status}
                onChange={(e) => setEditFormData({ ...editFormData, status: e.target.value })}
                className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 transition-colors bg-white dark:bg-gray-800 text-gray-900 dark:text-white border-gray-300 dark:border-gray-600 focus:border-primary focus:ring-primary"
              >
                <option value="active">Активна</option>
                <option value="suspended">Приостановлена</option>
              </select>
            </div>
          </div>

          <div className="space-y-4 border-t border-gray-200 dark:border-gray-700 pt-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
              Идентификация и тип организации
            </h3>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Тип организации
              </label>
              <select
                value={editFormData.org_kind}
                onChange={(e) =>
                  setEditFormData({
                    ...editFormData,
                    org_kind: e.target.value as typeof editFormData.org_kind,
                  })
                }
                className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 transition-colors bg-white dark:bg-gray-800 text-gray-900 dark:text-white border-gray-300 dark:border-gray-600 focus:border-primary focus:ring-primary"
              >
                <option value="">Не указано</option>
                <option value="state">Государственная</option>
                <option value="private">Частная</option>
                <option value="ngo">НКО</option>
              </select>
            </div>
            <Input
              label="Форма собственности"
              placeholder="ГУ, КГУ, АО, ТОО…"
              value={editFormData.ownership_form}
              onChange={(e) =>
                setEditFormData({ ...editFormData, ownership_form: e.target.value })
              }
            />
            <Input
              label="Регион / область / город"
              placeholder="Для фильтрации и отчётности"
              value={editFormData.region}
              onChange={(e) =>
                setEditFormData({ ...editFormData, region: e.target.value })
              }
            />
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Юридический адрес
              </label>
              <textarea
                value={editFormData.address}
                onChange={(e) =>
                  setEditFormData({ ...editFormData, address: e.target.value })
                }
                placeholder="Полный юридический адрес"
                rows={3}
                className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 transition-colors bg-white dark:bg-gray-800 text-gray-900 dark:text-white border-gray-300 dark:border-gray-600 focus:border-primary focus:ring-primary placeholder-gray-400 dark:placeholder-gray-500"
              />
            </div>
          </div>

          <div className="space-y-4 border-t border-gray-200 dark:border-gray-700 pt-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Контакты</h3>
            <Input
              label="Телефон"
              type="tel"
              placeholder="+7…"
              value={editFormData.phone}
              onChange={(e) =>
                setEditFormData({ ...editFormData, phone: e.target.value })
              }
            />
            <Input
              label="Веб-сайт"
              type="url"
              placeholder="https://…"
              value={editFormData.website}
              onChange={(e) =>
                setEditFormData({ ...editFormData, website: e.target.value })
              }
            />
            <Input
              label="Контактное лицо (ФИО)"
              placeholder="Ответственный со стороны организации"
              value={editFormData.contact_person}
              onChange={(e) =>
                setEditFormData({ ...editFormData, contact_person: e.target.value })
              }
            />
          </div>

          <div className="space-y-4 border-t border-gray-200 dark:border-gray-700 pt-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
              Масштаб и отрасль
            </h3>
            <Input
              label="Количество сотрудников"
              type="number"
              min={0}
              step={1}
              placeholder="Целое число"
              value={editFormData.employee_count}
              onChange={(e) =>
                setEditFormData({ ...editFormData, employee_count: e.target.value })
              }
            />
            <Input
              label="Отрасль / сфера деятельности"
              placeholder="Образование, здравоохранение, госуправление…"
              value={editFormData.industry}
              onChange={(e) =>
                setEditFormData({ ...editFormData, industry: e.target.value })
              }
            />
          </div>

          <div className="space-y-4 border-t border-gray-200 dark:border-gray-700 pt-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
              Привязать org-admin
            </h3>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Администраторы организаций с доступом к этой компании в панели org-admin.
            </p>
            {orgAdminsLoading ? (
              <p className="text-sm text-gray-500 dark:text-gray-400">Загрузка списка…</p>
            ) : orgAdminsLoadError ? (
              <p className="text-sm text-red-400 dark:text-red-300">{orgAdminsLoadError}</p>
            ) : orgAdmins.length === 0 ? (
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Нет пользователей с ролью org_admin. Назначьте роль «Администратор организации» сотруднику в
                этой или другой организации.
              </p>
            ) : (
              <div className="space-y-3">
                {selectedAdminIds.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-1">
                    {editLinkedAdmins.map((admin) => (
                      <span
                        key={admin.id}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-600 text-white text-xs"
                      >
                        {admin.full_name || admin.email || admin.id}
                        <button
                          type="button"
                          className="leading-none hover:opacity-80 focus:outline-none focus:ring-2 focus:ring-white/50 rounded"
                          onClick={() => toggleEditOrgAdmin(admin.id)}
                          aria-label={`Убрать ${admin.full_name || admin.email}`}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                <div className="relative">
                  <Search
                    className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
                    aria-hidden
                  />
                  <input
                    type="search"
                    value={editOrgAdminSearchQuery}
                    onChange={(e) => setEditOrgAdminSearchQuery(e.target.value)}
                    placeholder="Поиск по имени, email, организации"
                    className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 py-2 pl-9 pr-3 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
                <div className="max-h-52 overflow-y-auto rounded-lg border border-gray-200 dark:border-gray-600 divide-y divide-gray-200 dark:divide-gray-700">
                  <div className="p-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400 mb-2">
                      ПРИВЯЗАНЫ
                    </p>
                    {editLinkedAdmins.length === 0 ? (
                      <p className="text-xs text-gray-500 dark:text-gray-400 py-1">
                        Нет выбранных
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {editLinkedAdmins.map((a) => (
                          <li key={a.id}>
                            <label className="flex items-start gap-3 cursor-pointer group">
                              <input
                                type="checkbox"
                                checked={selectedAdminIds.includes(a.id)}
                                onChange={() => toggleEditOrgAdmin(a.id)}
                                className="mt-1 rounded border-gray-300 dark:border-gray-600 text-primary focus:ring-primary"
                              />
                              <span className="min-w-0 flex-1">
                                <span className="text-sm text-gray-900 dark:text-white">
                                  {a.full_name || "—"} · {a.email || "—"}
                                </span>
                                <span className="block text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                  {a.organizations?.name ?? "—"}
                                </span>
                              </span>
                            </label>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className="p-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400 mb-2">
                      ОСТАЛЬНЫЕ
                    </p>
                    {editOtherAdmins.length === 0 ? (
                      <p className="text-xs text-gray-500 dark:text-gray-400 py-1">
                        {editOrgAdminSearchQuery.trim()
                          ? "Никого не найдено"
                          : "Все доступные администраторы уже привязаны"}
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {editOtherAdmins.map((a) => (
                          <li key={a.id}>
                            <label className="flex items-start gap-3 cursor-pointer group">
                              <input
                                type="checkbox"
                                checked={selectedAdminIds.includes(a.id)}
                                onChange={() => toggleEditOrgAdmin(a.id)}
                                className="mt-1 rounded border-gray-300 dark:border-gray-600 text-primary focus:ring-primary"
                              />
                              <span className="min-w-0 flex-1">
                                <span className="text-sm text-gray-900 dark:text-white">
                                  {a.full_name || "—"} · {a.email || "—"}
                                </span>
                                <span className="block text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                  {a.organizations?.name ?? "—"}
                                </span>
                              </span>
                            </label>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Сотрудники организации */}
          <div className="space-y-4 border-t border-gray-200 dark:border-gray-700 pt-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                Сотрудники организации ({employees.length})
              </h3>
            </div>
            
            {/* Быстрое назначение роли по email */}
            <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg space-y-3">
              <h4 className="text-sm font-medium text-gray-900 dark:text-white">
                Быстрое назначение роли по email
              </h4>
              <div className="flex gap-2">
                <Input
                  placeholder="Введите email сотрудника (например: sh@gmail.com)"
                  value={quickAssignEmail}
                  onChange={(e) => setQuickAssignEmail(e.target.value)}
                  className="flex-1"
                />
                <select
                  value={quickAssignRole}
                  onChange={(e) => setQuickAssignRole(e.target.value as "employee" | "org_admin")}
                  className="px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 transition-colors bg-white dark:bg-gray-800 text-gray-900 dark:text-white border-gray-300 dark:border-gray-600 focus:border-primary focus:ring-primary"
                >
                  <option value="employee">Сотрудник</option>
                  <option value="org_admin">Администратор организации</option>
                </select>
                <Button
                  onClick={async () => {
                    if (!quickAssignEmail.trim() || !selectedOrganization) {
                      notify.warn("Введите email сотрудника");
                      return;
                    }

                    setQuickAssigning(true);
                    try {
                      const allEmployees = await getProfiles({
                        organization_id: selectedOrganization.id,
                      });
                      const emailQuery = quickAssignEmail.trim().toLowerCase();
                      const foundEmployees = (allEmployees ?? []).filter(
                        (p: any) => (p.email ?? "").toLowerCase().includes(emailQuery),
                      );

                      if (foundEmployees.length === 0) {
                        notify.warn(
                          `Сотрудник с email ${quickAssignEmail.trim()} не найден в этой организации`,
                        );
                        return;
                      }

                      if (foundEmployees.length > 1) {
                        notify.warn("Найдено несколько сотрудников. Используйте более точный email.");
                        return;
                      }

                      const employee = foundEmployees[0];

                      const data = await adminUpdateUser({
                        user_id: employee.id,
                        role: quickAssignRole,
                        responsibility_area:
                          quickAssignRole === "org_admin"
                            ? (employee as any).responsibility_area || null
                            : null,
                      });

                      if (!data?.ok) {
                        throw new Error(data?.error || "Не удалось обновить роль");
                      }

                      const updatedEmployees = await getProfiles({
                        organization_id: selectedOrganization.id,
                      });
                      setEmployees((updatedEmployees || []) as any[]);

                      setQuickAssignEmail("");
                      notify.success(
                        `Роль успешно изменена для ${employee.email} на "${
                          quickAssignRole === "org_admin" ? "Администратор организации" : "Сотрудник"
                        }"`,
                      );
                    } catch (err: any) {
                      console.error("Error assigning role:", err);
                      handleApiError(err, "Ошибка назначения роли");
                    } finally {
                      setQuickAssigning(false);
                    }
                  }}
                  disabled={quickAssigning || !quickAssignEmail.trim()}
                  size="sm"
                >
                  {quickAssigning ? "Назначение..." : "Назначить роль"}
                </Button>
              </div>
            </div>

            {/* Поиск в таблице */}
            <Input
              placeholder="Поиск сотрудника по имени или email..."
              value={employeeSearchQuery}
              onChange={(e) => setEmployeeSearchQuery(e.target.value)}
            />

            {loadingEmployees ? (
              <div className="text-center py-4 text-gray-500">Загрузка сотрудников...</div>
            ) : employees.length === 0 ? (
              <div className="text-center py-4 text-gray-500">
                В этой организации пока нет сотрудников
              </div>
            ) : (
              <div className="overflow-x-auto max-h-96 overflow-y-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 sticky top-0">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                        Имя
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                        Email
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                        Роль
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                        Действия
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white dark:bg-gray-900 divide-y divide-gray-200 dark:divide-gray-700">
                    {employees
                      .filter((emp) => {
                        if (!employeeSearchQuery.trim()) return true;
                        const query = employeeSearchQuery.toLowerCase();
                        return (
                          (emp.full_name || "").toLowerCase().includes(query) ||
                          (emp.email || "").toLowerCase().includes(query)
                        );
                      })
                      .map((employee) => (
                        <EmployeeRowInEditModal
                          key={employee.id}
                          employee={employee}
                          onUpdate={async () => {
                            if (selectedOrganization) {
                              try {
                                const data = await getProfiles({
                                  organization_id: selectedOrganization.id,
                                });
                                setEmployees((data || []) as any[]);
                              } catch (err) {
                                console.error("Error reloading employees:", err);
                              }
                            }
                          }}
                        />
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => {
              setIsEditModalOpen(false);
              setOrgAdminsLoadError(null);
              setSelectedOrganization(null);
              setEmployees([]);
              setEditOrgAdminSearchQuery("");
              setSelectedAdminIds([]);
              setEmployeeSearchQuery("");
              setQuickAssignEmail("");
            }}
            disabled={updating}
          >
            Отмена
          </Button>
          <Button onClick={handleUpdateOrganization} disabled={updating}>
            {updating ? "Сохранение..." : "Сохранить"}
          </Button>
        </ModalFooter>
      </Modal>

      {/* Add Employee Modal */}
      <Modal
        isOpen={isAddEmployeeModalOpen}
        onClose={() => {
          setIsAddEmployeeModalOpen(false);
          setSelectedOrganization(null);
          setShowPassword(false);
        }}
        title={`Добавить сотрудника${selectedOrganization ? ` в "${selectedOrganization.name}"` : ""}`}
        size="md"
      >
        <div className="space-y-4">
          <Input
            label="Email"
            type="email"
            placeholder="employee@example.com"
            value={employeeFormData.email}
            onChange={(e) =>
              setEmployeeFormData({ ...employeeFormData, email: e.target.value })
            }
            required
          />
          <Input
            label="Имя"
            placeholder="Иван Иванов"
            value={employeeFormData.full_name}
            onChange={(e) =>
              setEmployeeFormData({ ...employeeFormData, full_name: e.target.value })
            }
          />
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Пароль <span className="text-red-500">*</span>
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Input
                  type={showPassword ? "text" : "password"}
                  placeholder="Надёжный пароль"
                  value={employeeFormData.password}
                  onChange={(e) =>
                    setEmployeeFormData({ ...employeeFormData, password: e.target.value })
                  }
                  required
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 focus:outline-none"
                  title={showPassword ? "Скрыть пароль" : "Показать пароль"}
                >
                  {showPassword ? (
                    <svg
                      className="w-5 h-5"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"
                      />
                    </svg>
                  ) : (
                    <svg
                      className="w-5 h-5"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                      />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                      />
                    </svg>
                  )}
                </button>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  const newPassword = generatePassword();
                  setEmployeeFormData({ ...employeeFormData, password: newPassword });
                }}
                className="whitespace-nowrap"
                title="Сгенерировать пароль"
              >
                🔑 Сгенерировать
              </Button>
            </div>
            <PasswordStrengthMeter password={employeeFormData.password} />
          </div>
          <Input
            label="Дата приёма на работу"
            type="date"
            value={employeeFormData.hire_date}
            onChange={(e) =>
              setEmployeeFormData({ ...employeeFormData, hire_date: e.target.value })
            }
          />
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Роль
            </label>
            <select
              value={employeeFormData.role}
              onChange={(e) =>
                setEmployeeFormData({
                  ...employeeFormData,
                  role: e.target.value as "employee" | "org_admin",
                })
              }
              className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 transition-colors bg-white dark:bg-gray-800 text-gray-900 dark:text-white border-gray-300 dark:border-gray-600 focus:border-primary focus:ring-primary"
            >
              <option value="employee">Сотрудник</option>
              <option value="org_admin">Администратор организации</option>
            </select>
          </div>
          {employeeFormData.role === "org_admin" && (
            <Input
              label="Должность"
              placeholder="Например: Специалист по охране труда"
              value={employeeFormData.position}
              onChange={(e) =>
                setEmployeeFormData({
                  ...employeeFormData,
                  position: e.target.value,
                })
              }
            />
          )}
        </div>
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => {
              setIsAddEmployeeModalOpen(false);
              setSelectedOrganization(null);
              setShowPassword(false);
            }}
            disabled={addingEmployee}
          >
            Отмена
          </Button>
          <Button onClick={handleAddEmployee} disabled={addingEmployee}>
            {addingEmployee ? "Создание..." : "Создать сотрудника"}
          </Button>
        </ModalFooter>
      </Modal>

      {/* View Employees Modal */}
      <Modal
        isOpen={isViewEmployeesModalOpen}
        onClose={() => {
          setIsViewEmployeesModalOpen(false);
          setSelectedOrganization(null);
          setEmployees([]);
        }}
        title={`Сотрудники организации${selectedOrganization ? ` "${selectedOrganization.name}"` : ""}`}
        size="lg"
      >
        <div className="space-y-4">
          {loadingEmployees ? (
            <div className="text-center py-8 text-gray-500">Загрузка сотрудников...</div>
          ) : employees.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              В этой организации пока нет сотрудников
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                      Имя
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                      Email
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                      Роль
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                      Дата приёма
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                      Действия
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white dark:bg-gray-900 divide-y divide-gray-200 dark:divide-gray-700">
                  {employees.map((employee) => (
                    <tr key={employee.id} className="hover:bg-gray-50 dark:hover:bg-gray-800">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="text-sm font-medium text-gray-900 dark:text-white">
                          {employee.full_name || "—"}
                        </p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="text-sm text-gray-600 dark:text-gray-400">
                          {employee.email || "—"}
                        </p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <Badge
                          variant={employee.role === "org_admin" ? "info" : "neutral"}
                          size="sm"
                        >
                          {employee.role === "org_admin" ? "Админ организации" : "Сотрудник"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="text-sm text-gray-600 dark:text-gray-400">
                          {employee.hire_date
                            ? new Date(employee.hire_date).toLocaleDateString("ru-RU")
                            : "—"}
                        </p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleOpenEditEmployeeModal(employee)}
                          >
                            Редактировать
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteEmployee(
                              employee.id,
                              employee.full_name || "",
                              employee.email || ""
                            )}
                            disabled={deletingEmployee === employee.id}
                            className="text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
                          >
                            {deletingEmployee === employee.id ? (
                              "Удаление..."
                            ) : (
                              <svg
                                className="w-4 h-4"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                />
                              </svg>
                            )}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => {
              setIsViewEmployeesModalOpen(false);
              setSelectedOrganization(null);
              setEmployees([]);
            }}
          >
            Закрыть
          </Button>
        </ModalFooter>
      </Modal>

      {/* Edit Employee Modal */}
      <Modal
        isOpen={isEditEmployeeModalOpen}
        onClose={() => {
          setIsEditEmployeeModalOpen(false);
          setEditingEmployee(null);
          setEditEmployeeFormData({
            full_name: "",
            role: "employee",
            responsibility_area: "",
            position: "",
            password: "",
          });
          setShowPasswordInEdit(false);
        }}
        title="Редактировать сотрудника"
        size="md"
      >
        <div className="space-y-4">
          <Input
            label="Имя"
            placeholder="Иван Иванов"
            value={editEmployeeFormData.full_name}
            onChange={(e) =>
              setEditEmployeeFormData({ ...editEmployeeFormData, full_name: e.target.value })
            }
          />
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Роль
            </label>
            <select
              value={editEmployeeFormData.role}
              onChange={(e) =>
                setEditEmployeeFormData({
                  ...editEmployeeFormData,
                  role: e.target.value as "employee" | "org_admin",
                })
              }
              className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 transition-colors bg-white dark:bg-gray-800 text-gray-900 dark:text-white border-gray-300 dark:border-gray-600 focus:border-primary focus:ring-primary"
            >
              <option value="employee">Сотрудник</option>
              <option value="org_admin">Администратор организации</option>
            </select>
          </div>
          {editEmployeeFormData.role === "org_admin" && (
            <Input
              label="Должность"
              placeholder="Например: Специалист по охране труда"
              value={editEmployeeFormData.position}
              onChange={(e) =>
                setEditEmployeeFormData({
                  ...editEmployeeFormData,
                  position: e.target.value,
                })
              }
            />
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Новый пароль (оставьте пустым, чтобы не менять)
            </label>
            <div className="relative">
              <input
                type={showPasswordInEdit ? 'text' : 'password'}
                placeholder="Введите новый пароль"
                value={editEmployeeFormData.password}
                onChange={(e) =>
                  setEditEmployeeFormData({
                    ...editEmployeeFormData,
                    password: e.target.value,
                  })
                }
                className="w-full px-4 py-2 pr-10 border rounded-lg focus:outline-none focus:ring-2 transition-colors bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 border-gray-300 dark:border-gray-600 focus:border-primary focus:ring-primary"
              />
              <button
                type="button"
                onClick={() => setShowPasswordInEdit(!showPasswordInEdit)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 focus:outline-none transition-colors"
                aria-label={showPasswordInEdit ? 'Скрыть пароль' : 'Показать пароль'}
              >
                {showPasswordInEdit ? (
                  <svg
                    className="w-5 h-5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"
                    />
                  </svg>
                ) : (
                  <svg
                    className="w-5 h-5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                    />
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                    />
                  </svg>
                )}
              </button>
            </div>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              Оставьте поле пустым, если не хотите менять пароль
            </p>
          </div>
        </div>
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => {
              setIsEditEmployeeModalOpen(false);
              setEditingEmployee(null);
            }}
            disabled={updatingEmployee}
          >
            Отмена
          </Button>
          <Button onClick={handleUpdateEmployee} disabled={updatingEmployee}>
            {updatingEmployee ? "Сохранение..." : "Сохранить"}
          </Button>
        </ModalFooter>
      </Modal>

      {/* Модальное окно детальной информации об организации */}
      <Modal
        isOpen={isOrganizationDetailModalOpen}
        onClose={() => {
          setIsOrganizationDetailModalOpen(false);
          setSelectedOrganization(null);
          setOrganizationDetails(null);
          setOrganizationRecommendations([]);
          setEmployees([]);
        }}
        title={`Информация об организации: ${selectedOrganization?.name || ''}`}
        size="lg"
      >
        <div className="space-y-6">
          {/* Основная информация об организации */}
          {organizationDetails && (
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                Основная информация
              </h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Название</p>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">
                    {organizationDetails.name || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Email</p>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">
                    {organizationDetails.email || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">ИНН / БИН</p>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">
                    {organizationDetails.bin || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Статус</p>
                  <Badge
                    variant={organizationDetails.status === 'active' ? 'success' : 'warning'}
                    size="sm"
                  >
                    {organizationDetails.status === 'active' ? 'Активна' : 'Приостановлена'}
                  </Badge>
                </div>
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Дата создания</p>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">
                    {new Date(organizationDetails.created_at).toLocaleDateString('ru-RU', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Тип</p>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">
                    {organizationDetails.type === 'client' ? 'Клиент' : 'Поставщик'}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Тип (гос / частная / НКО)</p>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">
                    {formatOrgKindLabel(organizationDetails.org_kind)}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Форма собственности</p>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">
                    {organizationDetails.ownership_form || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Регион / область / город</p>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">
                    {organizationDetails.region || '—'}
                  </p>
                </div>
                <div className="col-span-2">
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Юридический адрес</p>
                  <p className="text-sm font-medium text-gray-900 dark:text-white whitespace-pre-wrap">
                    {organizationDetails.address || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Телефон</p>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">
                    {organizationDetails.phone || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Веб-сайт</p>
                  <p className="text-sm font-medium text-gray-900 dark:text-white break-all">
                    {organizationDetails.website || '—'}
                  </p>
                </div>
                <div className="col-span-2">
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Контактное лицо</p>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">
                    {organizationDetails.contact_person || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Сотрудников (учётное число)</p>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">
                    {organizationDetails.employee_count != null ? organizationDetails.employee_count : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Отрасль / сфера</p>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">
                    {organizationDetails.industry || '—'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Сотрудники */}
          <div className="space-y-4 border-t border-gray-200 dark:border-gray-700 pt-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
              Сотрудники ({employees.length})
            </h3>
            {employees.length === 0 ? (
              <p className="text-sm text-gray-500 dark:text-gray-400">
                В организации пока нет сотрудников
              </p>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {employees.map((emp) => (
                  <div
                    key={emp.id}
                    className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-lg"
                  >
                    <div>
                      <p className="text-sm font-medium text-gray-900 dark:text-white">
                        {emp.full_name || '—'}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">{emp.email}</p>
                    </div>
                    <Badge
                      variant={emp.role === 'org_admin' ? 'info' : 'neutral'}
                      size="sm"
                    >
                      {emp.role === 'org_admin' ? 'Админ организации' : 'Сотрудник'}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Рекомендации */}
          <div className="space-y-4 border-t border-gray-200 dark:border-gray-700 pt-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
              Рекомендации для организации
            </h3>
            {loadingRecommendations ? (
              <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                Загрузка рекомендаций...
              </div>
            ) : organizationRecommendations.length === 0 ? (
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Для этой организации пока нет рекомендаций
              </p>
            ) : (
              <div className="space-y-4 max-h-96 overflow-y-auto">
                {organizationRecommendations.map((rec) => (
                  <Card
                    key={rec.id}
                    padding="md"
                    className="border-l-4 border-l-primary"
                  >
                    <div className="space-y-3">
                      {/* Заголовок и статус */}
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            {rec.category && (
                              <Badge variant="info" size="sm">
                                {rec.category.icon || '📋'} {rec.category.name}
                              </Badge>
                            )}
                            <Badge
                              variant={rec.status === 'active' ? 'success' : 'warning'}
                              size="sm"
                            >
                              {rec.status === 'active' ? 'Активный' : 'Неактивный'}
                            </Badge>
                            <span className="text-xs text-gray-500 dark:text-gray-400">
                              Приоритет: {rec.priority}
                            </span>
                          </div>
                          <p className="text-sm text-gray-900 dark:text-white leading-relaxed">
                            {rec.message}
                          </p>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteRecommendation(rec.id)}
                          disabled={deletingRecommendation === rec.id}
                          className="text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300"
                        >
                          {deletingRecommendation === rec.id ? (
                            <span className="text-xs">Удаление...</span>
                          ) : (
                            <svg
                              className="w-4 h-4"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                              />
                            </svg>
                          )}
                        </Button>
                      </div>

                      {/* Товары */}
                      {rec.items && rec.items.length > 0 && (
                        <div className="pt-2 border-t border-gray-200 dark:border-gray-700">
                          <p className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">
                            📦 Связанные товары:
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {rec.items.map((item: any, idx: number) => (
                              <Badge key={idx} variant="info" size="sm">
                                {item.item?.title || 'Неизвестный товар'}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Период действия */}
                      {(rec.valid_from || rec.valid_to) && (
                        <div className="pt-2 border-t border-gray-200 dark:border-gray-700">
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            📅 Период действия:
                            {rec.valid_from && (
                              <span className="ml-1">
                                с {new Date(rec.valid_from).toLocaleDateString('ru-RU')}
                              </span>
                            )}
                            {rec.valid_to && (
                              <span className="ml-1">
                                по {new Date(rec.valid_to).toLocaleDateString('ru-RU')}
                              </span>
                            )}
                          </p>
                        </div>
                      )}

                      {/* Дата создания */}
                      <div className="pt-2 border-t border-gray-200 dark:border-gray-700">
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          Создано: {new Date(rec.created_at).toLocaleDateString('ru-RU', {
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </div>
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => {
              setIsOrganizationDetailModalOpen(false);
              setSelectedOrganization(null);
              setOrganizationDetails(null);
              setOrganizationRecommendations([]);
              setEmployees([]);
            }}
          >
            Закрыть
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  );
}

/* ===== Employee Row in Edit Modal ===== */
function EmployeeRowInEditModal({
  employee,
  onUpdate,
}: {
  employee: any;
  onUpdate: () => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState({
    role: employee.role || "employee",
    position: employee.position || "",
  });
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    setSaving(true);
    try {
      const data = await adminUpdateUser({
        user_id: employee.id,
        role: editData.role,
        position:
          editData.role === "org_admin" && editData.position?.trim()
            ? editData.position.trim()
            : null,
      });

      if (!data?.ok) {
        throw new Error(data?.error || "Не удалось обновить роль");
      }

      setIsEditing(false);
      await onUpdate();
    } catch (err: any) {
      console.error("Error updating employee role:", err);
      handleApiError(err, "Ошибка обновления роли");
    } finally {
      setSaving(false);
    }
  }

  if (isEditing) {
    return (
      <tr className="bg-gray-50 dark:bg-gray-800">
        <td className="px-4 py-3" colSpan={4}>
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Роль
              </label>
              <select
                value={editData.role}
                onChange={(e) =>
                  setEditData({ ...editData, role: e.target.value as "employee" | "org_admin" })
                }
                className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 transition-colors bg-white dark:bg-gray-800 text-gray-900 dark:text-white border-gray-300 dark:border-gray-600 focus:border-primary focus:ring-primary"
              >
                <option value="employee">Сотрудник</option>
                <option value="org_admin">Администратор организации</option>
              </select>
            </div>
            {editData.role === "org_admin" && (
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Должность
                </label>
                <input
                  type="text"
                  value={editData.position ?? ""}
                  onChange={(e) =>
                    setEditData({ ...editData, position: e.target.value })
                  }
                  placeholder="Например: Специалист по охране труда"
                  className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 transition-colors bg-white dark:bg-gray-800 text-gray-900 dark:text-white border-gray-300 dark:border-gray-600 focus:border-primary focus:ring-primary"
                />
              </div>
            )}
            <div className="flex gap-2">
              <Button size="sm" onClick={handleSave} disabled={saving}>
                {saving ? "Сохранение..." : "Сохранить"}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setIsEditing(false);
                  setEditData({
                    role: employee.role || "employee",
                    position: employee.position || "",
                  });
                }}
                disabled={saving}
              >
                Отмена
              </Button>
            </div>
          </div>
        </td>
      </tr>
    );
  }

  return (
    <tr className="hover:bg-gray-50 dark:hover:bg-gray-800">
      <td className="px-4 py-3 whitespace-nowrap">
        <p className="text-sm font-medium text-gray-900 dark:text-white">
          {employee.full_name || "—"}
        </p>
      </td>
      <td className="px-4 py-3 whitespace-nowrap">
        <p className="text-sm text-gray-600 dark:text-gray-400">{employee.email || "—"}</p>
      </td>
      <td className="px-4 py-3 whitespace-nowrap">
        <Badge
          variant={employee.role === "org_admin" ? "info" : "neutral"}
          size="sm"
        >
          {employee.role === "org_admin" ? "Админ организации" : "Сотрудник"}
        </Badge>
      </td>
      <td className="px-4 py-3 whitespace-nowrap">
        <Button variant="ghost" size="sm" onClick={() => setIsEditing(true)}>
          Изменить роль
        </Button>
      </td>
    </tr>
  );
}

/* ===== Row component ===== */
function OrganizationRow({
  org,
  isSelected,
  onSelectChange,
  onDelete,
  onEdit,
  onAddEmployee,
  onViewEmployees,
  onViewDetails,
  isDeleting,
}: {
  org: Organization;
  isSelected?: boolean;
  onSelectChange?: () => void;
  onDelete: (id: string, name: string) => void;
  onEdit: (org: Organization) => void;
  onAddEmployee: (org: Organization) => void;
  onViewEmployees: (org: Organization) => void;
  onViewDetails: (org: Organization) => void;
  isDeleting?: boolean;
}) {
  const [userCount, setUserCount] = useState<number | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    async function loadUserCount() {
      try {
        const profiles = await getProfiles({ organization_id: org.id });
        setUserCount(profiles?.length ?? 0);
      } catch {
        setUserCount(0);
      }
    }
    loadUserCount();
  }, [org.id]);

  useEffect(() => {
    if (!dropdownOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current && !triggerRef.current.contains(target)) {
        const menu = document.querySelector(`[data-actions-menu="${org.id}"]`);
        if (!menu?.contains(target)) setDropdownOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDropdownOpen(false);
    };
    document.addEventListener("click", handleClickOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("click", handleClickOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [dropdownOpen, org.id]);

  const closeDropdown = () => setDropdownOpen(false);

  return (
    <tr className="hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
      <td className="px-4 py-4">
        <input
          type="checkbox"
          checked={!!isSelected}
          onChange={onSelectChange}
          className="w-4 h-4 text-primary border-gray-300 dark:border-gray-600 rounded focus:ring-primary cursor-pointer"
          onClick={(e) => e.stopPropagation()}
        />
      </td>
      <td className="min-w-0 px-4 py-3">
        <div className="min-w-0">
          <button
            onClick={() => onViewDetails(org)}
            title={org.name}
            className="block w-full min-w-0 truncate text-left text-sm font-medium text-gray-900 dark:text-white hover:text-primary transition-colors"
          >
            {org.name}
          </button>
        </div>
      </td>
      <td className="px-4 py-4 min-w-0">
        <div className="min-w-0">
          <span
            className="block truncate text-sm text-gray-600 dark:text-gray-400"
            title={org.email || undefined}
          >
            {org.email || "—"}
          </span>
        </div>
      </td>
      <td className="px-4 py-4 text-center whitespace-nowrap">
        <span
          className="text-sm text-gray-900 dark:text-white"
          title={userCount !== null ? `${userCount} сотрудник${userCount === 1 ? "" : userCount < 5 ? "а" : "ов"}` : undefined}
        >
          {userCount !== null ? `${userCount} чел.` : "..."}
        </span>
      </td>
      <td className="px-4 py-3 whitespace-nowrap">
        <Badge
          variant={org.status === "active" ? "success" : "warning"}
          size="sm"
        >
          {org.status === "active" ? "Активна" : "Приостановлена"}
        </Badge>
      </td>
      <td className="px-4 py-3 whitespace-nowrap text-right">
        <div className="relative flex justify-end">
          <button
            ref={triggerRef}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setDropdownOpen((v) => !v);
            }}
            className="h-8 w-8 inline-flex items-center justify-center rounded-md text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-gray-900 dark:hover:text-white transition-colors focus:outline-none focus:ring-2 focus:ring-primary/30"
            aria-haspopup="menu"
            aria-expanded={dropdownOpen}
          >
            ⋯
          </button>
          {dropdownOpen &&
            createPortal(
              <div
                data-actions-menu={org.id}
                className="fixed z-[9999] w-56 rounded-xl border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 p-1.5 shadow-xl"
                style={{
                  top: (triggerRef.current?.getBoundingClientRect().bottom ?? 0) + 4,
                  left: Math.max(8, (triggerRef.current?.getBoundingClientRect().right ?? 0) - 224),
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    onViewEmployees(org);
                    closeDropdown();
                  }}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 focus:bg-gray-100 dark:focus:bg-gray-700 outline-none transition-colors"
                >
                  <Users className="h-5 w-5 shrink-0 text-gray-500 dark:text-gray-400" />
                  Сотрудники
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onAddEmployee(org);
                    closeDropdown();
                  }}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 focus:bg-gray-100 dark:focus:bg-gray-700 outline-none transition-colors"
                >
                  <UserPlus className="h-5 w-5 shrink-0 text-gray-500 dark:text-gray-400" />
                  + Сотрудник
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onEdit(org);
                    closeDropdown();
                  }}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 focus:bg-gray-100 dark:focus:bg-gray-700 outline-none transition-colors"
                >
                  <Pencil className="h-5 w-5 shrink-0 text-gray-500 dark:text-gray-400" />
                  Редактировать
                </button>
                <div className="my-1 border-t border-gray-200 dark:border-gray-600" />
                <button
                  type="button"
                  onClick={() => {
                    onDelete(org.id, org.name);
                    closeDropdown();
                  }}
                  disabled={isDeleting}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 focus:bg-red-50 dark:focus:bg-red-900/20 outline-none disabled:opacity-50 transition-colors"
                >
                  <Trash2 className="h-5 w-5 shrink-0" />
                  {isDeleting ? "Удаление..." : "Удалить"}
                </button>
              </div>,
              document.body
            )}
        </div>
      </td>
    </tr>
  );
}
