import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth, getRoleRedirect } from '@/contexts/AuthContext';
import { NotificationProvider } from '@/contexts/NotificationContext';
import { Toaster } from 'sonner';
import { BRAND } from '@/lib/brand';

import ProtectedRoute from '@/components/ProtectedRoute';
import PortalLayout from '@/components/layout/PortalLayout';
import IdleWarningModal from '@/components/shared/IdleWarningModal';
import PasswordChangeGate from '@/components/shared/PasswordChangeGate';
import { BootLoader, RouteFallback } from '@/components/shared/BusyIndicator';
import HomePage from '@/pages/HomePage';
import AuthPage from '@/pages/AuthPage';
import AboutPage from '@/pages/marketing/AboutPage';
import SolutionsPage from '@/pages/marketing/SolutionsPage';
import PortalsPage from '@/pages/marketing/PortalsPage';
import ResourcesPage from '@/pages/marketing/ResourcesPage';
import PrivacyPage from '@/pages/marketing/PrivacyPage';
import TermsPage from '@/pages/marketing/TermsPage';
import ResourcesHashRedirect from '@/components/marketing/ResourcesHashRedirect';
import ScrollToTop from '@/components/ScrollToTop';
import ClaimKeyPage from '@/pages/ClaimKeyPage';
import AcceptInvitePage from '@/pages/AcceptInvitePage';
import NotFound from '@/pages/NotFound';
import DocsApp, { isDocsSurface } from '@/docs/DocsApp';

const SupplierDashboard = lazy(() => import('@/pages/supplier/SupplierDashboard'));
const MyInvoicesPage = lazy(() => import('@/pages/supplier/MyInvoicesPage'));
const InvoiceDetailPage = lazy(() => import('@/pages/supplier/InvoiceDetailPage'));
const SupplierProfilePage = lazy(() => import('@/pages/supplier/SupplierProfilePage'));
const OptInInboxPage = lazy(() => import('@/pages/supplier/OptInInboxPage'));
const PostSupplierInvoicePage = lazy(() => import('@/pages/supplier/PostSupplierInvoicePage'));

const BuyerDashboard = lazy(() => import('@/pages/buyer/BuyerDashboard'));
const InvoiceRegisterPage = lazy(() => import('@/pages/buyer/InvoiceRegisterPage'));
const ConsentInboxPage = lazy(() => import('@/pages/buyer/ConsentInboxPage'));
const BuyerPaymentsPage = lazy(() => import('@/pages/buyer/BuyerPaymentsPage'));
const BuyerProfilePage = lazy(() => import('@/pages/buyer/BuyerProfilePage'));
const PostIOUPage = lazy(() => import('@/pages/buyer/PostIOUPage'));
const StandingOrdersPage = lazy(() => import('@/pages/buyer/StandingOrdersPage'));
const BuyerVerificationInboxPage = lazy(() => import('@/pages/buyer/BuyerVerificationInboxPage'));

const TeamAccessPage = lazy(() => import('@/pages/shared/TeamAccessPage'));
const WalletPage = lazy(() => import('@/pages/shared/WalletPage'));
const DocumentsPage = lazy(() => import('@/pages/shared/DocumentsPage'));
const PaymentHistoryPage = lazy(() => import('@/pages/shared/PaymentHistoryPage'));
const OrgActivityPage = lazy(() => import('@/pages/shared/OrgActivityPage'));

const SPVDashboard = lazy(() => import('@/pages/spv/SPVDashboard'));
const IOURegistryPage = lazy(() => import('@/pages/spv/IOURegistryPage'));
const OffersPage = lazy(() => import('@/pages/spv/OffersPage'));
const PackagingPage = lazy(() => import('@/pages/spv/PackagingPage'));
const AssignmentRegistryPage = lazy(() => import('@/pages/spv/AssignmentRegistryPage'));
const BackendEnginePage = lazy(() => import('@/pages/spv/BackendEnginePage'));
const SPVProfilePage = lazy(() => import('@/pages/spv/SPVProfilePage'));
const EscrowPage = lazy(() => import('@/pages/spv/EscrowPage'));
const IOUDetailPage = lazy(() => import('@/pages/spv/IOUDetailPage'));

const AdminDashboard = lazy(() => import('@/pages/admin/AdminDashboard'));
const AllInvoicesPage = lazy(() => import('@/pages/admin/AllInvoicesPage'));
const UsersPage = lazy(() => import('@/pages/admin/UsersPage'));
const WorkflowMonitorPage = lazy(() => import('@/pages/admin/WorkflowMonitorPage'));
const ActivityLogsPage = lazy(() => import('@/pages/admin/ActivityLogsPage'));
const AnalyticsPage = lazy(() => import('@/pages/admin/AnalyticsPage'));
const ProgramsPage = lazy(() => import('@/pages/admin/ProgramsPage'));
const ReconciliationPage = lazy(() => import('@/pages/admin/ReconciliationPage'));
const FeesPage = lazy(() => import('@/pages/admin/FeesPage'));
const AdminProfilePage = lazy(() => import('@/pages/admin/AdminProfilePage'));
const IntegrationsPage = lazy(() => import('@/pages/admin/IntegrationsPage'));
const AccessQueuePage = lazy(() => import('@/pages/admin/AccessQueuePage'));
const PermissionsPage = lazy(() => import('@/pages/admin/PermissionsPage'));
const ProjectsPage = lazy(() => import('@/pages/admin/ProjectsPage'));

const walletEnabled = true;
const engineEnabled = import.meta.env.VITE_ENABLE_ENGINE === 'true';

function WalletRoute({ home }: { home: string }) {
  if (!walletEnabled) return <Navigate to={home} replace />;
  return <WalletPage />;
}

function EngineRoute() {
  if (!engineEnabled) return <Navigate to="/spv" replace />;
  return <BackendEnginePage />;
}

function PortalRoutes() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/supplier" element={<ProtectedRoute allowedRole="supplier"><PortalLayout /></ProtectedRoute>}>
          <Route index element={<SupplierDashboard />} />
          <Route path="opt-in" element={<OptInInboxPage />} />
          <Route path="post-invoice" element={<PostSupplierInvoicePage />} />
          <Route path="invoices" element={<MyInvoicesPage />} />
          <Route path="invoices/:id" element={<InvoiceDetailPage />} />
          <Route path="list" element={<Navigate to="/supplier/post-invoice" replace />} />
          <Route path="history" element={<Navigate to="/supplier/invoices?filter=completed" replace />} />
          <Route path="payments" element={<PaymentHistoryPage />} />
          <Route path="activity" element={<OrgActivityPage />} />
          <Route path="wallet" element={<WalletRoute home="/supplier" />} />
          <Route path="documents" element={<DocumentsPage />} />
          <Route path="signatories" element={<Navigate to="/supplier/profile?tab=signatories" replace />} />
          <Route path="team" element={<TeamAccessPage />} />
          <Route path="profile" element={<SupplierProfilePage />} />
        </Route>

        <Route path="/buyer" element={<ProtectedRoute allowedRole="buyer"><PortalLayout /></ProtectedRoute>}>
          <Route index element={<BuyerDashboard />} />
          <Route path="post-iou" element={<PostIOUPage />} />
          <Route path="verification" element={<BuyerVerificationInboxPage />} />
          <Route path="register" element={<InvoiceRegisterPage />} />
          <Route path="consent" element={<ConsentInboxPage />} />
          <Route path="api" element={<Navigate to="/buyer/profile?tab=developer" replace />} />
          <Route path="standing-orders" element={<StandingOrdersPage />} />
          <Route path="team" element={<TeamAccessPage />} />
          <Route path="payments" element={<BuyerPaymentsPage />} />
          <Route path="payment-history" element={<Navigate to="/buyer/payments" replace />} />
          <Route path="activity" element={<OrgActivityPage />} />
          <Route path="wallet" element={<WalletRoute home="/buyer" />} />
          <Route path="documents" element={<DocumentsPage />} />
          <Route path="signatories" element={<Navigate to="/buyer/profile?tab=signatories" replace />} />
          <Route path="profile" element={<BuyerProfilePage />} />
        </Route>

        <Route path="/spv" element={<ProtectedRoute allowedRole="spv"><PortalLayout /></ProtectedRoute>}>
          <Route index element={<SPVDashboard />} />
          <Route path="registry" element={<IOURegistryPage />} />
          <Route path="registry/:id" element={<IOUDetailPage />} />
          <Route path="offers" element={<OffersPage />} />
          <Route path="packaging" element={<PackagingPage />} />
          <Route path="assignments" element={<AssignmentRegistryPage />} />
          <Route path="escrow" element={<EscrowPage />} />
          <Route path="listing" element={<Navigate to="/spv/packaging" replace />} />
          <Route path="engine" element={<EngineRoute />} />
          <Route path="wallet" element={<WalletRoute home="/spv" />} />
          <Route path="payments" element={<PaymentHistoryPage />} />
          <Route path="payment-history" element={<Navigate to="/spv/payments" replace />} />
          <Route path="activity" element={<OrgActivityPage />} />
          <Route path="documents" element={<Navigate to="/spv/profile?tab=documents" replace />} />
          <Route path="signatories" element={<Navigate to="/spv/profile?tab=signatories" replace />} />
          <Route path="team" element={<TeamAccessPage />} />
          <Route path="profile" element={<SPVProfilePage />} />
        </Route>

        <Route path="/admin" element={<ProtectedRoute allowedRole="admin"><PortalLayout /></ProtectedRoute>}>
          <Route index element={<AdminDashboard />} />
          <Route path="invoices" element={<AllInvoicesPage />} />
          <Route path="programs" element={<ProgramsPage />} />
          <Route path="fees" element={<FeesPage />} />
          <Route path="reconciliation" element={<ReconciliationPage />} />
          <Route path="escrow" element={<EscrowPage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="access" element={<AccessQueuePage />} />
          <Route path="permissions" element={<PermissionsPage />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="integrations" element={<IntegrationsPage />} />
          <Route path="payments" element={<PaymentHistoryPage />} />
          <Route path="activity" element={<ActivityLogsPage />} />
          <Route path="workflow" element={<WorkflowMonitorPage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="profile" element={<AdminProfilePage />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}

function AppRoutes() {
  const { isAuthenticated, user, loading } = useAuth();

  // Public / marketing routes render immediately — do not wait on /auth/me.
  return (
    <Routes>
      <Route path="/login" element={
        loading
          ? <BootLoader label={`Loading ${BRAND.name}…`} />
          : (isAuthenticated && user ? <Navigate to={getRoleRedirect(user.role)} /> : <AuthPage />)
      } />
      <Route path="/" element={
        loading
          ? <BootLoader label={`Loading ${BRAND.name}…`} />
          : (isAuthenticated && user ? <Navigate to={getRoleRedirect(user.role)} replace /> : <HomePage />)
      } />
      <Route path="/about" element={<AboutPage />} />
      <Route path="/solutions" element={<SolutionsPage />} />
      <Route path="/portals" element={<PortalsPage />} />
      <Route path="/privacy" element={<PrivacyPage />} />
      <Route path="/terms" element={<TermsPage />} />
      <Route path="/resources" element={<ResourcesPage />} />
      <Route path="/resources/docs" element={<ResourcesHashRedirect hash="docs" />} />
      <Route path="/resources/faq" element={<ResourcesHashRedirect hash="faq" />} />
      <Route path="/resources/security" element={<ResourcesHashRedirect hash="security" />} />
      <Route path="/resources/contact" element={<ResourcesHashRedirect hash="contact" />} />
      <Route path="/claim-key" element={<ClaimKeyPage />} />
      <Route path="/accept-invite" element={<AcceptInvitePage />} />
      <Route path="/*" element={<PortalRoutes />} />
    </Routes>
  );
}

export default function App() {
  if (isDocsSurface()) {
    return (
      <>
        <DocsApp />
        <Toaster position="top-right" richColors />
      </>
    );
  }
  return (
    <AuthProvider>
      <NotificationProvider>
        <ScrollToTop />
        <PasswordChangeGate>
          <AppRoutes />
        </PasswordChangeGate>
        <IdleWarningModal />
        <Toaster position="top-right" richColors />
      </NotificationProvider>
    </AuthProvider>
  );
}
