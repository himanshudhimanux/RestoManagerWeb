import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import useAuth from './hooks/useAuth';
import ProtectedRoute from './routes/ProtectedRoute';
import GuestRoute from './routes/GuestRoute';
import FullPageLoader from './components/common/FullPageLoader';
import { isStandalone } from './pwa/pwa';
import { resumableQrToken } from './features/customer/customerResume';
import { ADMIN_PANEL_ROLES, KITCHEN_ROLES, PLATFORM_ROLES, ROLES, homePathForRole } from './utils/roles';

// UX only; the API enforces the same rules.
const TABLE_ROLES = [ROLES.OWNER, ROLES.MANAGER, ROLES.WAITER];
const MENU_ROLES = [ROLES.OWNER, ROLES.MANAGER];
const BILLING_PAGE_ROLES = [ROLES.OWNER, ROLES.MANAGER, ROLES.CASHIER];

// Each area is loaded on demand so customers/kitchen never download admin code.
const LoginPage = lazy(() => import('./features/auth/LoginPage'));
const SignupPage = lazy(() => import('./features/auth/SignupPage'));
const AdminLayout = lazy(() => import('./components/layout/AdminLayout'));
const DashboardPage = lazy(() => import('./features/admin/DashboardPage'));
const ChangePasswordPage = lazy(() => import('./features/account/ChangePasswordPage'));
const TablesPage = lazy(() => import('./features/tables/TablesPage'));
const CategoriesPage = lazy(() => import('./features/menu/CategoriesPage'));
const ProductsPage = lazy(() => import('./features/menu/ProductsPage'));
const ProductFormPage = lazy(() => import('./features/menu/ProductFormPage'));
const SettingsPage = lazy(() => import('./features/settings/SettingsPage'));
const CustomerApp = lazy(() => import('./features/customer/CustomerApp'));
const OrdersPage = lazy(() => import('./features/orders/OrdersPage'));
const KitchenPage = lazy(() => import('./features/kitchen/KitchenPage'));
const BillingPage = lazy(() => import('./features/billing/BillingPage'));
const BillPage = lazy(() => import('./features/billing/BillPage'));
const CustomersPage = lazy(() => import('./features/customers/CustomersPage'));
const CustomerDetailPage = lazy(() => import('./features/customers/CustomerDetailPage'));
const StaffPage = lazy(() => import('./features/staff/StaffPage'));
const ReportsPage = lazy(() => import('./features/reports/ReportsPage'));
const ForgotPasswordPage = lazy(() => import('./features/auth/ForgotPasswordPage'));
const SubscriptionPage = lazy(() => import('./features/subscription/SubscriptionPage'));
const PlatformDashboardPage = lazy(() => import('./features/platform/PlatformDashboardPage'));
const RestaurantsPage = lazy(() => import('./features/platform/RestaurantsPage'));
const RestaurantDetailPage = lazy(() => import('./features/platform/RestaurantDetailPage'));
const PlansPage = lazy(() => import('./features/platform/PlansPage'));
const PlatformSettingsPage = lazy(() => import('./features/platform/PlatformSettingsPage'));
const PlatformSubscriptionsPage = lazy(() => import('./features/platform/PlatformListPages').then((m) => ({ default: m.SubscriptionsPage })));
const PlatformPaymentsPage = lazy(() => import('./features/platform/PlatformListPages').then((m) => ({ default: m.PlatformPaymentsPage })));
const SupportPage = lazy(() => import('./features/platform/PlatformListPages').then((m) => ({ default: m.SupportPage })));
const ResetPasswordPage = lazy(() => import('./features/auth/ResetPasswordPage'));
const NotFoundPage = lazy(() => import('./features/common/NotFoundPage'));

function HomeRedirect() {
  const { status, user } = useAuth();
  if (status === 'loading') return <FullPageLoader />;
  if (status === 'authenticated') return <Navigate to={homePathForRole(user.role)} replace />;
  // A diner who installed the app from the QR menu goes back to their table's menu.
  const qrToken = isStandalone() ? resumableQrToken() : null;
  return <Navigate to={qrToken ? `/m/${qrToken}` : '/login'} replace />;
}

export default function App() {
  return (
    <Suspense fallback={<FullPageLoader />}>
      <Routes>
        <Route path="/" element={<HomeRedirect />} />

        <Route element={<GuestRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        </Route>
        {/* Invite / reset links work whether or not someone is signed in on this browser. */}
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        <Route
          path="/admin"
          element={
            <ProtectedRoute roles={ADMIN_PANEL_ROLES}>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="account/password" element={<ChangePasswordPage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route element={<ProtectedRoute roles={BILLING_PAGE_ROLES} />}>
            <Route path="billing" element={<BillingPage />} />
            <Route path="billing/sessions/:sessionId" element={<BillPage />} />
            <Route path="customers" element={<CustomersPage />} />
            <Route path="customers/:id" element={<CustomerDetailPage />} />
          </Route>
          <Route element={<ProtectedRoute roles={MENU_ROLES} />}>
            <Route path="staff" element={<StaffPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="subscription" element={<SubscriptionPage />} />
          </Route>
          <Route path="tables" element={<ProtectedRoute roles={TABLE_ROLES}><TablesPage /></ProtectedRoute>} />
          <Route element={<ProtectedRoute roles={MENU_ROLES} />}>
            <Route path="menu" element={<Navigate to="/admin/menu/categories" replace />} />
            <Route path="menu/categories" element={<CategoriesPage />} />
            <Route path="menu/products" element={<ProductsPage />} />
            <Route path="menu/products/new" element={<ProductFormPage />} />
            <Route path="menu/products/:id/edit" element={<ProductFormPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Route>

        <Route
          path="/kitchen"
          element={
            <ProtectedRoute roles={KITCHEN_ROLES}>
              <KitchenPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/platform"
          element={
            <ProtectedRoute roles={PLATFORM_ROLES}>
              <AdminLayout variant="platform" />
            </ProtectedRoute>
          }
        >
          <Route index element={<PlatformDashboardPage />} />
          <Route path="restaurants" element={<RestaurantsPage />} />
          <Route path="restaurants/:id" element={<RestaurantDetailPage />} />
          <Route path="subscriptions" element={<PlatformSubscriptionsPage />} />
          <Route path="plans" element={<PlansPage />} />
          <Route path="payments" element={<PlatformPaymentsPage />} />
          <Route path="support" element={<SupportPage />} />
          <Route path="settings" element={<PlatformSettingsPage />} />
          <Route path="account/password" element={<ChangePasswordPage />} />
          <Route path="*" element={<Navigate to="/platform" replace />} />
        </Route>

        {/* Customer QR ordering. Public: no staff login. */}
        <Route path="/m/:token/*" element={<CustomerApp />} />

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
