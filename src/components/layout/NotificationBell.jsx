import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, BellRing, HandCoins, Volume2, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { notificationApi } from '../../api/order.api';
import { useSocketEvent } from '../../realtime/RealtimeProvider';
import useAuth from '../../hooks/useAuth';
import {
  isAudioUnlocked,
  notificationPermission,
  playAlert,
  requestNotificationPermission,
  showSystemNotification,
  unlockAudio,
} from '../../utils/sound';
import { timeAgo } from '../../utils/time';
import { ROLES } from '../../utils/roles';

const ORDER_PAGE_ROLES = [ROLES.OWNER, ROLES.MANAGER, ROLES.CASHIER, ROLES.WAITER];
const BILL_PAGE_ROLES = [ROLES.OWNER, ROLES.MANAGER, ROLES.CASHIER];
// Notifications that ring (when "New order sound" is on in Settings).
const ALERT_TYPES = ['order.new', 'bill.requested'];

function NotificationIcon({ type, size = 16, className = '' }) {
  if (type === 'order.cancelled') return <XCircle size={size} className={`text-danger ${className}`} aria-hidden="true" />;
  if (type === 'bill.requested') return <HandCoins size={size} className={`text-success ${className}`} aria-hidden="true" />;
  return <BellRing size={size} className={`text-primary ${className}`} aria-hidden="true" />;
}

/** Header bell: live order / bill-request notifications with unread count, sound and desktop alerts. */
export default function NotificationBell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [state, setState] = useState({ notifications: [], unreadCount: 0, newOrderSound: true });
  // Re-render after enabling alerts (audio unlock / permission are browser state).
  const [alertsReady, setAlertsReady] = useState(() => isAudioUnlocked());

  const load = useCallback(() => {
    notificationApi.list().then(setState).catch(() => {});
  }, []);

  useEffect(load, [load]);
  useSocketEvent('connect', load);

  // Audio unlocks on the first click anywhere; reflect that in the "Enable alerts" hint.
  useEffect(() => {
    if (alertsReady) return undefined;
    const check = () => setTimeout(() => setAlertsReady(isAudioUnlocked()), 50);
    document.addEventListener('pointerdown', check, true);
    return () => document.removeEventListener('pointerdown', check, true);
  }, [alertsReady]);

  const open = (notification) => {
    if (notification.tableSessionId && BILL_PAGE_ROLES.includes(user.role)) {
      navigate(`/admin/billing/sessions/${notification.tableSessionId}`);
    } else if (notification.orderId && ORDER_PAGE_ROLES.includes(user.role)) {
      navigate(`/admin/orders?order=${notification.orderId}`);
    }
  };

  useSocketEvent('notification:new', (notification) => {
    setState((s) => ({
      ...s,
      notifications: [{ ...notification, isRead: false }, ...s.notifications].slice(0, 20),
      unreadCount: s.unreadCount + 1,
    }));
    if (!ALERT_TYPES.includes(notification.type)) return;
    if (state.newOrderSound) playAlert();
    toast(
      (t) => (
        <button
          type="button"
          className="rm-toast-action"
          onClick={() => {
            toast.dismiss(t.id);
            open(notification);
          }}
        >
          <span className="fw-semibold d-block">{notification.title}</span>
          {notification.message && <span className="rm-text-sm rm-text-muted d-block">{notification.message}</span>}
        </button>
      ),
      { icon: <NotificationIcon type={notification.type} size={20} />, id: notification._id, duration: 10000 },
    );
    showSystemNotification(notification.title, { body: notification.message, tag: notification._id });
  });

  const enableAlerts = async () => {
    await unlockAudio();
    playAlert();
    const permission = await requestNotificationPermission();
    setAlertsReady(isAudioUnlocked());
    if (permission === 'denied') toast('Sound is on. Desktop notifications are blocked in your browser settings.');
    else toast.success('Alerts enabled');
  };

  const markAllRead = async () => {
    setState((s) => ({ ...s, unreadCount: 0, notifications: s.notifications.map((n) => ({ ...n, isRead: true })) }));
    try {
      await notificationApi.markAllRead();
    } catch {
      load();
    }
  };

  const needsSetup = state.newOrderSound && (!alertsReady || notificationPermission() === 'default');

  return (
    <div className="dropdown">
      <button
        type="button"
        className="btn btn-light btn-icon position-relative"
        data-bs-toggle="dropdown"
        data-bs-auto-close="outside"
        aria-expanded="false"
        aria-label={`Notifications${state.unreadCount ? `, ${state.unreadCount} unread` : ''}`}
      >
        {state.unreadCount ? <BellRing size={18} /> : <Bell size={18} />}
        {state.unreadCount > 0 && <span className="rm-bell-count">{state.unreadCount > 99 ? '99+' : state.unreadCount}</span>}
      </button>
      <div className="dropdown-menu dropdown-menu-end rm-bell-menu">
        <div className="d-flex align-items-center justify-content-between px-2 pb-2">
          <span className="rm-card-title">Notifications</span>
          {state.unreadCount > 0 && (
            <button type="button" className="rm-link-btn" onClick={markAllRead}>Mark all read</button>
          )}
        </div>
        {needsSetup && (
          <div className="rm-bell-setup mx-2 mb-2">
            <Volume2 size={16} className="flex-shrink-0 mt-1" aria-hidden="true" />
            <div className="min-w-0">
              <div className="rm-text-sm">Turn on sound and desktop alerts for new orders and bill requests on this device.</div>
              <button type="button" className="btn btn-primary btn-sm mt-2" onClick={enableAlerts}>Enable alerts</button>
            </div>
          </div>
        )}
        {state.notifications.length === 0 ? (
          <p className="rm-text-muted rm-text-sm px-2 mb-1">You&apos;re all caught up. New order alerts will appear here.</p>
        ) : (
          <ul className="list-unstyled mb-0 rm-bell-list">
            {state.notifications.map((n) => (
              <li key={n._id}>
                <button type="button" className={`dropdown-item rm-bell-item${n.isRead ? '' : ' is-unread'}`} onClick={() => open(n)}>
                  <NotificationIcon type={n.type} className="flex-shrink-0 mt-1" />
                  <span className="min-w-0">
                    <span className="d-block fw-semibold text-wrap">{n.title}</span>
                    {n.message && <span className="d-block rm-text-sm rm-text-muted text-wrap">{n.message}</span>}
                    <span className="d-block rm-text-sm rm-text-muted">{timeAgo(n.createdAt)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
