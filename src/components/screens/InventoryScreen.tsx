import React, { useState } from 'react';
import { useSystem } from '../../context/SystemContext';
import { playSound } from '../../utils/sound';
import { ItemRarity, InventoryItem } from '../../types/system';
import {
  Shield,
  Award,
  Zap,
  BookOpen,
  Scroll,
  Sparkles,
  Check,
  Crown,
  Layers,
  Info,
  Lock,
  Heart,
  Timer,
  Star,
  Store,
} from 'lucide-react';

type InventoryTab = 'all' | 'emblems' | 'tokens' | 'titles';

export const InventoryScreen: React.FC = () => {
  const { user, inventory, activeBuffs, useItem, setTitle, setActiveScreen, selectedItem, setSelectedItem } = useSystem();
  const [activeTab, setActiveTab] = useState<InventoryTab>('all');

  const getRarityBadgeStyle = (rarity?: ItemRarity) => {
    const r = (rarity || 'Common').toLowerCase();
    switch (r) {
      case 'legendary':
        return 'bg-amber-950/80 text-amber-300 border-amber-400/60 shadow-[0_0_12px_rgba(245,158,11,0.3)]';
      case 'epic':
        return 'bg-purple-950/80 text-purple-300 border-purple-400/50 shadow-[0_0_10px_rgba(168,85,247,0.3)]';
      case 'rare':
        return 'bg-cyan-950/80 text-cyan-300 border-cyan-400/40';
      default:
        return 'bg-slate-900 text-slate-300 border-slate-700';
    }
  };

  const getRarityCardBorder = (rarity?: ItemRarity) => {
    const r = (rarity || 'Common').toLowerCase();
    switch (r) {
      case 'legendary':
        return 'border-amber-500/50 bg-gradient-to-b from-amber-950/20 to-slate-950 shadow-[0_0_20px_rgba(245,158,11,0.15)]';
      case 'epic':
        return 'border-purple-500/40 bg-gradient-to-b from-purple-950/20 to-slate-950 shadow-[0_0_16px_rgba(168,85,247,0.12)]';
      case 'rare':
        return 'border-cyan-500/30 bg-slate-900/80 hover:border-cyan-400/50';
      default:
        return 'border-[#292A2F] bg-slate-900/60 hover:border-[#34343A]';
    }
  };

  const getItemIcon = (iconName: string) => {
    switch (iconName) {
      case 'emblem-shield':
        return <Shield className="w-5 h-5 text-cyan-400" />;
      case 'emblem-crown':
        return <Crown className="w-5 h-5 text-amber-400" />;
      case 'badge-book':
        return <BookOpen className="w-5 h-5 text-purple-400" />;
      case 'token-focus':
        return <Zap className="w-5 h-5 text-cyan-300" />;
      case 'crystal-purple':
        return <Sparkles className="w-5 h-5 text-purple-300" />;
      case 'scroll':
        return <Scroll className="w-5 h-5 text-amber-300" />;
      case 'buySupervisorMastery':
        return <Crown className="w-5 h-5 text-amber-300" />;
      case 'buyCombatFocusPack':
        return <Shield className="w-5 h-5 text-purple-300" />;
      case 'buyVitalityStabilizer':
        return <Heart className="w-5 h-5 text-cyan-300" />;
      case 'buyExpFluxOrb':
      case 'token-focus':
        return <Zap className="w-5 h-5 text-amber-300" />;
      case 'buyChronoAnchor':
        return <Timer className="w-5 h-5 text-purple-300" />;
      case 'buyAuraOfTheSovereign':
        return <Star className="w-5 h-5 text-amber-300" />;
      default:
        return <Award className="w-5 h-5 text-cyan-300" />;
    }
  };

  const filteredItems = inventory.filter(item => {
    if (activeTab === 'all') return true;
    if (activeTab === 'emblems') return item.category === 'emblem' || item.category === 'badge';
    if (activeTab === 'tokens') return item.category === 'token' || item.category === 'consumable';
    return true;
  });

  return (
    <div className="space-y-5 pb-28 px-4 pt-2 text-left animate-sys-fade">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#292A2F] pb-3 animate-sys-cascade-1">
        <div>
          <h1 className="text-2xl font-display font-bold text-[#E3E1E9]">
            Collection Vault
          </h1>
          <p className="text-xs text-[#99907C]">Earned system rewards, emblems, tokens, and titles.</p>
        </div>

        <div className="text-right font-technical text-xs">
          <span className="text-cyan-300 font-bold block">{inventory.length} Artifacts</span>
          <span className="text-[10px] text-[#99907C]">{user.unlockedTitles.length} Titles</span>
        </div>
      </div>

      {/* Market entry point */}
      <button
        onClick={() => {
          playSound.tap();
          setActiveScreen('shop');
        }}
        className="w-full flex items-center justify-between rounded-xl border border-[#D4AF37]/40 bg-[#1E1F25] px-4 py-3 cursor-pointer transition-colors hover:border-[#F2CA50]/70"
      >
        <span className="flex items-center gap-2">
          <Store className="w-4 h-4 text-[#F2CA50]" />
          <span className="sys-tag text-[#F2CA50] tracking-[0.12em]">Open Black Market</span>
        </span>
        <span className="font-technical text-[11px] font-bold text-[#F2CA50]">
          {user.currentExp.toLocaleString()} EXP
        </span>
      </button>

      {/* Navigation Sub-Tabs */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl mat-surface border border-[#292A2F] font-technical text-xs animate-sys-cascade-2">
        {[
          { id: 'all', label: 'REWARDS' },
          { id: 'emblems', label: 'EMBLEMS' },
          { id: 'tokens', label: 'TOKENS' },
          { id: 'titles', label: 'TITLES' },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => {
              playSound.tap();
              setActiveTab(tab.id as InventoryTab);
            }}
            className={`py-2 rounded-xl font-bold transition-all cursor-pointer text-center ${
              activeTab === tab.id
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40 shadow-[0_0_12px_rgba(6,182,212,0.3)]'
                : 'text-[#99907C] hover:text-[#E3E1E9]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Items List (Tabs: ALL, EMBLEMS, TOKENS) */}
      {activeTab !== 'titles' && (
        <div className="space-y-3">
          {filteredItems.length === 0 ? (
            <div className="p-12 text-center text-[#99907C] text-xs font-technical mat-surface rounded-2xl border border-[#292A2F]">
              No items in this collection category yet.
            </div>
          ) : (
            filteredItems.map(item => {
              const hasActiveBuff = activeBuffs.some(b => b.itemId === item.id);
              const itemRarity = item.rarity || 'Common';

              const isSelected = selectedItem?.id === item.id;

              return (
                <div
                  key={item.id}
                  onClick={() => setSelectedItem?.({ type: 'inventory', id: item.id, title: item.name, data: item })}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'border-cyan-400 bg-cyan-950/40 shadow-[0_0_15px_rgba(6,182,212,0.3)] ring-1 ring-cyan-400'
                      : getRarityCardBorder(itemRarity)
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 border-b border-[#292A2F] pb-2.5">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      {/* Icon Box */}
                      <div className="w-10 h-10 rounded-xl bg-[#0D0E13] border border-[#292A2F] flex items-center justify-center shrink-0">
                        {getItemIcon(item.iconName)}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-[10px] font-technical font-bold">
                          <span className={itemRarity.toLowerCase() === 'legendary' ? 'text-amber-400' : itemRarity.toLowerCase() === 'epic' ? 'text-purple-400' : itemRarity.toLowerCase() === 'rare' ? 'text-cyan-400' : 'text-slate-300'}>
                            {itemRarity.toUpperCase()}
                          </span>
                          {item.category && (
                            <>
                              <span className="text-[#6B6A72]" aria-hidden="true">·</span>
                              <span className="text-[#99907C] uppercase">{item.category}</span>
                            </>
                          )}
                          {isSelected && (
                            <span className="ml-auto px-1.5 py-0.2 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-400/40 text-[8px] font-bold uppercase">
                              SELECTED
                            </span>
                          )}
                        </div>

                        <h3 className="text-sm font-display font-bold text-[#E3E1E9] mt-1">
                          {item.name}
                        </h3>
                      </div>
                    </div>

                    <div className="text-right font-technical shrink-0">
                      <span className="text-xs font-bold text-[#E3E1E9] block">x{item.quantity}</span>
                      {hasActiveBuff && (
                        <span className="text-[10px] text-cyan-300 font-bold uppercase animate-pulse">Active</span>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-[#99907C] font-body mt-2">
                    {item.description}
                  </p>

                  {/* Explicit "Unlocked By" and "Effect" specifications */}
                  <div className="mt-3 pt-2.5 border-t border-[#292A2F] grid grid-cols-2 gap-2 text-[11px] font-technical">
                    <div>
                      <span className="text-[#99907C] block text-[9px] uppercase">Unlocked By</span>
                      <span className="text-slate-200 font-medium">{item.unlockedBy || 'Achievement Reward'}</span>
                    </div>

                    <div>
                      <span className="text-[#99907C] block text-[9px] uppercase">Effect / Type</span>
                      <span className="text-cyan-300 font-bold">{item.effectType || 'Cosmetic / Prestige'}</span>
                    </div>
                  </div>

                  {/* Consume / Use button if applicable */}
                  {item.category === 'consumable' || item.category === 'token' ? (
                    <div className="mt-3 pt-2">
                      <button
                        onClick={() => useItem(item.id)}
                        disabled={item.quantity <= 0}
                        className={`w-full py-2 rounded-xl text-xs font-display font-bold transition-all cursor-pointer border ${
                          item.quantity > 0
                            ? 'bg-cyan-500/20 hover:bg-cyan-500/30 border-cyan-400/40 text-cyan-300'
                            : 'bg-transparent border-[#292A2F] text-[#6B6A72] cursor-not-allowed'
                        }`}
                      >
                        [ CONSUME TOKEN & ACTIVATE BOOST ]
                      </button>
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Titles Collection Tab */}
      {activeTab === 'titles' && (
        <div className="space-y-2.5">
          {user.unlockedTitles.map(t => {
            const isEquipped = user.title === t;

            return (
              <button
                key={t}
                onClick={() => {
                  playSound.tap();
                  setTitle(t);
                }}
                className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                  isEquipped
                    ? 'bg-cyan-950/40 border-cyan-400 text-[#E3E1E9] shadow-[0_0_15px_rgba(6,182,212,0.2)]'
                    : 'mat-surface border-[#292A2F] hover:border-[#34343A] text-[#99907C]'
                }`}
              >
                <div>
                  <span className="font-display font-bold text-xs text-[#E3E1E9] block">{t}</span>
                  <span className="text-[10px] font-technical text-[#99907C] mt-0.5 block">
                    {isEquipped ? 'Currently Active Title' : 'Tap to Equip Title'}
                  </span>
                </div>

                {isEquipped && (
                  <span className="px-2.5 py-1 rounded-xl bg-[#D4AF37] text-[#3C2F00] font-technical text-xs font-bold flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    <span>Equipped</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
