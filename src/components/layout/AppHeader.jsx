import { Link } from 'react-router-dom';
import { KeyRound, LogOut, Menu } from 'lucide-react';
import { ROLE_LABELS, getInitials } from '../../utils/roles';
import NotificationBell from './NotificationBell';
import InstallAppButton from '../../pwa/InstallAppButton';

function Breadcrumb({ items }) {
  return (
    <nav aria-label="Breadcrumb" className="min-w-0 d-none d-sm-block">
      <ol className="breadcrumb rm-breadcrumb">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <li
              key={`${item.label}-${index}`}
              className={`breadcrumb-item${isLast ? ' active' : ''}`}
              aria-current={isLast ? 'page' : undefined}
            >
              {item.to && !isLast ? <Link to={item.to}>{item.label}</Link> : item.label}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export default function AppHeader({
  user,
  restaurantName,
  breadcrumb,
  onToggleSidebar,
  onLogout,
  showNotifications = true,
  accountPath = '/admin/account/password',
}) {
  return (
    <header className="rm-header">
      <button type="button" className="btn btn-light btn-icon" onClick={onToggleSidebar} aria-label="Toggle navigation">
        <Menu size={18} />
      </button>

      <Breadcrumb items={breadcrumb} />

      <div className="ms-auto d-flex align-items-center gap-2 gap-md-3">
        {restaurantName && <span className="rm-header-restaurant d-none d-md-inline">{restaurantName}</span>}

        {showNotifications && <NotificationBell />}

        <div className="dropdown">
          <button
            type="button"
            className="rm-user-button"
            data-bs-toggle="dropdown"
            aria-expanded="false"
            aria-label="Account menu"
          >
            <span className="rm-avatar" aria-hidden="true">{getInitials(user.name)}</span>
            <span className="rm-user-meta d-none d-md-block">
              <span className="rm-user-name d-block">{user.name}</span>
              <span className="rm-text-sm rm-text-muted">{ROLE_LABELS[user.role]}</span>
            </span>
          </button>
          <ul className="dropdown-menu dropdown-menu-end">
            <li className="px-2 pt-1 pb-2 d-md-none">
              <div className="rm-user-name">{user.name}</div>
              <div className="rm-text-sm rm-text-muted">{ROLE_LABELS[user.role]}</div>
            </li>
            <li className="px-2 pb-2 rm-text-sm rm-text-muted text-truncate" style={{ maxWidth: 240 }}>
              {user.email}
            </li>
            <li><hr className="dropdown-divider" /></li>
            <li>
              <Link className="dropdown-item" to={accountPath}>
                <KeyRound size={16} aria-hidden="true" /> Change password
              </Link>
            </li>
            <li><InstallAppButton /></li>
            <li>
              <button type="button" className="dropdown-item text-danger" onClick={onLogout}>
                <LogOut size={16} aria-hidden="true" /> Logout
              </button>
            </li>
          </ul>
        </div>
      </div>
    </header>
  );
}
