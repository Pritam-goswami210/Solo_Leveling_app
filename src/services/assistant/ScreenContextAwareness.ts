export interface ScreenRecommendation {
  screen: string;
  badge: string;
  headline: string;
  recommendations: string[];
  suggestedPrompt: string;
  contextSummary: string;
}

export function getScreenContextAnalysis(context: any): ScreenRecommendation {
  const screen = context?.activeScreen || context?.currentScreen || 'home';
  const selectedItem = context?.selectedItem;
  const user = context?.user || {};
  const tasks = Array.isArray(context?.tasks) ? context.tasks : [];
  const workout = context?.workout || {};
  const study = context?.study || {};
  const habits = Array.isArray(context?.habits) ? context.habits : [];
  const inventory = Array.isArray(context?.inventory) ? context.inventory : [];
  const achievements = Array.isArray(context?.achievements) ? context.achievements : [];

  switch (screen) {
    case 'workout': {
      const exercises = workout.exercises || [];
      const completedCount = exercises.filter((e: any) => e.completed).length;
      const totalCount = exercises.length;
      const remaining = exercises.filter((e: any) => !e.completed);

      const recs: string[] = [];
      if (remaining.length > 0) {
        recs.push(`Next recommended exercise: ${remaining[0].name} (${remaining[0].sets || 3} sets)`);
        recs.push(`You have ${remaining.length} exercises left to complete today's ${workout.sessionTitle || 'Workout'} protocol.`);
      } else {
        recs.push("Today's workout protocol is fully completed! Great job on physical conditioning.");
        recs.push("Optionally add Explosive Push-ups, Core Planks, or log a custom strength session.");
      }

      return {
        screen: 'workout',
        badge: 'PHYSICAL CONDITIONING MODULE',
        headline: `Workout Context: ${completedCount}/${totalCount} Exercises Done`,
        recommendations: recs,
        suggestedPrompt: remaining.length > 0 ? `Mark ${remaining[0].name} complete` : 'Log a 30m custom strength workout',
        contextSummary: `User is in Workout Screen. Session: "${workout.sessionTitle || 'Workout'}". Completed ${completedCount}/${totalCount} exercises.`,
      };
    }

    case 'study': {
      const minsCompleted = study.minutesCompleted || 0;
      const minsGoal = study.minutesGoal || 60;
      const subject = study.subject || 'Deep Learning & Focus';

      return {
        screen: 'study',
        badge: 'NEURAL FOCUS CHAMBER',
        headline: `Focus Context: ${minsCompleted}/${minsGoal} Goal Minutes Logged`,
        recommendations: [
          `Current topic: "${subject}".`,
          `Recommend starting a 25-minute Pomodoro sprint to boost Focus & Intelligence stats.`,
          `Remaining to hit daily study goal: ${Math.max(0, minsGoal - minsCompleted)} minutes.`,
        ],
        suggestedPrompt: 'Start a 25 minute focus session',
        contextSummary: `User is in Study Screen. Subject: "${subject}". Goal: ${minsGoal}m, Completed: ${minsCompleted}m.`,
      };
    }

    case 'tasks':
    case 'quests': {
      const pendingTasks = tasks.filter((t: any) => !t.completed);
      const highPriority = pendingTasks.filter((t: any) => t.priority === 'High' || t.priority === 'Elite');

      if (selectedItem && selectedItem.type === 'task') {
        return {
          screen: 'tasks',
          badge: 'SELECTED TASK DIRECTIVE',
          headline: `Selected Task: "${selectedItem.title}"`,
          recommendations: [
            `Say "Complete this" to mark "${selectedItem.title}" complete.`,
            `Say "Move this to tomorrow" to reschedule it.`,
          ],
          suggestedPrompt: 'Complete this',
          contextSummary: `User selected task "${selectedItem.title}" (ID: ${selectedItem.id}).`,
        };
      }

      return {
        screen: 'tasks',
        badge: 'QUEST LOG & TASK MATRIX',
        headline: `Task Context: ${pendingTasks.length} Pending Quests`,
        recommendations: [
          highPriority.length > 0
            ? `Top Priority Quest: "${highPriority[0].title}" (+${highPriority[0].exp || 40} EXP)`
            : `You have ${pendingTasks.length} pending items in your active queue.`,
          `Complete high-value quests to earn EXP and level up your discipline.`,
        ],
        suggestedPrompt: pendingTasks.length > 0 ? `Mark ${pendingTasks[0].title} complete` : 'Create a new study quest',
        contextSummary: `User is in Tasks/Quests Screen. Total pending tasks: ${pendingTasks.length}. High priority count: ${highPriority.length}.`,
      };
    }

    case 'calendar': {
      const todayStr = new Date().toISOString().split('T')[0];
      const calTasks = Array.isArray(context?.calendarTasks) ? context.calendarTasks : [];
      const todayEvents = calTasks.filter((c: any) => c.date === todayStr);

      if (selectedItem && (selectedItem.type === 'calendar' || selectedItem.type === 'task')) {
        return {
          screen: 'calendar',
          badge: 'SELECTED CALENDAR EVENT',
          headline: `Selected Event: "${selectedItem.title}"`,
          recommendations: [
            `Say "Move this to tomorrow" to reschedule this event.`,
            `Say "Complete this" to conquer this commitment.`,
          ],
          suggestedPrompt: 'Move this to tomorrow',
          contextSummary: `User selected calendar event "${selectedItem.title}" (ID: ${selectedItem.id}).`,
        };
      }

      return {
        screen: 'calendar',
        badge: 'CHRONO SCHEDULE & CALENDAR',
        headline: `Calendar Context: ${todayEvents.length} Scheduled Commitments Today`,
        recommendations: [
          todayEvents.length > 0
            ? `Next scheduled item: "${todayEvents[0].title}" at ${todayEvents[0].time || '10:00'}.`
            : `No schedule conflicts detected for today.`,
          `Suggest scheduling tomorrow's workout or study sessions in advance.`,
        ],
        suggestedPrompt: 'Schedule workout for 7 PM tomorrow',
        contextSummary: `User is in Calendar Screen. Today's commitments: ${todayEvents.length}.`,
      };
    }

    case 'stats': {
      const attrs = user.attributes || { strength: 10, agility: 10, vitality: 10, discipline: 10, intelligence: 10, focus: 10 };
      const lowestStat = Object.entries(attrs).sort((a: any, b: any) => a[1] - b[1])[0];

      if (selectedItem && selectedItem.type === 'stat') {
        return {
          screen: 'stats',
          badge: `ATTRIBUTE: ${selectedItem.title.toUpperCase()}`,
          headline: `Selected Attribute: ${selectedItem.title} (${selectedItem.data?.value || 10} PTS)`,
          recommendations: [
            `Ask "Why did my ${selectedItem.title} increase?" to see recent log sources.`,
            `Ask how to train and increase this attribute.`,
          ],
          suggestedPrompt: `Why did my ${selectedItem.title} increase?`,
          contextSummary: `User is inspecting ${selectedItem.title} stat (${selectedItem.data?.value || 10} pts).`,
        };
      }

      return {
        screen: 'stats',
        badge: 'RPG STAT & ATTRIBUTE HUD',
        headline: `Attribute Context: Lowest Stat is ${lowestStat[0].toUpperCase()} (${lowestStat[1]} PTS)`,
        recommendations: [
          `Your ${lowestStat[0].toUpperCase()} attribute is currently your lowest stat (${lowestStat[1]} pts).`,
          `Complete ${lowestStat[0] === 'strength' ? 'workout exercises' : lowestStat[0] === 'intelligence' ? 'study sessions' : 'discipline quests'} to balance your stat matrix.`,
        ],
        suggestedPrompt: `Why did my Intelligence increase?`,
        contextSummary: `User is in Stats Screen. Lowest stat is ${lowestStat[0]} (${lowestStat[1]}).`,
      };
    }

    case 'progression':
    case 'profile': {
      const level = user.level || 1;
      const curExp = user.currentExp || 0;
      const maxExp = user.maxExp || 100;
      const unlockedCount = achievements.filter((a: any) => a.unlocked).length;

      return {
        screen: 'progression',
        badge: 'LEVEL & RANK VAULT',
        headline: `Hunter Rank: ${user.title || 'Awakened'} (LV.${level})`,
        recommendations: [
          `Total XP Earned: ${user.totalExp || 0} XP.`,
          `Ask "Explain my current rank." to view rank tier promotion requirements.`,
        ],
        suggestedPrompt: 'Explain my current rank.',
        contextSummary: `User is in Profile/Progression Screen. Level ${level}, Title: ${user.title || 'Awakened'}. Total EXP: ${user.totalExp || 0}.`,
      };
    }

    case 'habits': {
      const pendingHabits = habits.filter((h: any) => !h.completedToday);

      return {
        screen: 'habits',
        badge: 'DAILY HABIT MATRIX',
        headline: `Habit Context: ${pendingHabits.length} Habits Pending Today`,
        recommendations: [
          pendingHabits.length > 0
            ? `Next habit to complete: "${pendingHabits[0].title}" (+${pendingHabits[0].expReward || 15} EXP)`
            : `All daily habits completed today! Streak intact.`,
        ],
        suggestedPrompt: pendingHabits.length > 0 ? `Mark ${pendingHabits[0].title} complete` : "What's my current streak?",
        contextSummary: `User is in Habits Screen. Pending habits: ${pendingHabits.length}.`,
      };
    }

    case 'inventory': {
      if (selectedItem && selectedItem.type === 'inventory') {
        return {
          screen: 'inventory',
          badge: 'SELECTED ITEM DETAILS',
          headline: `Selected Item: "${selectedItem.title}"`,
          recommendations: [
            `Ask "What does this item do?" to inspect its effect and buff details.`,
            `Use consumable items before major quests or workouts for multipliers.`,
          ],
          suggestedPrompt: 'What does this item do?',
          contextSummary: `User is inspecting inventory item "${selectedItem.title}".`,
        };
      }

      return {
        screen: 'inventory',
        badge: 'EQUIPMENT & CONSUMABLE VAULT',
        headline: `Inventory Context: ${inventory.length} Items Available`,
        recommendations: [
          `Tap any item card to select and inspect its properties.`,
          `Ask "What does this item do?" for detailed effects.`,
        ],
        suggestedPrompt: 'What does this item do?',
        contextSummary: `User is in Inventory Screen. Total items: ${inventory.length}.`,
      };
    }

    case 'routine_generator': {
      return {
        screen: 'routine_generator',
        badge: 'AI ROUTINE ARCHITECT',
        headline: `Routine Context: Tailoring Daily Schedule Proposal`,
        recommendations: [
          `Customizing daily routine based on your role (${user.role || 'Awakened Hunter'}).`,
          `Suggest balancing wake time, fixed commitments, deep work, and workouts.`,
        ],
        suggestedPrompt: 'Generate a routine proposal for my role',
        contextSummary: `User is in Routine Generator Screen. Role: ${user.role || 'Unspecified'}.`,
      };
    }

    default: {
      const pendingCount = tasks.filter((t: any) => !t.completed).length;
      return {
        screen: 'home',
        badge: 'SYSTEM OVERVIEW HUD',
        headline: `System Overview: Level ${user.level || 1} Hunter`,
        recommendations: [
          `You have ${pendingCount} active quests waiting in your queue.`,
          `Ask "What should I do next?" to get the optimal next action recommendation.`,
        ],
        suggestedPrompt: 'What should I do next?',
        contextSummary: `User is on Home Overview Screen. Level: ${user.level || 1}. Pending tasks: ${pendingCount}.`,
      };
    }
  }
}
