import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Bell, CheckCheck, CheckCircle2, Info, Trash2 } from 'lucide-react';
import { extractErrorMessage, notificationAPI } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import EmptyState from '../components/EmptyState';

export default function NotificationsPage() {
  const { refreshUnreadNotifications } = useAuth();
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await notificationAPI.list();
      setItems(res.data.notifications || []);
      refreshUnreadNotifications();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load notifications.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [refreshUnreadNotifications, showToast]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleMarkRead = async (id) => {
    try {
      await notificationAPI.markRead(id);
      loadNotifications();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not mark notification read.'), 'error');
    }
  };

  const handleMarkAll = async () => {
    try {
      await notificationAPI.markAllRead();
      showToast('All notifications marked as read.', 'success');
      loadNotifications();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to mark all as read.'), 'error');
    }
  };

  const handleDelete = async (id) => {
    try {
      await notificationAPI.remove(id);
      loadNotifications();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not delete notification.'), 'error');
    }
  };

  const filtered = items.filter((n) => (filter === 'unread' ? !n.is_read : true));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-navy-900">
          {['all', 'unread'].map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold capitalize transition ${
                filter === tab
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <button onClick={handleMarkAll} className="saas-btn-secondary py-2 text-xs">
          <CheckCheck className="h-4 w-4 text-emerald-500" />
          Mark All Read
        </button>
      </div>

      {loading ? (
        <div className="saas-card p-8 text-center text-sm text-slate-400">Loading alerts...</div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="You're all caught up"
          description={
            filter === 'unread'
              ? 'You have no unread notifications right now.'
              : 'Usage spike alerts, tariff reminders, and system updates will appear here.'
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((n) => {
            const Icon = n.type === 'warning' ? AlertTriangle : n.type === 'success' ? CheckCircle2 : Info;
            const iconColor =
              n.type === 'warning'
                ? 'bg-amber-500/15 text-amber-400'
                : n.type === 'success'
                ? 'bg-emerald-500/15 text-emerald-400'
                : 'bg-cyan-500/15 text-cyan-400';

            return (
              <div
                key={n.id}
                className={`saas-card flex items-start justify-between gap-4 p-4 transition ${
                  !n.is_read ? 'border-emerald-500/40' : 'opacity-80'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconColor}`}>
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">{n.title}</h3>
                      {!n.is_read && (
                        <span className="h-2 w-2 rounded-full bg-emerald-500" title="Unread" />
                      )}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {n.message}
                    </p>
                    <p className="mt-1.5 text-[11px] text-slate-400">
                      {new Date(n.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {!n.is_read && (
                    <button
                      onClick={() => handleMarkRead(n.id)}
                      className="rounded-lg bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-500 hover:bg-emerald-500 hover:text-slate-950"
                    >
                      Mark Read
                    </button>
                  )}
                  <button
                    onClick={() => handleDelete(n.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-400"
                    title="Delete notification"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
