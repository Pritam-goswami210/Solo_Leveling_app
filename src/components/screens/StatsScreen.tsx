import React, { useState } from 'react';
import { useSystem } from '../../context/SystemContext';
import { playSound } from '../../utils/sound';
import {
  getAllStats,
  getStatInfo,
  calculateRecentStatChanges,
  getMaxStatValue,
} from '../../logic/statEngine';
import { StatType } from '../../types/system';
import {
  Dumbbell,
  Zap,
  Heart,
  Shield,
  BookOpen,
  Target,
  Sparkles,
  Swords,
  Terminal,
  History,
  Plus,
  ChevronRight,
  Activity,
} from 'lucide-react';

const STAT_ICONS: Record<StatType, React.FC<{ className?: string }>> = {
  strength: Dumbbell,
  agility: Zap,
  vitality: Heart,
  discipline: Shield,
  intelligence: BookOpen,
  focus: Target,
};

const STAT_RAIL: Record<StatType, string> = {
  strength: 'bg-[#FFB4AB]',
  agility: 'bg-[#E3C46B]',
  vitality: 'bg-[#FFB4AB]',
  discipline: 'bg-[#8B5CF6]',
  intelligence: 'bg-[#3BBFFA]',
  focus: 'bg-[#F2CA50]',
};

/**
 * SCREEN — HUNTER STATS
 * Reference: stitch_the_system_gamified_productivity / hunter_stats
 */
export const StatsScreen: React.FC = () => {
  const { user, statLogs, progressionMetrics, allocateSkillPoint } = useSystem();
  const [selectedStatKey, setSelectedStatKey] = useState<StatType>('strength');
  const [openDrawer, setOpenDrawer] = useState<StatType | null>(null);
  const [activeTab, setActiveTab] = useState<'status' | 'rules' | 'history'>('status');

  const allStats = getAllStats();
  const selectedStat = getStatInfo(selectedStatKey);
  const recentChanges = calculateRecentStatChanges(statLogs, 7);
  const maxStatVal = getMaxStatValue(user.attributes);

  // --- Hexagonal vector radar ---
  const statKeys: StatType[] = ['strength', 'agility', 'vitality', 'discipline', 'intelligence', 'focus'];
  const CENTER = 160;
  const MAX_R = 120;
  const MAX_RX = 104;

  const ratio = (key: StatType) => Math.min(1, Math.max(0.12, (user.attributes[key] || 10) / maxStatVal));

  const vertex = (key: StatType) => {
    const r = ratio(key);
    switch (key) {
      case 'strength':
        return { x: CENTER, y: CENTER - MAX_R * r };
      case 'agility':
        return { x: CENTER + MAX_RX * r * 0.866, y: CENTER - MAX_R * r * 0.5 };
      case 'vitality':
        return { x: CENTER + MAX_RX * r * 0.866, y: CENTER + MAX_R * r * 0.5 };
      case 'discipline':
        return { x: CENTER, y: CENTER + MAX_R * r };
      case 'intelligence':
        return { x: CENTER - MAX_RX * r * 0.866, y: CENTER + MAX_R * r * 0.5 };
      default:
        return { x: CENTER - MAX_RX * r * 0.866, y: CENTER - MAX_R * r * 0.5 };
    }
  };

  const meshPoints = statKeys
    .map(k => {
      const p = vertex(k);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');

  const gridTiers = [0.25, 0.5, 0.75, 1];

  const tierPolygon = (level: number) =>
    statKeys
      .map((_, i) => {
        const angle = (Math.PI / 3) * i - Math.PI / 2;
        const x = CENTER + MAX_R * level * Math.cos(angle);
        const y = CENTER + MAX_R * level * Math.sin(angle);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  // Combat rating = sum of all attributes, the app's analogue of the reference's Combat Assessment
  const combatRating = statKeys.reduce((sum, k) => sum + (user.attributes[k] || 10), 0);
  const apexStat = statKeys.reduce((best, k) =>
    (user.attributes[k] || 0) > (user.attributes[best] || 0) ? k : best
  );
  const rankLetter = progressionMetrics?.rank?.rankLetter || 'E';

  const sparklineFor = (key: StatType) => {
    const history = statLogs
      .filter(l => l.stat === key)
      .slice(-9)
      .map(l => ({ amount: l.amount, t: new Date(l.timestamp).getTime() }));
    if (history.length < 2) return null;
    const start = history[0].t;
    const span = Math.max(1, history[history.length - 1].t - start);
    return history.map((h, i) => {
      const x = (i / (history.length - 1)) * 280;
      const y = 28 - Math.min(1, h.amount / 3) * 22;
      return `${x.toFixed(0)},${y.toFixed(1)}`;
    });
  };

  return (
    <div className="w-full px-4 pt-2 pb-6 flex flex-col gap-4 text-left animate-sys-fade select-none">
      {/* ---------- SYSTEM SYNC // CORE STATE ---------- */}
      <div className="bg-[#1E1F25] rounded-xl p-4 shadow-md flex items-center justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-lg bg-[#34343A] flex items-center justify-center text-[#F2CA50] shadow-sm">
            <Swords className="w-5 h-5" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="sys-tag text-[#93D7FF] font-bold uppercase tracking-[0.15em]">Combat Assessment</span>
            <div className="flex items-center gap-2">
              <span className="font-technical text-[22px] leading-none font-bold text-[#F2CA50]">{combatRating.toLocaleString()}</span>
              <span className="sys-tag secondary bg-[#685200]/40 px-1.5 py-0.5 rounded">{rankLetter}-TIER ELITE</span>
            </div>
          </div>
        </div>
        <div className="flex flex-col items-end justify-between gap-2 min-w-0">
          <div className="flex flex-col items-end">
            <span className="sys-tag text-[#93D7FF] font-bold uppercase tracking-widest">Rank Status</span>
            <span className="font-technical text-[13px] font-semibold text-on-surface">LV. {user.level}</span>
          </div>
        </div>
      </div>

      {/* ---------- COMBAT ASSESSMENT ---------- */}
      <div className="relative overflow-hidden bg-[#1E1F25] rounded-xl p-4 shadow-md flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#34343A] flex items-center justify-center text-[#F2CA50] shadow-sm">
            <Swords className="w-5 h-5" />
          </div>
          <div className="flex flex-col">
            <span className="sys-tag">Combat Assessment</span>
            <div className="flex items-center gap-2">
              <span className="font-technical text-[22px] leading-none font-bold text-[#F2CA50]">
                {combatRating.toLocaleString()}
              </span>
              <span className="sys-tag secondary bg-[#685200]/40 px-1.5 py-0.5 rounded">
                {rankLetter}-TIER ELITE
              </span>
            </div>
          </div>
        </div>
        <div className="flex flex-col items-end">
          <span className="sys-tag text-[#93D7FF]">Rank Status</span>
          <span className="font-technical text-[13px] font-semibold text-on-surface">LV. {user.level}</span>
        </div>
      </div>

      {/* ---------- TABS ---------- */}
      <div className="flex items-center gap-1 bg-[#0D0E13] rounded-xl p-1 border border-[#292A2F]">
        {[
          { id: 'status' as const, label: 'Matrix' },
          { id: 'rules' as const, label: 'Rules' },
          { id: 'history' as const, label: `Log (${statLogs.length})` },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => {
              playSound.tap();
              setActiveTab(tab.id);
            }}
            className={`flex-1 py-2 rounded-lg sys-tag font-bold transition-all cursor-pointer ${
              activeTab === tab.id
                ? 'bg-[#F2CA50]/15 text-[#F2CA50] shadow-[0_0_12px_rgba(212,175,55,0.2)]'
                : 'text-outline hover:text-on-surface'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ================= TAB 1: ATTRIBUTE MATRIX ================= */}
      {activeTab === 'status' && (
        <div className="flex flex-col gap-4 animate-sys-fade">
          {/* Hex radar HUD */}
          <div className="bg-[#1E1F25] rounded-xl p-4 flex flex-col items-center shadow-md relative">
            <div className="w-full flex items-center justify-between mb-1">
              <span className="sys-tag tracking-[0.15em]">[HUD // ATTRIBUTE MATRIX]</span>
              <span className="sys-tag sys-tag-primary flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                DUAL-SYNC
              </span>
            </div>

            <div className="relative w-full max-w-[310px] aspect-square flex items-center justify-center my-1">
              <svg className="w-full h-full" viewBox="0 0 320 320">
                <defs>
                  <radialGradient cx="50%" cy="50%" id="hexGlow" r="50%">
                    <stop offset="0%" stopColor="#f2ca50" stopOpacity="0.32" />
                    <stop offset="70%" stopColor="#d4af37" stopOpacity="0.1" />
                    <stop offset="100%" stopColor="#121318" stopOpacity="0" />
                  </radialGradient>
                  <filter id="laserGlow" x="-20%" y="-20%" width="140%" height="140%">
                    <feGaussianBlur stdDeviation="3" result="blur" />
                    <feComposite in="SourceGraphic" in2="blur" operator="over" />
                  </filter>
                </defs>

                {/* Concentric guideline hexagons */}
                <polygon points={tierPolygon(0.25)} fill="none" stroke="#292A2F" strokeDasharray="2 2" />
                <polygon points={tierPolygon(0.5)} fill="none" stroke="#34343A" />
                <polygon points={tierPolygon(0.75)} fill="none" stroke="#292A2F" strokeDasharray="3 3" />
                <polygon points={tierPolygon(1)} fill="none" stroke="#4D4635" strokeWidth="1.2" />

                {/* Radial spokes */}
                {statKeys.map((_, i) => {
                  const angle = (Math.PI / 3) * i - Math.PI / 2;
                  return (
                    <line
                      key={i}
                      x1={CENTER}
                      y1={CENTER}
                      x2={CENTER + MAX_R * Math.cos(angle)}
                      y2={CENTER + MAX_R * Math.sin(angle)}
                      stroke="#34343A"
                    />
                  );
                })}

                {/* Filled stat mesh */}
                <polygon
                  points={meshPoints}
                  fill="url(#hexGlow)"
                  filter="url(#laserGlow)"
                  stroke="#F2CA50"
                  strokeWidth="1.8"
                  style={{ transition: 'all 0.5s ease' }}
                />

                {/* Vertex nodes */}
                {statKeys.map(k => {
                  const p = vertex(k);
                  return <circle key={k} cx={p.x} cy={p.y} r="3.5" fill="#F2CA50" />;
                })}
              </svg>

              {/* Tactical anchor labels */}
              <div className="absolute top-1 left-1/2 -translate-x-1/2 flex flex-col items-center">
                <span className="sys-tag sys-tag-primary font-bold">STR</span>
                <span className="font-technical text-[11px] text-on-surface">{user.attributes.strength}</span>
              </div>
              <div className="absolute top-14 right-0 flex flex-col items-end">
                <span className="sys-tag sys-tag-primary font-bold">AGI</span>
                <span className="font-technical text-[11px] text-on-surface">{user.attributes.agility}</span>
              </div>
              <div className="absolute bottom-14 right-0 flex flex-col items-end">
                <span className="sys-tag sys-tag-primary font-bold">VIT</span>
                <span className="font-technical text-[11px] text-on-surface">{user.attributes.vitality}</span>
              </div>
              <div className="absolute bottom-0 left-1/2 -translate-x-1/2 flex flex-col items-center">
                <span className="font-technical text-[11px] text-on-surface">{user.attributes.discipline}</span>
                <span className="sys-tag sys-tag-primary font-bold">DIS</span>
              </div>
              <div className="absolute bottom-14 left-0 flex flex-col items-start">
                <span className="sys-tag sys-tag-primary font-bold">INT</span>
                <span className="font-technical text-[11px] text-on-surface">{user.attributes.intelligence}</span>
              </div>
              <div className="absolute top-14 left-0 flex flex-col items-start">
                <span className="sys-tag sys-tag-primary font-bold">FOC</span>
                <span className="font-technical text-[11px] text-on-surface">{user.attributes.focus}</span>
              </div>
            </div>

            {/* Apex stat insight */}
            <div className="w-full bg-[#1A1B21] px-2 py-1.5 rounded-lg flex items-center justify-between">
              <span className="sys-tag flex items-center gap-1">
                <Activity className="w-3.5 h-3.5 text-[#F2CA50]" />
                Apex Stat: {getStatInfo(apexStat).name} ({getStatInfo(apexStat).shortCode})
              </span>
              <span className="sys-tag text-[#93D7FF] font-medium">{user.title}</span>
            </div>
          </div>

          {/* Attribute breakdown header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-3 bg-[#F2CA50] rounded-full" />
              <span className="font-display text-base tracking-wide text-on-surface uppercase">
                Attributes Allocation
              </span>
            </div>
            <span className="sys-tag">Tap to Inspect</span>
          </div>

          {/* Stat cards with expandable sparkline drawer */}
          <div className="flex flex-col gap-2">
            {allStats.map(st => {
              const Icon = STAT_ICONS[st.key] || Sparkles;
              const val = user.attributes[st.key] || 10;
              const recent = recentChanges[st.key] || 0;
              const isSelected = selectedStatKey === st.key;
              const isOpen = openDrawer === st.key;
              const spark = sparklineFor(st.key);

              return (
                <div
                  key={st.key}
                  className={`bg-[#1E1F25] rounded-xl p-4 shadow-md cursor-pointer transition-all ${
                    isSelected ? 'ring-1 ring-[#D4AF37]/50' : ''
                  }`}
                  onClick={() => {
                    playSound.tap();
                    setSelectedStatKey(st.key);
                    setOpenDrawer(isOpen ? null : st.key);
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-[#34343A] flex items-center justify-center text-[#F2CA50] shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-technical text-[13px] font-bold text-on-surface uppercase">
                            {st.shortCode}
                          </span>
                          <span className="sys-tag">{st.name}</span>
                          {recent > 0 && (
                            <span className="sys-tag sys-tag-primary bg-[#D4AF37]/15 px-1 rounded font-bold">
                              +{recent} GAIN
                            </span>
                          )}
                        </div>
                        <p className="text-[12px] leading-tight text-outline truncate">{st.description}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-technical text-[22px] leading-none font-bold text-on-surface">
                        {val}
                      </span>
                      {user.skillPoints === 0 && (
            <span className="sys-tag text-[10px] text-[#93D7FF] uppercase tracking-wider">
              0 SP AVAILABLE
            </span>
          )}
          {user.skillPoints > 0 && (
                        <button
                          onClick={e => {
                            e.stopPropagation();
                            playSound.tap();
                            allocateSkillPoint(st.key);
                          }}
                          className="w-7 h-7 rounded-lg bg-[#D4AF37] hover:bg-[#F2CA50] text-[#3C2F00] flex items-center justify-center shadow-[0_0_8px_rgba(212,175,55,0.3)] transition-transform active:scale-95 cursor-pointer"
                          aria-label={`Allocate point to ${st.name}`}
                        >
                          <Plus className="w-4 h-4" strokeWidth={3} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Segmented gauge */}
                  <div className="mt-2 w-full">
                    <div className="segmented-track">
                      {Array.from({ length: 20 }).map((_, i) => (
                        <span key={i} data-on={i < Math.round((val / maxStatVal) * 20)} />
                      ))}
                    </div>
                  </div>

                  {/* Sparkline drawer */}
                  {isOpen && (
                    <div className="mt-3 pt-3 bg-[#292A2F] rounded-lg p-2 animate-sys-fade">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="sys-tag">30-Day Progression</span>
                        <span className="sys-tag sys-tag-primary font-bold">+{recent} Metric Spike</span>
                      </div>
                      {spark ? (
                        <svg className="w-full h-8" viewBox="0 0 280 32">
                          <polygon points={`${spark[0]} ${spark.slice(1).join(' ')} 280,32 0,32`} fill="rgba(242,202,80,0.08)" />
                          <polyline
                            points={spark.join(' ')}
                            fill="none"
                            stroke="#F2CA50"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <span className="sys-tag text-outline">Insufficient telemetry for a trend line.</span>
                          <span className="sys-tag text-[#F2CA50]">{st.name} // {val}</span>
                        </div>
                      )}
                      <div className="mt-2 pt-2 border-t border-[#34343A] flex flex-col gap-1">
                        <span className="sys-tag text-on-surface font-semibold">How to Build this Stat</span>
                        {st.relatedActivities.map((act, i) => (
                          <div key={i} className="flex items-start gap-2 text-[12px] text-on-surface-variant">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#F2CA50] shrink-0 mt-1.5" />
                            <span>{act}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================= TAB 2: PROGRESSION RULES ================= */}
      {activeTab === 'rules' && (
        <div className="flex flex-col gap-2 animate-sys-fade">
          <div className="p-4 rounded-xl bg-[#1E1F25] border border-[#292A2F] space-y-1">
            <h3 className="font-display text-base text-on-surface flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#F2CA50]" />
              <span>Stat Progression Rules</span>
            </h3>
            <p className="text-[13px] text-outline leading-relaxed">
              Stat gains are deterministic and directly tied to real-world achievements.
            </p>
          </div>

          {[
            { title: 'Strength Training / Calisthenics', gains: '+1 STR', why: 'Resistance training stimulates hypertrophy and progressive physical power.' },
            { title: 'Running & Cardio Pacing', gains: '+1 AGI & +1 VIT', why: 'Footwork develops kinetic agility; cardio duration enhances systemic vitality.' },
            { title: 'Deep Study & Coding', gains: '+1 INT & +1 FOC', why: 'Absorbing complex concepts builds intelligence; uninterrupted study trains focus.' },
            { title: 'Meditation & Breathwork', gains: '+1 FOC & +1 DIS', why: 'Breath regulation sharpens focus; stillness exercises impulse discipline.' },
            { title: 'Habit Consistency Streak', gains: '+1 DIS', why: 'Executing daily non-negotiables over consecutive days solidifies mental discipline.' },
            { title: 'Daily Hydration & Sleep Target', gains: '+1 VIT', why: 'Hydration and restorative sleep restore recovery vitality.' },
          ].map((rule, idx) => (
            <div key={idx} className="p-4 rounded-xl bg-[#1A1B21] border border-[#292A2F] space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-xs text-on-surface">{rule.title}</span>
                <span className="px-2 py-0.5 rounded sys-tag sys-tag-primary bg-[#F2CA50]/10 border border-[#4D4635] shrink-0">
                  {rule.gains}
                </span>
              </div>
              <p className="text-[13px] text-outline">
                <strong className="text-on-surface">Why:</strong> {rule.why}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* ================= TAB 3: HISTORY LOG ================= */}
      {activeTab === 'history' && (
        <div className="flex flex-col gap-2 animate-sys-fade">
          <div className="p-3 rounded-xl bg-[#1E1F25] border border-[#292A2F] flex items-center justify-between">
            <span className="sys-tag sys-tag-primary font-bold flex items-center gap-1.5">
              <History className="w-4 h-4" />
              <span>Stat Gain Audit Log</span>
            </span>
            <span className="sys-tag">{statLogs.length} Events Logged</span>
          </div>

          {statLogs.length === 0 ? (
            <div className="py-10 text-center sys-tag text-outline bg-[#1A1B21] rounded-xl border border-[#292A2F]">
              No stat gain events recorded yet. Complete daily trials to earn stats.
            </div>
          ) : (
            statLogs.map(log => {
              const info = getStatInfo(log.stat);
              const Icon = STAT_ICONS[log.stat] || Sparkles;
              const formattedDate = new Date(log.timestamp).toLocaleDateString('en-GB', {
                day: 'numeric',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              });

              return (
                <div
                  key={log.id}
                  className="p-3 rounded-xl bg-[#1A1B21] border border-[#292A2F] space-y-1 text-left relative overflow-hidden"
                >
                  <span className={`absolute left-0 top-0 bottom-0 w-1.5 ${STAT_RAIL[log.stat] || 'bg-[#F2CA50]'} opacity-70`} />
                  <div className="flex items-center justify-between pl-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-6 h-6 rounded-md bg-[#292A2F] flex items-center justify-center text-[#F2CA50] shrink-0">
                        <Icon className="w-3 h-3" />
                      </div>
                      <span className="font-display text-xs text-on-surface truncate">
                        +{log.amount} {info.shortCode}
                      </span>
                    </div>
                    <span className="sys-tag text-[10px] shrink-0">{formattedDate}</span>
                  </div>
                  <div className="text-xs font-medium text-[#E3C46B] font-technical pl-2">Source: {log.activityName}</div>
                  <p className="text-[12px] text-outline leading-relaxed pl-2">{log.reason}</p>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Selected attribute inspector summary */}
      {activeTab === 'status' && (
        <button
          onClick={() => {
            playSound.tap();
            setOpenDrawer(selectedStatKey);
          }}
          className="p-4 rounded-xl bg-[#292A2F] shadow-md flex items-center justify-between gap-3 cursor-pointer hover:bg-[#34343A] transition-colors text-left"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-5 h-5 text-[#F2CA50] shrink-0" />
            <div className="min-w-0">
              <span className="sys-tag text-on-surface font-semibold block uppercase">
                {selectedStat.name} Inspector
              </span>
              <span className="text-[12px] text-outline truncate block">{selectedStat.description}</span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#F2CA50] shrink-0" />
        </button>
      )}
    </div>
  );
};