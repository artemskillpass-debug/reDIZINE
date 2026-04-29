// import { useState, useEffect } from 'react'
// import Card from '@/shared/ui/Card'
// import Button from '@/shared/ui/Button'
// import Input from '@/shared/ui/Input'
// import Badge from '@/shared/ui/Badge'
// import Modal, { ModalFooter } from '@/shared/ui/Modal'
// import { adminAddUser, adminDeleteUser } from '@/shared/api/usersApi'
// import { getOrganizations, getUsersPaginated } from '@/shared/api/backendReads'
// import { apiClient } from '@/lib/apiClient'
// import { handleApiError } from '@/lib/handleNotImplemented'
// import { notify } from '@/lib/notify'

// type Employee = {
//   id: string
//   full_name: string | null
//   email: string | null
//   role: string | null
//   organization_id: string | null
//   organization_name: string | null
//   created_at: string
//   hire_date: string | null
// }

// export default function SuperAdminCompaniesEmployees() {
//   const [employees, setEmployees] = useState<Employee[]>([])
//   const [loading, setLoading] = useState(true)
//   const [error, setError] = useState<string | null>(null)
//   const [searchQuery, setSearchQuery] = useState('')
//   const [page, setPage] = useState(1)
//   const [pageSize] = useState(25)
//   const [total, setTotal] = useState(0)
  
//   // Модальные окна
//   const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
//   const [isEditModalOpen, setIsEditModalOpen] = useState(false)
//   const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null)
  
//   // Состояния для форм
//   const [creating, setCreating] = useState(false)
//   const [updating, setUpdating] = useState(false)
//   const [deleting, setDeleting] = useState<string | null>(null)
  
//   // Форма создания
//   const [createFormData, setCreateFormData] = useState({
//     full_name: '',
//     email: '',
//     password: '',
//     organization_id: '',
//   })
  
//   // Форма редактирования
//   const [editFormData, setEditFormData] = useState({
//     email: '',
//   })
  
//   // Список организаций для выбора
//   const [organizations, setOrganizations] = useState<Array<{ id: string; name: string }>>([])

//   useEffect(() => {
//     loadOrganizations()
//   }, [])

//   useEffect(() => {
//     const timeoutId = window.setTimeout(() => {
//       loadEmployees()
//     }, 250)
//     return () => window.clearTimeout(timeoutId)
//   }, [page, searchQuery])

//   async function loadOrganizations() {
//     try {
//       const orgs = await getOrganizations()
//       const sorted = [...orgs].sort((a, b) =>
//         (a.name ?? '').localeCompare(b.name ?? '', 'ru'),
//       )
//       setOrganizations(sorted.map((o) => ({ id: o.id, name: o.name ?? '' })))
//     } catch (err) {
//       console.error('Error loading organizations:', err)
//     }
//   }

//   async function loadEmployees() {
//     setLoading(true)
//     setError(null)
//     try {
//       const [usersPage, orgsRaw] = await Promise.all([
//         getUsersPaginated({
//           role: 'employee,org_admin',
//           search: searchQuery.trim() || undefined,
//           page,
//           page_size: pageSize,
//         }),
//         getOrganizations(),
//       ])

//       const organizationsMap = new Map<string, string>(
//         (orgsRaw ?? []).map((org) => [org.id, org.name ?? '']),
//       )

//       const employeesData = (usersPage.items ?? [])
//         .map((emp: any) => ({
//           id: emp.id,
//           full_name: emp.full_name ?? null,
//           email: emp.email ?? null,
//           role: emp.role ?? null,
//           organization_id: emp.organization_id ?? null,
//           organization_name: emp.organization_id
//             ? organizationsMap.get(emp.organization_id) || null
//             : null,
//           created_at: emp.created_at ?? '',
//           hire_date: emp.hire_date ?? null,
//         }))
//         .sort((a, b) => {
//           const ta = a.created_at ? new Date(a.created_at).getTime() : 0
//           const tb = b.created_at ? new Date(b.created_at).getTime() : 0
//           return tb - ta
//         })

//       setEmployees(employeesData)
//       setTotal(usersPage.total)
//     } catch (err: any) {
//       console.error('Error loading employees:', err)
//       setError(err?.message || 'Ошибка загрузки сотрудников')
//       setEmployees([])
//       setTotal(0)
//     } finally {
//       setLoading(false)
//     }
//   }

//   async function handleCreateEmployee() {
//     if (!createFormData.full_name.trim()) {
//       notify.warn('Введите имя сотрудника')
//       return
//     }
//     if (!createFormData.email.trim()) {
//       notify.warn('Введите email')
//       return
//     }
//     if (!createFormData.password.trim() || createFormData.password.length < 6) {
//       notify.warn('Введите пароль (минимум 6 символов)')
//       return
//     }
//     if (!createFormData.organization_id) {
//       notify.warn('Выберите организацию')
//       return
//     }

//     setCreating(true)
//     try {
//       // Создание через backend API: backend сам создаёт auth-юзера, профиль, роль,
//       // привязку к организации и отправляет письмо с данными входа.
//       const data = await adminAddUser({
//         email: createFormData.email.trim(),
//         password: createFormData.password,
//         full_name: createFormData.full_name.trim() || null,
//         fullName: createFormData.full_name.trim() || null,
//         org_id: createFormData.organization_id,
//         make_org_admin: false,
//       })

//       if (!data?.ok) {
//         const errorMsg = data?.error || 'Неизвестная ошибка'
//         const errorWhere = data?.where || ''
//         throw new Error(`Ошибка создания (${errorWhere}): ${errorMsg}`)
//       }

//       setIsCreateModalOpen(false)
//       setCreateFormData({ full_name: '', email: '', password: '', organization_id: '' })
//       await loadEmployees()
//       notify.success('Сотрудник успешно создан')
//     } catch (err: any) {
//       console.error('Error creating employee:', err)
//       handleApiError(err, 'Ошибка создания сотрудника')
//     } finally {
//       setCreating(false)
//     }
//   }

//   function handleOpenEditModal(employee: Employee) {
//     setSelectedEmployee(employee)
//     setEditFormData({ email: employee.email || '' })
//     setIsEditModalOpen(true)
//   }

//   async function handleUpdateEmployee() {
//     if (!selectedEmployee) return
//     if (!editFormData.email.trim()) {
//       notify.warn('Введите email')
//       return
//     }

//     setUpdating(true)
//     try {
//       await apiClient.patch(`/functions/v1/profiles/${selectedEmployee.id}`, {
//         email: editFormData.email.trim(),
//       })
//       notify.success('Email обновлён')
//       setIsEditModalOpen(false)
//       setSelectedEmployee(null)
//       await loadEmployees()
//     } catch (err: any) {
//       handleApiError(err, 'Не удалось изменить email')
//     } finally {
//       setUpdating(false)
//     }
//   }

//   async function handleDeleteEmployee(id: string, name: string) {
//     if (!confirm(`Вы уверены, что хотите удалить сотрудника "${name || 'Без имени'}"?`)) {
//       return
//     }

//     setDeleting(id)
//     try {
//       const data = await adminDeleteUser(id)

//       if (!data?.ok) {
//         const errorMsg = data?.error || 'Неизвестная ошибка'
//         const errorWhere = data?.where || ''
//         throw new Error(`Ошибка удаления (${errorWhere}): ${errorMsg}`)
//       }

//       await loadEmployees()
//       notify.success('Сотрудник успешно удален')
//       return
//     } catch (err: any) {
//       console.error('Error deleting employee:', err)
//       handleApiError(err, 'Ошибка удаления сотрудника')
//     } finally {
//       setDeleting(null)
//     }
//   }

//   const getRoleBadge = (role: string | null) => {
//     switch (role) {
//       case 'org_admin':
//         return <Badge variant="info" size="sm">Администратор</Badge>
//       case 'employee':
//         return <Badge variant="neutral" size="sm">Сотрудник</Badge>
//       default:
//         return <Badge variant="warning" size="sm">Неизвестно</Badge>
//     }
//   }

//   return (
//     <div className="p-6 md:p-10 max-w-container mx-auto">
//       {/* Header */}
//       <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-8 gap-4">
//         <div>
//           <h1 className="h2 mb-2">Сотрудники</h1>
//           <p className="text-gray-600 dark:text-gray-400">
//             Управление всеми сотрудниками на платформе
//           </p>
//         </div>
//         <Button onClick={() => setIsCreateModalOpen(true)}>
//           + Добавить сотрудника
//         </Button>
//       </div>

//       {/* Search */}
//       <div className="mb-6">
//         <Input
//           placeholder="Поиск по имени, email или организации..."
//           value={searchQuery}
//           onChange={(e) => {
//             setSearchQuery(e.target.value)
//             setPage(1)
//           }}
//         />
//       </div>

//       {/* Employees Table */}
//       <Card padding="none" className="overflow-hidden">
//         <div className="overflow-x-auto">
//           <table className="w-full">
//             <thead className="bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
//               <tr>
//                 <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
//                   Имя
//                 </th>
//                 <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
//                   Email
//                 </th>
//                 <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
//                   Организация
//                 </th>
//                 <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
//                   Роль
//                 </th>
//                 <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
//                   Дата создания
//                 </th>
//                 <th className="px-6 py-4 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
//                   Действия
//                 </th>
//               </tr>
//             </thead>
//             <tbody className="bg-white dark:bg-gray-900 divide-y divide-gray-200 dark:divide-gray-700">
//               {loading ? (
//                 <tr>
//                   <td colSpan={6} className="px-6 py-8 text-center text-gray-500">
//                     Загрузка...
//                   </td>
//                 </tr>
//               ) : error ? (
//                 <tr>
//                   <td colSpan={6} className="px-6 py-8 text-center text-red-500">
//                     {error}
//                   </td>
//                 </tr>
//               ) : employees.length === 0 ? (
//                 <tr>
//                   <td colSpan={6} className="px-6 py-8 text-center text-gray-500">
//                     {searchQuery ? 'Сотрудники не найдены' : 'Сотрудников пока нет'}
//                   </td>
//                 </tr>
//               ) : (
//                 employees.map((employee) => (
//                   <tr key={employee.id} className="hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
//                     <td className="px-6 py-4 whitespace-nowrap">
//                       <p className="text-sm font-medium text-gray-900 dark:text-white">
//                         {employee.full_name || 'Без имени'}
//                       </p>
//                     </td>
//                     <td className="px-6 py-4 whitespace-nowrap">
//                       <p className="text-sm text-gray-600 dark:text-gray-400">
//                         {employee.email || '—'}
//                       </p>
//                     </td>
//                     <td className="px-6 py-4 whitespace-nowrap">
//                       <p className="text-sm text-gray-600 dark:text-gray-400">
//                         {employee.organization_name || '—'}
//                       </p>
//                     </td>
//                     <td className="px-6 py-4 whitespace-nowrap">
//                       {getRoleBadge(employee.role)}
//                     </td>
//                     <td className="px-6 py-4 whitespace-nowrap">
//                       <p className="text-sm text-gray-600 dark:text-gray-400">
//                         {new Date(employee.created_at).toLocaleDateString('ru-RU')}
//                       </p>
//                     </td>
//                     <td className="px-6 py-4 whitespace-nowrap text-right">
//                       <div className="flex items-center justify-end space-x-2">
//                         <Button
//                           variant="ghost"
//                           size="sm"
//                           onClick={() => handleOpenEditModal(employee)}
//                         >
//                           Изменить email
//                         </Button>
//                         <Button
//                           variant="ghost"
//                           size="sm"
//                           onClick={() => handleDeleteEmployee(employee.id, employee.full_name || '')}
//                           disabled={deleting === employee.id}
//                         >
//                           {deleting === employee.id ? 'Удаление...' : 'Удалить'}
//                         </Button>
//                       </div>
//                     </td>
//                   </tr>
//                 ))
//               )}
//             </tbody>
//           </table>
//         </div>
//       </Card>

//       <div className="mt-4 flex items-center justify-between gap-4">
//         <p className="text-sm text-gray-600 dark:text-gray-400">
//           Показано {(employees.length === 0 && total === 0) ? 0 : (page - 1) * pageSize + 1}
//           {'–'}
//           {(page - 1) * pageSize + employees.length} из {total}
//         </p>
//         <div className="flex items-center gap-2">
//           <Button
//             variant="outline"
//             size="sm"
//             disabled={page <= 1 || loading}
//             onClick={() => setPage((prev) => Math.max(1, prev - 1))}
//           >
//             Назад
//           </Button>
//           <span className="text-sm text-gray-600 dark:text-gray-400">
//             Страница {page}
//           </span>
//           <Button
//             variant="outline"
//             size="sm"
//             disabled={loading || page * pageSize >= total}
//             onClick={() => setPage((prev) => prev + 1)}
//           >
//             Далее
//           </Button>
//         </div>
//       </div>

//       {/* Create Employee Modal */}
//       <Modal
//         isOpen={isCreateModalOpen}
//         onClose={() => {
//           setIsCreateModalOpen(false)
//           setCreateFormData({ full_name: '', email: '', password: '', organization_id: '' })
//         }}
//         title="Добавить сотрудника"
//         size="md"
//       >
//         <div className="space-y-4">
//           <Input
//             label="Имя сотрудника"
//             placeholder="Введите имя..."
//             value={createFormData.full_name}
//             onChange={(e) => setCreateFormData({ ...createFormData, full_name: e.target.value })}
//             required
//           />
//           <Input
//             label="Email"
//             type="email"
//             placeholder="employee@example.com"
//             value={createFormData.email}
//             onChange={(e) => setCreateFormData({ ...createFormData, email: e.target.value })}
//             required
//           />
//           <Input
//             label="Пароль"
//             type="password"
//             placeholder="Минимум 6 символов"
//             value={createFormData.password}
//             onChange={(e) => setCreateFormData({ ...createFormData, password: e.target.value })}
//             required
//           />
//           <div>
//             <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
//               Организация
//             </label>
//             <select
//               className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
//               value={createFormData.organization_id}
//               onChange={(e) => setCreateFormData({ ...createFormData, organization_id: e.target.value })}
//               required
//             >
//               <option value="">Выберите организацию...</option>
//               {organizations.map((org) => (
//                 <option key={org.id} value={org.id}>
//                   {org.name}
//                 </option>
//               ))}
//             </select>
//           </div>
//         </div>
//         <ModalFooter>
//           <Button
//             variant="ghost"
//             onClick={() => {
//               setIsCreateModalOpen(false)
//               setCreateFormData({ full_name: '', email: '', password: '', organization_id: '' })
//             }}
//             disabled={creating}
//           >
//             Отмена
//           </Button>
//           <Button onClick={handleCreateEmployee} disabled={creating}>
//             {creating ? 'Создание...' : 'Создать'}
//           </Button>
//         </ModalFooter>
//       </Modal>

//       {/* Edit Employee Modal */}
//       <Modal
//         isOpen={isEditModalOpen}
//         onClose={() => {
//           setIsEditModalOpen(false)
//           setSelectedEmployee(null)
//           setEditFormData({ email: '' })
//         }}
//         title={`Изменить email: ${selectedEmployee?.full_name || 'Сотрудник'}`}
//         size="md"
//       >
//         <div className="space-y-4">
//           <Input
//             label="Email"
//             type="email"
//             placeholder="employee@example.com"
//             value={editFormData.email}
//             onChange={(e) => setEditFormData({ ...editFormData, email: e.target.value })}
//             required
//           />
//         </div>
//         <ModalFooter>
//           <Button
//             variant="ghost"
//             onClick={() => {
//               setIsEditModalOpen(false)
//               setSelectedEmployee(null)
//               setEditFormData({ email: '' })
//             }}
//             disabled={updating}
//           >
//             Отмена
//           </Button>
//           <Button onClick={handleUpdateEmployee} disabled={updating}>
//             {updating ? 'Обновление...' : 'Сохранить'}
//           </Button>
//         </ModalFooter>
//       </Modal>
//     </div>
//   )
// }
