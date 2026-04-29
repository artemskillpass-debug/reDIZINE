import { useState, useEffect } from "react";
import Card from "@/shared/ui/Card";
import Button from "@/shared/ui/Button";
import Input from "@/shared/ui/Input";
import Badge from "@/shared/ui/Badge";
import Modal, { ModalFooter } from "@/shared/ui/Modal";
import { authService } from "@/lib/authService";
import { adminDeleteOrganization } from "@/shared/api/usersApi";
import { useAuthInfo } from "@/hooks/useAuthInfo";
import { getOrganizations, getProfiles } from "@/shared/api/backendReads";
import { apiClient } from "@/lib/apiClient";
import { handleApiError } from "@/lib/handleNotImplemented";
import { notify } from "@/lib/notify";

type Organization = {
  id: string;
  name: string;
  email: string | null;
  status?: string;
  created_at: string;
  bin?: string | null;
};

export default function SuperAdminOrganizations() {
  const { role, email: userEmail } = useAuthInfo();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Форма создания
  const [formData, setFormData] = useState({ name: "", email: "", bin: "" });
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    loadOrganizations();
  }, []);

  async function loadOrganizations() {
    setLoading(true);
    setError(null);
    try {
      const items = await getOrganizations();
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
          bin: null,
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
      });
      notify.success("Организация создана");
      setFormData({ name: "", email: "", bin: "" });
      setIsCreateModalOpen(false);
      await loadOrganizations();
    } catch (err) {
      handleApiError(err, "Не удалось создать организацию");
    } finally {
      setCreating(false);
    }
  }

  // Удаление организации (backend API)
  async function handleDeleteOrganization(id: string, name: string) {
    if (role !== "super_admin") {
      alert("Недостаточно прав. Ваша роль: " + role);
      return;
    }

    setDeleting(id);
    try {
      if (!authService.getToken()) {
        throw new Error("Сессия истекла. Пожалуйста, войдите снова.");
      }

      const data = await adminDeleteOrganization(id);

      console.log("[Delete Organization] Response:", data);

      if (data && data.ok === false) {
        const errorMsg = data.error || "Неизвестная ошибка";
        const errorWhere = data.where || "";

        if (
          errorWhere.includes("auth:forbidden") ||
          errorMsg.includes("not super_admin") ||
          errorMsg.includes("Forbidden")
        ) {
          throw new Error(
            `Доступ запрещен: Вы не являетесь супер-админом.\n\n` +
              `Проверьте:\n` +
              `• Ваша роль в таблице profiles: 'super_admin'\n` +
              `• Ваш email в списке SUPER_ADMIN_EMAILS\n` +
              `• Ваши права в таблице rbac_user_roles\n\n` +
              `Текущий пользователь: ${userEmail ?? "—"}\n` +
              `Детали ошибки: ${errorMsg}`
          );
        }

        if (errorWhere.includes("target:not-found")) {
          throw new Error(`Организация не найдена: ${errorMsg}`);
        }

        if (errorWhere.includes("input:validate")) {
          throw new Error(`Неверные данные: ${errorMsg}`);
        }

        if (errorWhere.includes("auth:")) {
          throw new Error(`Ошибка авторизации: ${errorMsg}`);
        }

        throw new Error(`Ошибка удаления (${errorWhere}): ${errorMsg}`);
      }

      if (data?.ok) {
        const usersAffected = data?.usersAffected || 0;
        if (usersAffected > 0) {
          alert(
            `Организация "${name}" успешно удалена. Пользователи (${usersAffected}) отвязаны от организации.`
          );
        } else {
          alert(`Организация "${name}" успешно удалена.`);
        }

        await loadOrganizations();
      } else {
        throw new Error("Неизвестный ответ от сервера");
      }
    } catch (err: any) {
      console.error("Full error deleting organization:", err);
      alert(
        `Ошибка удаления организации: ${err?.message || "Неизвестная ошибка"}`
      );
    } finally {
      setDeleting(null);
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
          <h1 className="h2 mb-2">Организации</h1>
          <p className="text-gray-600 dark:text-gray-400">
            Управление всеми организациями на платформе
          </p>
        </div>
        <Button onClick={() => setIsCreateModalOpen(true)}>
          + Добавить организацию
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
                      ? "Организации не найдены"
                      : "Организаций пока нет"}
                  </td>
                </tr>
              ) : (
                filteredOrgs.map((org) => (
                  <OrganizationRow
                    key={org.id}
                    org={org}
                    onDelete={handleDeleteOrganization}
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
          setFormData({ name: "", email: "", bin: "" });
        }}
        title="Добавить организацию"
        size="md"
      >
        <div className="space-y-4">
          <Input
            label="Название организации"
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
        </div>
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => {
              setIsCreateModalOpen(false);
              setFormData({ name: "", email: "", bin: "" });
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
    </div>
  );
}

/* ===== Row component ===== */
function OrganizationRow({
  org,
  onDelete,
  isDeleting,
}: {
  org: Organization;
  onDelete: (id: string, name: string) => void;
  isDeleting?: boolean;
}) {
  const [userCount, setUserCount] = useState<number | null>(null);

  useEffect(() => {
    async function loadUserCount() {
      try {
        const profiles = await getProfiles({ organization_id: org.id });
        setUserCount(profiles.length);
      } catch {
        setUserCount(0);
      }
    }
    loadUserCount();
  }, [org.id]);

  return (
    <tr className="hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
      <td className="px-6 py-4 whitespace-nowrap">
        <p className="text-sm font-medium text-gray-900 dark:text-white">
          {org.name}
        </p>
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
