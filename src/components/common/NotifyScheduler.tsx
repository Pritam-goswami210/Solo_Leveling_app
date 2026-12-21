import React, { useEffect, useState } from 'react';
import { useSystem } from '../../context/SystemContext';
import { notificationService, FiredNotification } from '../../services/notifications/NotificationService';
import { Bell, X, BellRing } from 'lucide-react';

/**
 * Drives the OS notification pipeline.
 *
 * Runs the notification service tick on a short interval so task-due nudges
 * and explicit reminders fire even when the tab is in the background (browsers
 * throttle background timers, but 30s ticks generally survive). Also mirrors
 * every delivered notification as an in-app toast, so hunters on browsers
 * without notification permission still see system alerts.
 */
export const NotifyScheduler: React.FC = () => {
  const system = useSystem();
  const [toast, setToast] = useState<FiredNotification | null>(null);

  // Mirror OS notifications as in-app toasts.
  useEffect(() => {
    const unsub = notificationService.onNotification(n => {
      setToast(n);
    });
    return unsub;
  }, []);

  // Periodic evaluation tick.
  useEffect(() => {
    const tick = () => {
      notificationService.evaluate({
        settings: system.notificationSettings,
        tasks: system.tasks || [],
      });
    };
    const initial = setTimeout(tick, 5000);
    const interval = setInterval(tick, 30_000);
    return () => {
      clearTimeout(initial);
      clearInterval(interval);
    };
  }, [system.notificationSettings, system.tasks]);

  // Auto-dismiss the in-app mirror toast.
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 8000);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <>
      {toast && (
        <div className="fixed top-[calc(env(safe-area-inset-top,0px)+8px)] right-2 z-50 w-[calc(100%-1rem)] max-w-sm animate-sys-fade">
          <div
            className={`rounded-2xl border px-3.5 py-3 shadow-[0_8px_30px_rgba(0,0,0,0.6)] backdrop-blur-xl ${
              toast.urgent
                ? 'border-rose-400/60 bg-rose-950/60 text-rose-200'
                : 'border-cyan-400/40 bg-cyan-950/50 text-cyan-100'
            }`}
          >
            <div className="flex items-start gap-2.5">
              <BellRing className="w-4 h-4 mt-0.5 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="font-technical font-bold text-[9px] uppercase tracking-widest opacity-70">
                  System Alert
                </p>
                <p className="text-xs font-display font-bold mt-0.5 truncate">{toast.title}</p>
                <p className="text-[11px] font-body opacity-90 mt-0.5 leading-relaxed">{toast.body}</p>
              </div>
              <button
                onClick={() => setToast(null)}
                className="shrink-0 p-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Dismiss"
              >
                <X className="w-3.5 h-3.5 opacity-70" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
