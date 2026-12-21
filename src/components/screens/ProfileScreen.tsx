import React, { useState, useRef } from 'react';
import { useSystem } from '../../context/SystemContext';
import {
  playSound,
  getSoundEnabled,
  setSoundEnabled,
  getMusicEnabled,
  setMusicEnabled,
  getHapticsEnabled,
  setHapticsEnabled,
  getMasterVolume,
  setMasterVolume,
} from '../../utils/sound';
import { getAvatarImage, getAvatarStage } from '../../utils/avatar';
import { getHunterRank, getAllTitles } from '../../logic/progressionEngine';
import { StatType } from '../../types/system';
import { RestartSystemModal } from '../common/RestartSystemModal';
import {
  User,
  Shield,
  Award,
  Zap,
  Plus,
  Edit2,
  Check,
  Lock,
  Download,
  Upload,
  RotateCcw,
  Volume2,
  VolumeX,
  History,
  Sparkles,
  ChevronRight,
  Flame,
  UserCheck,
  ShieldAlert,
  AlertTriangle,
  Briefcase,
  Search,
  BarChart3,
  Layers,
  Bell,
  Trophy,
} from 'lucide-react';
import { ROLE_OPTIONS } from '../../data/roles';

export const ProfileScreen: React.FC = () => {
  const {
    user,
    soundEnabled,
    toggleSound,
    allocateSkillPoint,
    setTitle,
    setName,
    setRole,
    setAvatarChoice,
    exportSystemData,
    importSystemData,
    setActiveScreen,
    relaunchAwakening,
    achievements,
    statLogs,
  } = useSystem();

  const [isEditingName, setIsEditingName] = useState(false);
  const [tempName, setTempName] = useState(user.name);
  const [customUrlInput, setCustomUrlInput] = useState(user.customAvatarUrl || '');
  const [showTitlesModal, setShowTitlesModal] = useState(false);
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [selectedRole, setSelectedRole] = useState(user.role || '');
  const [customRoleInput, setCustomRoleInput] = useState(user.customRole || '');
  const [roleSearchFilter, setRoleSearchFilter] = useState('');
  const [showRestartModal, setShowRestartModal] = useState(false);
  const [pendingImportContent, setPendingImportContent] = useState<string | null>(null);
  const [showConfirmRestoreModal, setShowConfirmRestoreModal] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [sysSoundOn, setSysSoundOn] = useState(getSoundEnabled());
  const [sysMusicOn, setSysMusicOn] = useState(getMusicEnabled());
  const [sysHapticsOn, setSysHapticsOn] = useState(getHapticsEnabled());
  const [volLevel, setVolLevel] = useState(getMasterVolume());

  const handleToggleSound = () => {
    const next = !sysSoundOn;
    setSysSoundOn(next);
    setSoundEnabled(next);
    if (soundEnabled !== next) toggleSound();
  };

  const handleToggleMusic = () => {
    const next = !sysMusicOn;
    setSysMusicOn(next);
    setMusicEnabled(next);
  };

  const handleToggleHaptics = () => {
    const next = !sysHapticsOn;
    setSysHapticsOn(next);
    setHapticsEnabled(next);
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setVolLevel(val);
    setMasterVolume(val);
  };

  const fileInputRef = useRef<HTMLInputElement>(null);

  const expPercentage = Math.min(100, Math.round((user.currentExp / user.maxExp) * 100));
  const currentStage = getAvatarStage(user.activeAvatarStageId, user.level);
  const currentAvatarSrc = getAvatarImage(user.activeAvatarStageId, user);
  const rankInfo = getHunterRank(user.level);

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    if (tempName.trim()) {
      setName(tempName.trim());
      setIsEditingName(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = event => {
      const content = event.target?.result as string;
      if (content) {
        try {
          const parsed = JSON.parse(content);
          if (!parsed || typeof parsed !== 'object' || !parsed.user) {
            setImportError('IMPORT FAILED: INVALID OR CORRUPTED SYSTEM DATA');
            if (fileInputRef.current) fileInputRef.current.value = '';
            return;
          }
          // Pre-validation successful -> Store content & open explicit confirmation dialog
          setPendingImportContent(content);
          setImportError(null);
          setShowConfirmRestoreModal(true);
        } catch {
          setImportError('IMPORT FAILED: INVALID OR CORRUPTED SYSTEM DATA');
          if (fileInputRef.current) fileInputRef.current.value = '';
        }
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmRestore = () => {
    if (!pendingImportContent) return;
    const res = importSystemData(pendingImportContent);
    setShowConfirmRestoreModal(false);
    setPendingImportContent(null);
    if (fileInputRef.current) fileInputRef.current.value = '';

    if (res.success) {
      setImportStatus('System progression successfully restored.');
      setImportError(null);
    } else {
      setImportError(res.error || 'IMPORT FAILED: INVALID OR CORRUPTED SYSTEM DATA');
    }
    setTimeout(() => setImportStatus(null), 4000);
  };

  const attributeList: { key: StatType; label: string; value: number; barColor: string }[] = [
    { key: 'strength', label: 'Strength', value: user.attributes.strength || 10, barColor: 'bg-rose-400' },
    { key: 'agility', label: 'Agility', value: user.attributes.agility || 10, barColor: 'bg-emerald-400' },
    { key: 'vitality', label: 'Vitality', value: user.attributes.vitality || 10, barColor: 'bg-teal-400' },
    { key: 'discipline', label: 'Discipline', value: user.attributes.discipline || 10, barColor: 'bg-amber-400' },
    { key: 'intelligence', label: 'Intelligence', value: user.attributes.intelligence || 10, barColor: 'bg-blue-400' },
    { key: 'focus', label: 'Focus', value: user.attributes.focus || 10, barColor: 'bg-cyan-400' },
  ];

  const unlockedAchievementsCount = achievements.filter(a => a.unlocked).length;

  return (
    <div className="space-y-6 pb-28 px-4 pt-2 text-left animate-sys-fade">
      {/* ---------------- 1. PLAYER CHARACTER SECTION ---------------- */}
      <div className="space-y-3">
        <div className="flex items-center justify-between border-b border-[#292A2F] pb-2">
          <span className="text-[10px] font-technical font-bold text-cyan-400 uppercase tracking-widest">
            PLAYER CHARACTER
          </span>
          <span className="text-xs font-technical text-[#99907C] font-semibold">
            {rankInfo.rankLetter}-Rank Hunter
          </span>
        </div>

        {/* Hero Character Dossier Card */}
        <div className="relative rounded-3xl mat-surface p-4 border border-cyan-500/30 flex items-center gap-4 shadow-[0_0_20px_rgba(6,182,212,0.12)] overflow-hidden animate-sys-glow">
          {/* Avatar Container with prominent visual weight but compact dimensions */}
          <div className="relative w-20 h-24 shrink-0 rounded-2xl overflow-hidden border border-cyan-400/40 shadow-lg">
            <img
              src={currentAvatarSrc}
              alt={user.name}
              className="w-full h-full object-cover object-top"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0D0E13] via-transparent to-transparent opacity-80" />
            <div className="absolute bottom-1 inset-x-1 text-[8px] font-technical text-cyan-300 bg-black/70 py-0.5 rounded text-center uppercase truncate">
              {currentStage.stageName}
            </div>
          </div>

          <div className="space-y-1.5 flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl font-display font-bold text-[#E3E1E9] truncate">
                {user.name}
              </h2>
              <button
                onClick={() => setIsEditingName(true)}
                className="p-1 rounded bg-[#1E1F25] hover:bg-white/10 text-[#99907C] hover:text-[#E3E1E9] transition-colors cursor-pointer"
                title="Edit Designation"
              >
                <Edit2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                onClick={() => setShowTitlesModal(true)}
                className="inline-flex items-center gap-1.5 text-xs text-cyan-300 font-display font-semibold hover:underline cursor-pointer"
              >
                <span>{user.title}</span>
                <span className="text-[9px] font-technical text-[#99907C] border border-[#292A2F] px-1 rounded">
                  Title
                </span>
              </button>
              <span className="text-[#6B6A72]" aria-hidden="true">·</span>
              <button
                onClick={() => {
                  setSelectedRole(user.role || '');
                  setCustomRoleInput(user.customRole || '');
                  setRoleSearchFilter('');
                  setShowRoleModal(true);
                }}
                className="inline-flex items-center gap-1 text-xs text-purple-300 font-display font-semibold hover:underline cursor-pointer"
                title="Change Role"
              >
                <Briefcase className="w-3 h-3 text-purple-400" />
                <span className="truncate max-w-[120px]">{user.role === 'Other' && user.customRole ? user.customRole : (user.role || 'Designate Role')}</span>
                <span className="text-[9px] font-technical text-purple-400 border border-purple-500/20 px-1 rounded">
                  Role
                </span>
              </button>
            </div>

            {/* Level & EXP Progress */}
            <div className="space-y-1 pt-1">
              <div className="flex items-center justify-between text-[11px] font-technical">
                <span className="text-cyan-300 font-bold">Level {user.level}</span>
                <span className="text-[#99907C]">{user.currentExp} / {user.maxExp} EXP</span>
              </div>
              <div className="w-full h-1.5 bg-[#0D0E13] rounded-full overflow-hidden border border-[#292A2F]">
                <div
                  className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 rounded-full transition-all duration-300"
                  style={{ width: `${expPercentage}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Role & Occupation Section */}
        <div className="p-4 rounded-2xl mat-surface border border-[#292A2F] space-y-2.5">
          <div className="flex items-center justify-between border-b border-[#292A2F] pb-2">
            <div className="flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-purple-400" />
              <span className="font-display font-bold text-xs uppercase tracking-wider text-[#E3E1E9]">
                Hunter Occupation & Role
              </span>
            </div>
            <button
              onClick={() => {
                setSelectedRole(user.role || '');
                setCustomRoleInput(user.customRole || '');
                setRoleSearchFilter('');
                setShowRoleModal(true);
              }}
              className="px-2.5 py-1 rounded-lg bg-purple-500/20 text-purple-300 border border-purple-400/40 text-[10px] font-technical font-bold hover:bg-purple-500/30 transition-all cursor-pointer"
            >
              [ CHANGE ROLE ]
            </button>
          </div>

          <div className="flex items-center justify-between text-xs font-technical bg-[#0D0E13] border border-[#292A2F] p-2.5 rounded-xl">
            <span className="text-[#99907C] font-medium">Calibrated Role:</span>
            <span className="font-bold text-[#E3E1E9] flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-purple-400" />
              <span>{user.role === 'Other' && user.customRole ? user.customRole : (user.role || 'Not Designated')}</span>
            </span>
          </div>
        </div>

        {/* Primary Attributes Summary */}
        <div className="p-4 rounded-2xl mat-surface border border-[#292A2F] space-y-3">
          <div className="flex items-center justify-between border-b border-[#292A2F] pb-2">
            <span className="font-display font-bold text-xs uppercase tracking-wider text-[#E3E1E9]">
              Primary Attributes
            </span>
            <span className="text-xs font-technical text-amber-300 font-bold">
              {user.skillPoints} SP Available
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 font-technical text-xs">
            {attributeList.map(attr => (
              <div key={attr.key} className="bg-[#0D0E13] border border-[#292A2F] p-2 rounded-xl flex items-center justify-between">
                <span className="text-[#99907C] font-medium">{attr.label}</span>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[#E3E1E9] tabular-nums">{attr.value}</span>
                  {user.skillPoints > 0 && (
                    <button
                      onClick={() => allocateSkillPoint(attr.key)}
                      className="w-4 h-4 rounded bg-amber-400/20 hover:bg-amber-400/30 text-amber-300 flex items-center justify-center cursor-pointer text-xs"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ---------------- 2. PERSONAL RECORD SECTION ---------------- */}
      <div className="space-y-3">
        <div className="flex items-center justify-between border-b border-[#292A2F] pb-2">
          <span className="text-[10px] font-technical font-bold text-cyan-400 uppercase tracking-widest">
            PERSONAL RECORD
          </span>
          <span className="text-xs font-technical text-[#99907C]">
            {unlockedAchievementsCount} / {achievements.length} Achievements
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => {
              playSound.tap();
              setActiveScreen('stats');
            }}
            className="p-3.5 rounded-2xl mat-surface border border-[#292A2F] hover:border-cyan-400/40 text-left transition-all cursor-pointer flex items-center justify-between"
          >
            <div>
              <span className="text-[9px] font-technical text-[#99907C] uppercase tracking-wider block">History</span>
              <span className="font-display font-bold text-xs text-[#E3E1E9]">Stat Log ({statLogs.length})</span>
            </div>
            <History className="w-4 h-4 text-cyan-400 shrink-0" />
          </button>

          <button
            onClick={() => {
              playSound.tap();
              setActiveScreen('progression');
            }}
            className="p-3.5 rounded-2xl mat-surface border border-[#292A2F] hover:border-cyan-400/40 text-left transition-all cursor-pointer flex items-center justify-between"
          >
            <div>
              <span className="text-[9px] font-technical text-[#99907C] uppercase tracking-wider block">Evolution</span>
              <span className="font-display font-bold text-xs text-[#E3E1E9]">Rank Matrix</span>
            </div>
            <Sparkles className="w-4 h-4 text-purple-400 shrink-0" />
          </button>

          <button
            onClick={() => {
              playSound.tap();
              setActiveScreen('analytics');
            }}
            className="p-3.5 rounded-2xl mat-surface border border-[#292A2F] hover:border-cyan-400/40 text-left transition-all cursor-pointer flex items-center justify-between"
          >
            <div>
              <span className="text-[9px] font-technical text-[#99907C] uppercase tracking-wider block">Reports</span>
              <span className="font-display font-bold text-xs text-[#E3E1E9]">Analytics</span>
            </div>
            <BarChart3 className="w-4 h-4 text-cyan-400 shrink-0" />
          </button>

          <button
            onClick={() => {
              playSound.tap();
              setActiveScreen('skills');
            }}
            className="p-3.5 rounded-2xl mat-surface border border-[#292A2F] hover:border-cyan-400/40 text-left transition-all cursor-pointer flex items-center justify-between"
          >
            <div>
              <span className="text-[9px] font-technical text-[#99907C] uppercase tracking-wider block">Mastery</span>
              <span className="font-display font-bold text-xs text-[#E3E1E9]">Skill Tree</span>
            </div>
            <Layers className="w-4 h-4 text-cyan-400 shrink-0" />
          </button>
        </div>
      </div>

      {/* ---------------- 3. SYSTEM SETTINGS & CONTROLS ---------------- */}
      <div className="space-y-3">
        <div className="flex items-center justify-between border-b border-[#292A2F] pb-2">
          <span className="text-[10px] font-technical font-bold text-cyan-400 uppercase tracking-widest">
            SYSTEM SETTINGS & CONTROLS
          </span>
        </div>

        {/* Smart Notification Control */}
        <button
          onClick={() => {
            playSound.tap();
            setActiveScreen('notification_settings');
          }}
          className="w-full p-4 rounded-2xl mat-surface border border-[#292A2F] hover:border-cyan-400/40 text-left transition-all cursor-pointer flex items-center justify-between"
        >
          <div className="flex items-center gap-3 min-w-0">
            <Bell className="w-4 h-4 text-cyan-400 shrink-0" />
            <div className="min-w-0">
              <span className="font-display font-bold text-xs uppercase tracking-wider text-[#E3E1E9] block">
                Smart Notifications
              </span>
              <span className="text-[10px] font-technical text-[#99907C]">
                Quiet hours, frequency and per-category controls
              </span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#6B6A72] shrink-0" />
        </button>

        {/* Trophy Vault */}
        <button
          onClick={() => {
            playSound.tap();
            setActiveScreen('achievements');
          }}
          className="w-full p-4 rounded-2xl mat-surface border border-[#292A2F] hover:border-cyan-400/40 text-left transition-all cursor-pointer flex items-center justify-between"
        >
          <div className="flex items-center gap-3 min-w-0">
            <Trophy className="w-4 h-4 text-cyan-400 shrink-0" />
            <div className="min-w-0 text-left">
              <span className="font-display font-bold text-xs uppercase tracking-wider text-[#E3E1E9] block">
                Trophy Vault
              </span>
              <span className="text-[10px] font-technical text-[#99907C]">
                Achievements and rarity catalog
              </span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#6B6A72] shrink-0" />
        </button>

        {/* Change Avatar Archetype Control */}
        <div className="p-4 rounded-2xl mat-surface border border-[#292A2F] space-y-3">
          <div className="flex items-center justify-between border-b border-[#292A2F] pb-2">
            <span className="font-display font-bold text-xs uppercase tracking-wider text-[#E3E1E9]">
              CHANGE AVATAR
            </span>
            <span className="text-[10px] font-technical text-cyan-300">
              {user.avatarChoice === 'female' ? 'Female Hunter' : user.avatarChoice === 'custom' ? 'Custom Asset' : 'Male Hunter'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 font-technical text-xs">
            <button
              onClick={() => setAvatarChoice('male')}
              className={`p-2 rounded-xl border text-center transition-all cursor-pointer ${
                !user.avatarChoice || user.avatarChoice === 'male' || user.avatarChoice === 'default'
                  ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300 font-bold'
                  : 'bg-[#0D0E13] border-[#292A2F] text-[#99907C]'
              }`}
            >
              Male
            </button>
            <button
              onClick={() => setAvatarChoice('female')}
              className={`p-2 rounded-xl border text-center transition-all cursor-pointer ${
                user.avatarChoice === 'female'
                  ? 'bg-purple-500/20 border-purple-400 text-purple-300 font-bold'
                  : 'bg-[#0D0E13] border-[#292A2F] text-[#99907C]'
              }`}
            >
              Female
            </button>
            <button
              onClick={() => setAvatarChoice('custom')}
              className={`p-2 rounded-xl border text-center transition-all cursor-pointer ${
                user.avatarChoice === 'custom'
                  ? 'bg-amber-500/20 border-amber-400 text-amber-300 font-bold'
                  : 'bg-[#0D0E13] border-[#292A2F] text-[#99907C]'
              }`}
            >
              Custom
            </button>
          </div>

          {user.avatarChoice === 'custom' && (
            <div className="pt-2 border-t border-[#292A2F] space-y-2 text-xs">
              <input
                type="text"
                value={customUrlInput}
                onChange={e => setCustomUrlInput(e.target.value)}
                placeholder="https://... image URL"
                className="w-full bg-[#0D0E13] border border-[#292A2F] rounded-xl px-3 py-2 text-[#E3E1E9] font-body focus:outline-none focus:border-cyan-400"
              />
              <button
                onClick={() => setAvatarChoice('custom', customUrlInput)}
                className="w-full py-1.5 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-400/40 font-technical font-bold cursor-pointer"
              >
                Apply Custom Image
              </button>
            </div>
          )}
        </div>

        {/* System Audio & Feedback Settings Panel */}
        <div className="p-4 rounded-2xl mat-surface border border-[#292A2F] space-y-3 font-technical text-xs">
          <div className="flex items-center justify-between border-b border-[#292A2F] pb-2">
            <span className="font-display font-bold text-xs uppercase tracking-wider text-[#E3E1E9]">
              AUDIO & FEEDBACK SETTINGS
            </span>
            <span className="text-[10px] text-cyan-300">
              {Math.round(volLevel * 100)}% Volume
            </span>
          </div>

          <div className="space-y-2">
            {/* System Sounds */}
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#0D0E13] border border-[#292A2F]">
              <span className="text-slate-300 font-bold">SYSTEM SOUNDS</span>
              <button
                onClick={handleToggleSound}
                className={`px-3 py-1 rounded-lg font-bold border transition-all cursor-pointer ${
                  sysSoundOn ? 'bg-cyan-500/20 text-cyan-300 border-cyan-400/40' : 'bg-slate-900 text-[#99907C] border-slate-700'
                }`}
              >
                {sysSoundOn ? 'ON' : 'OFF'}
              </button>
            </div>

            {/* Music */}
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#0D0E13] border border-[#292A2F]">
              <span className="text-slate-300 font-bold">MUSIC</span>
              <button
                onClick={handleToggleMusic}
                className={`px-3 py-1 rounded-lg font-bold border transition-all cursor-pointer ${
                  sysMusicOn ? 'bg-purple-500/20 text-purple-300 border-purple-400/40' : 'bg-slate-900 text-[#99907C] border-slate-700'
                }`}
              >
                {sysMusicOn ? 'ON' : 'OFF'}
              </button>
            </div>

            {/* Haptics */}
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#0D0E13] border border-[#292A2F]">
              <span className="text-slate-300 font-bold">HAPTICS</span>
              <button
                onClick={handleToggleHaptics}
                className={`px-3 py-1 rounded-lg font-bold border transition-all cursor-pointer ${
                  sysHapticsOn ? 'bg-amber-500/20 text-amber-300 border-amber-400/40' : 'bg-slate-900 text-[#99907C] border-slate-700'
                }`}
              >
                {sysHapticsOn ? 'ON' : 'OFF'}
              </button>
            </div>

            {/* Master Volume Slider */}
            <div className="p-2.5 rounded-xl bg-[#0D0E13] border border-[#292A2F] space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#99907C]">MASTER VOLUME</span>
                <span className="text-[#E3E1E9] font-bold">{Math.round(volLevel * 100)}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={volLevel}
                onChange={handleVolumeChange}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Privacy Protocol & Local Device Management */}
        <div className="p-4 rounded-2xl bg-[#07101d] border border-cyan-500/20 text-left space-y-2">
          <div className="flex items-center gap-2 text-cyan-400">
            <Shield className="w-4 h-4" />
            <span className="font-display font-bold text-xs uppercase tracking-wider">
              PRIVACY MODEL: YOUR DATA STAYS ON YOUR DEVICE
            </span>
          </div>
          <p className="text-[11px] text-[#99907C] leading-relaxed">
            All workout logs, task history, character levels, and custom settings remain stored 100% locally on your browser database. No analytics services, no account creation, and no cloud syncing are deployed. You can securely back up or purge your records below.
          </p>
        </div>

        {/* Data Backup & Reset Controls */}
        <div className="space-y-2 font-technical text-xs">
          {/* Export Data */}
          <button
            onClick={exportSystemData}
            className="w-full p-3.5 rounded-2xl mat-surface border border-[#292A2F] hover:border-cyan-400/40 text-left flex items-center justify-between transition-all cursor-pointer"
          >
            <div className="flex items-center gap-2 text-[#E3E1E9] font-bold">
              <Download className="w-4 h-4 text-cyan-400" />
              <span>EXPORT DATA (JSON Backup)</span>
            </div>
            <span className="text-[10px] text-[#99907C]">Download</span>
          </button>

          {/* Import Data */}
          <button
            onClick={() => {
              setImportError(null);
              fileInputRef.current?.click();
            }}
            className="w-full p-3.5 rounded-2xl mat-surface border border-[#292A2F] hover:border-cyan-400/40 text-left flex items-center justify-between transition-all cursor-pointer"
          >
            <div className="flex items-center gap-2 text-[#E3E1E9] font-bold">
              <Upload className="w-4 h-4 text-amber-400" />
              <span>IMPORT DATA (Restore)</span>
            </div>
            <span className="text-[10px] text-[#99907C]">Upload JSON</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            onChange={handleFileSelect}
            className="hidden"
          />

          {importError && (
            <div className="p-3 rounded-2xl bg-rose-950/90 border border-rose-500/80 text-rose-200 text-left font-technical text-xs space-y-1 shadow-lg animate-sys-fade">
              <div className="font-bold text-rose-300 text-xs flex items-center gap-1.5 uppercase tracking-wider">
                <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{importError}</span>
              </div>
              <p className="text-[11px] text-slate-300">
                Your current progression remains safe and unchanged.
              </p>
            </div>
          )}

          {importStatus && (
            <div className="p-2.5 rounded-xl bg-cyan-950/60 border border-cyan-500/40 text-cyan-300 text-center font-technical font-bold text-xs animate-sys-fade">
              {importStatus}
            </div>
          )}

          {/* Restart System */}
          <button
            onClick={() => setShowRestartModal(true)}
            className="w-full p-3.5 rounded-2xl border border-rose-500/30 bg-rose-950/20 hover:bg-rose-950/40 text-rose-400 font-bold flex items-center justify-between transition-all cursor-pointer uppercase tracking-wider"
          >
            <div className="flex items-center gap-2">
              <RotateCcw className="w-4 h-4" />
              <span>[ RESTART SYSTEM ]</span>
            </div>
            <span className="text-[10px] text-rose-400">Reset Data</span>
          </button>
        </div>
      </div>

      {/* Name Edit Modal */}
      {isEditingName && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="relative w-full max-w-xs rounded-2xl mat-overlay p-5 border border-[#292A2F] text-left space-y-3">
            <h3 className="font-display font-bold text-sm text-[#E3E1E9]">
              Edit Hunter Designation
            </h3>
            <form onSubmit={handleSaveName} className="space-y-3">
              <input
                type="text"
                value={tempName}
                onChange={e => setTempName(e.target.value)}
                autoFocus
                className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-[#292A2F] text-sm font-bold text-[#E3E1E9] text-center focus:outline-none focus:border-cyan-400"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditingName(false)}
                  className="flex-1 py-1.5 rounded-lg bg-[#1E1F25] text-xs text-[#99907C]"
                >
                  <span className="w-4 h-4 flex items-center justify-center"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#99907C" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></span>
                </button>
                <button
                  type="submit"
                  className="flex-1 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#F2CA50] text-xs font-bold text-[#E3E1E9]"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Titles Modal */}
      {showTitlesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="relative w-full max-w-sm rounded-2xl mat-overlay p-5 border border-[#292A2F] text-left space-y-3 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#292A2F] pb-2">
              <div>
                <h3 className="font-display font-bold text-sm text-[#E3E1E9]">
                  Earned Hunter Titles
                </h3>
                <span className="text-[10px] font-technical text-[#99907C]">
                  {user.unlockedTitles.length} / {getAllTitles().length} Titles Unlocked
                </span>
              </div>
              <button
                onClick={() => setShowTitlesModal(false)}
                className="text-[#99907C] hover:text-[#E3E1E9] text-xs cursor-pointer font-semibold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {getAllTitles().map(t => {
                const isUnlocked = user.unlockedTitles.includes(t.title) || user.level >= t.level;
                const isEquipped = user.title === t.title;

                return (
                  <div
                    key={t.id}
                    onClick={() => {
                      if (isUnlocked) {
                        setTitle(t.title);
                        setShowTitlesModal(false);
                      }
                    }}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      isUnlocked
                        ? isEquipped
                          ? 'bg-cyan-500/15 border-cyan-400/50 cursor-pointer shadow-md'
                          : 'bg-white/[0.03] border-[#292A2F] hover:border-cyan-400/30 cursor-pointer'
                        : 'bg-white/[0.01] border-[#292A2F] opacity-50 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-display font-bold text-sm text-[#E3E1E9]">
                          {t.title}
                        </span>
                        <span className="px-1.5 py-0.2 rounded text-[9px] font-technical font-bold bg-[#1E1F25] border border-[#292A2F] text-cyan-300">
                          {t.rank}-Rank · Lv.{t.level}
                        </span>
                      </div>

                      {isUnlocked ? (
                        isEquipped ? (
                          <span className="px-2 py-0.5 rounded bg-cyan-400 text-[#3C2F00] text-[10px] font-technical font-bold flex items-center gap-1">
                            <Check className="w-3 h-3" />
                            <span>Equipped</span>
                          </span>
                        ) : (
                          <span className="text-[10px] font-technical text-[#99907C] hover:text-cyan-300">
                            Equip →
                          </span>
                        )
                      ) : (
                        <span className="flex items-center gap-1 text-[10px] font-technical text-[#6B6A72]">
                          <Lock className="w-3 h-3" />
                          <span>Locked</span>
                        </span>
                      )}
                    </div>

                    <p className="text-[11px] text-[#99907C] font-body mt-1">
                      {t.description}
                    </p>

                    <div className="mt-1.5 pt-1.5 border-t border-[#292A2F] text-[10px] font-technical text-amber-300 flex items-center justify-between">
                      <span>Bonus: {t.bonus}</span>
                      {!isUnlocked && (
                        <span className="text-[#6B6A72]">Requires Level {t.level} ({t.rank}-Rank)</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Confirm Restore Progression Modal */}
      {showConfirmRestoreModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in">
          <div className="relative w-full max-w-sm rounded-3xl mat-overlay p-6 border border-amber-500/40 text-left space-y-4 shadow-2xl">
            <div className="flex items-center gap-2 text-amber-400">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h3 className="font-display font-bold text-base text-[#E3E1E9]">
                Confirm System Restore
              </h3>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed font-technical">
              Are you sure you want to restore this progression file? This will <strong className="text-amber-300 font-bold">replace your current profile, level, XP, stats, and achievements</strong> with the imported backup.
            </p>
            <div className="p-2.5 rounded-xl bg-amber-950/30 border border-amber-500/20 text-[11px] text-amber-200/90 font-technical">
              Note: Current progression will be overwritten. This action cannot be undone.
            </div>
            <div className="flex gap-2.5 pt-1 font-technical">
              <button
                onClick={() => {
                  setShowConfirmRestoreModal(false);
                  setPendingImportContent(null);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300 transition-colors cursor-pointer"
              >
                <span className="w-4 h-4 flex items-center justify-center">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#99907C" strokeWidth="2.5" strokeLinecap="round">
                    <line x1="18" y1="6" x2="6" y2="18"/>
                    <line x1="6" y1="6" x2="18" y2="18"/>
                  </svg>
                </span>
              </button>
              <button
                onClick={handleConfirmRestore}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-xs font-bold text-[#E3E1E9] shadow-md active:scale-95 transition-all cursor-pointer"
              >
                Confirm & Overwrite
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Role & Occupation Modal */}
      {showRoleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in select-none">
          <div className="relative w-full max-w-sm rounded-2xl mat-overlay p-5 border border-purple-500/40 text-left space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#292A2F] pb-2.5">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-purple-500/20 border border-purple-400/40 flex items-center justify-center text-purple-300">
                  <Briefcase className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-sm text-[#E3E1E9]">
                    Calibrate Hunter Role
                  </h3>
                  <p className="text-[10px] font-technical text-[#99907C]">
                    What do you do? Never assumed from other data.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowRoleModal(false)}
                className="text-[#99907C] hover:text-[#E3E1E9] text-xs cursor-pointer font-semibold p-1"
                title="Close"
              >
                ✕
              </button>
            </div>

            {/* Search / Filter input */}
            <div className="relative">
              <input
                type="text"
                placeholder="Search or filter roles..."
                value={roleSearchFilter}
                onChange={e => setRoleSearchFilter(e.target.value)}
                className="w-full px-3.5 py-2 pl-9 rounded-xl mat-surface text-xs font-technical text-[#E3E1E9] placeholder-slate-500 focus:outline-none focus:border-purple-400/60"
              />
              <Search className="w-4 h-4 text-[#99907C] absolute left-3 top-2.5" />
            </div>

            {/* Role List */}
            <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1 scrollbar-thin">
              {ROLE_OPTIONS.filter(r =>
                r.toLowerCase().includes(roleSearchFilter.toLowerCase())
              ).map(r => {
                const isSelected = selectedRole === r;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      playSound.tap();
                      setSelectedRole(r);
                    }}
                    className={`w-full py-2.5 px-3.5 rounded-xl border text-left text-xs transition-all flex items-center justify-between cursor-pointer ${
                      isSelected
                        ? 'bg-purple-500/20 border-purple-400/60 text-purple-200 font-semibold shadow-sm'
                        : 'bg-white/[0.02] border-[#292A2F] text-slate-300 hover:text-[#E3E1E9] hover:border-[#292A2F]'
                    }`}
                  >
                    <span>{r}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-purple-400" />}
                  </button>
                );
              })}

              {roleSearchFilter.trim() && !ROLE_OPTIONS.some(r => r.toLowerCase() === roleSearchFilter.trim().toLowerCase()) && (
                <button
                  type="button"
                  onClick={() => {
                    playSound.tap();
                    setSelectedRole('Other');
                    setCustomRoleInput(roleSearchFilter.trim());
                  }}
                  className="w-full py-2.5 px-3.5 rounded-xl border border-dashed border-purple-400/40 bg-purple-500/10 text-left text-xs text-purple-300 hover:bg-purple-500/20 transition-all flex items-center justify-between cursor-pointer"
                >
                  <span>Use custom role: <strong className="text-[#E3E1E9]">"{roleSearchFilter.trim()}"</strong></span>
                  <Plus className="w-3.5 h-3.5 text-purple-400" />
                </button>
              )}
            </div>

            {/* Custom role text field if Other is selected */}
            {selectedRole === 'Other' && (
              <div className="space-y-1 text-left animate-in fade-in">
                <label className="text-[10px] font-technical text-purple-300 uppercase tracking-wider block">
                  Specify Custom Role *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Architect, Musician, Data Scientist..."
                  value={customRoleInput}
                  onChange={e => setCustomRoleInput(e.target.value)}
                  autoFocus
                  className="w-full px-3.5 py-2.5 rounded-xl mat-surface text-xs font-body text-[#E3E1E9] placeholder-slate-500 focus:outline-none focus:border-purple-400/60"
                />
              </div>
            )}

            {/* Action buttons */}
            <div className="flex gap-2.5 pt-2 border-t border-[#292A2F] font-technical">
              <button
                type="button"
                onClick={() => setShowRoleModal(false)}
                className="flex-1 py-2.5 rounded-xl bg-[#1E1F25] hover:bg-white/10 text-xs font-medium text-slate-300 transition-colors cursor-pointer"
              >
                <span className="w-4 h-4 flex items-center justify-center">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#99907C" strokeWidth="2.5" strokeLinecap="round">
                    <line x1="18" y1="6" x2="6" y2="18"/>
                    <line x1="6" y1="6" x2="18" y2="18"/>
                  </svg>
                </span>
              </button>
              <button
                type="button"
                disabled={!selectedRole || (selectedRole === 'Other' && !customRoleInput.trim())}
                onClick={() => {
                  setRole(
                    selectedRole,
                    selectedRole === 'Other' ? customRoleInput.trim() : undefined
                  );
                  setShowRoleModal(false);
                }}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-xs font-bold text-[#E3E1E9] shadow-md active:scale-95 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Save Role
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Restart System Warning Modal */}
      <RestartSystemModal
        isOpen={showRestartModal}
        onClose={() => setShowRestartModal(false)}
      />
    </div>
  );
};
