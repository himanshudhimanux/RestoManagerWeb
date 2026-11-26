import { Navigate, Outlet } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import FullPageLoader from '../components/common/FullPageLoader';
import { homePathForRole } from '../utils/roles';

/** For login/signup: already-authenticated users are sent to their home page. */
export default function GuestRoute() {
  const { status, user } = useAuth();

  if (status === 'loading') return <FullPageLoader />;
  if (status === 'authenticated') return <Navigate to={homePathForRole(user.role)} replace />;

  return <Outlet />;
}
