/**
 * Контекст для guided tour employee: открыть sidebar перед стартом.
 * Вынесен в отдельный файл, чтобы избежать циклической зависимости EmployeeTour ↔ DashboardLayout.
 */
import { createContext, useContext } from 'react'

export type SidebarTourContextValue = {
  openSidebarForTour: () => Promise<void>
}

export const SidebarTourContext = createContext<SidebarTourContextValue | null>(null)

export function useSidebarForTour() {
  return useContext(SidebarTourContext)
}
