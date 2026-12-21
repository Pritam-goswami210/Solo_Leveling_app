import React, { useMemo, useState } from 'react';
import { useSystem } from '../../context/SystemContext';
import { playSound } from '../../utils/sound';
import { ItemRarity, InventoryItem } from '../../types/system';
import {
  Coins,
  Zap,
  Heart,
  Shield,
  Crown,
  Star,
  Layers,
  Flame,
  Lock,
  Award,
  Timer,
  KeyRound,
} from 'lucide-react';

type ShopTab = 'market' | 'focus' | 'vitality' | 'covenant';

interface LastPurchase {
  name: string;
  title: string;
}

const PACKAGE_RARITY: Record<
  'common' | 'rare' | 'epic' | 'legendary',
  { bg: string; text: string; border: string; glow: string }
> = {
  legendary: { bg: 'bg-amber-950/80', text: 'text-amber-300', border: 'border-amber-400/50', glow: 'shadow-[0_0_18px_rgba(251,191,36,0.28)]' },
  epic: { bg: 'bg-purple-950/80', text: 'text-purple-300', border: 'border-purple-400/50', glow: 'shadow-[0_0_16px_rgba(168,85,247,0.22)]' },
  rare: { bg: 'bg-cyan-950/80', text: 'text-cyan-300', border: 'border-cyan-400/40', glow: 'shadow-[0_0_12px_rgba(34,211,238,0.18)]' },
  common: { bg: 'bg-slate-900/80', text: 'text-slate-300', border: 'border-slate-600', glow: '' },
};

const SHOP_TABS: { id: ShopTab; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'market', label: 'Market', icon: Layers },
  { id: 'focus', label: 'Focus', icon: Zap },
  { id: 'vitality', label: 'Vitality', icon: Heart },
  { id: 'covenant', label: 'Covenant', icon: Crown },
];

const PACKAGE_CATALOG: Record<string, {
  id: string;
  name: string;
  desc: string;
  sub: string;
  icon: React.FC<{ className?: string }>;
  rarity: ItemRarity;
  buffType: InventoryItem['buffType'];
  buffValue: number;
  duration: number;
  price: number;
  tab: ShopTab;
}> = {
  buySupervisorMastery: {
    id: 'buySupervisorMastery',
    name: 'Grand Sovereign Badge',
    desc: 'Breaks chrono-lock detachments and auto-replenishes focus across the campaign run.',
    sub: '+Discipline & Focus',
    icon: Crown,
    rarity: 'legendary' as const,
    buffType: 'focus' as const,
    buffValue: 40,
    duration: 60,
    price: 120,
    tab: 'covenant',
  },
  buyCombatFocusPack: {
    id: 'buyCombatFocusPack',
    name: 'Combat Focus Pack',
    desc: 'Running endurance plus cognitive clarity for timed trials.',
    sub: '+Agility & Focus',
    icon: Shield,
    rarity: 'epic' as const,
    buffType: 'focus' as const,
    buffValue: 25,
    duration: 40,
    price: 80,
    tab: 'focus',
  },
  buyVitalityStabilizer: {
    id: 'buyVitalityStabilizer',
    name: 'Vitality Stabilizer',
    desc: 'Pacing arm for stamina regulation during long sessions.',
    sub: '+Vitality',
    icon: Heart,
    rarity: 'rare' as const,
    buffType: 'stamina' as const,
    buffValue: 30,
    duration: 45,
    price: 60,
    tab: 'vitality',
  },
  buyExpFluxOrb: {
    id: 'buyExpFluxOrb',
    name: 'Exp Flux Orb',
    desc: 'Four-hour harvest surge: every completed trial yields a +50% EXP bonus.',
    sub: '+50% EXP rate',
    icon: Zap,
    rarity: 'legendary' as const,
    buffType: 'exp' as const,
    buffValue: 50,
    duration: 240,
    price: 200,
    tab: 'market',
  },
  buyChronoAnchor: {
    id: 'buyChronoAnchor',
    name: 'Chrono Anchor',
    desc: 'Prepense start buffer: resets the daily cycle starter cooldown on first login every 12h.',
    sub: '12h cycle reset',
    icon: Timer,
    rarity: 'epic' as const,
    buffType: 'special' as const,
    buffValue: 1,
    duration: 43200,
    price: 150,
    tab: 'market',
  },
  buyAuraOfTheSovereign: {
    id: 'buyAuraOfTheSovereign',
    name: 'Ancestral Sovereign Aura',
    desc: 'Legendary top-tier aura: next 48h EXP gain bonus +30%, all stacks guaranteed for the streak shield.',
    sub: '+30% EXP, shield top-up',
    icon: Star,
    rarity: 'legendary' as const,
    buffType: 'exp' as const,
    buffValue: 30,
    duration: 2880,
    price: 350,
    tab: 'covenant',
  },
};

export const ShopScreen: React.FC = () => {
  const { user, redeemShopItem } = useSystem();
  const [activeTab, setActiveTab] = useState<ShopTab>('market');
  const [buyConfirm, setBuyConfirm] = useState<string | null>(null);
  const [purchaseError, setPurchaseError] = useState<string | null>(null);
  const [lastPurchase, setLastPurchase] = useState<LastPurchase | null>(null);

  const tabItems = useMemo(() => {
    return (Object.keys(PACKAGE_CATALOG) as string[])
      .map(key => PACKAGE_CATALOG[key])
      .filter(item => item.tab === activeTab)
      .sort((a, b) => a.price - b.price);
  }, [activeTab]);

  const canAfford = (item: (typeof tabItems)[0]) => item.price <= user.currentExp;

  const handleChoose = (id: string) => {
    playSound.tap();
    setBuyConfirm(id);
  };

  const confirmPurchase = (id: string) => {
    const item = PACKAGE_CATALOG[id];
    if (!item) return;

    // Redemption goes through the central authority: it re-checks
    // affordability and claims an idempotency key, so a rapid double tap can
    // neither overspend EXP nor redeem the same offer twice.
    const result = redeemShopItem(item as any);
    setBuyConfirm(null);
    if (!result.success) {
      setPurchaseError(result.message);
      return;
    }
    setPurchaseError(null);
    setLastPurchase({ name: item.name, title: '' });
  };

  return (
    <div className="space-y-5 pb-28 px-4 pt-2 text-left animate-sys-fade select-none">
      {/* Header + EXP THEME PILL */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <span className="sys-tag tracking-[0.15em] text-[#93D7FF]">Shop / Bazaar</span>
          <h1 className="text-2xl font-display font-bold tracking-[0.08em] text-[#E3E1E9]">
            BLACK MARKET UNLOCKED
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#1E1F25] border border-[#292A2F]">
            <Coins className="w-4 h-4 text-[#F2CA50]" />
            <span className="font-technical text-[13px] font-bold text-[#F2CA50]">
              {user.currentExp.toLocaleString()}
            </span>
            <span className="text-[9px] font-technical text-[#99907C] uppercase">EXP</span>
          </div>
          <div className="w-24 h-2 rounded-full bg-[#0D0E13] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#8C7323] via-[#D4AF37] to-[#F2CA50]"
              style={{ width: `${(user.currentExp / (user.maxExp || 100)) * 100}%` }}
            />
          </div>
        </div>
      </div>

      {/* Theme EXP element — the user asked for an exp display matching the theme */}
      <div className="relative overflow-hidden rounded-2xl bg-[#1E1F25] border border-[#292A2F] p-4 shadow-[0_0_28px_rgba(242,202,80,0.06)]">
        <div className="absolute -right-8 -top-8 w-28 h-28 rounded-full bg-[#F2CA50]/5 blur-2xl pointer-events-none" />
        <div className="relative flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Flame className="w-5 h-5 text-[#F2CA50] animate-pulse" />
            <span className="sys-tag text-[#93D7FF] font-bold uppercase tracking-[0.15em]">Exp Resonance</span>
          </div>
          <span className="sys-tag text-[10px] text-[#99907C] uppercase tracking-[0.12em]">
            {user.maxExp > 0 ? Math.round((user.currentExp / user.maxExp) * 100) : 0}% to next rank
          </span>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="font-technical text-[30px] font-bold text-[#F2CA50] tracking-tight">
            {user.currentExp.toLocaleString()}
          </span>
          <span className="sys-tag text-[#93D7FF] text-[11px]">
            / {user.maxExp.toLocaleString()} MAXIMUM DIVIDEND
          </span>
        </div>
        <div className="mt-2 flex items-center gap-1.5">
          <div className="flex-1 h-2 rounded-full bg-[#0D0E13]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#8C7323] via-[#D4AF37] to-[#F2CA50]"
              style={{ width: `${Math.min(100, (user.currentExp / (user.maxExp || 1)) * 100)}%` }}
            />
          </div>
          <span className="sys-tag text-[9px] text-[#99907C] px-1.5">
            {user.maxExp > 0 ? Math.round((user.currentExp / user.maxExp) * 100) : 0}%
          </span>
        </div>
        <p className="mt-2 text-[11px] text-[#99907C] font-body leading-relaxed">
          Every completion adds EXP through your Capacity Resonance. Spend it in the market to buy aura,
          focus, stamina, and covenant tokens.
        </p>
      </div>

      {/* Tabbed market */}
      <div className="grid grid-cols-4 gap-1.5">
        {SHOP_TABS.map(tab => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                playSound.tap();
                setActiveTab(tab.id);
              }}
              className={`flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl text-[10px] font-technical uppercase tracking-[0.08em] border transition-all duration-150 cursor-pointer ${
                active
                  ? 'bg-[#F2CA50]/15 text-[#F2CA50] border-[#F2CA50]/40'
                  : 'bg-[#0D0E13] text-[#99907C] border-[#292A2F]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              <span className="rounded-full bg-black/30 px-1 text-[9px]">
                {(Object.keys(PACKAGE_CATALOG) as string[]).filter(
                  k => PACKAGE_CATALOG[k].tab === tab.id
                ).length}
              </span>
            </button>
          );
        })}
      </div>

      {/* Item grid */}
      {tabItems.length === 0 ? (
        <div className="rounded-2xl border border-[#292A2F] bg-[#0D0E13]/60 py-10 text-center">
          <Lock className="w-6 h-6 mx-auto text-[#99907C]" />
          <p className="mt-2 text-[13px] text-on-surface font-display">No items in this hall yet.</p>
          <p className="mt-1 text-[11px] text-[#99907C]">Complete more trials to fund this market.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {tabItems.map(item => {
            const affordable = canAfford(item);
            const Icon = item.icon;
            const style = PACKAGE_RARITY[String(item.rarity).toLowerCase() as 'common' | 'rare' | 'epic' | 'legendary'];
            return (
              <div
                key={item.id}
                className={`relative rounded-2xl border p-4 transition-colors ${
                  affordable
                    ? `${style.border} ${style.bg} ${style.glow}`
                    : 'border-[#292A2F] bg-[#0D0E13]/60 opacity-55'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`shrink-0 w-11 h-11 rounded-xl border flex items-center justify-center ${style.border} ${style.bg} ${style.text}`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-[13px] font-display font-bold text-on-surface leading-tight">
                        {item.name}
                      </h3>
                      <span
                        className={`sys-tag text-[9px] px-2 py-0.5 rounded-full border ${style.border} ${style.text}`}
                      >
                        {item.rarity}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-[#99907C]">{item.desc}</p>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="font-technical text-[13px] font-bold text-[#F2CA50]">
                        {item.price.toLocaleString()} EXP
                      </span>
                      <span className="sys-tag text-[9px] text-[#99907C]">
                        {item.duration >= 1440
                          ? `${Math.round(item.duration / 1440)}d`
                          : item.duration >= 60
                            ? `${Math.round(item.duration / 60)}h`
                            : `${item.duration}m`}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  disabled={!affordable}
                  onClick={() => handleChoose(item.id)}
                  className={`mt-3 w-full py-2 rounded-xl sys-tag tracking-[0.12em] cursor-pointer transition-colors ${
                    affordable
                      ? 'bg-[#F2CA50]/15 text-[#F2CA50] border border-[#F2CA50]/40 hover:bg-[#F2CA50]/25'
                      : 'bg-[#0D0E13] text-[#99907C] border border-[#292A2F] cursor-not-allowed'
                  }`}
                >
                  {affordable ? 'Acquire' : `Need ${(item.price - user.currentExp).toLocaleString()} more EXP`}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Balance footer */}
      <div className="flex items-center justify-between rounded-xl border border-[#292A2F] bg-[#0D0E13]/60 px-3 py-2">
        <span className="sys-tag text-[10px] text-[#99907C]">Balance</span>
        <span className="font-technical text-[13px] font-bold text-[#F2CA50]">
          {user.currentExp.toLocaleString()} EXP
        </span>
      </div>{/* Redemption failure — domain verdict, not just a disabled button */}
      {purchaseError && (
        <div
          role="alert"
          className="rounded-xl border border-red-400/40 bg-red-500/10 px-3 py-2 text-[12px] font-technical text-red-300"
          onClick={() => setPurchaseError(null)}
        >
          {purchaseError}
        </div>
      )}{/* Confirm purchase modal */}
      {buyConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-5 animate-sys-fade"
          onClick={() => setBuyConfirm(null)}
        >
          <div
            className="w-full max-w-xs rounded-2xl border border-[#D4AF37]/40 bg-[#1E1F25] p-5 shadow-[0_0_40px_rgba(212,175,55,0.18)]"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 text-[#F2CA50]">
              <KeyRound className="w-4 h-4" />
              <span className="sys-tag tracking-[0.15em]">Confirm Acquisition</span>
            </div>
            <p className="mt-3 text-[13px] text-on-surface leading-relaxed">
              Spend <span className="font-technical font-bold text-[#F2CA50]">
                {PACKAGE_CATALOG[buyConfirm].price.toLocaleString()} EXP
              </span>{' '}
              on {PACKAGE_CATALOG[buyConfirm].name}?
            </p>
            <p className="mt-1 text-[11px] text-[#99907C]">
              Remaining balance: {Math.max(0, user.currentExp - PACKAGE_CATALOG[buyConfirm].price).toLocaleString()} EXP
            </p>
            <div className="mt-4 flex gap-2">
              <button
                onClick={() => {
                  playSound.tap();
                  setBuyConfirm(null);
                }}
                className="flex-1 py-2 rounded-xl sys-tag text-[#99907C] border border-[#292A2F] bg-[#0D0E13] cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  confirmPurchase(buyConfirm);
                }}
                className="flex-1 py-2 rounded-xl sys-tag text-[#121318] bg-[#F2CA50] cursor-pointer font-bold"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Purchase success modal */}
      {lastPurchase && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-5 animate-sys-fade"
          onClick={() => setLastPurchase(null)}
        >
          <div
            className="w-full max-w-xs rounded-2xl border border-[#F2CA50]/50 bg-[#1E1F25] p-5 text-center shadow-[0_0_40px_rgba(242,202,80,0.22)]"
            onClick={e => e.stopPropagation()}
          >
            <Award className="w-10 h-10 mx-auto text-[#F2CA50]" />
            <h3 className="mt-2 font-display text-lg font-bold text-on-surface">Acquired</h3>
            <p className="mt-1 text-[12px] text-[#99907C]">
              {lastPurchase.name} was added to your Vault.
            </p>
            <p className="mt-1 text-[12px] text-[#F2CA50] font-technical">
              Title: {lastPurchase.title}
            </p>
            <p className="mt-1 text-[11px] text-[#99907C]">
              Balance: {user.currentExp.toLocaleString()} EXP
            </p>
            <button
              onClick={() => setLastPurchase(null)}
              className="mt-4 w-full py-2 rounded-xl sys-tag text-[#121318] bg-[#F2CA50] cursor-pointer font-bold"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </div>
  );
};