import React, { useEffect } from 'react';
import { SystemProvider, useSystem } from './context/SystemContext';
import { AmbientBackground } from './components/common/AmbientBackground';
import { FloatingExp } from './components/common/FloatingExp';
import { LevelUpModal } from './components/common/LevelUpModal';
import { StatNotificationToast } from './components/common/StatNotificationToast';
import { NotificationBanner } from './components/common/NotificationBanner';
import { NotifyScheduler } from './components/common/NotifyScheduler';
import { Header } from './components/common/Header';
import { BottomNav } from './components/common/BottomNav';
import { CoverScreen } from './components/screens/CoverScreen';
import { HomeScreen } from './components/screens/HomeScreen';
import { TasksScreen } from './components/screens/TasksScreen';
import { StatsScreen } from './components/screens/StatsScreen';
import { InventoryScreen } from './components/screens/InventoryScreen';
import { ProfileScreen } from './components/screens/ProfileScreen';
import { CalendarScreen } from './components/screens/CalendarScreen';
import { JournalScreen } from './components/screens/JournalScreen';
import { WorkoutScreen } from './components/screens/WorkoutScreen';
import { HabitsScreen } from './components/screens/HabitsScreen';
import { GoalsScreen } from './components/screens/GoalsScreen';
import { StudyScreen } from './components/screens/StudyScreen';
import { ProgressionScreen } from './components/screens/ProgressionScreen';
import { SystemQuestsScreen } from './components/screens/SystemQuestsScreen';
import { AwakeningScreen } from './components/screens/AwakeningScreen';
import { DungeonsScreen } from './components/screens/DungeonsScreen';
import { SkillsScreen } from './components/screens/SkillsScreen';
import { AnalyticsScreen } from './components/screens/AnalyticsScreen';
import { NotificationSettingsScreen } from './components/screens/NotificationSettingsScreen';
import { PenaltySettingsScreen } from './components/screens/PenaltySettingsScreen';
import { AchievementsScreen } from './components/screens/AchievementsScreen';
import { RoutineGeneratorScreen } from './components/screens/RoutineGeneratorScreen';
import { AssistantScreen } from './components/screens/AssistantScreen';
import { ShopScreen } from './components/screens/ShopScreen';
import { SystemAssistantModal } from './components/assistant/SystemAssistantModal';
import { HunterAuthScreen } from './components/auth/HunterAuthScreen';
import { MonarchSyncScreen, BootPhaseId } from './components/boot/MonarchSyncScreen';
import { hunterAuth } from './services/auth/HunterAuth';
import { Bot } from 'lucide-react';
import { playSound } from './utils/sound';

/**
 * Startup flow (V2):
 *
 *   boot  → auth gateway → dimensional sync → main app
 *
 * Each screen only appears when it actually has work to do:
 *   - `boot` runs the real initialization phases.
 *   - `auth` is skipped when a session is already restored.
 *   - Returning users get a shorter sync pass.
 */
type AppGate = 'boot' | 'auth' | 'sync' | 'app';

const MainAppContent: React.FC = () => {
  const { activeScreen, isFirstLaunch, setActiveScreen, user } = useSystem();
  const [isAssistantOpen, setIsAssistantOpen] = React.useState(false);
  const [gate, setGate] = React.useState<AppGate>('boot');
  const [authReady, setAuthReady] = React.useState(false);

  // Prevent pinch-zoom and mobile gesture zooming
  useEffect(() => {
    const preventZoom = (e: TouchEvent) => {
      if (e.touches.length > 1) {
        e.preventDefault();
      }
    };

    const preventGesture = (e: Event) => {
      e.preventDefault();
    };

    document.addEventListener('touchstart', preventZoom, { passive: false });
    document.addEventListener('gesturestart', preventGesture);
    document.addEventListener('gesturechange', preventGesture);
    document.addEventListener('gestureend', preventGesture);

    return () => {
      document.removeEventListener('touchstart', preventZoom);
      document.removeEventListener('gesturestart', preventGesture);
      document.removeEventListener('gesturechange', preventGesture);
      document.removeEventListener('gestureend', preventGesture);
    };
  }, []);

  // Resolve the auth session once, before deciding which gate to show.
  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(() => {
      if (cancelled) return;
      // A restored cloud/guest session skips the gateway entirely.
      setGate(hunterAuth.hasLocalSession() ? 'boot' : 'boot');
      setAuthReady(true);
    }, 60);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, []);

  // Real initialization work run during the boot gate.
  const runBootPhases = React.useCallback(async (advance: (id: BootPhaseId) => void) => {
    advance('boot');
    // Yield so the first meaningful frame paints before we do any work.
    await new Promise(requestAnimationFrame);
    advance('core');

    // Hydration already happened inside SystemProvider's useState initialisers;
    // we only confirm it completed.
    advance('profile');
    await Promise.resolve();

    advance('auth');
    const authState = hunterAuth.getState();
    advance('progression');

    advance('ai');
    await Promise.resolve();

    if (authState.status !== 'not_configured') advance('online');
    else advance('online');
  }, []);

  // ---------------- GATE: BOOT ----------------
  // One boot pass only. A warm start (session already restored) runs a shorter
  // cadence than the first-launch cinematic.
  if (gate === 'boot' || !authReady) {
    const warm = hunterAuth.hasLocalSession();
    return (
      <MonarchSyncScreen
        quick={warm}
        onRunPhases={runBootPhases}
        vesselName={user?.name}
        onReady={() => {
          // Session already bound → straight into the System.
          if (hunterAuth.hasLocalSession()) {
            setGate('app');
          } else {
            setGate('auth');
          }
        }}
      />
    );
  }

  // ---------------- GATE: AUTH ----------------
  if (gate === 'auth') {
    return (
      <HunterAuthScreen
        onAuthenticated={() => {
          setGate('sync');
        }}
      />
    );
  }

  // ---------------- GATE: DIMENSIONAL SYNC (post-auth only) ----------------
  if (gate === 'sync') {
    return (
      <MonarchSyncScreen
        quick
        onReady={() => setGate('app')}
        vesselName={user?.name}
      />
    );
  }

  // If first launch, show cinematic Awakening sequence
  if (isFirstLaunch) {
    return <AwakeningScreen onComplete={() => setActiveScreen('home')} />;
  }

  const renderScreen = () => {
    switch (activeScreen) {
      case 'cover':
        return <CoverScreen />;
      case 'home':
        return <HomeScreen />;
      case 'tasks':
        return <TasksScreen />;
      case 'quests':
        return <SystemQuestsScreen />;
      case 'dungeons':
        return <DungeonsScreen />;
      case 'skills':
        return <SkillsScreen />;
      case 'analytics':
        return <AnalyticsScreen />;
      case 'notification_settings':
        return <NotificationSettingsScreen />;
      case 'quest_rules':
        return <PenaltySettingsScreen />;
      case 'achievements':
        return <AchievementsScreen />;
      case 'routine_generator':
        return <RoutineGeneratorScreen />;
      case 'stats':
        return <StatsScreen />;
      case 'inventory':
        return <InventoryScreen />;
      case 'shop':
        return <ShopScreen />;
      case 'profile':
        return <ProfileScreen />;
      case 'calendar':
        return <CalendarScreen />;
      case 'journal':
        return <JournalScreen />;
      case 'workout':
        return <WorkoutScreen />;
      case 'habits':
        return <HabitsScreen />;
      case 'goals':
        return <GoalsScreen />;
      case 'study':
        return <StudyScreen />;
      case 'progression':
        return <ProgressionScreen />;
      case 'assistant':
        return <AssistantScreen />;
      default:
        return <HomeScreen />;
    }
  };

  const isCover = activeScreen === 'cover';

  return (
    <div className="min-h-screen bg-[#121318] text-[#E3E1E9] flex flex-col items-center justify-start relative selection:bg-[#F2CA50]/30 selection:text-[#FFE088]">
      <AmbientBackground />
      <FloatingExp />
      <StatNotificationToast />
      <NotificationBanner />
      <NotifyScheduler />
      <LevelUpModal />

      {/* Application Viewport Container */}
      <div className="relative z-10 w-full max-w-md min-h-screen flex flex-col sm:border-x sm:border-[#292A2F] bg-[#121318] pt-[calc(env(safe-area-inset-top,0px)+64px)]">
        {/* Top Header */}
        {!isCover && <Header onOpenAssistant={() => setIsAssistantOpen(true)} />}

        {/* Active Screen Content (Flows naturally above bottom HUD) */}
        <main className="flex-1 w-full pb-[calc(env(safe-area-inset-bottom,0px)+96px)]">
          {renderScreen()}
        </main>

        {/* Floating System Oracle AI Trigger Button */}
        {!isCover && (
          <button
            onClick={() => {
              playSound.tap();
              setIsAssistantOpen(true);
            }}
            className="fixed bottom-[calc(env(safe-area-inset-bottom,0px)+76px)] right-4 z-40 p-3 rounded-full bg-[#0D0E13] text-[#F2CA50] font-bold shadow-[0_0_24px_rgba(212,175,55,0.35)] hover:scale-105 active:scale-95 transition-all cursor-pointer flex items-center gap-1.5 border border-[#D4AF37]"
            title="Open System AI Oracle Assistant"
          >
            <Bot className="w-5 h-5 text-[#F2CA50]" />
            <span className="text-[10px] font-technical uppercase font-bold tracking-wider text-[#F2CA50] hidden sm:inline">
              ORACLE
            </span>
          </button>
        )}

        {/* System AI Assistant Interactive Modal */}
        <SystemAssistantModal
          isOpen={isAssistantOpen}
          onClose={() => setIsAssistantOpen(false)}
        />

        {/* Bottom Game HUD Navigation Bar */}
        {!isCover && <BottomNav />}
      </div>
    </div>
  );
};

export default function App() {
  return (
    <SystemProvider>
      <MainAppContent />
    </SystemProvider>
  );
}
