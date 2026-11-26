import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { ChevronDown, LifeBuoy, LogOut } from 'lucide-react';
import BrandLogo from '../common/BrandLogo';
import { visibleNavItems } from './navConfig';

// Platform support contact; the link is hidden until it is configured.
const SUPPORT_EMAIL = import.meta.env.VITE_SUPPORT_EMAIL;

function NavGroup({ item, onNavigate }) {
  const { pathname } = useLocation();
  const isChildActive = item.children.some((child) => pathname.startsWith(child.path));
  const [open, setOpen] = useState(isChildActive);
  const Icon = item.icon;
  const listId = `nav-group-${item.label.replace(/\W+/g, '-').toLowerCase()}`;

  return (
    <li>
      <button
        type="button"
        className={`rm-nav-link${isChildActive ? ' active' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={listId}
        title={item.label}
      >
        <Icon size={19} aria-hidden="true" />
        <span className="rm-nav-label">{item.label}</span>
        <ChevronDown size={16} className={`rm-nav-chevron${open ? ' open' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <ul className="rm-nav-sublist" id={listId}>
          {item.children.map((child) => (
            <li key={child.path}>
              <NavLink to={child.path} className="rm-nav-link" onClick={onNavigate}>
                <span className="rm-nav-label">{child.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

/** `items` overrides the restaurant navigation (used by the platform layout). */
export default function AppSidebar({ role, restaurantName, onNavigate, onLogout, items: customItems }) {
  const items = customItems || visibleNavItems(role);

  return (
    <aside className="rm-sidebar" aria-label="Main navigation">
      <div className="rm-sidebar-header">
        <BrandLogo subtitle={restaurantName} />
      </div>

      <nav className="rm-sidebar-nav">
        <ul className="rm-nav-list">
          {items.map((item) =>
            item.children ? (
              <NavGroup key={item.label} item={item} onNavigate={onNavigate} />
            ) : (
              <li key={item.path}>
                <NavLink to={item.path} end={item.end} className="rm-nav-link" onClick={onNavigate} title={item.label}>
                  <item.icon size={19} aria-hidden="true" />
                  <span className="rm-nav-label">{item.label}</span>
                </NavLink>
              </li>
            ),
          )}
        </ul>
      </nav>

      <div className="rm-sidebar-footer">
        <ul className="rm-nav-list">
          {SUPPORT_EMAIL && (
            <li>
              <a href={`mailto:${SUPPORT_EMAIL}`} className="rm-nav-link" title="Help & Support">
                <LifeBuoy size={19} aria-hidden="true" />
                <span className="rm-nav-label">Help &amp; Support</span>
              </a>
            </li>
          )}
          <li>
            <button type="button" className="rm-nav-link" onClick={onLogout} title="Logout">
              <LogOut size={19} aria-hidden="true" />
              <span className="rm-nav-label">Logout</span>
            </button>
          </li>
        </ul>
      </div>
    </aside>
  );
}
