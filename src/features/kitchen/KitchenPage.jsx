import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Bell, BellOff, CheckCircle2, ChefHat, Clock, LogOut, Maximize, Minimize, Printer } from 'lucide-react';
import toast from 'react-hot-toast';
import BrandLogo from '../../components/common/BrandLogo';
import FoodTypeBadge from '../../components/common/FoodTypeBadge';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import ErrorState from '../../components/common/ErrorState';
import LoadingButton from '../../components/common/LoadingButton';
import ConnectionBadge from '../../realtime/ConnectionBadge';
import CancelOrderDialog from '../orders/CancelOrderDialog';
import { RealtimeProvider, useSocketEvent } from '../../realtime/RealtimeProvider';
import useFetch from '../../hooks/useFetch';
import useAuth from '../../hooks/useAuth';
import { orderApi } from '../../api/order.api';
import { playAlert, playChime } from '../../utils/sound';
import InstallAppButton from '../../pwa/InstallAppButton';
import { formatTime, minutesSince } from '../../utils/time';
import { getErrorMessage } from '../../utils/apiError';
import { ROLES } from '../../utils/roles';
import { canCancel, canUpdateItems, itemOptions, nextAction } from '../orders/orderUi';
import { printKot } from '../orders/printKot';

const SOUND_KEY = 'rm.kdsSound';
// Visual warnings: a new order waiting too long, or a dish taking too long.
const WAITING_WARN_MINUTES = 5;
const DELAY_WARN_MINUTES = 20;

const COLUMNS = [
  { id: 'new', title: 'New Orders', statuses: ['new', 'accepted'], tone: 'warning' },
  { id: 'preparing', title: 'Preparing', statuses: ['preparing'], tone: 'info' },
  { id: 'ready', title: 'Ready', statuses: ['ready'], tone: 'success' },
];

function readSound() {
  try {
    return localStorage.getItem(SOUND_KEY) !== 'off';
  } catch {
    return true;
  }
}

function useNow(intervalMs) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}

function KitchenCard({ order, now, role, restaurantName, busy, onAdvance, onItemReady, onCancel }) {
  const next = nextAction(order.status, role);
  const elapsed = minutesSince(order.createdAt, now);
  const delayed =
    (order.status === 'new' && elapsed >= WAITING_WARN_MINUTES) ||
    (['accepted', 'preparing'].includes(order.status) && elapsed >= DELAY_WARN_MINUTES);
  const itemsEditable = order.status === 'preparing' && canUpdateItems(role);

  return (
    <article className={`rm-kds-card is-${order.status}${delayed ? ' is-delayed' : ''}`} aria-label={`Order ${order.orderNumber}, table ${order.tableNumber}`}>
      <header className="rm-kds-card-head">
        <div>
          <div className="rm-kds-order">#{order.orderNumber}</div>
          <div className="rm-kds-table">Table {order.tableNumber}</div>
        </div>
        <div className="text-end">
          <div className={`rm-kds-timer${delayed ? ' text-danger' : ''}`}>
            {delayed ? <AlertTriangle size={15} aria-hidden="true" /> : <Clock size={15} aria-hidden="true" />} {elapsed} min
          </div>
          <div className="rm-text-sm rm-text-muted">{formatTime(order.createdAt)} · {order.customer.name.split(' ')[0]}</div>
        </div>
      </header>

      {delayed && (
        <div className="rm-kds-delay" role="status">
          {order.status === 'new' ? 'Waiting to be accepted' : 'Taking longer than usual'}
        </div>
      )}
      {order.status === 'accepted' && <div className="rm-kds-accepted">Accepted · not started</div>}

      <ul className="rm-kds-items">
        {order.items.map((item) => {
          const ready = item.status === 'ready';
          const content = (
            <>
              <span className="rm-kds-qty">{item.quantity}×</span>
              <span className="min-w-0 flex-grow-1">
                <span className="d-flex align-items-center gap-2">
                  <FoodTypeBadge type={item.foodType} />
                  <span className={`fw-semibold${ready ? ' text-decoration-line-through rm-text-muted' : ''}`}>{item.name}</span>
                </span>
                {itemOptions(item) && <span className="d-block rm-text-sm">{itemOptions(item)}</span>}
                {item.instructions && <span className="rm-kds-note d-block mt-1">{item.instructions}</span>}
              </span>
              {ready && <CheckCircle2 size={22} className="text-success flex-shrink-0" aria-label="Ready" />}
            </>
          );
          return (
            <li key={item._id}>
              {itemsEditable && !ready ? (
                <button type="button" className="rm-kds-item is-tappable" onClick={() => onItemReady(order, item)} disabled={busy} title="Tap when this item is ready">
                  {content}
                </button>
              ) : (
                <div className="rm-kds-item">{content}</div>
              )}
            </li>
          );
        })}
      </ul>

      {order.instructions && <div className="rm-kds-note mx-3 mb-2">Order note: {order.instructions}</div>}

      <footer className="rm-kds-card-foot">
        {next ? (
          <LoadingButton className={`btn btn-lg flex-grow-1 ${order.status === 'new' ? 'btn-primary' : order.status === 'ready' ? 'btn-success' : 'btn-outline-primary'}`} loading={busy} onClick={() => onAdvance(order, next.status)}>
            {order.status === 'new' ? 'Accept Order' : next.label}
          </LoadingButton>
        ) : (
          <span className="rm-text-muted flex-grow-1 py-2">{order.status === 'ready' ? 'Waiting to be served' : ''}</span>
        )}
        <button type="button" className="btn btn-light btn-lg btn-icon" onClick={() => printKot(order, restaurantName)} aria-label={`Print KOT for order ${order.orderNumber}`}>
          <Printer size={18} />
        </button>
        {order.status === 'new' && canCancel(order.status, role) && (
          <button type="button" className="btn btn-light btn-lg text-danger" onClick={() => onCancel(order)}>Reject</button>
        )}
      </footer>
    </article>
  );
}

function KitchenBoard() {
  const { user, restaurant, logout } = useAuth();
  const navigate = useNavigate();
  const now = useNow(15000);
  const [soundOn, setSoundOn] = useState(readSound);
  const [fullscreen, setFullscreen] = useState(Boolean(document.fullscreenElement));
  const [busyId, setBusyId] = useState(null);
  const [cancelOrder, setCancelOrder] = useState(null);
  const { data: orders, setData, loading, error, reload } = useFetch(() => orderApi.active(), []);

  const refreshTimer = useRef(null);
  const scheduleRefresh = useCallback(() => {
    clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(() => reload(), 300);
  }, [reload]);
  useEffect(() => () => clearTimeout(refreshTimer.current), []);

  useSocketEvent('order:created', (event) => {
    if (soundOn) playAlert();
    toast.success(`New order #${event.orderNumber} · Table ${event.tableNumber}`, { id: `new-${event.orderId}` });
    scheduleRefresh();
  });
  useSocketEvent('order:updated', scheduleRefresh);
  useSocketEvent('connect', scheduleRefresh);

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    if (next) playChime(); // also unlocks audio after this user gesture
    try {
      localStorage.setItem(SOUND_KEY, next ? 'on' : 'off');
    } catch {
      // Preference just isn't remembered.
    }
  };

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      toast.error('Full screen is not available on this device');
    }
  };

  const replace = (order) =>
    setData((list) =>
      ['served', 'completed', 'cancelled'].includes(order.status)
        ? list.filter((o) => o._id !== order._id)
        : list.map((o) => (o._id === order._id ? order : o)),
    );

  const run = async (order, fn) => {
    setBusyId(order._id);
    try {
      replace(await fn());
    } catch (err) {
      toast.error(getErrorMessage(err));
      reload();
    } finally {
      setBusyId(null);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const today = new Date(now).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  const activeCount = orders?.length || 0;
  const isManager = [ROLES.OWNER, ROLES.MANAGER].includes(user.role);

  return (
    <div className="rm-kds">
      <header className="rm-kds-header">
        <div className="d-flex align-items-center gap-3 min-w-0">
          {isManager && (
            <Link to="/admin" className="btn btn-light btn-icon" aria-label="Back to dashboard"><ArrowLeft size={18} /></Link>
          )}
          <BrandLogo subtitle={restaurant?.name} />
        </div>
        <div className="d-flex align-items-center gap-2 gap-md-3 flex-wrap justify-content-end">
          <span className="d-none d-md-inline rm-text-muted">{today} · {formatTime(now)}</span>
          <span className="rm-badge rm-badge-primary"><ChefHat size={13} aria-hidden="true" /> {activeCount} active</span>
          <ConnectionBadge />
          <button type="button" className="btn btn-light btn-icon" onClick={toggleSound} aria-pressed={soundOn} aria-label={soundOn ? 'Mute new order sound' : 'Turn on new order sound'}>
            {soundOn ? <Bell size={18} /> : <BellOff size={18} />}
          </button>
          <InstallAppButton variant="icon" />
          <button type="button" className="btn btn-light btn-icon" onClick={toggleFullscreen} aria-label={fullscreen ? 'Exit full screen' : 'Full screen'}>
            {fullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
          </button>
          {!isManager && (
            <button type="button" className="btn btn-light btn-icon" onClick={handleLogout} aria-label="Logout"><LogOut size={18} /></button>
          )}
        </div>
      </header>

      {loading && !orders && <div className="p-3"><LoadingSkeleton rows={4} height={140} /></div>}
      {error && <ErrorState error={error} onRetry={reload} />}

      {orders && (
        <main className="rm-kds-board">
          {COLUMNS.map((column) => {
            const list = orders.filter((o) => column.statuses.includes(o.status));
            return (
              <section key={column.id} className={`rm-kds-column tone-${column.tone}`} aria-label={column.title}>
                <h2 className="rm-kds-column-title">
                  {column.title} <span className="rm-kds-count">{list.length}</span>
                </h2>
                <div className="rm-kds-column-body">
                  {list.length === 0 ? (
                    <p className="rm-kds-empty">{column.id === 'new' ? 'No new orders' : column.id === 'preparing' ? 'Nothing cooking' : 'Nothing waiting'}</p>
                  ) : (
                    list.map((order) => (
                      <KitchenCard
                        key={order._id}
                        order={order}
                        now={now}
                        role={user.role}
                        restaurantName={restaurant?.name || ''}
                        busy={busyId === order._id}
                        onAdvance={(o, status) => run(o, () => orderApi.setStatus(o._id, status))}
                        onItemReady={(o, item) => run(o, () => orderApi.setItemStatus(o._id, item._id, 'ready'))}
                        onCancel={setCancelOrder}
                      />
                    ))
                  )}
                </div>
              </section>
            );
          })}
        </main>
      )}

      <CancelOrderDialog
        order={cancelOrder}
        onClose={() => setCancelOrder(null)}
        onCancelled={(order) => { replace(order); setCancelOrder(null); }}
      />
    </div>
  );
}

/** Kitchen Display System: dedicated full-screen layout (DESIGN.md §11). */
export default function KitchenPage() {
  return (
    <RealtimeProvider>
      <KitchenBoard />
    </RealtimeProvider>
  );
}
