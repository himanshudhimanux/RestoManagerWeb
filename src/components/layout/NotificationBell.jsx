import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, BellRing, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { notificationApi } from '../../api/order.api';
import { useSocketEvent } from '../../realtime/RealtimeProvider';
import useAuth from '../../hooks/useAuth';
import { playChime } from '../../utils/sound';
import { timeAgo } from '../../utils/time';
import { ROLES } from '../../utils/roles';

const ORDER_PAGE_ROLES = [ROLES.OWNER, ROLES.MANAGER, ROLES.CASHIER, ROLES.WAITER];

/** Header bell: live order notifications with unread count and optional sound. */
export default function NotificationBell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [state, setState] = useState({ notifications: [], unreadCount: 0, newOrderSound: true });

  const load = useCallback(() => {
    notificationApi.list().then(setState).catch(() => {});
  }, []);

  useEffect(load, [load]);
  useSocketEvent('connect', load);

  useSocketEvent('notification:new', (notification) => {
    setState((s) => ({
      ...s,
      notifications: [{ ...notification, isRead: false }, ...s.notifications].slice(0, 20),
      unreadCount: s.unreadCount + 1,
    }));
    if (notification.type === 'order.new') {
      if (state.newOrderSound) playChime();
      toast(notification.title, { icon: <BellRing size={18} color="#EA580C" aria-hidden="true" />, id: notification._id });
    }
  });

  const markAllRead = async () => {
    setState((s) => ({ ...s, unreadCount: 0, notifications: s.notifications.map((n) => ({ ...n, isRead: true })) }));
    try {
      await notificationApi.markAllRead();
    } catch {
      load();
    }
  };

  const open = (notification) => {
    if (notification.orderId && ORDER_PAGE_ROLES.includes(user.role)) navigate(`/admin/orders?order=${notification.orderId}`);
  };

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
        {state.notifications.length === 0 ? (
          <p className="rm-text-muted rm-text-sm px-2 mb-1">You&apos;re all caught up. New order alerts will appear here.</p>
        ) : (
          <ul className="list-unstyled mb-0 rm-bell-list">
            {state.notifications.map((n) => (
              <li key={n._id}>
                <button type="button" className={`dropdown-item rm-bell-item${n.isRead ? '' : ' is-unread'}`} onClick={() => open(n)}>
                  {n.type === 'order.cancelled' ? (
                    <XCircle size={16} className="text-danger flex-shrink-0 mt-1" aria-hidden="true" />
                  ) : (
                    <BellRing size={16} className="text-primary flex-shrink-0 mt-1" aria-hidden="true" />
                  )}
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
