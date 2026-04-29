import { useState, useEffect } from "react";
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
import { authService } from "@/lib/authService";
import { useAuthInfo } from "@/hooks/useAuthInfo";
import { adminAddUser, adminDeleteOrganization } from "@/shared/api/usersApi";
import { getOrganizations, getProfiles } from "@/shared/api/backendReads";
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
  responsible_person_phone?: string | null;
  responsible_person_email?: string | null;
  accountant_phone?: string | null;
  accountant_email?: string | null;
  tech_specialist_phone?: string | null;
  tech_specialist_email?: string | null;
  manager_phone?: string | null;
  manager_email?: string | null;
  office_phone?: string | null;
  office_email?: string | null;
};

export default function SuperAdminCompaniesVendors() {
  const { role } = useAuthInfo();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingOrganization, setEditingOrganization] = useState<Organization | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Форма создания
  const [formData, setFormData] = useState({ 
    name: "", 
    email: "", 
    bin: "",
    responsible_person_phone: "",
    responsible_person_email: "",
    accountant_phone: "",
    accountant_email: "",
    tech_specialist_phone: "",
    tech_specialist_email: "",
    manager_phone: "",
    manager_email: "",
    office_phone: "",
    office_email: ""
  });
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [isAddVendorModalOpen, setIsAddVendorModalOpen] = useState(false);
  const [selectedOrganization, setSelectedOrganization] = useState<Organization | null>(null);
  const [vendorFormData, setVendorFormData] = useState({
    email: "",
    full_name: "",
    password: "",
  });
  const [addingVendor, setAddingVendor] = useState(false);
  const [isOrganizationDetailModalOpen, setIsOrganizationDetailModalOpen] = useState(false);
  const [organizationDetails, setOrganizationDetails] = useState<any>(null);
  const [vendors, setVendors] = useState<any[]>([]);
  const [loadingVendors, setLoadingVendors] = useState(false);
  const [quickAssignEmail, setQuickAssignEmail] = useState("");
  const [quickAssigning, setQuickAssigning] = useState(false);

  useEffect(() => {
    loadOrganizations();
  }, []);

  async function loadOrganizations() {
    setLoading(true);
    setError(null);
    try {
      const items = await getOrganizations({ type: "vendor" });
      const sorted = [...items].sort((a, b) => {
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
          type: (o.type as Organization["type"]) ?? "vendor",
          responsible_person_phone: o.responsible_person_phone ?? null,
          responsible_person_email: o.responsible_person_email ?? null,
          accountant_phone: o.accountant_phone ?? null,
          accountant_email: o.accountant_email ?? null,
          tech_specialist_phone: o.tech_specialist_phone ?? null,
          tech_specialist_email: o.tech_specialist_email ?? null,
          manager_phone: o.manager_phone ?? null,
          manager_email: o.manager_email ?? null,
          office_phone: o.office_phone ?? null,
          office_email: o.office_email ?? null,
        })),
      );
    } catch (err: any) {
      console.error("Error loading organizations:", err);
      setError(err?.message || "Ошибка загрузки организаций");
      setOrganizations([]);
    } finally {
      setLoading(false);
    }
  }

  // Создание организации (продавца)
  async function handleCreateOrganization() {
    if (!formData.name.trim()) {
      notify.warn("Введите название организации");
      return;
    }

    setCreating(true);
    try {
      await apiClient.post("/functions/v1/organizations", {
        name: formData.name.trim(),
        email: formData.email.trim() || null,
        bin: formData.bin?.trim() || null,
        type: "vendor",
        responsible_person_phone: formData.responsible_person_phone || null,
        responsible_person_email: formData.responsible_person_email || null,
        accountant_phone: formData.accountant_phone || null,
        accountant_email: formData.accountant_email || null,
        tech_specialist_phone: formData.tech_specialist_phone || null,
        tech_specialist_email: formData.tech_specialist_email || null,
        manager_phone: formData.manager_phone || null,
        manager_email: formData.manager_email || null,
        office_phone: formData.office_phone || null,
        office_email: formData.office_email || null,
      });
      notify.success("Продавец создан");
      setIsCreateModalOpen(false);
      await loadOrganizations();
    } catch (err: any) {
      handleApiError(err, "Не удалось создать организацию");
    } finally {
      setCreating(false);
    }
  }

  // Редактирование организации
  function handleEditOrganization(org: Organization) {
    setEditingOrganization(org);
    setFormData({
      name: org.name || "",
      email: org.email || "",
      bin: org.bin || "",
      responsible_person_phone: org.responsible_person_phone || "",
      responsible_person_email: org.responsible_person_email || "",
      accountant_phone: org.accountant_phone || "",
      accountant_email: org.accountant_email || "",
      tech_specialist_phone: org.tech_specialist_phone || "",
      tech_specialist_email: org.tech_specialist_email || "",
      manager_phone: org.manager_phone || "",
      manager_email: org.manager_email || "",
      office_phone: org.office_phone || "",
      office_email: org.office_email || "",
    });
    setIsEditModalOpen(true);
  }

  async function handleUpdateOrganization() {
    if (!editingOrganization) return;
    if (!formData.name.trim()) {
      notify.warn("Введите название организации");
      return;
    }

    setCreating(true);
    try {
      await apiClient.patch(`/functions/v1/organizations/${editingOrganization.id}`, {
        name: formData.name.trim(),
        email: formData.email.trim() || null,
        bin: formData.bin?.trim() || null,
        responsible_person_phone: formData.responsible_person_phone || null,
        responsible_person_email: formData.responsible_person_email || null,
        accountant_phone: formData.accountant_phone || null,
        accountant_email: formData.accountant_email || null,
        tech_specialist_phone: formData.tech_specialist_phone || null,
        tech_specialist_email: formData.tech_specialist_email || null,
        manager_phone: formData.manager_phone || null,
        manager_email: formData.manager_email || null,
        office_phone: formData.office_phone || null,
        office_email: formData.office_email || null,
      });
      notify.success("Продавец обновлён");
      setIsEditModalOpen(false);
      setEditingOrganization(null);
      await loadOrganizations();
    } catch (err: any) {
      handleApiError(err, "Не удалось обновить организацию");
    } finally {
      setCreating(false);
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

  // Добавление продавца к организации
  function handleOpenAddVendorModal(org: Organization) {
    setSelectedOrganization(org);
    setVendorFormData({
      email: "",
      full_name: "",
      password: "",
    });
    setIsAddVendorModalOpen(true);
  }

  async function handleAddVendor() {
    if (!selectedOrganization) return;

    if (!vendorFormData.email.trim() || !vendorFormData.password.trim()) {
      notify.warn("Введите email и пароль");
      return;
    }

    const passwordCheck = validatePasswordPolicy(vendorFormData.password);
    if (!passwordCheck.valid) {
      notify.warn(passwordPolicyHint());
      return;
    }

    setAddingVendor(true);
    try {
      const requestBody: Record<string, any> = {
        email: vendorFormData.email.trim(),
        password: vendorFormData.password.trim(),
        org_id: selectedOrganization.id,
        make_org_admin: false,
        role: "vendor",
      };

      const fullNameValue = vendorFormData.full_name.trim();
      if (fullNameValue) {
        requestBody.fullName = fullNameValue;
        requestBody.full_name = fullNameValue;
      }

      const data = await adminAddUser(requestBody);

      if (!data?.ok) {
        const errorMsg = data?.error || "Неизвестная ошибка";
        notify.error(`Ошибка создания продавца: ${errorMsg}`);
        return;
      }

      if (data.user_id) {
        try {
          await apiClient.patch(`/functions/v1/profiles/${data.user_id}`, {
            role: "vendor",
            organization_id: selectedOrganization.id,
          });
        } catch (roleErr) {
          console.warn("Не удалось назначить роль vendor:", roleErr);
        }
      }

      setIsAddVendorModalOpen(false);
      setSelectedOrganization(null);
      setVendorFormData({
        email: "",
        full_name: "",
        password: "",
      });
      await loadOrganizations();
      notifyEmailDelivery("Продавец успешно создан", data);
    } catch (err: any) {
      console.error("Error creating vendor:", err);
      handleApiError(err, "Ошибка создания продавца");
    } finally {
      setAddingVendor(false);
    }
  }

  // Просмотр детальной информации об организации продавца
  async function handleViewOrganizationDetails(org: Organization) {
    setSelectedOrganization(org);
    setIsOrganizationDetailModalOpen(true);

    try {
      const orgs = await getOrganizations({ type: "vendor" });
      const orgData = orgs.find((o) => o.id === org.id) ?? null;
      setOrganizationDetails(orgData);

      setLoadingVendors(true);
      const vendorsData = await getProfiles({ organization_id: org.id });
      setVendors((vendorsData || []) as any[]);
    } catch (err: any) {
      console.error('Error loading organization details:', err);
      handleApiError(err, 'Ошибка загрузки информации об организации');
    } finally {
      setLoadingVendors(false);
    }
  }

  const filteredOrgs = organizations.filter(
    (org) =>
      org.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (org.email && org.email.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="p-6 md:p-10 max-w-container mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-8 gap-4">
        <div>
          <h1 className="h2 mb-2">Продавцы</h1>
          <p className="text-gray-600 dark:text-gray-400">
            Управление поставщиками товаров
          </p>
        </div>
        <Button onClick={() => setIsCreateModalOpen(true)}>
          + Добавить продавца
        </Button>
      </div>

      {/* Search */}
      <div className="mb-6">
        <Input
          placeholder="Поиск по названию или email..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {/* Organizations List */}
      <Card padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
              <tr>
                <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Название
                </th>
                <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Email
                </th>
                <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Пользователи
                </th>
                <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Статус
                </th>
                <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Создано
                </th>
                <th className="px-6 py-4 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Действия
                </th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-900 divide-y divide-gray-200 dark:divide-gray-700">
              {loading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-8 text-center text-gray-500"
                  >
                    Загрузка...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-8 text-center text-red-500"
                  >
                    {error}
                  </td>
                </tr>
              ) : filteredOrgs.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-8 text-center text-gray-500"
                  >
                    {searchQuery
                      ? "Продавцы не найдены"
                      : "Продавцов пока нет"}
                  </td>
                </tr>
              ) : (
                filteredOrgs.map((org) => (
                  <OrganizationRow
                    key={org.id}
                    org={org}
                    onEdit={handleEditOrganization}
                    onDelete={handleDeleteOrganization}
                    onAddVendor={handleOpenAddVendorModal}
                    onViewDetails={handleViewOrganizationDetails}
                    isDeleting={deleting === org.id}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Create Organization Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false);
          setFormData({ 
            name: "", 
            email: "", 
            bin: "",
            responsible_person_phone: "",
            responsible_person_email: "",
            accountant_phone: "",
            accountant_email: "",
            tech_specialist_phone: "",
            tech_specialist_email: "",
            manager_phone: "",
            manager_email: "",
            office_phone: "",
            office_email: ""
          });
        }}
        title="Добавить продавца"
        size="md"
      >
        <div className="space-y-4">
          <Input
            label="Название компании *"
            placeholder="Введите название..."
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
          />
          <Input
            label="Email компании"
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

          <div className="border-t border-gray-200 dark:border-gray-700 pt-4 mt-4">
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">
              Контактная информация
            </h3>
            
            <div className="space-y-4">
              <div>
                <p className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Ответственное лицо
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    label="Телефон"
                    type="tel"
                    placeholder="+7 (XXX) XXX-XX-XX"
                    value={formData.responsible_person_phone}
                    onChange={(e) => setFormData({ ...formData, responsible_person_phone: e.target.value })}
                  />
                  <Input
                    label="Email"
                    type="email"
                    placeholder="responsible@example.com"
                    value={formData.responsible_person_email}
                    onChange={(e) => setFormData({ ...formData, responsible_person_email: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Бухгалтерия
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    label="Телефон"
                    type="tel"
                    placeholder="+7 (XXX) XXX-XX-XX"
                    value={formData.accountant_phone}
                    onChange={(e) => setFormData({ ...formData, accountant_phone: e.target.value })}
                  />
                  <Input
                    label="Email"
                    type="email"
                    placeholder="accountant@example.com"
                    value={formData.accountant_email}
                    onChange={(e) => setFormData({ ...formData, accountant_email: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Технический специалист
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    label="Телефон"
                    type="tel"
                    placeholder="+7 (XXX) XXX-XX-XX"
                    value={formData.tech_specialist_phone}
                    onChange={(e) => setFormData({ ...formData, tech_specialist_phone: e.target.value })}
                  />
                  <Input
                    label="Email"
                    type="email"
                    placeholder="tech@example.com"
                    value={formData.tech_specialist_email}
                    onChange={(e) => setFormData({ ...formData, tech_specialist_email: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Менеджер
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    label="Телефон"
                    type="tel"
                    placeholder="+7 (XXX) XXX-XX-XX"
                    value={formData.manager_phone}
                    onChange={(e) => setFormData({ ...formData, manager_phone: e.target.value })}
                  />
                  <Input
                    label="Email"
                    type="email"
                    placeholder="manager@example.com"
                    value={formData.manager_email}
                    onChange={(e) => setFormData({ ...formData, manager_email: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Канцелярия
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    label="Телефон"
                    type="tel"
                    placeholder="+7 (XXX) XXX-XX-XX"
                    value={formData.office_phone}
                    onChange={(e) => setFormData({ ...formData, office_phone: e.target.value })}
                  />
                  <Input
                    label="Email"
                    type="email"
                    placeholder="office@example.com"
                    value={formData.office_email}
                    onChange={(e) => setFormData({ ...formData, office_email: e.target.value })}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => {
              setIsCreateModalOpen(false);
              setFormData({ 
                name: "", 
                email: "", 
                bin: "",
                responsible_person_phone: "",
                responsible_person_email: "",
                accountant_phone: "",
                accountant_email: "",
                tech_specialist_phone: "",
                tech_specialist_email: "",
                manager_phone: "",
                manager_email: "",
                office_phone: "",
                office_email: ""
              });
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
          setEditingOrganization(null);
          setFormData({ 
            name: "", 
            email: "", 
            bin: "",
            responsible_person_phone: "",
            responsible_person_email: "",
            accountant_phone: "",
            accountant_email: "",
            tech_specialist_phone: "",
            tech_specialist_email: "",
            manager_phone: "",
            manager_email: "",
            office_phone: "",
            office_email: ""
          });
        }}
        title="Редактировать продавца"
        size="md"
      >
        <div className="space-y-4">
          <Input
            label="Название компании *"
            placeholder="Введите название..."
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
          />
          <Input
            label="Email компании"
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

          <div className="border-t border-gray-200 dark:border-gray-700 pt-4 mt-4">
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">
              Контактная информация
            </h3>
            
            <div className="space-y-4">
              <div>
                <p className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Ответственное лицо
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    label="Телефон"
                    type="tel"
                    placeholder="+7 (XXX) XXX-XX-XX"
                    value={formData.responsible_person_phone}
                    onChange={(e) => setFormData({ ...formData, responsible_person_phone: e.target.value })}
                  />
                  <Input
                    label="Email"
                    type="email"
                    placeholder="responsible@example.com"
                    value={formData.responsible_person_email}
                    onChange={(e) => setFormData({ ...formData, responsible_person_email: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Бухгалтерия
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    label="Телефон"
                    type="tel"
                    placeholder="+7 (XXX) XXX-XX-XX"
                    value={formData.accountant_phone}
                    onChange={(e) => setFormData({ ...formData, accountant_phone: e.target.value })}
                  />
                  <Input
                    label="Email"
                    type="email"
                    placeholder="accountant@example.com"
                    value={formData.accountant_email}
                    onChange={(e) => setFormData({ ...formData, accountant_email: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Технический специалист
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    label="Телефон"
                    type="tel"
                    placeholder="+7 (XXX) XXX-XX-XX"
                    value={formData.tech_specialist_phone}
                    onChange={(e) => setFormData({ ...formData, tech_specialist_phone: e.target.value })}
                  />
                  <Input
                    label="Email"
                    type="email"
                    placeholder="tech@example.com"
                    value={formData.tech_specialist_email}
                    onChange={(e) => setFormData({ ...formData, tech_specialist_email: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Менеджер
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    label="Телефон"
                    type="tel"
                    placeholder="+7 (XXX) XXX-XX-XX"
                    value={formData.manager_phone}
                    onChange={(e) => setFormData({ ...formData, manager_phone: e.target.value })}
                  />
                  <Input
                    label="Email"
                    type="email"
                    placeholder="manager@example.com"
                    value={formData.manager_email}
                    onChange={(e) => setFormData({ ...formData, manager_email: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Канцелярия
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    label="Телефон"
                    type="tel"
                    placeholder="+7 (XXX) XXX-XX-XX"
                    value={formData.office_phone}
                    onChange={(e) => setFormData({ ...formData, office_phone: e.target.value })}
                  />
                  <Input
                    label="Email"
                    type="email"
                    placeholder="office@example.com"
                    value={formData.office_email}
                    onChange={(e) => setFormData({ ...formData, office_email: e.target.value })}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => {
              setIsEditModalOpen(false);
              setEditingOrganization(null);
              setFormData({ 
                name: "", 
                email: "", 
                bin: "",
                responsible_person_phone: "",
                responsible_person_email: "",
                accountant_phone: "",
                accountant_email: "",
                tech_specialist_phone: "",
                tech_specialist_email: "",
                manager_phone: "",
                manager_email: "",
                office_phone: "",
                office_email: ""
              });
            }}
            disabled={creating}
          >
            Отмена
          </Button>
          <Button onClick={handleUpdateOrganization} disabled={creating}>
            {creating ? "Сохранение..." : "Сохранить"}
          </Button>
        </ModalFooter>
      </Modal>

      {/* Add Vendor Modal */}
      <Modal
        isOpen={isAddVendorModalOpen}
        onClose={() => {
          setIsAddVendorModalOpen(false);
          setSelectedOrganization(null);
        }}
        title={`Добавить продавца${selectedOrganization ? ` в "${selectedOrganization.name}"` : ""}`}
        size="md"
      >
        <div className="space-y-4">
          <Input
            label="Email *"
            type="email"
            placeholder="vendor@example.com"
            value={vendorFormData.email}
            onChange={(e) =>
              setVendorFormData({ ...vendorFormData, email: e.target.value })
            }
            required
          />
          <Input
            label="Имя"
            placeholder="Иван Иванов"
            value={vendorFormData.full_name}
            onChange={(e) =>
              setVendorFormData({ ...vendorFormData, full_name: e.target.value })
            }
          />
          <div>
            <Input
              label="Пароль *"
              type="password"
              placeholder="Надёжный пароль"
              value={vendorFormData.password}
              onChange={(e) =>
                setVendorFormData({ ...vendorFormData, password: e.target.value })
              }
              required
            />
            <PasswordStrengthMeter password={vendorFormData.password} />
          </div>
        </div>
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => {
              setIsAddVendorModalOpen(false);
              setSelectedOrganization(null);
            }}
            disabled={addingVendor}
          >
            Отмена
          </Button>
          <Button onClick={handleAddVendor} disabled={addingVendor}>
            {addingVendor ? "Создание..." : "Создать продавца"}
          </Button>
        </ModalFooter>
      </Modal>

      {/* Модальное окно детальной информации об организации продавца */}
      <Modal
        isOpen={isOrganizationDetailModalOpen}
        onClose={() => {
          setIsOrganizationDetailModalOpen(false);
          setSelectedOrganization(null);
          setOrganizationDetails(null);
          setVendors([]);
          setQuickAssignEmail("");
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
                    Продавец
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Пользователи организации */}
          <div className="space-y-4 border-t border-gray-200 dark:border-gray-700 pt-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                Пользователи ({vendors.length})
              </h3>
            </div>

            {/* Быстрое назначение роли vendor по email */}
            <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg space-y-3">
              <h4 className="text-sm font-medium text-gray-900 dark:text-white">
                Назначить роль "Продавец" существующему сотруднику
              </h4>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Введите email сотрудника, которому нужно назначить роль "Продавец" в этой организации.
                Сотрудник должен уже существовать в системе (может быть из другой организации).
              </p>
              <div className="flex gap-2">
                <Input
                  placeholder="Введите email сотрудника (например: employee@example.com)"
                  value={quickAssignEmail}
                  onChange={(e) => setQuickAssignEmail(e.target.value)}
                  className="flex-1"
                />
                <Button
                  onClick={async () => {
                    if (!quickAssignEmail.trim() || !selectedOrganization) {
                      notify.warn("Введите email сотрудника");
                      return;
                    }

                    setQuickAssigning(true);
                    try {
                      const allUsers = await getProfiles();
                      const emailQuery = quickAssignEmail.trim().toLowerCase();
                      const foundUsers = (allUsers ?? []).filter(
                        (p: any) => (p.email ?? "").toLowerCase().includes(emailQuery),
                      );

                      if (foundUsers.length === 0) {
                        notify.warn(
                          `Пользователь с email ${quickAssignEmail.trim()} не найден в системе. Сначала создайте пользователя.`,
                        );
                        return;
                      }

                      if (foundUsers.length > 1) {
                        notify.warn("Найдено несколько пользователей. Используйте более точный email.");
                        return;
                      }

                      const user = foundUsers[0];

                      await apiClient.patch(`/functions/v1/profiles/${user.id}`, {
                        role: "vendor",
                        organization_id: selectedOrganization.id,
                      });
                      notify.success(`Роль "Продавец" назначена ${user.email}`);
                      setQuickAssignEmail("");
                    } catch (err: any) {
                      console.error("Error assigning vendor role:", err);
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

            {loadingVendors ? (
              <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                Загрузка пользователей...
              </div>
            ) : vendors.length === 0 ? (
              <p className="text-sm text-gray-500 dark:text-gray-400">
                В организации пока нет пользователей
              </p>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {vendors.map((vendor) => (
                  <div
                    key={vendor.id}
                    className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-lg"
                  >
                    <div>
                      <p className="text-sm font-medium text-gray-900 dark:text-white">
                        {vendor.full_name || '—'}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">{vendor.email}</p>
                      <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                        Создан: {new Date(vendor.created_at).toLocaleDateString('ru-RU')}
                      </p>
                    </div>
                    <Badge 
                      variant={vendor.role === 'vendor' ? 'info' : vendor.role === 'org_admin' ? 'warning' : 'neutral'} 
                      size="sm"
                    >
                      {vendor.role === 'vendor' ? 'Продавец' : 
                       vendor.role === 'org_admin' ? 'Админ организации' : 
                       vendor.role === 'employee' ? 'Сотрудник' : 
                       vendor.role || '—'}
                    </Badge>
                  </div>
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
              setVendors([]);
              setQuickAssignEmail("");
            }}
          >
            Закрыть
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  );
}

/* ===== Row component ===== */
function OrganizationRow({
  org,
  onEdit,
  onDelete,
  onAddVendor,
  onViewDetails,
  isDeleting,
}: {
  org: Organization;
  onEdit: (org: Organization) => void;
  onDelete: (id: string, name: string) => void;
  onAddVendor: (org: Organization) => void;
  onViewDetails: (org: Organization) => void;
  isDeleting?: boolean;
}) {
  const [userCount, setUserCount] = useState<number | null>(null);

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

  return (
    <tr className="hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
      <td className="px-6 py-4 whitespace-nowrap">
        <button
          onClick={() => onViewDetails(org)}
          className="text-sm font-medium text-gray-900 dark:text-white hover:text-primary transition-colors text-left"
        >
          {org.name}
        </button>
      </td>
      <td className="px-6 py-4 whitespace-nowrap">
        <p className="text-sm text-gray-600 dark:text-gray-400">
          {org.email || "—"}
        </p>
      </td>
      <td className="px-6 py-4 whitespace-nowrap">
        <p className="text-sm text-gray-900 dark:text-white">
          {userCount !== null ? userCount : "..."}
        </p>
      </td>
      <td className="px-6 py-4 whitespace-nowrap">
        <Badge
          variant={org.status === "active" ? "success" : "warning"}
          size="sm"
        >
          {org.status === "active" ? "Активна" : "Приостановлена"}
        </Badge>
      </td>
      <td className="px-6 py-4 whitespace-nowrap">
        <p className="text-sm text-gray-600 dark:text-gray-400">
          {new Date(org.created_at).toLocaleDateString("ru-RU")}
        </p>
      </td>
      <td className="px-6 py-4 whitespace-nowrap text-right">
        <div className="flex items-center justify-end space-x-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onAddVendor(org)}
            className="text-primary hover:text-primary/80"
          >
            + Продавец
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onEdit(org)}
          >
            Редактировать
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onDelete(org.id, org.name)}
            disabled={isDeleting}
          >
            {isDeleting ? "Удаление..." : "Удалить"}
          </Button>
        </div>
      </td>
    </tr>
  );
}



