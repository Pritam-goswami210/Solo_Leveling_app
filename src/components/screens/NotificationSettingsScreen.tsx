import React, { useEffect, useState } from 'react';
import { useSystem } from '../../context/SystemContext';
import { playSound } from '../../utils/sound';
import { isQuietHours, NotificationKind } from '../../logic/notificationEngine';
import { notificationService, PermissionStatus } from '../../services/notifications/NotificationService';
import { ArrowLeft, Bell, Clock, Moon, Volume2, AlertTriangle, ShieldAlert, ChevronRight, BellRing, MonitorSmartphone } from 'lucide-react';

const TOGGLES: { key: NotificationKind; label: string; hint: string }[] = [
  { key: 'dailyBriefing', label: 'Daily Briefing', hint: 'Morning summary of objectives due today' },
  { key: 'questReminder', label: 'Quest Reminder', hint: 'Nudges you about unfinished objectives' },
  { key: 'deadlineWarning', label: 'Deadline Warnings', hint: 'Flags objectives that are past due' },
  { key: 'streakRisk', label: 'Streak Risk', hint: 'Late-day warning when a streak is about to break' },
  { key: 'goalDeadline', label: 'Goal Deadlines', hint: 'Alerts when a goal passes its end date' },
  { key: 'skillAvailable', label: 'Skill Points', hint: 'Tells you when points are waiting to be spent' },
  { key: 'achievement', label: 'Achievements', hint: 'Announces newly unlocked achievements' },
  { key: 'levelUp', label: 'Level Up', hint: 'Announces level milestones' },
  { key: 'weeklyReport', label: 'Weekly Report', hint: 'Points you to your analytics report' },
  { key: 'dungeonAvailable', label: 'Dungeon Gates', hint: 'Announces newly available dungeons' },
  { key: 'inactivity', label: 'Inactivity', hint: 'Gentle nudge after several inactive days' },
];

export const NotificationSettingsScreen: React.FC = () => {
  const { notificationSettings, updateNotificationConfig, setActiveScreen } = useSystem();
  const quietNow = isQuietHours(Date.now(), notificationSettings);
  const [permission, setPermission] = useState<PermissionStatus>(notificationService.getPermissionStatus());

  useEffect(() => {
    setPermission(notificationService.getPermissionStatus());
  }, []);

  const handleEnableOsNotifications = async () => {
    playSound.tap();
    const result = await notificationService.requestPermission();
    setPermission(result);
    if (result === 'granted') {
      // Confirmation the pipeline works end-to-end.
      notificationService.notify({
        title: 'SYSTEM LINK ESTABLISHED',
        body: 'You will now receive alerts for scheduled objectives and reminders.',
        tag: 'permission-granted',
      });
    }
  };

  const handleTestNotification = () => {
    playSound.tap();
    notificationService.notify({
      title: 'TEST TRANSMISSION',
      body: 'The notification channel is operational. Stay sharp, Hunter.',
      tag: 'test',
      force: true,
    });
  };

  const frequencyLabel =
    notificationSettings.frequencyLevel === 1
      ? 'Polite'
      : notificationSettings.frequencyLevel === 3
      ? 'Persistent'
      : 'Normal';

  return (
    <div className="space-y-4 pb-28 px-4 pt-2 animate-sys-fade">
      {/* Header */}
      <div className="flex items-center justify-between animate-sys-cascade-1">
        <button
          onClick={() => {
            playSound.tap();
            setActiveScreen('profile');
          }}
          className="flex items-center gap-1.5 text-xs text-[#99907C] hover:text-[#E3E1E9] font-technical transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-[#6B6A72]" />
          <span>Profile</span>
        </button>
        <span className="text-[10px] font-technical text-cyan-400 uppercase tracking-widest">
          Notifications
        </span>
      </div>

      <h1 className="text-2xl font-display font-bold text-[#E3E1E9] animate-sys-cascade-1">
        Smart Notifications
      </h1>

      {/* OS notifications */}
      <div className="p-4 rounded-2xl mat-surface border border-[#292A2F] space-y-3 animate-sys-cascade-1">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <MonitorSmartphone className="w-4 h-4 text-cyan-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-display font-bold text-[#E3E1E9]">Device Notifications</p>
              <p className="text-[10px] font-technical text-[#6B6A72]">
                Fire even when the app is in the background
              </p>
            </div>
          </div>
          <span
            className={`shrink-0 px-2 py-0.5 rounded-lg border text-[9px] font-technical font-bold ${
              permission === 'granted'
                ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                : permission === 'denied'
                ? 'bg-rose-500/15 border-rose-400/40 text-rose-300'
                : 'bg-slate-800/80 border-[#292A2F] text-[#99907C]'
            }`}
          >
            {permission === 'granted' ? 'ACTIVE' : permission === 'denied' ? 'BLOCKED' : permission === 'unsupported' ? 'N/A' : 'OFF'}
          </span>
        </div>
        <div className="flex gap-2">
          {permission !== 'granted' && permission !== 'unsupported' && (
            <button
              onClick={handleEnableOsNotifications}
              className="flex-1 py-2 rounded-xl bg-cyan-500/15 border border-cyan-400/40 text-cyan-300 text-[10px] font-technical font-bold uppercase tracking-wider hover:bg-cyan-500/25 transition-all cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Bell className="w-3.5 h-3.5" />
              Enable
            </button>
          )}
          <button
            onClick={handleTestNotification}
            className="flex-1 py-2 rounded-xl bg-[#1E1F25] border border-[#292A2F] text-slate-200 text-[10px] font-technical font-bold uppercase tracking-wider hover:bg-white/10 transition-all cursor-pointer flex items-center justify-center gap-1.5"
          >
            <BellRing className="w-3.5 h-3.5" />
            Test
          </button>
        </div>
        {permission === 'denied' && (
          <p className="text-[9px] font-technical text-rose-300/80 leading-relaxed">
            Notifications are blocked in your browser settings. Unblock this site to receive device
            alerts - in-app banners still work.
          </p>
        )}
      </div>
      <p className="text-xs text-[#99907C] font-body -mt-2 leading-relaxed animate-sys-cascade-1">
        The System only speaks when it has something real to say. Everything here is evaluated
        in-app from your own recorded activity.
      </p>

      {/* Master toggle */}
      <div className="p-4 rounded-2xl mat-surface border border-[#292A2F] flex items-center justify-between animate-sys-cascade-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <Bell className="w-4 h-4 text-cyan-400 shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-display font-bold text-[#E3E1E9]">Master Switch</p>
            <p className="text-[10px] font-technical text-[#6B6A72]">
              Turn every System notification off at once
            </p>
          </div>
        </div>
        <Toggle
          value={notificationSettings.masterEnabled}
          onChange={v => updateNotificationConfig({ masterEnabled: v })}
        />
      </div>

      {/* Quiet hours */}
      <div className="p-4 rounded-2xl mat-surface border border-[#292A2F] space-y-3 animate-sys-cascade-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Moon className="w-4 h-4 text-indigo-300" />
            <div>
              <p className="text-xs font-display font-bold text-[#E3E1E9]">Quiet Hours</p>
              <p className="text-[10px] font-technical text-[#6B6A72]">
                Suppressed unless critical
              </p>
            </div>
          </div>
          {quietNow && (
            <span className="px-2 py-0.5 rounded-lg bg-indigo-500/15 border border-indigo-400/40 text-indigo-300 text-[9px] font-technical font-bold">
              ACTIVE NOW
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <TimeField
            label="From"
            value={notificationSettings.quietHoursStart}
            onChange={v => updateNotificationConfig({ quietHoursStart: v })}
          />
          <TimeField
            label="Until"
            value={notificationSettings.quietHoursEnd}
            onChange={v => updateNotificationConfig({ quietHoursEnd: v })}
          />
        </div>
      </div>

      {/* Schedule */}
      <div className="p-4 rounded-2xl mat-surface border border-[#292A2F] space-y-3 animate-sys-cascade-2">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-cyan-400" />
          <p className="text-xs font-display font-bold text-[#E3E1E9]">Schedule</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <TimeField
            label="Daily briefing"
            value={notificationSettings.briefingTime}
            onChange={v => updateNotificationConfig({ briefingTime: v })}
          />
          <div className="space-y-1">
            <span className="block text-[9px] font-technical text-[#6B6A72] uppercase">
              Weekly report
            </span>
            <select
              value={notificationSettings.weeklyReportDay}
              onChange={e => updateNotificationConfig({ weeklyReportDay: e.target.value })}
              className="w-full px-2 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-technical cursor-pointer"
            >
              {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(
                d => (
                  <option key={d} value={d} className="bg-slate-900">
                    {d}
                  </option>
                )
              )}
            </select>
          </div>
        </div>
      </div>

      {/* Frequency */}
      <div className="p-4 rounded-2xl mat-surface border border-[#292A2F] space-y-3 animate-sys-cascade-2">
        <div className="flex items-center gap-2">
          <Volume2 className="w-4 h-4 text-cyan-400" />
          <p className="text-xs font-display font-bold text-[#E3E1E9]">Frequency</p>
        </div>
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#0D0E13] border border-[#292A2F]">
          {([1, 2, 3] as const).map(level => (
            <button
              key={level}
              onClick={() => updateNotificationConfig({ frequencyLevel: level })}
              className={`py-2 rounded-lg text-[10px] font-technical font-bold transition-all cursor-pointer ${
                notificationSettings.frequencyLevel === level
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/30'
                  : 'text-[#99907C]'
              }`}
            >
              {level === 1 ? 'POLITE' : level === 2 ? 'NORMAL' : 'PERSISTENT'}
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between font-technical text-[11px]">
          <span className="text-[#99907C]">Minimum gap between notifications</span>
          <span className="text-[#E3E1E9] font-bold">
            {notificationSettings.minIntervalMinutes} min
          </span>
        </div>
        <div className="flex items-center justify-between font-technical text-[11px]">
          <span className="text-[#99907C]">Current setting</span>
          <span className="text-cyan-300 font-bold">{frequencyLabel}</span>
        </div>
      </div>

      {/* Per-kind toggles */}
      <div className="space-y-1.5">
        {TOGGLES.map(t => (
          <div
            key={t.key}
            className={`p-3 rounded-2xl mat-surface border flex items-center justify-between gap-3 ${
              notificationSettings.masterEnabled ? 'border-[#292A2F]' : 'border-[#292A2F] opacity-60'
            }`}
          >
            <div className="min-w-0 flex-1">
              <p className="text-xs font-display font-bold text-[#E3E1E9]">{t.label}</p>
              <p className="text-[10px] font-technical text-[#6B6A72] mt-0.5">{t.hint}</p>
            </div>
            <Toggle
              value={notificationSettings[t.key]}
              disabled={!notificationSettings.masterEnabled}
              onChange={v => updateNotificationConfig({ [t.key]: v } as any)}
            />
          </div>
        ))}
      </div>

      <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-500/5 border border-amber-500/20">
        <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
        <p className="text-[10px] text-amber-200/80 font-technical leading-relaxed">
          Notifications are shown inside the app while it is open. They do not use web push, so there
          is no extra permission prompt and no background battery cost on your phone.
        </p>
      </div>

      <button
        onClick={() => {
          playSound.tap();
          setActiveScreen('quest_rules');
        }}
        className="w-full p-3 rounded-2xl mat-surface border border-[#292A2F] hover:border-cyan-400/40 flex items-center justify-between transition-all cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
          <div className="min-w-0 text-left">
            <p className="text-xs font-display font-bold text-[#E3E1E9]">Quest Rules</p>
            <p className="text-[10px] font-technical text-[#6B6A72]">
              Grace periods, hardcore mode, penalties
            </p>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-[#6B6A72] shrink-0" />
      </button>
    </div>
  );
};

// --- helpers ---------------------------------------------------------------

const Toggle: React.FC<{ value: boolean; onChange: (v: boolean) => void; disabled?: boolean }> = ({
  value,
  onChange,
  disabled,
}) => (
  <button
    onClick={() => !disabled && onChange(!value)}
    disabled={disabled}
    className={`shrink-0 w-11 h-6 rounded-full transition-colors relative cursor-pointer disabled:cursor-not-allowed ${
      value ? 'bg-cyan-500' : 'bg-white/10'
    }`}
    role="switch"
    aria-checked={value}
  >
    <span
      className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all ${
        value ? 'left-[22px]' : 'left-0.5'
      }`}
    />
  </button>
);

const TimeField: React.FC<{ label: string; value: string; onChange: (v: string) => void }> = ({
  label,
  value,
  onChange,
}) => (
  <div className="space-y-1">
    <span className="block text-[9px] font-technical text-[#6B6A72] uppercase">{label}</span>
    <input
      type="time"
      value={value}
      onChange={e => onChange(e.target.value)}
      className="w-full px-2 py-2 rounded-xl bg-[#0D0E13] border border-[#292A2F] text-[#E3E1E9] text-xs font-technical"
    />
  </div>
);