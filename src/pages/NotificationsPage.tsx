import React, { useState, useEffect, useCallback } from 'react';
import {
  Bell,
  CheckCheck,
  ExternalLink,
  Loader2,
  AlertCircle,
  MessageSquare,
  Package,
} from 'lucide-react';
import { db } from '../services/db';
import { useAuth } from '../context/AuthContext';
import { NotificationItem } from '../types';

interface NotificationsPageProps {
  onNavigate: (page: string, params?: any) => void;
}

const REQUEST_TYPES = new Set([
  'request_received',
  'request_accepted',
  'request_rejected',
  'request_cancelled',
  'buyer_message',
]);

export const NotificationsPage: React.FC<NotificationsPageProps> = ({ onNavigate }) => {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [filter, setFilter] = useState<'all' | 'unread' | 'requests' | 'updates'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadNotifs = useCallback(
    async (silent = false) => {
      if (!user) {
        setNotifications([]);
        setLoading(false);
        return;
      }
      if (!silent) setLoading(true);
      setError(null);
      try {
        const data = await db.getNotifications(user.id);
        setNotifications(data);
      } catch (err: any) {
        setError(err?.message || 'Could not load notifications.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [user]
  );

  useEffect(() => {
    loadNotifs(false);
    const unsub = db.subscribeToNotifications(user?.id, () => loadNotifs(true));
    return unsub;
  }, [loadNotifs, user?.id]);

  const handleOpenNotification = async (item: NotificationItem) => {
    if (!item.is_read) {
      await db.markNotificationAsRead(item.id, user?.id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n))
      );
    }

    if (item.request_id) {
      onNavigate('request-details', { id: item.request_id });
    } else if (item.link?.startsWith('/requests/')) {
      const reqId = item.link.replace('/requests/', '').trim();
      if (reqId) {
        onNavigate('request-details', { id: reqId });
        return;
      }
    } else if (item.material_id) {
      onNavigate('material-details', { id: item.material_id });
    } else if (item.link?.startsWith('/seller')) {
      onNavigate('seller');
    } else if (item.link?.startsWith('/buyer')) {
      onNavigate('buyer');
    } else {
      onNavigate('explore');
    }
  };

  const handleMarkAsRead = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    await db.markNotificationAsRead(id, user?.id);
    await loadNotifs(true);
  };

  const handleMarkAllRead = async () => {
    if (!user) return;
    await db.markAllNotificationsRead(user.id);
    await loadNotifs(true);
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const requestsCount = notifications.filter((n) => REQUEST_TYPES.has(n.type)).length;
  const updatesCount = notifications.filter((n) => !REQUEST_TYPES.has(n.type)).length;

  const filtered = notifications.filter((n) => {
    if (filter === 'unread') return !n.is_read;
    if (filter === 'requests') return REQUEST_TYPES.has(n.type);
    if (filter === 'updates') return !REQUEST_TYPES.has(n.type);
    return true;
  });

  const getStatusBadge = (item: NotificationItem) => {
    const status = item.request_status;
    if (status === 'pending') return 'bg-amber-100 text-amber-800';
    if (status === 'accepted') return 'bg-emerald-100 text-emerald-800';
    if (status === 'rejected') return 'bg-rose-100 text-rose-800';
    if (status === 'cancelled') return 'bg-gray-100 text-gray-700';
    return 'bg-[#7561A8]/10 text-[#7561A8]';
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-gray-100 shadow-xs">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#7561A8] mb-1">
            <Bell className="w-4 h-4" />
            Notification Center
          </div>
          <h1 className="font-display font-extrabold text-2xl text-[#252536]">
            Notifications & Request Alerts
          </h1>
          <p className="text-xs text-[#8B8D98]">
            Click any request alert to open its full details, respond, or message the other party.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            onClick={handleMarkAllRead}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-[#F1F2F5] hover:bg-gray-200 text-[#51416F] flex items-center gap-1.5 transition-colors self-start sm:self-auto"
          >
            <CheckCheck className="w-4 h-4 text-[#7561A8]" />
            Mark All as Read
          </button>
        )}
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'all', label: `All (${notifications.length})` },
            { id: 'unread', label: `Unread (${unreadCount})` },
            { id: 'requests', label: `Requests (${requestsCount})` },
            { id: 'updates', label: `Updates (${updatesCount})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilter(tab.id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              filter === tab.id
                ? 'bg-[#7561A8] text-white shadow-xs'
                : 'bg-white text-[#8B8D98] hover:text-[#252536] border border-gray-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Notifications Feed */}
      <div className="bg-white rounded-3xl border border-gray-100 shadow-xs divide-y divide-gray-100 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center space-y-2">
            <Loader2 className="w-6 h-6 animate-spin text-[#7561A8] mx-auto" />
            <p className="text-xs text-[#8B8D98]">Loading notifications...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Bell className="w-8 h-8 text-gray-300 mx-auto" />
            <p className="font-bold text-sm text-[#252536]">No notifications here</p>
            <p className="text-xs text-[#8B8D98]">
              {filter === 'unread'
                ? 'You are all caught up.'
                : 'Material requests, status changes, and messages will appear here in real time.'}
            </p>
          </div>
        ) : (
          filtered.map((item) => (
            <div
              key={item.id}
              onClick={() => handleOpenNotification(item)}
              className={`p-5 flex items-start justify-between gap-4 cursor-pointer transition-colors ${
                !item.is_read ? 'bg-purple-50/40 hover:bg-purple-50/70' : 'hover:bg-gray-50/70'
              }`}
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  {item.type === 'buyer_message' ? (
                    <MessageSquare className="w-4 h-4 text-[#7561A8] shrink-0" />
                  ) : REQUEST_TYPES.has(item.type) ? (
                    <Package className="w-4 h-4 text-[#7561A8] shrink-0" />
                  ) : (
                    <Bell className="w-4 h-4 text-[#8B8D98] shrink-0" />
                  )}
                  <h4 className="font-bold text-sm text-[#252536]">{item.title}</h4>
                  {!item.is_read && <span className="w-2 h-2 rounded-full bg-[#7561A8]" />}
                  {item.request_status && (
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${getStatusBadge(
                        item
                      )}`}
                    >
                      {item.request_status}
                    </span>
                  )}
                </div>

                {(item.sender_name || item.material_title || item.requested_quantity) && (
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[#51416F]">
                    {item.sender_name && <span>From: {item.sender_name}</span>}
                    {item.material_title && (
                      <>
                        <span>•</span>
                        <span>Material: {item.material_title}</span>
                      </>
                    )}
                    {item.requested_quantity && (
                      <>
                        <span>•</span>
                        <span>
                          Qty: {item.requested_quantity} {item.requested_unit || ''}
                        </span>
                      </>
                    )}
                  </div>
                )}

                <p className="text-xs text-[#51416F] leading-relaxed">{item.message}</p>
                <span className="text-[10px] text-[#8B8D98] block pt-0.5">
                  {new Date(item.created_at).toLocaleString('en-IN', {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {!item.is_read && (
                  <button
                    onClick={(e) => handleMarkAsRead(e, item.id)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[#7561A8] bg-white border border-[#7561A8]/20 hover:bg-[#7561A8]/5"
                    title="Mark as read"
                  >
                    Mark read
                  </button>
                )}
                <span className="p-1.5 rounded-lg text-[#7561A8]">
                  <ExternalLink className="w-4 h-4" />
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
