import React, { useMemo, useState } from 'react';
import { useSystem } from '../../context/SystemContext';
import { playSound } from '../../utils/sound';
import {
  buildAnalyticsReport,
  compareWithPreviousPeriod,
  getAchievementForecast,
  ReportPeriod,
} from '../../logic/analyticsEngine';
import {
  ArrowLeft,
  TrendingUp,
  TrendingDown,
  Minus,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Lightbulb,
  Target,
  Flame,
  Clock,
  Award,
  Trophy,
} from 'lucide-react';

const PERIOD_TABS: { id: ReportPeriod; label: string }[] = [
  { id: 'day', label: 'TODAY' },
  { id: 'week', label: '7 DAYS' },
  { id: 'month', label: '30 DAYS' },
];

export const AnalyticsScreen: React.FC = () => {
  const system = useSystem();
  const { setActiveScreen } = system;
  const [period, setPeriod] = useState<ReportPeriod>('week');

  const snapshot = useMemo(
    () => ({
      user: {
        level: system.user.level,
        currentExp: system.user.currentExp,
        maxExp: system.user.maxExp,
        totalExp: system.user.totalExp,
      },
      tasks: system.tasks,
      activityHistory: system.activityHistory || [],
      statLogs: system.statLogs,
      systemQuests: system.systemQuests,
      challenges: system.challenges || [],
      achievements: system.achievements,
      categoryStreaks: system.categoryStreaks || {},
      workout: system.workout,
      study: system.study,
      journal: system.journal,
    }),
    [
      system.user.level,
      system.user.currentExp,
      system.user.maxExp,
      system.user.totalExp,
      system.tasks,
      system.activityHistory,
      system.statLogs,
      system.systemQuests,
      system.challenges,
      system.achievements,
      system.categoryStreaks,
      system.workout,
      system.study,
      system.journal,
    ]
  );

  const report = useMemo(() => buildAnalyticsReport(snapshot, period), [snapshot, period]);
  const comparison = useMemo(() => compareWithPreviousPeriod(snapshot, period), [snapshot, period]);
  const achievementForecast = useMemo(() => getAchievementForecast(snapshot), [snapshot]);

  const maxTrend = Math.max(1, ...report.xpTrend.map(p => p.value));

  return (
    <div className="space-y-4 pb-28 px-4 pt-2 animate-sys-fade">
      {/* Header */}
      <div className="flex items-center justify-between animate-sys-cascade-1">
        <button
          onClick={() => {
            playSound.tap();
            setActiveScreen('home');
          }}
          className="flex items-center gap-1.5 text-xs text-[#99907C] hover:text-[#E3E1E9] font-technical transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-[#6B6A72]" />
          <span>Status</span>
        </button>
        <span className="text-[10px] font-technical text-cyan-400 uppercase tracking-widest">
          Player Evaluation
        </span>
      </div>

      <h1 className="text-2xl font-display font-bold text-[#E3E1E9] animate-sys-cascade-1">Analytics</h1>
      <p className="text-xs text-[#99907C] font-body -mt-2 animate-sys-cascade-1">
        {report.rangeLabel}. All figures are computed from your own recorded activity.
      </p>

      {/* Period tabs */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl mat-surface border border-[#292A2F] font-technical text-[11px] animate-sys-cascade-2">
        {PERIOD_TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => {
              playSound.tap();
              setPeriod(tab.id);
            }}
            className={`py-2 rounded-lg transition-all cursor-pointer ${
              period === tab.id
                ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-400/30'
                : 'text-[#99907C] hover:text-[#E3E1E9]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Headline tiles */}
      <div className="grid grid-cols-2 gap-2">
        <MetricTile
          icon={<CheckCircle2 className="w-3.5 h-3.5" />}
          label="Completed"
          value={`${report.questsCompleted}`}
          tone="emerald"
        />
        <MetricTile
          icon={<XCircle className="w-3.5 h-3.5" />}
          label="Completion"
          value={`${report.completionRate}%`}
          tone={report.completionRate >= 70 ? 'emerald' : report.completionRate >= 40 ? 'amber' : 'rose'}
        />
        <MetricTile icon={<TrendingUp className="w-3.5 h-3.5" />} label="XP Earned" value={`${report.xpEarned}`} tone="cyan" />
        <MetricTile
          icon={<Clock className="w-3.5 h-3.5" />}
          label="XP / Active Day"
          value={`${report.xpPerDay}`}
          tone="cyan"
        />
      </div>

      {/* XP trend */}
      <Section title="XP Trend" icon={<TrendingUp className="w-3.5 h-3.5 text-cyan-400" />}>
        <div className="flex items-end gap-[3px] h-24 pt-2">
          {report.xpTrend.map((p, i) => (
            <div key={i} className="flex-1 flex flex-col items-center gap-1 min-w-0">
              <div
                className="w-full rounded-t bg-gradient-to-t from-cyan-600/40 to-cyan-400 min-h-[2px] transition-all"
                style={{ height: `${Math.max(2, (p.value / maxTrend) * 88)}%` }}
                title={`${p.label}: ${p.value} XP`}
              />
              {report.xpTrend.length <= 8 && (
                <span className="text-[7px] font-technical text-[#6B6A72] truncate max-w-full">
                  {p.label.slice(0, 3)}
                </span>
              )}
            </div>
          ))}
        </div>
        <p className="text-[10px] text-[#6B6A72] font-technical mt-1">
          Peak {maxTrend} XP · {report.activeDays} active day{report.activeDays === 1 ? '' : 's'}
        </p>
      </Section>

      {/* Level + streak */}
      <Section title="Progression" icon={<Target className="w-3.5 h-3.5 text-cyan-400" />}>
        <div className="space-y-2.5">
          <div>
            <div className="flex justify-between text-[10px] font-technical text-[#99907C] mb-1">
              <span>
                Level {report.currentLevel} → {report.currentLevel + 1}
              </span>
              <span className="text-cyan-300">{report.levelProgressPercentage}%</span>
            </div>
            <div className="w-full h-1.5 bg-white/[0.08] rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 rounded-full transition-all duration-500"
                style={{ width: `${report.levelProgressPercentage}%` }}
              />
            </div>
            <p className="text-[10px] text-[#6B6A72] font-technical mt-1">
              {report.xpToNextLevel.toLocaleString()} XP remaining
            </p>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[#292A2F] font-technical text-xs">
            <span className="flex items-center gap-1.5 text-[#99907C]">
              <Flame className="w-3.5 h-3.5 text-amber-400" /> Streak
            </span>
            <span className="text-[#E3E1E9] font-bold">
              {report.currentStreak} day
              {report.currentStreak === 1 ? '' : 's'}
              <span className="text-[#6B6A72] font-normal ml-1">
                (best {report.longestStreak})
              </span>
            </span>
          </div>

          <div className="flex items-center justify-between font-technical text-xs">
            <span className="text-[#99907C]">Consistency</span>
            <span className="text-[#E3E1E9] font-bold">{report.consistencyScore}%</span>
          </div>

          {comparison.xpDelta !== null && (
            <div className="flex items-center justify-between font-technical text-xs">
              <span className="text-[#99907C]">vs previous period</span>
              <DeltaTag value={comparison.xpDelta} suffix=" XP" />
            </div>
          )}
        </div>
      </Section>

      {/* Attribute growth */}
      <Section title="Attribute Growth" icon={<Trophy className="w-3.5 h-3.5 text-cyan-400" />}>
        {report.statGrowth.length === 0 ? (
          <p className="text-[11px] text-[#6B6A72] font-technical">
            No attribute growth recorded in this period.
          </p>
        ) : (
          <div className="space-y-1.5">
            {report.statGrowth.map(s => {
              const max = report.statGrowth[0].amount || 1;
              return (
                <div key={s.stat} className="flex items-center gap-2">
                  <span className="w-20 shrink-0 text-[10px] font-technical text-[#99907C] uppercase truncate">
                    {s.stat.slice(0, 3)}
                  </span>
                  <div className="flex-1 h-1.5 bg-white/[0.08] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-cyan-500 rounded-full"
                      style={{ width: `${(s.amount / max) * 100}%` }}
                    />
                  </div>
                  <span className="w-8 text-right text-[10px] font-technical text-cyan-300 font-bold tabular-nums">
                    +{s.amount}
                  </span>
                </div>
              );
            })}
          </div>
        )}
        {report.neglectedStats.length > 0 && (
          <p className="text-[10px] text-amber-300/80 font-technical mt-2 pt-2 border-t border-[#292A2F]">
            No growth: {report.neglectedStats.join(', ')}
          </p>
        )}
      </Section>

      {/* Category breakdown */}
      {report.categoryBreakdown.length > 0 && (
        <Section title="By Category" icon={<Award className="w-3.5 h-3.5 text-cyan-400" />}>
          <div className="space-y-1.5">
            {report.categoryBreakdown.map(c => (
              <div key={c.category} className="flex items-center gap-2">
                <span className="w-20 shrink-0 text-[10px] font-technical text-[#99907C] uppercase truncate">
                  {c.category.slice(0, 10)}
                </span>
                <div className="flex-1 h-1.5 bg-white/[0.08] rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-blue-500"
                    style={{ width: `${c.completionRate}%` }}
                  />
                </div>
                <span className="w-12 text-right text-[10px] font-technical text-[#E3E1E9] font-bold tabular-nums">
                  {c.completed}/{c.total}
                </span>
              </div>
            ))}
          </div>
        </Section>
      )}

      {/* Forecasts */}
      <Section title="Forecast" icon={<TrendingUp className="w-3.5 h-3.5 text-cyan-400" />}>
        <div className="space-y-1.5 font-technical text-xs">
          <Row
            label="Est. days to next level"
            value={
              report.estimatedDaysToNextLevel === null
                ? 'Not enough data'
                : `${report.estimatedDaysToNextLevel} day${report.estimatedDaysToNextLevel === 1 ? '' : 's'}`
            }
          />
          <Row
            label="Est. days to next rank"
            value={
              report.estimatedDaysToNextRank === null
                ? 'Not enough data'
                : `~${report.estimatedDaysToNextRank} days`
            }
          />
          <Row
            label="Achievements unlocked"
            value={`${achievementForecast.unlocked}/${achievementForecast.total} (${achievementForecast.percentage}%)`}
          />
        </div>
        <p className="text-[10px] text-[#6B6A72] font-technical mt-2 pt-2 border-t border-[#292A2F] leading-relaxed">
          Estimates extrapolate your current average XP. They are coarse and will change as your pace
          changes.
        </p>
      </Section>

      {/* Highlights / warnings / recommendations */}
      {report.highlights.length > 0 && (
        <ListBlock
          title="Highlights"
          icon={<CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
          items={report.highlights}
          tone="text-emerald-300"
        />
      )}
      {report.warnings.length > 0 && (
        <ListBlock
          title="Warnings"
          icon={<AlertTriangle className="w-3.5 h-3.5 text-amber-400" />}
          items={report.warnings}
          tone="text-amber-300"
        />
      )}
      {report.recommendations.length > 0 && (
        <ListBlock
          title="Recommendations"
          icon={<Lightbulb className="w-3.5 h-3.5 text-cyan-400" />}
          items={report.recommendations}
          tone="text-cyan-200"
        />
      )}

      <p className="text-[10px] text-[#6B6A72] font-technical leading-relaxed pt-2">
        Attribute values are RPG progression earned from logging activity in this app. They are not
        physical or psychological measurements.
      </p>
    </div>
  );
};

// --- Small presentational helpers -----------------------------------------

const MetricTile: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: string;
  tone: 'cyan' | 'emerald' | 'amber' | 'rose';
}> = ({ icon, label, value, tone }) => {
  const tones: Record<string, string> = {
    cyan: 'text-cyan-400 border-cyan-500/20',
    emerald: 'text-emerald-400 border-emerald-500/20',
    amber: 'text-amber-400 border-amber-500/20',
    rose: 'text-rose-400 border-rose-500/20',
  };
  return (
    <div className={`p-3 rounded-xl mat-surface border ${tones[tone]}`}>
      <div className="flex items-center gap-1.5 mb-1">
        {icon}
        <span className="text-[9px] font-technical uppercase tracking-wider text-[#6B6A72]">
          {label}
        </span>
      </div>
      <span className="text-lg font-display font-bold text-[#E3E1E9] tabular-nums">{value}</span>
    </div>
  );
};

const Section: React.FC<{ title: string; icon: React.ReactNode; children: React.ReactNode }> = ({
  title,
  icon,
  children,
}) => (
  <div className="p-3.5 rounded-2xl mat-surface border border-white/[0.08] space-y-2">
    <div className="flex items-center gap-1.5">
      {icon}
      <h3 className="text-[11px] font-technical font-bold text-[#E3E1E9] uppercase tracking-wider">
        {title}
      </h3>
    </div>
    {children}
  </div>
);

const Row: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="flex items-center justify-between">
    <span className="text-[#99907C]">{label}</span>
    <span className="text-[#E3E1E9] font-bold">{value}</span>
  </div>
);

const DeltaTag: React.FC<{ value: number; suffix?: string }> = ({ value, suffix = '' }) => {
  if (value === 0) {
    return (
      <span className="flex items-center gap-1 text-[#6B6A72] font-bold">
        <Minus className="w-3 h-3" /> 0
      </span>
    );
  }
  const positive = value > 0;
  return (
    <span
      className={`flex items-center gap-1 font-bold ${positive ? 'text-emerald-300' : 'text-rose-300'}`}
    >
      {positive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
      {positive ? '+' : ''}
      {value}
      {suffix}
    </span>
  );
};

const ListBlock: React.FC<{
  title: string;
  icon: React.ReactNode;
  items: string[];
  tone: string;
}> = ({ title, icon, items, tone }) => (
  <div className="p-3.5 rounded-2xl mat-surface border border-white/[0.08] space-y-1.5">
    <div className="flex items-center gap-1.5">
      {icon}
      <h3 className="text-[11px] font-technical font-bold text-[#E3E1E9] uppercase tracking-wider">
        {title}
      </h3>
    </div>
    <ul className="space-y-1">
      {items.map((item, i) => (
        <li key={i} className={`text-[11px] font-body leading-relaxed flex gap-1.5 ${tone}`}>
          <span className="shrink-0">·</span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  </div>
);