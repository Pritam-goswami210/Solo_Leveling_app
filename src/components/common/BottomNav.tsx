import React from 'react';
import { useSystem } from '../../context/SystemContext';
import { playSound } from '../../utils/sound';
import { Home, Swords, Radar, Calendar, Package, User, Store } from 'lucide-react';

export const BottomNav: React.FC = () => {
  const { activeScreen, setActiveScreen } = useSystem();

  const navItems = [
    { id: 'home', label: 'Gate', icon: Home },
    { id: 'quests', label: 'Quests', icon: Swords },
    { id: 'stats', label: 'Stats', icon: Radar },
    { id: 'calendar', label: 'Cycle', icon: Calendar },
    { id: 'inventory', label: 'Vault', icon: Package },
    { id: 'shop', label: 'Market', icon: Store },
    { id: 'profile', label: 'Hunter', icon: User },
  ];

  const handleNavClick = (screenId: string) => {
    playSound.tap();
    setActiveScreen(screenId);
  };

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 max-w-md mx-auto mat-glass border-t border-[#292A2F] shadow-[0_-1px_12px_rgba(0,0,0,0.4)] pb-[env(safe-area-inset-bottom,0px)]">
      <div className="flex justify-around items-center h-16 px-1">
        {navItems.map(item => {
          const Icon = item.icon;
          const isActive =
            activeScreen === item.id ||
            (item.id === 'home' && ['cover', 'dungeons', 'skills'].includes(activeScreen)) ||
            (item.id === 'quests' &&
              ['tasks', 'habits', 'goals', 'workout', 'study', 'progression'].includes(activeScreen)) ||
            (item.id === 'stats' && ['analytics'].includes(activeScreen));

          return (
            <button
              key={item.id}
              onClick={() => handleNavClick(item.id)}
              className={`flex flex-col items-center justify-center gap-1 min-w-[52px] min-h-[44px] transition-colors duration-150 cursor-pointer ${
                isActive ? 'text-[#F2CA50]' : 'text-[#99907C] hover:text-on-surface'
              }`}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon className="w-5 h-5" strokeWidth={isActive ? 2.25 : 1.75} />
              <span
                className={`sys-tag tracking-[0.08em] ${
                  isActive ? 'font-bold text-[#F2CA50]' : 'font-medium text-[#99907C]'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};