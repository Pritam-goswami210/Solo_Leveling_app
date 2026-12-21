// ---------------------------------------------------------------------------
// System Notification Service
//
// Bridges the in-app Smart Notification engine to REAL browser/OS
// notifications. Before this module the app only ever showed banners while the
// app was already open and looking at it - nothing fired if the tab was in the
// background, and there was no way to say "remind me at 7".
//
// Capabilities:
//  - Permission management (request / status / graceful unsupported state)
//  - OS-level notifications (ServiceWorker path first, constructor fallback)
//  - Explicit reminders ("remind me at 19:00 to call mom") persisted to
//    localStorage so they survive reloads
//  - Task-due nudges derived from real task dates/times (never invents work)
//  - Quiet-hours + master-switch respect, with explicit reminders allowed
//    through because the hunter asked for them by name
//  - In-app mirror callback so the UI can show toasts when OS notifications
//    are unavailable (denied permission, unsupported browser, iOS Safari)
// ---------------------------------------------------------------------------

import { NotificationSettings } from '../../logic/notificationEngine';

const REMINDERS_KEY = 'the_system_reminders_v1';

export type PermissionStatus = 'granted' | 'denied' | 'default' | 'unsupported';

export interface Reminder {
  id: string;
  /** What to show when it fires. */
  title: string;
  body?: string;
  /** "YYYY-MM-DD" */
  date: string;
  /** "HH:MM" 24h local time. */
  time: string;
  /** Optional link to a real task so completing it can cancel the reminder. */
  taskId?: string;
  createdAt: string;
}

/** Fired notification handed to UI mirrors. */
export interface FiredNotification {
  title: string;
  body: string;
  /** Reminder id or `task:<id>` or `overdue:<id>`. */
  tag: string;
  urgent: boolean;
  /** True when the OS itself displayed it (not just the in-app mirror). */
  deliveredOs: boolean;
}

type InAppMirror = (n: FiredNotification) => void;

class NotificationService {
  private mirrors: Set<InAppMirror> = new Set();
  private reminders: Reminder[] = [];
  /** Guards against double-firing within the same tick session. */
  private lastTickAt = 0;

  constructor() {
    this.loadReminders();
  }

  // -- Permission ----------------------------------------------------------

  public getPermissionStatus(): PermissionStatus {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission as PermissionStatus;
  }

  public async requestPermission(): Promise<PermissionStatus> {
    if (this.getPermissionStatus() === 'unsupported') return 'unsupported';
    if (Notification.permission === 'granted') return 'granted';
    try {
      const result = await Notification.requestPermission();
      return result as PermissionStatus;
    } catch {
      // Some browsers (older iOS Safari) throw on request.
      return Notification.permission as PermissionStatus;
    }
  }

  public isSupported(): boolean {
    return this.getPermissionStatus() !== 'unsupported';
  }

  // -- Display -------------------------------------------------------------

  /**
   * Show an OS-level notification. Uses the ServiceWorker registration when
   * one exists (required on Android), otherwise the Notification constructor.
   * Always mirrors into the app too, so the hunter still sees it in-app.
   */
  public async notify(opts: {
    title: string;
    body: string;
    tag?: string;
    urgent?: boolean;
    /** Allow through quiet hours (explicit reminders). */
    force?: boolean;
    quietHours?: boolean;
  }): Promise<boolean> {
    const { title, body, tag = 'the-system', urgent = false, force = false, quietHours = false } = opts;

    // Explicit reminders bypass quiet hours; ambient nudges do not.
    if (quietHours && !force) {
      this.mirror({ title, body, tag, urgent, deliveredOs: false });
      return false;
    }

    let deliveredOs = false;
    if (this.getPermissionStatus() === 'granted') {
      try {
        // ServiceWorker path is the only reliable one on Android Chrome.
        if (navigator.serviceWorker?.controller) {
          const reg = await navigator.serviceWorker.ready;
          // `renotify` is valid at runtime but missing from this TS lib version.
          await reg.showNotification(title, {
            body,
            tag,
            renotify: true,
            requireInteraction: urgent,
            silent: false,
          } as NotificationOptions & { renotify: boolean });
          deliveredOs = true;
        } else {
          const n = new Notification(title, { body, tag });
          n.onclick = () => {
            window.focus();
            n.close();
          };
          deliveredOs = true;
        }
      } catch {
        deliveredOs = false;
      }
    }

    this.mirror({ title, body, tag, urgent, deliveredOs });
    return deliveredOs;
  }

  /** Register an in-app mirror (toast/banner). Returns an unsubscribe fn. */
  public onNotification(fn: InAppMirror): () => void {
    this.mirrors.add(fn);
    return () => this.mirrors.delete(fn);
  }

  private mirror(n: FiredNotification): void {
    this.mirrors.forEach(fn => {
      try {
        fn(n);
      } catch {
        // A broken listener must never break the notification pipeline.
      }
    });
  }

  // -- Reminders -----------------------------------------------------------

  public getReminders(): Reminder[] {
    return [...this.reminders];
  }

  public addReminder(input: { title: string; body?: string; date: string; time: string; taskId?: string }): Reminder {
    const reminder: Reminder = {
      id: 'rem-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      title: input.title,
      body: input.body,
      date: input.date,
      time: input.time,
      taskId: input.taskId,
      createdAt: new Date().toISOString(),
    };
    this.reminders.push(reminder);
    this.saveReminders();
    return reminder;
  }

  /** Upsert a reminder attached to a task (one per task). */
  public setTaskReminder(taskId: string, taskTitle: string, date: string, time: string): Reminder {
    this.removeRemindersForTask(taskId);
    return this.addReminder({
      title: taskTitle,
      body: 'Scheduled objective reminder from The System.',
      date,
      time,
      taskId,
    });
  }

  public removeReminder(id: string): void {
    this.reminders = this.reminders.filter(r => r.id !== id);
    this.saveReminders();
  }

  public removeRemindersForTask(taskId: string): void {
    this.reminders = this.reminders.filter(r => r.taskId !== taskId);
    this.saveReminders();
  }

  public clearAllReminders(): void {
    this.reminders = [];
    this.saveReminders();
  }

  private loadReminders(): void {
    try {
      const saved = localStorage.getItem(REMINDERS_KEY);
      this.reminders = saved ? JSON.parse(saved) : [];
    } catch {
      this.reminders = [];
    }
  }

  private saveReminders(): void {
    try {
      localStorage.setItem(REMINDERS_KEY, JSON.stringify(this.reminders));
    } catch {
      // storage full / private mode - reminders just won't persist
    }
  }

  // -- Scheduling tick -----------------------------------------------------

  /**
   * Periodic evaluation. Fires:
   *  - explicit reminders whose time has arrived (bypasses quiet hours)
   *  - one "due now" nudge per task when its scheduled time passes (respects
   *    quiet hours)
   *  - at most one daily overdue nudge
   *
   * Everything is derived from real task data - nothing is invented. Idempotent
   * per minute: reminders record their fired date+time in localStorage via the
   * removal/turn-into-once semantics below.
   */
  public async evaluate(input: {
    settings: NotificationSettings;
    tasks: any[];
    now?: number;
  }): Promise<void> {
    const now = input.now ?? Date.now();
    if (now - this.lastTickAt < 20_000) return;
    this.lastTickAt = now;

    const d = new Date(now);
    const todayStr = d.toISOString().split('T')[0];
    const minutesNow = d.getHours() * 60 + d.getMinutes();

    const quiet =
      (input.settings?.quietHoursStart ?? '22:00') !== (input.settings?.quietHoursEnd ?? '07:00') &&
      (() => {
        const parse = (v: string) => {
          const [h, m] = (v || '00:00').split(':').map(Number);
          return h * 60 + m;
        };
        const start = parse(input.settings.quietHoursStart);
        const end = parse(input.settings.quietHoursEnd);
        return start > end
          ? minutesNow >= start || minutesNow < end
          : minutesNow >= start && minutesNow < end;
      })();

    const masterOn = input.settings?.masterEnabled !== false;

    // 1. Explicit reminders - hunter asked for these by name.
    if (masterOn) {
      const dueReminders = this.reminders.filter(r => r.date === todayStr && this.hhmmToMinutes(r.time) === minutesNow);
      for (const r of dueReminders) {
        await this.notify({
          title: `REMINDER: ${r.title}`,
          body: r.body || 'You asked The System to remind you.',
          tag: r.id,
          force: true, // explicit reminders cross quiet hours
        });
        // One-shot: fire once, then remove.
        this.removeReminder(r.id);
      }
    }

    // 2. Task-due nudges - only when the quest reminder kind is on.
    if (masterOn && input.settings?.questReminder) {
      const firedKey = 'the_system_task_nudges_v1';
      let fired: Record<string, string> = {};
      try {
        fired = JSON.parse(localStorage.getItem(firedKey) || '{}');
      } catch {
        fired = {};
      }

      for (const t of input.tasks) {
        if (t.completed || t.cancelled) continue;
        if (!t.date || t.date !== todayStr || !t.time) continue;
        const dueMinutes = this.hhmmToMinutes(t.time);
        if (minutesNow < dueMinutes || minutesNow > dueMinutes + 60) continue;

        const fireKey = `${t.id}:${todayStr}`;
        if (fired[fireKey]) continue;

        const delivered = await this.notify({
          title: `QUEST DUE: ${t.title}`,
          body: `Scheduled for ${t.time}. +${t.exp || 30} XP on completion.`,
          tag: `task:${t.id}`,
          quietHours: quiet,
        });
        if (delivered || !quiet) {
          fired[fireKey] = todayStr;
        }
      }

      // Prune fired-keys to today only so the map cannot grow forever.
      const pruned: Record<string, string> = {};
      for (const [k, v] of Object.entries(fired)) {
        if (v === todayStr) pruned[k] = v;
      }
      try {
        localStorage.setItem(firedKey, JSON.stringify(pruned));
      } catch {
        // ignore
      }
    }

    // 3. One overdue nudge per day - respects both quiet hours and the
    //    deadlineWarning kind.
    if (masterOn && input.settings?.deadlineWarning) {
      const overdue = input.tasks.filter(
        (t: any) => !t.completed && !t.cancelled && t.date && t.date < todayStr
      );
      if (overdue.length > 0) {
        const stampKey = 'the_system_overdue_nudge_v1';
        let lastStamp = '';
        try {
          lastStamp = localStorage.getItem(stampKey) || '';
        } catch {
          lastStamp = '';
        }
        if (lastStamp !== todayStr && !quiet) {
          await this.notify({
            title: 'OVERDUE OBJECTIVES',
            body: `${overdue.length} objective${overdue.length === 1 ? '' : 's'} past due - the longest is "${overdue[0].title}".`,
            tag: 'overdue-daily',
          });
          try {
            localStorage.setItem(stampKey, todayStr);
          } catch {
            // ignore
          }
        }
      }
    }
  }

  private hhmmToMinutes(hhmm: string): number {
    const [h, m] = (hhmm || '00:00').split(':').map(Number);
    if (Number.isNaN(h) || Number.isNaN(m)) return 0;
    return h * 60 + m;
  }
}

export const notificationService = new NotificationService();
