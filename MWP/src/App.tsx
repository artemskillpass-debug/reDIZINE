import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import PublicLayout from '@/layouts/PublicLayout'
import DashboardLayout from '@/layouts/DashboardLayout'
import LandingPage from '@/Index'
import Login from '@/pages/Login'
import AccessRequest from '@/pages/AccessRequest'
import AccessRequestSuccess from '@/pages/AccessRequestSuccess'
import PitchDeckPage from '@/pages/pitch/PitchDeckPage'
import SuperAdminDashboard from '@/pages/sa/Dashboard'
import SuperAdminProfile from '@/pages/sa/Profile'
import SuperAdminOrganizations from '@/pages/sa/Organizations'
import SuperAdminCompanies from '@/pages/sa/Companies'
import SuperAdminCompaniesClients from '@/pages/sa/CompaniesClients'
import SuperAdminCompaniesVendors from '@/pages/sa/CompaniesVendors'
import SuperAdminCourses from '@/pages/sa/Courses'
import SuperAdminCourseDetail from '@/pages/sa/CourseDetail'
import SuperAdminTakeTest from '@/pages/sa/TakeTest'
import SuperAdminUsers from '@/pages/sa/Users'
import SuperAdminAccessRequests from '@/pages/sa/AccessRequests'
import SuperAdminMarketplace from '@/pages/sa/Marketplace'
import SuperAdminPublishedMarketplace from '@/pages/sa/PublishedMarketplace'
import SuperAdminMarketplaceCategories from '@/pages/sa/MarketplaceCategories'
import SuperAdminMarketplaceRequests from '@/pages/sa/MarketplaceRequests'
import SuperAdminMarketplaceValidation from '@/pages/sa/MarketplaceValidation'
import SuperAdminCoursePricing from '@/pages/sa/CoursePricing'
import OrgAdminDashboard from '@/pages/org/Dashboard'
import OrgAdminProfile from '@/pages/org/Profile'
import OrgJournalPage from '@/pages/org/OrgJournalPage'
import OrgJournalsPage from '@/pages/org/Journals'
import OrgFireJournalPage from '@/pages/org/OrgFireJournalPage'
import OrgFireExtinguishersPage from '@/pages/org/OrgFireExtinguishersPage'
import OrgVideoSurveillancePage from '@/pages/org/OrgVideoSurveillancePage'
import OrgApsPage from '@/pages/org/OrgApsPage'
import OrgLaborUnifiedPage from '@/pages/org/OrgLaborUnifiedPage'
import OrgLaborIncidentsPage from '@/pages/org/OrgLaborIncidentsPage'
import OrgAtzJournalPage from '@/pages/org/OrgAtzJournalPage'
import OrgAdminCourseDetail from '@/pages/org/CourseDetail'

import OrgAdminCheckUp from '@/pages/org/CheckUp'
import OrgAdminResults from '@/pages/org/Results'
import OrgAdminMarketplace from '@/pages/org/Marketplace'
import OrgAdminMyMarketplaceItems from '@/pages/org/MyMarketplaceItems'
import OrgAdminCompanyInfo from '@/pages/org/CompanyInfo'
import OrgAdminStorage from '@/pages/org/Storage'
import OrgAdminCertificates from '@/pages/org/Certificates'
import EmployeeCourses from '@/pages/learn/Courses'
import EmployeeCourseDetail from '@/pages/learn/CourseDetail'
import EmployeeDashboard from '@/pages/learn/Dashboard'
import EmployeeCalendar from '@/pages/learn/Calendar'
import EmployeeProfile from '@/pages/learn/Profile'
import EmployeeJournal from '@/pages/learn/Journal'
import JournalSelection from '@/pages/learn/JournalSelection'
import JournalCategoryView from '@/pages/learn/JournalCategoryView'
import BriefingJournalPage from '@/pages/learn/BriefingJournalPage'
import EmployeeJournalPage from '@/pages/learn/EmployeeJournalPage'
import EmployeeFireJournalPage from '@/pages/learn/EmployeeFireJournalPage'
import EmployeeLaborJournalPage from '@/pages/learn/EmployeeLaborJournalPage'
import EmployeeAtzJournalPage from '@/pages/learn/EmployeeAtzJournalPage'
import EmployeeTests from '@/pages/user/Test'
import EmployeeTakeTest from '@/pages/user/TakeTest'
import VendorDashboard from '@/pages/vendor/Dashboard'
import VendorProducts from '@/pages/vendor/Products'
import VendorProfile from '@/pages/vendor/Profile'
import VendorCompany from '@/pages/vendor/Company'
import VendorOrders from '@/pages/vendor/Orders'
import ProtectedRoute from '@/routes/ProtectedRoute'
import PublicRouteGuard from '@/routes/PublicRouteGuard'
import { OrganizationProvider } from '@/contexts/OrganizationContext'
import { Toaster } from '@/shared/components/Toaster'

function App() {

  return (
    <BrowserRouter>
      <Toaster />
      <Routes>
        {/* Public - только для неавторизованных */}
        <Route path="/" element={<PublicLayout />}>
          <Route index element={<PublicRouteGuard><LandingPage /></PublicRouteGuard>} />
          <Route path="auth/login" element={<PublicRouteGuard><Login /></PublicRouteGuard>} />
          <Route path="access-request" element={<PublicRouteGuard><AccessRequest /></PublicRouteGuard>} />
          <Route path="access-request/success" element={<PublicRouteGuard><AccessRequestSuccess /></PublicRouteGuard>} />
          <Route path="pitch" element={<PitchDeckPage />} />
        </Route>

        {/* Super Admin (под /sa/*) */}
        <Route
          path="/sa/*"
          element={
            <ProtectedRoute roles={['super_admin']}>
              <DashboardLayout role="sa" />
            </ProtectedRoute>
          }
        >
          <Route path="dashboard" element={<SuperAdminDashboard />} />
          <Route path="marketplace" element={<SuperAdminMarketplace />} />
          <Route path="marketplace/published" element={<SuperAdminPublishedMarketplace />} />
          <Route path="marketplace/categories" element={<SuperAdminMarketplaceCategories />} />
          <Route path="marketplace/validation" element={<SuperAdminMarketplaceValidation />} />
          <Route path="marketplace-requests" element={<SuperAdminMarketplaceRequests />} />
          <Route path="companies" element={<SuperAdminCompanies />} />
          <Route path="companies/clients" element={<SuperAdminCompaniesClients />} />
          <Route path="companies/vendors" element={<SuperAdminCompaniesVendors />} />
          <Route path="companies/users" element={<SuperAdminUsers />} />
          <Route path="organizations" element={<SuperAdminOrganizations />} />
          <Route path="courses" element={<SuperAdminCourses />} />
          <Route path="courses/:courseId" element={<SuperAdminCourseDetail />} />
          <Route path="courses/:courseId/test/:testId" element={<SuperAdminTakeTest />} />
          <Route path="course-pricing" element={<SuperAdminCoursePricing />} />
          <Route path="users" element={<SuperAdminUsers />} />
          <Route path="access-requests" element={<SuperAdminAccessRequests />} />
          <Route path="profile" element={<SuperAdminProfile />} />
        </Route>

        {/* Org Admin */}
        <Route
          path="/org/*"
          element={
            <ProtectedRoute roles={['org_admin']}>
              <OrganizationProvider>
                <DashboardLayout role="org" />
              </OrganizationProvider>
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/org/profile" replace />} />
          <Route path="company" element={<OrgAdminCompanyInfo />} />
          <Route path="dashboard" element={<OrgAdminDashboard />} />
          <Route path="checkup" element={<OrgAdminCheckUp />} />
          <Route path="marketplace" element={<OrgAdminMarketplace />} />
          <Route path="marketplace/services" element={<OrgAdminMarketplace />} />
          <Route path="my-marketplace-items" element={<OrgAdminMyMarketplaceItems />} />
          <Route path="testing" element={<OrgAdminResults />} />
          <Route path="storage" element={<OrgAdminStorage />} />
          <Route path="certificates" element={<Navigate to="/org/storage" replace />} />
          <Route path="courses/:courseId" element={<OrgAdminCourseDetail />} />
          <Route path="courses/:courseId/test/:testId" element={<SuperAdminTakeTest />} />
          <Route path="journals" element={<OrgJournalsPage />} />
          <Route path="journals/fire/extinguishers/:categoryId?" element={<OrgFireExtinguishersPage />} />
          <Route path="journals/accounting/video-surveillance/:categoryId?" element={<OrgVideoSurveillancePage />} />
          <Route path="journals/accounting/aps/:categoryId?" element={<OrgApsPage />} />
          <Route path="journals/fire" element={<OrgFireJournalPage />} />
          <Route path="journals/labor/incidents" element={<OrgLaborIncidentsPage />} />
          <Route path="journals/labor" element={<OrgLaborUnifiedPage />} />
          <Route path="journals/labor/intro" element={<Navigate to="/org/journals/labor" replace />} />
          <Route path="journals/labor/workplace" element={<Navigate to="/org/journals/labor" replace />} />
          <Route path="journals/antiterror" element={<OrgAtzJournalPage />} />
          <Route path="journals/antiterror/:variant" element={<Navigate to="/org/journals/antiterror" replace />} />
          <Route path="journals/:domain/:variant" element={<OrgJournalPage />} />
          <Route path="profile" element={<OrgAdminProfile />} />
        </Route>

        {/* Employee */}
        <Route
          path="/Employee/*"
          element={
            <ProtectedRoute roles={['employee']}>
              <DashboardLayout role="employee" />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/Employee/profile" replace />} />
          <Route path="dashboard" element={<EmployeeDashboard />} />
          <Route path="calendar" element={<EmployeeCalendar />} />
          <Route path="courses" element={<EmployeeCourses />} />
          <Route path="courses/:courseId" element={<EmployeeCourseDetail />} />
          <Route path="courses/:courseId/tests" element={<EmployeeTests />} />
          <Route path="courses/:courseId/test/:testId" element={<EmployeeTakeTest />} />
          <Route path="course/:id" element={<div>Course Detail</div>} />
          <Route path="progress" element={<div>Progress</div>} />
          <Route path="journal" element={<EmployeeJournal />}>
            <Route index element={<JournalSelection />} />
            <Route path="fire" element={<EmployeeFireJournalPage />} />
            <Route path="fire/:variant" element={<Navigate to="/Employee/journal/fire" replace />} />
            <Route path="labor" element={<EmployeeLaborJournalPage />} />
            <Route path="labor/:variant" element={<Navigate to="/Employee/journal/labor" replace />} />
            <Route path="antiterror" element={<EmployeeAtzJournalPage />} />
            <Route path="antiterror/:variant" element={<Navigate to="/Employee/journal/antiterror" replace />} />
            <Route path=":category" element={<JournalCategoryView />} />
            <Route path=":journalId" element={<BriefingJournalPage />} />
          </Route>
          <Route path="profile" element={<EmployeeProfile />} />
        </Route>

        {/* Vendor */}
        <Route
          path="/vendor/*"
          element={
            <ProtectedRoute roles={['vendor']}>
              <DashboardLayout role="vendor" />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/vendor/profile" replace />} />
          <Route path="dashboard" element={<VendorDashboard />} />
          <Route path="products" element={<VendorProducts />} />
          <Route path="orders" element={<VendorOrders />} />
          <Route path="profile" element={<VendorProfile />} />
          <Route path="company" element={<VendorCompany />} />
        </Route>

        {/* Алиас: /admin -> /sa/dashboard */}
        <Route path="/admin" element={<Navigate to="/sa/dashboard" replace />} />

        {/* Редирект старых маршрутов /learn на /Employee */}
        <Route path="/learn" element={<Navigate to="/Employee/calendar" replace />} />
        <Route path="/learn/*" element={<Navigate to="/Employee/calendar" replace />} />

        {/* Catch all */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
