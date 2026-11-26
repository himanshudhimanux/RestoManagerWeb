import { NavLink } from 'react-router-dom';

/** Categories / Products tabs shown on both Menu Management pages (DESIGN.md §9). */
export default function MenuTabs() {
  return (
    <nav className="rm-tabs" aria-label="Menu Management">
      <NavLink to="/admin/menu/categories" className={({ isActive }) => `rm-tab${isActive ? ' active' : ''}`}>
        Categories
      </NavLink>
      <NavLink to="/admin/menu/products" className={({ isActive }) => `rm-tab${isActive ? ' active' : ''}`}>
        Products
      </NavLink>
    </nav>
  );
}
