import React, { useEffect, useState } from 'react';
import { Bell, CheckCircle2, Flame, ShieldCheck, Target } from 'lucide-react';
import { useAcademyStore } from '../../store/useAcademyStore';

const ALL_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const DailyRemindersView: React.FC = () => {
  const reminderPrefs = useAcademyStore((s) => s.reminderPrefs);
  const updateReminderPrefs = useAcademyStore((s) => s.updateReminderPrefs);
  const dailyTargetMinutes = useAcademyStore((s) => s.dailyTargetMinutes);
  const dailyLessonsGoal = useAcademyStore((s) => s.dailyLessonsGoal);
  const setDailyGoals = useAcademyStore((s) => s.setDailyGoals);
  const streakDays = useAcademyStore((s) => s.streakDays);

  const [minutesInput, setMinutesInput] = useState(dailyTargetMinutes);
  const [lessonsInput, setLessonsInput] = useState(dailyLessonsGoal);
  const [pushStatus, setPushStatus] = useState<{ configured: boolean; message: string } | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [notifPerm, setNotifPerm] = useState<string>(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  useEffect(() => {
    void fetch('/api/push/subscribe')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { configured?: boolean; message?: string } | null) => {
        if (data) {
          setPushStatus({
            configured: Boolean(data.configured),
            message: data.message || '',
          });
        }
      })
      .catch(() => undefined);
  }, []);

  const toggleDay = (day: string) => {
    const exists = reminderPrefs.days.includes(day);
    const next = exists
      ? reminderPrefs.days.filter((d) => d !== day)
      : [...reminderPrefs.days, day];
    updateReminderPrefs({ days: next });
  };

  const handleEnableBrowserAlerts = async () => {
    if (typeof Notification === 'undefined') {
      setSavedNotice('Browser notifications are unavailable here — in-app reminder banner stays active.');
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifPerm(perm);
    if (perm === 'granted') {
      updateReminderPrefs({ pushOptIn: true, enabled: true });
      setSavedNotice('Browser notification permission granted for daily Python reminders.');
    } else {
      setSavedNotice('Permission not granted — in-app reminder banner will alert you instead.');
    }
  };

  const handleSave = async () => {
    setDailyGoals(minutesInput, lessonsInput);
    updateReminderPrefs({ enabled: reminderPrefs.enabled });
    try {
      await fetch('/api/reminders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enabled: reminderPrefs.enabled,
          timeLocal: reminderPrefs.timeLocal,
          days: reminderPrefs.days,
          dailyTargetMinutes: minutesInput,
          dailyLessonsGoal: lessonsInput,
        }),
      });
    } catch {
      // Saved locally in Academy store
    }
    setSavedNotice('Daily goals and reminder schedule saved.');
    setTimeout(() => setSavedNotice(null), 3000);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 pb-20 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900 dark:text-white">
            <Bell className="h-5 w-5 text-cyan-500" />
            <span>Daily Learning Reminders &amp; Goals</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-[#A8B6C8]">
            Build a consistent Python coding habit with daily targets, streaks, and optional push alerts.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 text-xs font-bold text-amber-700 dark:text-amber-300">
          <Flame className="h-4 w-4" />
          <span>{streakDays} day streak</span>
        </div>
      </header>

      {/* Daily Targets */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1E2D45] dark:bg-[#091426]">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <Target className="h-4 w-4 text-teal-400" />
          <span>Daily Study Targets</span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              Minutes per day
            </span>
            <input
              type="number"
              min={5}
              max={240}
              value={minutesInput}
              onChange={(e) => setMinutesInput(Number(e.target.value) || 30)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-white"
            />
          </label>
          <label className="space-y-1.5 text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              Chapters / exercises per day
            </span>
            <input
              type="number"
              min={1}
              max={10}
              value={lessonsInput}
              onChange={(e) => setLessonsInput(Number(e.target.value) || 1)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-white"
            />
          </label>
        </div>
      </section>

      {/* Reminder Schedule */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1E2D45] dark:bg-[#091426]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-bold text-slate-900 dark:text-white">
            Reminder Schedule
          </span>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              checked={reminderPrefs.enabled}
              onChange={(e) => updateReminderPrefs({ enabled: e.target.checked })}
              className="h-4 w-4 accent-cyan-500"
            />
            <span>Enable Daily Reminder</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="space-y-1 text-xs">
            <span className="block font-semibold text-slate-700 dark:text-slate-200">
              Reminder Time (local)
            </span>
            <input
              type="time"
              value={reminderPrefs.timeLocal}
              onChange={(e) => updateReminderPrefs({ timeLocal: e.target.value })}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-white"
            />
          </label>
          <div className="space-y-1">
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Active Days
            </span>
            <div className="flex flex-wrap gap-1.5">
              {ALL_DAYS.map((day) => {
                const active = reminderPrefs.days.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleDay(day)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                      active
                        ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-200'
                        : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-[#1E2D45] dark:bg-[#050B16]'
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-[#1E2D45] dark:bg-[#101D30]">
          <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
            <ShieldCheck className="h-4 w-4 text-cyan-500" />
            <span>Notification Channels (Browser Permission: {notifPerm})</span>
          </div>
          <p className="mt-1 leading-relaxed text-slate-600 dark:text-[#A8B6C8]">
            {pushStatus?.configured
              ? 'Server Web Push (VAPID) is configured and ready for background notifications.'
              : 'Web Push VAPID keys are not set on the server yet, so reminders reliably use local browser alerts and in-app banners.'}
          </p>
          <button
            type="button"
            onClick={() => void handleEnableBrowserAlerts()}
            className="mt-2.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-700 hover:bg-cyan-500/20 dark:text-cyan-300"
          >
            Enable Browser Alerts
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void handleSave()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-cyan-600 px-5 text-xs font-semibold text-white hover:bg-cyan-500"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>Save Reminder Settings</span>
          </button>
          {savedNotice && (
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-300">
              {savedNotice}
            </span>
          )}
        </div>
      </section>
    </div>
  );
};
