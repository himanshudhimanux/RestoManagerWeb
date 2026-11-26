import { lazy, Suspense } from 'react';
import { Route, Routes, useParams } from 'react-router-dom';
import { QrCode } from 'lucide-react';
import { CustomerProvider, useCustomer } from './CustomerContext';
import WelcomePage from './WelcomePage';
import FullPageLoader from '../../components/common/FullPageLoader';
import EmptyState from '../../components/common/EmptyState';
import useFetch from '../../hooks/useFetch';
import { customerApi } from '../../api/customer.api';
import { getErrorMessage } from '../../utils/apiError';

const MenuPage = lazy(() => import('./MenuPage'));
const CartPage = lazy(() => import('./CartPage'));
const OrderStatusPage = lazy(() => import('./OrderStatusPage'));
const MyOrdersPage = lazy(() => import('./MyOrdersPage'));
const CustomerBillPage = lazy(() => import('./CustomerBillPage'));

function CustomerRoutes({ info }) {
  const { session } = useCustomer();
  if (!session) return <WelcomePage info={info} />;

  return (
    <Suspense fallback={<FullPageLoader />}>
      <Routes>
        <Route index element={<MenuPage />} />
        <Route path="cart" element={<CartPage />} />
        <Route path="orders" element={<MyOrdersPage />} />
        <Route path="orders/:orderId" element={<OrderStatusPage />} />
        <Route path="bill" element={<CustomerBillPage />} />
        <Route path="*" element={<MenuPage />} />
      </Routes>
    </Suspense>
  );
}

/** Customer QR ordering app, mounted at /m/:token/* (mobile-first, no staff login). */
export default function CustomerApp() {
  const { token } = useParams();
  const { data: info, loading, error, reload } = useFetch(() => customerApi.qrInfo(token), [token]);

  let content;
  if (loading && !info) {
    content = <FullPageLoader label="Opening menu..." />;
  } else if (error) {
    const offline = !error.response;
    content = (
      <div className="min-vh-100 d-flex align-items-center justify-content-center p-3">
        <EmptyState
          icon={QrCode}
          title={offline ? 'No connection' : "We couldn't open this menu"}
          description={getErrorMessage(error)}
          action={offline && <button type="button" className="btn btn-primary" onClick={reload}>Try again</button>}
        />
      </div>
    );
  } else {
    content = (
      <CustomerProvider qrToken={token}>
        <CustomerRoutes info={info} />
      </CustomerProvider>
    );
  }

  return <div className="rm-cust">{content}</div>;
}
