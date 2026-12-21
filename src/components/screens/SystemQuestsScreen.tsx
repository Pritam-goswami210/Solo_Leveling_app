import React, { useState } from 'react';
import { useSystem } from '../../context/SystemContext';
import { playSound } from '../../utils/sound';
import { SystemQuest } from '../../types/difficulty';
import { Check, Lock, ChevronDown, ChevronRight, Bolt, AlertTriangle, Shield, Sun, Sunset, Moon, Plus } from 'lucide-react';

type QuestCategoryTab = 'today' | 'weekly' | 'side' | 'training' | 'boss' | 'all';

/** Category affinity colors — Work blue, Health crimson, Learning amber, Personal violet, System white. */
const CATEGORY_AFFINITY: Record<string, { rail: string; text: string; glow: string }> = {
  work: { rail: 'bg-[#3BBFFA]', text: 'text-[#3BBFFA]', glow: 'shadow-[0_0_8px_rgba(59,191,250,0.3)]' },
  health: { rail: 'bg-[#FFB4AB]', text: 'text-[#FFB4AB]', glow: 'shadow-[0_0_8px_rgba(255,180,171,0.3)]' },
  learning: { rail: 'bg-[#E3C46B]', text: 'text-[#E3C46B]', glow: 'shadow-[0_0_8px_rgba(227,196,107,0.3)]' },
  personal: { rail: 'bg-[#A78BFA]', text: 'text-[#A78BFA]', glow: 'shadow-[0_0_8px_rgba(167,139,250,0.3)]' },
  system: { rail: 'bg-[#E3E1E9]', text: 'text-[#E3E1E9]', glow: 'shadow-[0_0_8px_rgba(227,225,233,0.3)]' },
};

const DIFFICULTY_RANK: Record<string, { diamond: string; text: string }> = {
  S: { diamond: 'bg-[#8B5CF6] shadow-[0_0_8px_rgba(139,92,246,0.6)]', text: 'text-[#A78BFA]' },
  A: { diamond: 'bg-[#F2CA50] shadow-[0_0_6px_rgba(242,202,80,0.6)]', text: 'text-[#F2CA50]' },
  B: { diamond: 'bg-[#F2CA50] shadow-[0_0_6px_rgba(242,202,80,0.4)]', text: 'text-[#F2CA50]' },
  C: { diamond: 'bg-[#E3C46B]', text: 'text-[#E3C46B]' },
  D: { diamond: 'bg-[#99907C]', text: 'text-[#99907C]' },
  E: { diamond: 'bg-[#99907C]', text: 'text-[#99907C]' },
};

function resolveAffinity(category: string) {
  const c = (category || '').toLowerCase();
  if (c.includes('fit') || c.includes('health') || c.includes('vitality') || c.includes('physical'))
    return CATEGORY_AFFINITY.health;
  if (c.includes('learn') || c.includes('stud') || c.includes('read') || c.includes('arcane') || c.includes('intell'))
    return CATEGORY_AFFINITY.learning;
  if (c.includes('work') || c.includes('dev') || c.includes('combat') || c.includes('code'))
    return CATEGORY_AFFINITY.work;
  if (c.includes('system') || c.includes('mandate') || c.includes('boss')) return CATEGORY_AFFINITY.system;
  return CATEGORY_AFFINITY.personal;
}

const SECTIONS: { id: string; label: string; window: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'morning', label: 'Morning Protocols', window: '06:00 - 12:00', icon: Sun },
  { id: 'afternoon', label: 'Afternoon Operations', window: '12:00 - 18:00', icon: Sunset },
  { id: 'night', label: 'Night Harvest', window: '18:00 - 23:00', icon: Moon },
];

/**
 * SCREEN — QUEST LOG
 * Reference: stitch_the_system_gamified_productivity / quest_log
 */
export const SystemQuestsScreen: React.FC = () => {
  const {
    user,
    tierInfo,
    difficultyState,
    systemQuests,
    toggleSystemQuest,
    toggleQuestRequirement,
    useStreakShield,
    setActiveScreen,
  } = useSystem();

  const [activeTab, setActiveTab] = useState<QuestCategoryTab>('today');
  const [expandedQuestId, setExpandedQuestId] = useState<string | null>(null);

  const getTabQuests = (tab: QuestCategoryTab): SystemQuest[] => {
    switch (tab) {
      case 'all':
        return systemQuests;
      case 'today':
        return systemQuests.filter(q => q.questType === 'daily');
      case 'weekly':
        return systemQuests.filter(q => q.questType === 'weekly');
      case 'side':
        return systemQuests.filter(
          q => q.questType === 'side_quest' || q.questType === 'discipline' || q.questType === 'personal'
        );
      case 'training':
        return systemQuests.filter(
          q => q.questType === 'training' || q.questType === 'study' || q.questType === 'health'
        );
      case 'boss':
        return systemQuests.filter(q => q.questType === 'boss_challenge');
      default:
        return systemQuests;
    }
  };

  const activeQuestsList = getTabQuests(activeTab);
  const completedCount = activeQuestsList.filter(q => q.completed).length;
  const totalCount = activeQuestsList.length;
  const completionPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const harvestedExp = activeQuestsList
    .filter(q => q.completed)
    .reduce((s, q) => s + (q.expBreakdown?.totalExp ?? q.expReward ?? 0), 0);

  const createTrial = () => {
    playSound.tap();
    setActiveScreen('tasks');
  };

  const tabs: { id: QuestCategoryTab; label: string; count: number; warning?: boolean }[] = [
    { id: 'today', label: 'Daily Trials', count: getTabQuests('today').length },
    { id: 'weekly', label: 'Routine', count: getTabQuests('weekly').length },
    { id: 'training', label: 'Training', count: getTabQuests('training').length },
    { id: 'side', label: 'Side', count: getTabQuests('side').length },
    { id: 'boss', label: 'Penalty', count: getTabQuests('boss').length, warning: true },
    { id: 'all', label: 'All Quests', count: systemQuests.length, warning: true },
  ];

  // Distribute the active list across time-of-day sections
  const grouped = SECTIONS.map((section, i) => {
    const size = Math.ceil(activeQuestsList.length / SECTIONS.length);
    const items = activeQuestsList.slice(i * size, (i + 1) * size);
    return { ...section, items, cleared: items.filter(q => q.completed).length };
  }).filter(s => s.items.length > 0);

  const expFor = (quest: SystemQuest) => quest.expBreakdown?.totalExp ?? quest.expReward ?? 0;

  const renderQuestCard = (quest: SystemQuest) => {
    const requiredLevel = quest.minLevel || 1;
    const isLocked = requiredLevel > user.level;
    const isExpanded = expandedQuestId === quest.id;
    // Not every quest carries a requirements array; treat a missing one as no objectives.
    const requirements = quest.requirements ?? [];
    const completedReqCount = requirements.filter(r => r.completed).length;
    const totalReqCount = requirements.length;
    const affinity = resolveAffinity(quest.questType);
    const rank = DIFFICULTY_RANK[quest.difficulty] || DIFFICULTY_RANK.E;
    const isBoss = quest.questType === 'boss_challenge';

    return (
      <article
        key={quest.id}
        className={`relative w-full rounded-lg p-4 transition-all duration-200 active:scale-[0.99] chamfer-tr ${
          isLocked
            ? 'bg-[#0D0E13] opacity-60'
            : quest.completed
              ? 'bg-[#0D0E13] opacity-85'
              : isBoss
                ? 'bg-[#1A1B21] shadow-[0_0_20px_rgba(139,92,246,0.25)]'
                : 'bg-[#1A1B21]'
        }`}
      >
        {/* Colored left affinity rail */}
        <span className={`absolute left-0 top-0 bottom-0 w-1.5 ${affinity.rail} ${affinity.glow}`} />

        <div className="flex items-start justify-between gap-3 pl-1">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            {/* Diamond checkbox */}
            <button
              onClick={e => {
                if (isLocked) {
                  playSound.tap();
                  return;
                }
                toggleSystemQuest(quest.id, e);
              }}
              aria-label={`Toggle quest ${quest.title}`}
              className={`relative w-6 h-6 shrink-0 flex items-center justify-center transform rotate-45 transition-all cursor-pointer rank-diamond ${
                isLocked
                  ? 'bg-[#0D0E13] border border-[#34343A]'
                  : quest.completed
                    ? 'bg-[#F2CA50] shadow-[0_0_10px_rgba(242,202,80,0.6)]'
                    : 'bg-[#0D0E13] border border-[#8C7323] hover:bg-[#34343A]'
              }`}
            >
              {quest.completed && !isLocked && (
                <Check className="w-3.5 h-3.5 -rotate-45 text-[#3C2F00]" strokeWidth={3.5} />
              )}
              {isLocked && <Lock className="w-3 h-3 -rotate-45 text-[#4D4635]" />}
            </button>

            {/* Quest data */}
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                <span className={`sys-tag font-semibold ${affinity.text}`}>
                  {(quest.questType || 'quest').replace('_', ' ')}
                </span>
                <span className="sys-tag text-outline/50">•</span>
                <span className={`sys-tag font-bold inline-flex items-center gap-1 ${rank.text}`}>
                  <span className={`w-2 h-2 rotate-45 inline-block ${rank.diamond}`} />
                  RANK {quest.difficulty}
                </span>
                {isLocked && (
                  <span className="sys-tag text-[#FFB4AB] font-bold">Unlocks at Lv. {requiredLevel}</span>
                )}
              </div>

              <h3
                className={`text-base leading-snug font-semibold truncate font-body ${
                  quest.completed ? 'text-outline line-through decoration-[#F2CA50] decoration-2' : 'text-on-surface'
                }`}
              >
                {quest.title}
              </h3>

              <div className="flex items-center gap-3 mt-1 flex-wrap">
                {quest.completed ? (
                  <span className="sys-tag sys-tag-primary font-bold inline-flex items-center gap-1">
                    <Check className="w-3 h-3" strokeWidth={3} />
                    +{expFor(quest)} EXP CLAIMED
                  </span>
                ) : (
                  <span className="sys-tag secondary font-bold">
                    +{expFor(quest)} EXP
                  </span>
                )}
                <span className="sys-tag text-outline">
                  {completedReqCount} / {totalReqCount} Objectives
                </span>
              </div>
            </div>
          </div>

          {/* Expansion toggle */}
          {!isLocked && totalReqCount > 0 && (
            <button
              onClick={() => setExpandedQuestId(isExpanded ? null : quest.id)}
              className="sys-tag text-outline hover:text-[#F2CA50] transition-colors cursor-pointer shrink-0 py-1"
              aria-label={isExpanded ? 'Collapse quest' : 'Expand quest'}
            >
              {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>
          )}
        </div>

        {/* Expanded requirements */}
        {isExpanded && !isLocked && (
          <div className="mt-3 pt-3 pl-1 border-t border-[#292A2F] space-y-2 animate-sys-fade">
            {requirements.map(req => (
              <button
                key={req.id}
                onClick={e => toggleQuestRequirement(quest.id, req.id, e)}
                className={`w-full p-2.5 rounded-lg border flex items-center justify-between gap-2 text-xs transition-all cursor-pointer text-left ${
                  req.completed
                    ? 'bg-[#F2CA50]/5 border-[#4D4635] text-outline line-through'
                    : 'bg-[#0D0E13] border-[#292F2F] hover:border-[#4D4635] text-on-surface'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-2 h-2 rotate-45 shrink-0 ${
                      req.completed ? 'bg-[#F2CA50] shadow-[0_0_6px_rgba(242,202,80,0.6)]' : 'bg-[#4D4635]'
                    }`}
                  />
                  <span className="truncate">{req.text}</span>
                </span>
                <span className={`sys-tag shrink-0 ${req.completed ? 'text-[#F2CA50]' : 'text-outline'}`}>
                  {req.completed ? 'DONE' : 'TAP'}
                </span>
              </button>
            ))}
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="w-full flex flex-col text-left animate-sys-fade select-none">
      {/* ---------- SEGMENTED TAB NAVIGATION ---------- */}
      <div className="w-full bg-[#0D0E13] pt-2 pb-1 px-4 sticky top-0 z-30 shadow-md border-b border-[#292A2F]">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
          {tabs.map(tab => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  playSound.tap();
                  setActiveTab(tab.id);
                  setExpandedQuestId(null);
                }}
                className={`relative flex-shrink-0 px-3 py-1 sys-tag transition-colors cursor-pointer flex flex-col items-center gap-1 ${
                  isActive
                    ? tab.warning
                      ? 'text-[#FFB4AB]'
                      : 'text-[#F2CA50]'
                    : tab.warning
                      ? 'text-outline/60 hover:text-[#FFB4AB]'
                      : 'text-outline hover:text-on-surface'
                }`}
              >
                <span className="tracking-wider inline-flex items-center gap-1.5">
                  {isActive && !tab.warning && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#F2CA50] animate-ping" />
                  )}
                  {tab.warning && <AlertTriangle className="w-3.5 h-3.5" />}
                  {tab.label}
                  <span
                    className={`px-1.5 py-0.5 rounded sys-tag text-[10px] bg-[#292A2F] ${
                      tab.warning ? 'text-outline' : 'text-[#F2CA50]'
                    }`}
                  >
                    [{tab.count}]
                  </span>
                </span>
                {isActive && (
                  <span
                    className={`w-full h-[2px] rounded-full ${
                      tab.warning
                        ? 'bg-[#FFB4AB] shadow-[0_0_8px_rgba(255,180,171,0.8)]'
                        : 'bg-[#F2CA50] shadow-[0_0_8px_rgba(242,202,80,0.8)]'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ---------- SUMMARY TACTICAL HUD BAR ---------- */}
      <div className="px-4 py-2 w-full">
        <div className="bg-[#1A1B21] rounded-lg p-4 flex items-center justify-between relative overflow-hidden">
          <div className="absolute -right-6 -bottom-6 w-24 h-24 bg-[#F2CA50]/5 rounded-full blur-xl pointer-events-none" />

          <div className="flex items-center gap-4 min-w-0">
            {/* Circular progress vector indicator */}
            <div className="relative w-11 h-11 flex items-center justify-center shrink-0">
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 44 44">
                <circle cx="22" cy="22" r="18" fill="none" stroke="#34343A" strokeWidth="3" />
                <circle
                  cx="22"
                  cy="22"
                  r="18"
                  fill="none"
                  stroke="#F2CA50"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeDasharray="113.097"
                  strokeDashoffset={113.097 * (1 - completionPct / 100)}
                  style={{ filter: 'drop-shadow(0 0 3px rgba(242,202,80,0.4))', transition: 'stroke-dashoffset 0.5s ease' }}
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="font-technical text-[11px] text-[#F2CA50] font-bold">{completionPct}%</span>
              </div>
            </div>

            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="sys-tag sys-tag-primary font-bold">
                  {completedCount} / {totalCount} Complete
                </span>
                <span className="w-1 h-1 rounded-full bg-outline" />
                <span className="sys-tag text-[#93D7FF] uppercase">Level {user.level}</span>
              </div>
              <span className="sys-tag flex items-center gap-1">
                <Bolt className="w-3.5 h-3.5 text-[#F2CA50]" />
                +{harvestedExp} EXP Harvested
              </span>
            </div>
          </div>

          <div className="flex flex-col items-end shrink-0">
            <span className="sys-tag secondary tracking-[0.15em]">Cycle Status</span>
            <span className="sys-tag sys-tag-primary bg-[#292A2F] px-2 py-0.5 rounded font-semibold">
              {completionPct === 100 ? 'CONCLUDED' : completionPct >= 50 ? 'OPTIMAL' : 'IN PROGRESS'}
            </span>
          </div>
        </div>

        {/* Protocol + streak shield row */}
        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="sys-tag truncate">
            Protocol: <strong className="text-[#F2CA50]">{tierInfo?.name?.split('/')[0] || 'E-RANK'}</strong>
          </span>
          {difficultyState?.streakShieldsAvailable > 0 && (
            <button
              onClick={() => {
                playSound.tap();
                useStreakShield();
              }}
              className="sys-tag text-[#93D7FF] bg-[#93D7FF]/10 border border-[#3BBFFA]/30 px-2 py-1 rounded cursor-pointer hover:bg-[#93D7FF]/20 flex items-center gap-1 shrink-0"
            >
              <Shield className="w-3 h-3" />
              SHIELD x{difficultyState.streakShieldsAvailable}
            </button>
          )}
        </div>
      </div>

      {/* ---------- PRIMARY QUEST LIST ---------- */}
      <div className="px-4 flex flex-col gap-6 pt-1 pb-24">
        {grouped.length === 0 ? (
          <div className="py-16 text-center sys-tag text-outline bg-[#1A1B21] rounded-lg border border-[#292A2F]">
            No active quests in this sector. Level up to unlock new trials.
          </div>
        ) : (
          grouped.map(section => {
            const SectionIcon = section.icon;
            return (
              <section key={section.id} className="flex flex-col gap-2">
                <div className="flex items-center justify-between pb-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <SectionIcon className="w-4 h-4 text-[#F2CA50] shrink-0" />
                    <h2 className="sys-tag sys-tag-primary font-bold tracking-[0.15em] truncate">
                      {section.label}{' '}
                      <span className="text-outline font-normal">[{section.window}]</span>
                    </h2>
                  </div>
                  <span className="sys-tag shrink-0">
                    {section.cleared} / {section.items.length} Cleared
                  </span>
                </div>

                {section.items.map(renderQuestCard)}
              </section>
            );
          })
        )}
      </div>

      {/* ---------- TACTICAL FAB ---------- Anchored left so it never collides
          with the global System Oracle trigger, which sits bottom-right. */}
      <button
        onClick={createTrial}
        aria-label="Create trial"
        className="fixed left-4 bottom-[calc(env(safe-area-inset-bottom,0px)+80px)] z-40 flex items-center justify-center p-3 group cursor-pointer pr-12"
      >
        <span className="absolute inset-0 rounded-full bg-[#F2CA50]/20 animate-ping opacity-40" />
        <span className="absolute -inset-1.5 rounded-full bg-[#F2CA50]/10 blur-xs" />
        <div className="relative w-14 h-14 bg-[#0D0E13] rounded-full flex items-center justify-center shadow-[0_0_20px_rgba(242,202,80,0.45)] group-active:scale-95 transition-transform duration-150">
          <svg
            className="absolute inset-0 w-full h-full pointer-events-none transform rotate-45 group-hover:rotate-90 transition-transform duration-700"
            viewBox="0 0 56 56"
          >
            <circle cx="28" cy="28" r="25" fill="none" opacity="0.6" stroke="#F2CA50" strokeDasharray="4 6" strokeWidth="1" />
          </svg>
          <Plus className="w-7 h-7 text-[#F2CA50]" strokeWidth={2.5} />
        </div>
        <span className="absolute left-16 px-2.5 py-1 bg-[#292A2F] rounded text-[#F2CA50] sys-tag font-bold tracking-[0.15em] whitespace-nowrap shadow-md pointer-events-none opacity-90">
          Create Trial
        </span>
      </button>
    </div>
  );
};