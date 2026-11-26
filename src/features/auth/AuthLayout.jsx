import { ChefHat, QrCode, Receipt } from 'lucide-react';
import BrandLogo from '../../components/common/BrandLogo';

const FEATURES = [
  { icon: QrCode, title: 'Table QR ordering', text: 'Guests scan, browse your menu and order from their phone.' },
  { icon: ChefHat, title: 'Live kitchen display', text: 'Orders reach the kitchen instantly, with clear prep status.' },
  { icon: Receipt, title: 'Billing & GST', text: 'Accurate bills, online or counter payments, printable invoices.' },
];

export default function AuthLayout({ children }) {
  return (
    <div className="rm-auth">
      <aside className="rm-auth-aside">
        <BrandLogo />
        <div>
          <h2 className="rm-auth-headline mb-4">Run your dine-in restaurant from one simple dashboard.</h2>
          <div className="d-flex flex-column gap-4">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div className="rm-auth-feature" key={title}>
                <span className="rm-auth-feature-icon" aria-hidden="true">
                  <Icon size={20} />
                </span>
                <div>
                  <div className="rm-card-title">{title}</div>
                  <div className="rm-text-muted">{text}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
        <p className="rm-text-sm rm-text-muted mb-0">&copy; {new Date().getFullYear()} RestoManager</p>
      </aside>

      <main className="rm-auth-main">
        <div className="d-lg-none">
          <BrandLogo />
        </div>
        <div className="rm-auth-form-wrap">{children}</div>
      </main>
    </div>
  );
}
