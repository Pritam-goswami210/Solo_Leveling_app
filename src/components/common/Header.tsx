import React, { useState, useRef } from 'react';
import { useSystem } from '../../context/SystemContext';
import { Settings, Volume2, VolumeX, Sparkles, UserCheck, RotateCcw, UserPlus, Swords, Download, Upload, Bot } from 'lucide-react';
import { getAvatarImage } from '../../utils/avatar';
import { exportFullBackupJSON, importFullBackupJSON } from '../../logic/persistence';
import { RestartSystemModal } from './RestartSystemModal';

interface HeaderProps {
  onOpenSettings?: () => void;
  onOpenAssistant?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenSettings, onOpenAssistant }) => {
  const { user, soundEnabled, toggleSound, setActiveScreen, relaunchAwakening, progressionMetrics } = useSystem();
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showRestartModal, setShowRestartModal] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExportBackup = () => {
    const jsonStr = exportFullBackupJSON();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `the_system_backup_${user.name.toLowerCase()}_lv${user.level}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusNotice('Backup downloaded successfully');
    setTimeout(() => setStatusNotice(null), 3000);
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = event => {
      const content = event.target?.result as string;
      if (content && importFullBackupJSON(content)) {
        setStatusNotice('Backup restored! Reloading...');
        setTimeout(() => {
          window.location.reload();
        }, 1000);
      } else {
        setStatusNotice('Invalid backup file format');
        setTimeout(() => setStatusNotice(null), 3000);
      }
    };
    reader.readAsText(file);
  };

  const handleReAwaken = () => {
    setShowSettingsModal(false);
    relaunchAwakening();
  };

  const handleOpenRestart = () => {
    setShowSettingsModal(false);
    setShowRestartModal(true);
  };

  const currentAvatarSrc = getAvatarImage(user.activeAvatarStageId);
  const rankLetter = progressionMetrics?.rank?.rankLetter ?? 'E';

  return (
    <>
      {/* Fixed glass System HUD header — Bodoni headline, mono rank badge */}
      <header className="fixed top-0 left-0 right-0 z-40 w-full max-w-md mx-auto mat-glass border-b border-[#292A2F] transition-colors">
        <div className="h-16 px-4 flex items-center justify-between">
          {/* Left: Avatar & Hunter Designation */}
          <button
            onClick={() => setActiveScreen('profile')}
            className="flex items-center gap-2 text-left group cursor-pointer min-w-0"
          >
            <div className="w-8 h-8 flex items-center justify-center shrink-0">
              <img
                src={currentAvatarSrc}
                alt={user.name}
                className="w-8 h-8 rounded-full object-cover object-top hex-clip ring-1 ring-[#D4AF37]/50 group-hover:ring-[#F2CA50] transition-all"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="sys-tag sys-tag-primary">THE SYSTEM</span>
              <h1 className="font-display text-[14px] leading-tight tracking-[0.06em] text-on-surface truncate max-w-[96px] group-hover:text-[#F2CA50] transition-colors">
                {user.name}
              </h1>
            </div>
          </button>

          {/* Right: Rank seal + actions */}
          <div className="flex items-center gap-1 shrink-0">
            <span className="sys-tag secondary text-[#E3C46B] bg-[#292A2F] px-1 py-0.5 rounded shadow-[0_0_12px_rgba(212,175,55,0.25)]">
              [{rankLetter}-RANK]
            </span>

            {onOpenAssistant && (
              <button
                onClick={onOpenAssistant}
                className="w-9 h-9 rounded-full bg-[#34343A] flex items-center justify-center text-[#F2CA50] hover:bg-[#4D4635] transition-all cursor-pointer"
                title="System AI Oracle Assistant"
                aria-label="System AI Oracle Assistant"
              >
                <Bot className="w-[18px] h-[18px]" />
              </button>
            )}

            <button
              onClick={() => setActiveScreen('progression')}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-outline hover:text-on-surface hover:bg-white/[0.05] transition-colors cursor-pointer"
              title="Character Evolution"
              aria-label="Character Evolution"
            >
              <UserCheck className="w-4 h-4 text-[#D4AF37]/80" />
            </button>

            <button
              onClick={toggleSound}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-outline hover:text-on-surface hover:bg-white/[0.05] transition-colors cursor-pointer"
              title={soundEnabled ? 'Mute Audio' : 'Enable Audio'}
              aria-label="Toggle Sound"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-[#D4AF37]/80" />
              ) : (
                <VolumeX className="w-4 h-4 text-[#4D4635]" />
              )}
            </button>

            <button
              onClick={() => (onOpenSettings ? onOpenSettings() : setShowSettingsModal(true))}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-outline hover:text-on-surface hover:bg-white/[0.05] transition-colors cursor-pointer"
              title="System Configuration Settings"
              aria-label="System Configuration Settings"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Status notice banner */}
        {statusNotice && (
          <div className="bg-[#F2CA50]/10 border-t border-[#4D4635] px-4 py-1.5 text-center text-xs font-technical text-[#F2CA50] animate-sys-fade">
            {statusNotice}
          </div>
        )}
      </header>

      {/* Hidden File Input for Data Import */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json"
        className="hidden"
        onChange={handleImportBackup}
      />

      {/* Settings Modal Dialog */}
      {showSettingsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0D0E13]/85 backdrop-blur-md animate-sys-fade">
          <div className="relative w-full max-w-sm rounded-2xl mat-overlay p-6 border border-[#4D4635] space-y-4 shadow-2xl scanlines">
            <div className="flex items-center justify-between border-b border-[#292A2F] pb-3">
              <h3 className="text-sm font-display font-bold text-on-surface uppercase tracking-wider flex items-center gap-2">
                <Settings className="w-4 h-4 text-[#F2CA50]" />
                <span>System Configuration</span>
              </h3>
              <button
                onClick={() => setShowSettingsModal(false)}
                className="text-outline hover:text-on-surface text-xs font-technical uppercase font-bold cursor-pointer"
              >
                [CLOSE]
              </button>
            </div>

            <div className="space-y-3 font-technical text-xs">
              {/* Backup Data Options */}
              <div className="p-3 rounded-xl bg-[#0D0E13] border border-[#292A2F] space-y-2">
                <div className="text-[10px] text-[#F2CA50] uppercase font-bold tracking-wider">
                  Data Persistence & Backups
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    onClick={handleExportBackup}
                    className="py-2 px-2.5 rounded-lg border border-[#4D4635] bg-[#1E1F25] hover:bg-[#292A2F] text-[#E3E1E9] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-[#F2CA50]" />
                    <span>Backup Data</span>
                  </button>

                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="py-2 px-2.5 rounded-lg border border-[#4D4635] bg-[#1E1F25] hover:bg-[#292A2F] text-[#E3E1E9] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#E3C46B]" />
                    <span>Restore Data</span>
                  </button>
                </div>
              </div>

              {/* Re-Awaken Option */}
              <div className="p-3 rounded-xl bg-[#0D0E13] border border-[#292A2F] flex items-center justify-between">
                <div>
                  <div className="font-semibold text-on-surface">Re-Awaken Hunter</div>
                  <div className="text-[11px] text-outline">Re-enter awakening sequence</div>
                </div>
                <button
                  onClick={handleReAwaken}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#1E1F25] hover:bg-[#292A2F] text-[#8B5CF6] border border-[#8B5CF6]/30 flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <UserPlus className="w-3 h-3" />
                  <span>Awaken</span>
                </button>
              </div>

              {/* Explicit Restart System Option */}
              <div className="pt-2">
                <button
                  onClick={handleOpenRestart}
                  className="w-full py-2.5 px-3 rounded-xl border border-[#93000A] bg-[#93000A]/10 text-[#FFB4AB] hover:bg-[#93000A]/20 text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer font-technical uppercase tracking-wider"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>[ RESTART SYSTEM ]</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Dedicated Restart System Warning Modal */}
      <RestartSystemModal
        isOpen={showRestartModal}
        onClose={() => setShowRestartModal(false)}
      />
    </>
  );
};
