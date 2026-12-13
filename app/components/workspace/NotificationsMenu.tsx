'use client';

import { Bell, Trash2, X } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { useDismiss } from '@/app/hooks/useDismiss';
import { useWorkspace } from './WorkspaceProvider';

const timeFormat = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

export function NotificationsMenu() {
  const { notifications, setNotifications } = useWorkspace();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(rootRef, open, close);

  const unread = notifications.filter((item) => !item.read).length;

  const toggleRead = (id: string) =>
    setNotifications((current) => current.map((item) => (item.id === id ? { ...item, read: !item.read } : item)));
  const remove = (id: string) => setNotifications((current) => current.filter((item) => item.id !== id));
  const markAllRead = () => setNotifications((current) => current.map((item) => ({ ...item, read: true })));

  return (
    <div className="notification-control" ref={rootRef}>
      <button
        type="button"
        className="iconbtn notification-bell"
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <Bell size={17} />
        {unread > 0 && <span className="notification-count">{unread > 9 ? '9+' : unread}</span>}
      </button>

      {open && (
        <section className="notification-popover" role="dialog" aria-label="Notifications">
          <div className="notification-head">
            <div>
              <h2>Notifications</h2>
              <span>{unread ? `${unread} unread` : 'All caught up'}</span>
            </div>
            <button type="button" className="iconbtn" aria-label="Close notifications" onClick={close}>
              <X size={15} />
            </button>
          </div>

          <div className="notification-actions">
            <button type="button" className="button outline small" disabled={!unread} onClick={markAllRead}>
              Mark all read
            </button>
            <button
              type="button"
              className="button outline small danger-action"
              disabled={!notifications.length}
              onClick={() => setNotifications([])}
            >
              Delete all
            </button>
          </div>

          {notifications.length ? (
            <div className="notification-list">
              {notifications.map((item) => (
                <article className={`notification-item${item.read ? ' read' : ''}`} key={item.id}>
                  <span className="notification-dot" aria-hidden="true" />
                  <div className="notification-copy">
                    <p>{item.message}</p>
                    <time dateTime={new Date(item.createdAt).toISOString()}>{timeFormat.format(item.createdAt)}</time>
                  </div>
                  <div className="notification-item-actions">
                    <button
                      type="button"
                      className="notification-text-action"
                      aria-label={`${item.read ? 'Mark unread' : 'Mark read'}: ${item.message}`}
                      onClick={() => toggleRead(item.id)}
                    >
                      {item.read ? 'Unread' : 'Read'}
                    </button>
                    <button
                      type="button"
                      className="iconbtn"
                      aria-label={`Delete notification: ${item.message}`}
                      onClick={() => remove(item.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="notification-empty">
              <Bell size={20} />
              <p>No notifications yet</p>
              <span>Reminders and activity will show up here.</span>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
