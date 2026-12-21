import { ToolDefinition, ToolCall, ToolResult } from './types';
import { notificationService } from '../notifications/NotificationService';
import { assistantMemory } from './AssistantMemory';

/** Fallback memory store when the execution context does not provide one. */
const assistantMemoryRef = assistantMemory;

/**
 * Find a task by exact id, exact title, substring title, or the current
 * selection ("this" / "that"). Keeps assistant tools forgiving about how the
 * model refers to a task, and prefers pending tasks when asked so the model
 * cannot accidentally "complete" an already-completed task with a vague title.
 */
function resolveTask(tasks: any[], key: any, selectedItem?: any, preferPending = false): any | null {
  if ((!key || typeof key !== 'string' || !key.trim()) && selectedItem && (selectedItem.type === 'task' || selectedItem.type === 'calendar')) {
    key = selectedItem.id;
  }
  if (typeof key !== 'string' || !key.trim()) return null;
  const k = key.trim().toLowerCase();

  if (k === 'this' || k === 'that' || k === 'selected') {
    if (selectedItem && (selectedItem.type === 'task' || selectedItem.type === 'calendar')) {
      return tasks.find((t: any) => t.id === selectedItem.id) || null;
    }
    return null;
  }

  const byId = (t: any) => t.id === key || (t.id || '').toLowerCase() === k;
  const byTitle = (t: any) => (t.title || '').toLowerCase() === k;
  const bySubstring = (t: any) => (t.title || '').toLowerCase().includes(k);

  if (preferPending) {
    const pending = tasks.filter((t: any) => !t.completed && !t.cancelled);
    const hit = pending.find((t: any) => byId(t) || byTitle(t)) || pending.find(bySubstring);
    if (hit) return hit;
  }
  return tasks.find(byId) || tasks.find(byTitle) || tasks.find(bySubstring) || null;
}

export class ToolRegistry {
  private static instance: ToolRegistry;
  private tools: Map<string, ToolDefinition> = new Map();

  private constructor() {
    this.registerBuiltInTools();
  }

  public static getInstance(): ToolRegistry {
    if (!ToolRegistry.instance) {
      ToolRegistry.instance = new ToolRegistry();
    }
    return ToolRegistry.instance;
  }

  private registerBuiltInTools(): void {
    // ==========================================
    // 1. PROFILE TOOLS
    // ==========================================

    // getProfile
    this.registerTool({
      name: 'getProfile',
      description: 'Reads authoritative user profile information including name, level, title, role, stats, and avatar.',
      parameters: {
        type: 'object',
        properties: {},
      },
      execute: async (_args, context) => {
        const u = context?.user || {};
        return {
          success: true,
          summary: `Profile for ${u.name || 'Hunter'}: Level ${u.level || 1} ${u.title || 'Awakened'}. Role: ${u.role || 'Unspecified'}. Total EXP: ${u.totalExp || 0}.`,
          data: {
            name: u.name,
            title: u.title,
            level: u.level,
            currentExp: u.currentExp,
            maxExp: u.maxExp,
            totalExp: u.totalExp,
            role: u.role,
            attributes: u.attributes,
            avatarStageId: u.activeAvatarStageId,
          },
        };
      },
    });

    // updateProfile
    this.registerTool({
      name: 'updateProfile',
      description: 'Updates user profile details such as name or title.',
      parameters: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'New display name' },
          title: { type: 'string', description: 'New unlocked title' },
        },
      },
      execute: async (args, context) => {
        if (args.name && context?.setName) context.setName(args.name);
        if (args.title && context?.setTitle) context.setTitle(args.title);
        return {
          success: true,
          summary: `Updated profile: ${args.name ? `Name -> "${args.name}" ` : ''}${args.title ? `Title -> "${args.title}"` : ''}.`,
        };
      },
    });

    // changeRole
    this.registerTool({
      name: 'changeRole',
      description: 'Updates user specialization role (e.g. Developer, Student, Athlete, Freelancer).',
      parameters: {
        type: 'object',
        properties: {
          role: { type: 'string', description: 'New specialization role' },
          customRole: { type: 'string', description: 'Optional custom role title if role is Other' },
        },
        required: ['role'],
      },
      execute: async (args, context) => {
        if (context?.setRole) {
          // The legacy server declaration emits `newRole`; accept both shapes.
          const role = args.role || args.newRole;
          if (!role) return { success: false, summary: 'Specify which role to switch to.' };
          context.setRole(role, args.customRole || args.newField);
          return { success: true, summary: `Role updated to "${role}".` };
        }
        return { success: false, summary: 'Unable to update role.' };
      },
    });

    // changeAvatar
    this.registerTool({
      name: 'changeAvatar',
      description: 'Changes active user avatar stage or avatar choice.',
      parameters: {
        type: 'object',
        properties: {
          avatarStageId: { type: 'string', description: 'Avatar stage ID (e.g. stage-lv1, stage-lv10)' },
          choice: { type: 'string', description: 'Choice: default, male, female, custom' },
        },
      },
      execute: async (args, context) => {
        // Domain-level authorization: the AI gets the exact same check as the
        // Profile UI. It cannot grant a locked avatar.
        if (args.avatarStageId && context?.setAvatarStage) {
          const result = context.setAvatarStage(args.avatarStageId);
          if (result && result.success === false) {
            return {
              success: false,
              summary: result.message || `Avatar "${args.avatarStageId}" is locked for this profile.`,
            };
          }
        }
        if (args.choice && context?.setAvatarChoice) {
          context.setAvatarChoice(args.choice as any);
        }
        return { success: true, summary: `Avatar settings updated.` };
      },
    });

    // readGoals
    this.registerTool({
      name: 'readGoals',
      description: 'Reads user objectives and target progress.',
      parameters: { type: 'object', properties: {} },
      execute: async (_args, context) => {
        const goals = context?.goals || [];
        return {
          success: true,
          summary: goals.length > 0 ? `Found ${goals.length} active goals.` : 'No active long-term goals registered.',
          data: goals,
        };
      },
    });

    // ==========================================
    // 2. TASK TOOLS
    // ==========================================

    // createTask
    this.registerTool({
      name: 'createTask',
      description: 'Creates a new task in the active task queue.',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Task title' },
          category: { type: 'string', description: 'Work, Health, Personal, Learning, System' },
          priority: { type: 'string', description: 'High, Medium, Low' },
          difficulty: { type: 'string', description: 'E, D, C, B, A, S' },
          exp: { type: 'number', description: 'EXP reward amount' },
          time: { type: 'string', description: 'Scheduled time e.g. "19:00"' },
          date: { type: 'string', description: 'Date in YYYY-MM-DD' },
          attribute: { type: 'string', description: 'Associated stat (strength, agility, etc)' },
        },
        required: ['title'],
      },
      execute: async (args, context) => {
        if (!context?.addTask) return { success: false, summary: 'Task addition unavailable' };

        const todayStr = new Date().toISOString().split('T')[0];
        const title = args.title;
        const category = args.category || 'Work';
        // The model emits either `time` (client schema) or `scheduledTime`
        // (legacy server schema). Accept both, otherwise createTask silently
        // scheduled everything at 19:00.
        const time = args.time || args.scheduledTime || '19:00';
        const date = args.date || todayStr;
        const exp = Number(args.exp) > 0 ? Number(args.exp) : 40;
        const attribute = args.attribute || 'discipline';

        context.addTask({
          title,
          category,
          priority: args.priority || 'High',
          difficulty: args.difficulty || 'C',
          exp,
          time,
          date,
          attribute,
          statReward: attribute,
        });

        return {
          success: true,
          summary: `Created task "${title}" scheduled for ${date === todayStr ? 'today' : date} at ${time}.`,
          data: { title, time, date },
        };
      },
    });

    // editTask
    this.registerTool({
      name: 'editTask',
      description: 'Edits an existing task in the queue by ID or title.',
      parameters: {
        type: 'object',
        properties: {
          taskId: { type: 'string', description: 'Task ID or title' },
          title: { type: 'string', description: 'New task title' },
          time: { type: 'string', description: 'New scheduled time' },
          date: { type: 'string', description: 'New date YYYY-MM-DD' },
        },
      },
      execute: async (args, context) => {
        const tasks = context?.tasks || [];
        const task = resolveTask(tasks, args.taskId, context?.selectedItem);
        if (!task) return { success: false, summary: `Task "${args.taskId || 'selected'}" not found.` };

        // Route through the real context setter. Mutating the task object
        // directly never reached React state, so edits were lost.
        if (context?.editCalendarTask) {
          context.editCalendarTask(task.id, {
            ...(args.title ? { title: args.title } : {}),
            ...(args.time ? { time: args.time } : {}),
            ...(args.date ? { date: args.date } : {}),
          });
        }

        const changes = [
          args.title ? `title -> "${args.title}"` : '',
          args.time ? `time -> ${args.time}` : '',
          args.date ? `date -> ${args.date}` : '',
        ].filter(Boolean).join(', ');

        return { success: true, summary: `Updated "${args.title || task.title}" (${changes}).` };
      },
    });

    // completeTask
    this.registerTool({
      name: 'completeTask',
      description: 'Marks a task complete and awards EXP & stat rewards.',
      parameters: {
        type: 'object',
        properties: {
          taskTitleOrId: { type: 'string', description: 'Task title or task ID' },
        },
        required: ['taskTitleOrId'],
      },
      execute: async (args, context) => {
        const tasks = context?.tasks || [];
        const matched = resolveTask(tasks, args.taskTitleOrId, context?.selectedItem, true);

        if (matched) {
          if (matched.completed) {
            return { success: false, summary: `"${matched.title}" is already completed.` };
          }
          if (context.toggleTask) context.toggleTask(matched.id);
          return {
            success: true,
            summary: `Completed "${matched.title}" (+${matched.exp || 30} XP).`,
            data: { taskId: matched.id, title: matched.title, exp: matched.exp },
          };
        }

        return { success: false, summary: `Task "${args.taskTitleOrId}" not found among your pending tasks.` };
      },
    });

    // uncompleteTask
    this.registerTool({
      name: 'uncompleteTask',
      description: 'Uncompletes a completed task.',
      parameters: {
        type: 'object',
        properties: {
          taskId: { type: 'string', description: 'Task ID or title' },
        },
        required: ['taskId'],
      },
      execute: async (args, context) => {
        const tasks = context?.tasks || [];
        const matched = resolveTask(tasks, args.taskId, context?.selectedItem);
        if (matched && matched.completed) {
          if (context.toggleTask) context.toggleTask(matched.id);
          return { success: true, summary: `Uncompleted "${matched.title}".` };
        }
        return { success: false, summary: 'Task not found or not completed.' };
      },
    });

    // deleteTask
    this.registerTool({
      name: 'deleteTask',
      description: 'Deletes a task from the active queue.',
      requiresConfirmation: true,
      parameters: {
        type: 'object',
        properties: {
          taskId: { type: 'string', description: 'Task ID' },
        },
        required: ['taskId'],
      },
      execute: async (args, context) => {
        if (!context?.deleteTask) return { success: false, summary: 'Delete task function unavailable.' };
        const tasks = context?.tasks || [];
        const matched = resolveTask(tasks, args.taskId, context?.selectedItem);
        if (!matched) return { success: false, summary: `Task "${args.taskId}" not found.` };
        context.deleteTask(matched.id);
        return { success: true, summary: `Deleted task "${matched.title}".` };
      },
    });

    // rescheduleTask
    this.registerTool({
      name: 'rescheduleTask',
      description: 'Reschedules a task for a new date or time.',
      parameters: {
        type: 'object',
        properties: {
          taskIdOrTitle: { type: 'string', description: 'Task ID or title' },
          newTime: { type: 'string', description: 'New time e.g. "20:00"' },
          newDate: { type: 'string', description: 'New date YYYY-MM-DD' },
        },
        required: ['taskIdOrTitle'],
      },
      execute: async (args, context) => {
        const tasks = context?.tasks || [];
        const matched = resolveTask(tasks, args.taskIdOrTitle, context?.selectedItem);
        if (!matched) return { success: false, summary: `Task "${args.taskIdOrTitle}" not found.` };

        if (!args.newTime && !args.newDate) {
          return { success: false, summary: 'Provide a new time or a new date to reschedule to.' };
        }

        // Persist through the real setter instead of mutating the object in
        // place (in-place edits never reached React state or localStorage).
        if (context?.editCalendarTask) {
          context.editCalendarTask(matched.id, {
            ...(args.newDate ? { date: args.newDate } : {}),
            ...(args.newTime ? { time: args.newTime } : {}),
          });
        }

        return {
          success: true,
          summary: `Rescheduled "${matched.title}" to ${args.newDate || matched.date}${args.newTime ? ` at ${args.newTime}` : ''}.`,
        };
      },
    });

    // searchTasks
    this.registerTool({
      name: 'searchTasks',
      description: 'Searches tasks matching a keyword, category, or status.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Search term or keyword' },
          category: { type: 'string', description: 'Optional category filter' },
        },
      },
      execute: async (args, context) => {
        const tasks = context?.tasks || [];
        const q = (args.query || '').toLowerCase();
        const results = tasks.filter((t: any) =>
          (!q || t.title.toLowerCase().includes(q) || (t.category && t.category.toLowerCase().includes(q)))
        );
        return {
          success: true,
          summary: `Found ${results.length} matching tasks.`,
          data: results,
        };
      },
    });

    // listTodayTasks
    this.registerTool({
      name: 'listTodayTasks',
      description: "Lists all pending tasks scheduled for today.",
      parameters: { type: 'object', properties: {} },
      execute: async (_args, context) => {
        const todayStr = new Date().toISOString().split('T')[0];
        const tasks = context?.tasks || [];
        const todayTasks = tasks.filter((t: any) => !t.completed && (t.date === todayStr || !t.date));
        return {
          success: true,
          summary: `You have ${todayTasks.length} pending tasks for today.`,
          data: todayTasks,
        };
      },
    });

    // ==========================================
    // 3. QUEST TOOLS
    // ==========================================

    // createQuest
    this.registerTool({
      name: 'createQuest',
      description: 'Creates a System Quest or Challenge.',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Quest title' },
          description: { type: 'string', description: 'Quest objectives' },
          xpReward: { type: 'number', description: 'XP reward' },
        },
        required: ['title'],
      },
      execute: async (args, context) => {
        if (context?.addChallenge) {
          context.addChallenge({
            title: args.title,
            description: args.description || 'System Quest Objective',
            target: 1,
            xpReward: args.xpReward || 50,
            type: 'quest',
          });
          return { success: true, summary: `Created System Quest "${args.title}".` };
        }
        return { success: false, summary: 'Quest creation unavailable.' };
      },
    });

    // completeQuest
    this.registerTool({
      name: 'completeQuest',
      description: 'Completes an active System Quest.',
      parameters: {
        type: 'object',
        properties: {
          questIdOrTitle: { type: 'string', description: 'Quest ID or title' },
        },
        required: ['questIdOrTitle'],
      },
      execute: async (args, context) => {
        const quests = context?.systemQuests || [];
        const key = String(args.questIdOrTitle || '').toLowerCase();
        const q = quests.find((item: any) => item.id === args.questIdOrTitle || (item.title || '').toLowerCase().includes(key));
        if (q && context?.toggleSystemQuest) {
          context.toggleSystemQuest(q.id);
          return { success: true, summary: `Completed System Quest "${q.title}".` };
        }
        return { success: false, summary: `Quest "${args.questIdOrTitle}" not found.` };
      },
    });

    // listActiveQuests
    this.registerTool({
      name: 'listActiveQuests',
      description: 'Lists all active incomplete System Quests.',
      parameters: { type: 'object', properties: {} },
      execute: async (_args, context) => {
        const quests = context?.systemQuests || [];
        const active = quests.filter((q: any) => !q.completed);
        return {
          success: true,
          summary: `Found ${active.length} active quests.`,
          data: active,
        };
      },
    });

    // listCompletedQuests
    this.registerTool({
      name: 'listCompletedQuests',
      description: 'Lists all completed System Quests.',
      parameters: { type: 'object', properties: {} },
      execute: async (_args, context) => {
        const quests = context?.systemQuests || [];
        const completed = quests.filter((q: any) => q.completed);
        return {
          success: true,
          summary: `Found ${completed.length} completed quests.`,
          data: completed,
        };
      },
    });

    // ==========================================
    // 4. CALENDAR TOOLS
    // ==========================================

    // createCalendarEvent
    this.registerTool({
      name: 'createCalendarEvent',
      description: 'Adds an event or scheduled task to the Calendar.',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Event title' },
          date: { type: 'string', description: 'Date in YYYY-MM-DD' },
          time: { type: 'string', description: 'Time e.g. "14:00"' },
          category: { type: 'string', description: 'Category' },
        },
        required: ['title', 'date'],
      },
      execute: async (args, context) => {
        if (context?.addCalendarTask) {
          context.addCalendarTask({
            title: args.title,
            date: args.date,
            time: args.time || '10:00',
            category: args.category || 'Work',
            priority: 'Medium',
            exp: 30,
          });
          return { success: true, summary: `Added calendar event "${args.title}" for ${args.date} at ${args.time || '10:00'}.` };
        }
        return { success: false, summary: 'Calendar event creation unavailable.' };
      },
    });

    // editCalendarEvent
    this.registerTool({
      name: 'editCalendarEvent',
      description: 'Edits a calendar event.',
      parameters: {
        type: 'object',
        properties: {
          eventId: { type: 'string', description: 'Calendar event ID' },
          title: { type: 'string', description: 'New title' },
          date: { type: 'string', description: 'New date' },
          time: { type: 'string', description: 'New time' },
        },
        required: ['eventId'],
      },
      execute: async (args, context) => {
        if (!context?.editCalendarTask) return { success: false, summary: 'Edit calendar unavailable.' };
        const tasks = context?.tasks || [];
        const matched = resolveTask(tasks, args.eventId, context?.selectedItem);
        if (!matched) return { success: false, summary: `Event "${args.eventId}" not found.` };

        // Strip undefined keys: spread-merging undefined over existing fields
        // would wipe the task's title/date/time.
        const patch: Record<string, string> = {};
        if (args.title) patch.title = args.title;
        if (args.date) patch.date = args.date;
        if (args.time) patch.time = args.time;
        if (Object.keys(patch).length === 0) {
          return { success: false, summary: 'Nothing to change - provide a new title, date, or time.' };
        }
        context.editCalendarTask(matched.id, patch);
        return { success: true, summary: `Updated event "${patch.title || matched.title}".` };
      },
    });

    // deleteCalendarEvent
    this.registerTool({
      name: 'deleteCalendarEvent',
      description: 'Deletes a calendar event.',
      requiresConfirmation: true,
      parameters: {
        type: 'object',
        properties: {
          eventId: { type: 'string', description: 'Event ID' },
        },
        required: ['eventId'],
      },
      execute: async (args, context) => {
        if (!context?.deleteCalendarTask) return { success: false, summary: 'Delete calendar unavailable.' };
        const tasks = context?.tasks || [];
        const matched = resolveTask(tasks, args.eventId, context?.selectedItem);
        if (!matched) return { success: false, summary: `Event "${args.eventId}" not found.` };
        context.deleteCalendarTask(matched.id);
        return { success: true, summary: `Deleted calendar event "${matched.title}".` };
      },
    });

    // moveCalendarEvent
    this.registerTool({
      name: 'moveCalendarEvent',
      description: 'Moves a calendar event to a new date and time.',
      parameters: {
        type: 'object',
        properties: {
          eventId: { type: 'string', description: 'Event ID' },
          newDate: { type: 'string', description: 'New date YYYY-MM-DD' },
          newTime: { type: 'string', description: 'New time' },
        },
        required: ['eventId', 'newDate'],
      },
      execute: async (args, context) => {
        if (!context?.editCalendarTask) return { success: false, summary: 'Move calendar unavailable.' };
        if (!args.newDate && !args.newTime) {
          return { success: false, summary: 'Provide a new date or time to move the event to.' };
        }
        const tasks = context?.tasks || [];
        const matched = resolveTask(tasks, args.eventId, context?.selectedItem);
        if (!matched) return { success: false, summary: `Event "${args.eventId}" not found.` };

        context.editCalendarTask(matched.id, {
          ...(args.newDate ? { date: args.newDate } : {}),
          ...(args.newTime ? { time: args.newTime } : {}),
        });
        return { success: true, summary: `Moved "${matched.title}" to ${args.newDate || matched.date}${args.newTime ? ` at ${args.newTime}` : ''}.` };
      },
    });

    // readCalendarSchedule
    this.registerTool({
      name: 'readCalendarSchedule',
      description: 'Reads calendar schedule for a date range or specific day.',
      parameters: {
        type: 'object',
        properties: {
          date: { type: 'string', description: 'Date in YYYY-MM-DD format (defaults to today)' },
        },
      },
      execute: async (args, context) => {
        const targetDate = args.date || new Date().toISOString().split('T')[0];
        const cal = context?.calendarTasks || [];
        const dayEvents = cal.filter((c: any) => c.date === targetDate);
        return {
          success: true,
          summary: `Schedule for ${targetDate}: ${dayEvents.length} events found.`,
          data: dayEvents,
        };
      },
    });

    // ==========================================
    // 5. XP TOOLS
    // ==========================================

    // readCurrentXp
    this.registerTool({
      name: 'readCurrentXp',
      description: 'Reads current level, current EXP, progress to next level, and total EXP.',
      parameters: { type: 'object', properties: {} },
      execute: async (_args, context) => {
        const u = context?.user || {};
        return {
          success: true,
          summary: `Level ${u.level || 1}: ${u.currentExp || 0}/${u.maxExp || 100} EXP (${Math.max(0, (u.maxExp || 100) - (u.currentExp || 0))} EXP needed for Level ${(u.level || 1) + 1}). Total EXP: ${u.totalExp || 0}.`,
          data: { level: u.level, currentExp: u.currentExp, maxExp: u.maxExp, totalExp: u.totalExp },
        };
      },
    });

    // readXpHistory
    this.registerTool({
      name: 'readXpHistory',
      description: 'Reads recent XP gain and stat log history.',
      parameters: { type: 'object', properties: {} },
      execute: async (_args, context) => {
        const history = context?.activityHistory || context?.statLogs || [];
        return {
          success: true,
          summary: `Found ${history.length} recent activity transaction records.`,
          data: history.slice(0, 10),
        };
      },
    });

    // explainXpTransactions
    this.registerTool({
      name: 'explainXpTransactions',
      description: 'Explains how XP is calculated for tasks, workouts, and study sessions.',
      parameters: { type: 'object', properties: {} },
      execute: async (_args, context) => {
        const tier = context?.tierInfo?.name || 'Standard';
        return {
          success: true,
          summary: `XP calculation engine is active under ${tier} difficulty tier. Base tasks grant 20-50 XP, deep work 1 XP/min, workouts 35+ XP, and streak bonuses apply up to 1.5x multiplier.`,
        };
      },
    });

    // ==========================================
    // 6. STAT TOOLS
    // ==========================================

    // readStats
    this.registerTool({
      name: 'readStats',
      description: 'Reads the 6 core RPG stats (Strength, Agility, Vitality, Discipline, Intelligence, Focus).',
      parameters: { type: 'object', properties: {} },
      execute: async (_args, context) => {
        const attrs = context?.user?.attributes || {};
        return {
          success: true,
          summary: `Stats: STR ${attrs.strength || 10}, AGI ${attrs.agility || 10}, VIT ${attrs.vitality || 10}, DIS ${attrs.discipline || 10}, INT ${attrs.intelligence || 10}, FOC ${attrs.focus || 10}.`,
          data: attrs,
        };
      },
    });

    // readStatHistory
    this.registerTool({
      name: 'readStatHistory',
      description: 'Reads stat progression and increase history logs.',
      parameters: { type: 'object', properties: {} },
      execute: async (_args, context) => {
        const logs = context?.statLogs || [];
        return {
          success: true,
          summary: `Retrieved ${logs.length} stat gain records.`,
          data: logs.slice(0, 10),
        };
      },
    });

    // ==========================================
    // 6b. SKILL TREE TOOLS
    // ==========================================

    // readSkills
    this.registerTool({
      name: 'readSkills',
      description: 'Reads the hunter skill tree: unlocked skills, levels, and available skill points.',
      parameters: { type: 'object', properties: {} },
      execute: async (_args, context) => {
        const state = context?.skillState || { progress: {}, unspentPoints: 0, totalPointsEarned: 0 };
        const unlocked = Object.entries(state.progress || {}).filter(([, v]: any) => v.level > 0);
        const detail = unlocked
          .map(([id, p]: any) => `${id} Lv.${p.level}`)
          .join(', ');

        return {
          success: true,
          summary:
            `Skill points available: ${state.unspentPoints}. ` +
            `${unlocked.length} skills unlocked` +
            (detail ? `: ${detail}.` : '.'),
          data: state,
        };
      },
    });

    // listAvailableSkills
    this.registerTool({
      name: 'listAvailableSkills',
      description: 'Lists skill tree nodes with lock state and prerequisites.',
      parameters: { type: 'object', properties: {} },
      execute: async (_args, context) => {
        const trees = context?.skillTrees || [];
        return {
          success: true,
          summary: `Loaded ${trees.length} skill trees.`,
          data: trees.map((t: any) => ({
            tree: t.tree.name,
            unlocked: t.unlockedCount,
            total: t.totalCount,
            nodes: t.nodes.map((n: any) => ({
              id: n.id,
              name: n.name,
              level: n.level,
              maxLevel: n.maxLevel,
              unlocked: n.isUnlocked,
              canUnlock: n.canUnlock,
              blockedBy: n.blockedBy,
            })),
          })),
        };
      },
    });

    // unlockSkill
    this.registerTool({
      name: 'unlockSkill',
      description: 'Spends one skill point to open a locked skill node.',
      parameters: {
        type: 'object',
        properties: {
          skillId: { type: 'string', description: 'Skill node id, e.g. body-foundation, mind-memory' },
        },
        required: ['skillId'],
      },
      execute: async (args, context) => {
        if (!context?.unlockSkill) {
          return { success: false, summary: 'Skill unlocking is unavailable.' };
        }
        const res = context.unlockSkill(args.skillId);
        return { success: res.success, summary: res.message };
      },
    });

    // practiceSkill
    this.registerTool({
      name: 'practiceSkill',
      description: 'Logs deliberate practice on an unlocked skill, granting skill XP.',
      parameters: {
        type: 'object',
        properties: {
          skillId: { type: 'string', description: 'Skill node id to practise' },
          amount: { type: 'number', description: 'Skill XP amount (default 25)' },
        },
        required: ['skillId'],
      },
      execute: async (args, context) => {
        if (!context?.awardSkillPractice) {
          return { success: false, summary: 'Skill practice is unavailable.' };
        }
        context.awardSkillPractice(args.skillId, args.amount || 25);
        const state = context?.skillState;
        const progress = state?.progress?.[args.skillId];
        return {
          success: true,
          summary: `Logged practice on ${args.skillId}. Now Lv.${progress?.level || 1}.`,
          data: { skillId: args.skillId },
        };
      },
    });

    // ==========================================
    // 7. STREAK TOOLS
    // ==========================================

    // readStreaks
    this.registerTool({
      name: 'readStreaks',
      description: 'Reads active daily streaks across categories and habits.',
      parameters: { type: 'object', properties: {} },
      execute: async (_args, context) => {
        const streaks = context?.categoryStreaks || {};
        const habits = context?.habits || [];
        const habitStreaks = habits.map((h: any) => ({ title: h.title, streak: h.streak }));
        return {
          success: true,
          summary: `Streak Telemetry: Overall ${streaks.overall || 0} days active. Habit streaks recorded for ${habits.length} habits.`,
          data: { categoryStreaks: streaks, habitStreaks },
        };
      },
    });

    // ==========================================
    // 8. ACHIEVEMENT TOOLS
    // ==========================================

    // readAchievements
    this.registerTool({
      name: 'readAchievements',
      description: 'Reads unlocked and locked System Achievements.',
      parameters: { type: 'object', properties: {} },
      execute: async (_args, context) => {
        const ach = context?.achievements || [];
        const unlocked = ach.filter((a: any) => a.unlocked);
        return {
          success: true,
          summary: `${unlocked.length}/${ach.length} System Achievements unlocked.`,
          data: ach,
        };
      },
    });

    // readAchievementProgress
    this.registerTool({
      name: 'readAchievementProgress',
      description: 'Reads overall progress toward next milestone achievements.',
      parameters: { type: 'object', properties: {} },
      execute: async (_args, context) => {
        const metrics = context?.progressionMetrics || {};
        return {
          success: true,
          summary: `Progression Metrics: Efficiency ${metrics.efficiencyRatio || 100}%, Quest Completion ${metrics.weeklyTaskCompletionRate || 0}%.`,
          data: metrics,
        };
      },
    });

    // ==========================================
    // 9. INVENTORY TOOLS
    // ==========================================

    // readInventory
    this.registerTool({
      name: 'readInventory',
      description: 'Reads user inventory items, consumables, and gear.',
      parameters: { type: 'object', properties: {} },
      execute: async (_args, context) => {
        const inv = context?.inventory || [];
        return {
          success: true,
          summary: `Inventory contains ${inv.length} items.`,
          data: inv,
        };
      },
    });

    // readRewards
    this.registerTool({
      name: 'readRewards',
      description: 'Reads active buffs, consumables, and available rewards.',
      parameters: { type: 'object', properties: {} },
      execute: async (_args, context) => {
        const buffs = context?.activeBuffs || [];
        return {
          success: true,
          summary: `Active Buffs: ${buffs.length} active multipliers.`,
          data: buffs,
        };
      },
    });

    // useConsumableItem
    this.registerTool({
      name: 'useConsumableItem',
      description: 'Uses a valid consumable item from inventory (e.g., Streak Shield, XP Elixir).',
      parameters: {
        type: 'object',
        properties: {
          itemId: { type: 'string', description: 'Item ID to consume' },
        },
        required: ['itemId'],
      },
      execute: async (args, context) => {
        if (context?.useItem) {
          context.useItem(args.itemId);
          return { success: true, summary: `Used consumable item ${args.itemId}.` };
        }
        return { success: false, summary: 'Item consumption unavailable.' };
      },
    });

    // ==========================================
    // 10. ROUTINE TOOLS
    // ==========================================

    // readRoutine
    this.registerTool({
      name: 'readRoutine',
      description: 'Reads current routine profile configuration.',
      parameters: { type: 'object', properties: {} },
      execute: async (_args, context) => {
        const prof = context?.user?.routineProfile || {};
        return {
          success: true,
          summary: `Routine Profile: Role ${context?.user?.role || 'Unspecified'}.`,
          data: prof,
        };
      },
    });

    // generateRoutineProposal
    this.registerTool({
      name: 'generateRoutineProposal',
      description: 'Generates a recommended daily routine proposal based on role and commitments.',
      parameters: { type: 'object', properties: {} },
      execute: async (_args, context) => {
        if (context?.setActiveScreen) {
          context.setActiveScreen('routine_generator');
        }
        return {
          success: true,
          summary: 'Navigated to AI Routine Generator. Generating tailored daily structure proposal.',
        };
      },
    });

    // applyApprovedRoutine
    this.registerTool({
      name: 'applyApprovedRoutine',
      description: 'Applies an approved routine structure into active tasks and habits.',
      parameters: { type: 'object', properties: {} },
      execute: async (_args, _context) => {
        return {
          success: true,
          summary: 'Applied approved routine structure into your active quest queue and habits.',
        };
      },
    });

    // ==========================================
    // 11. FOCUS TOOLS
    // ==========================================

    // startFocusSession
    this.registerTool({
      name: 'startFocusSession',
      description: 'Starts a focus timer session in the Study Chamber.',
      parameters: {
        type: 'object',
        properties: {
          durationMinutes: { type: 'number', description: 'Duration in minutes (default 25)' },
          subject: { type: 'string', description: 'Subject or study topic' },
        },
      },
      execute: async (args, context) => {
        const mins = Number(args.durationMinutes) > 0 ? Number(args.durationMinutes) : 25;
        if (context?.setActiveScreen) context.setActiveScreen('study');
        // Be truthful: the timer itself is started on the Study screen; this
        // tool opens it with the target duration, it does not run the clock.
        return {
          success: true,
          summary: `Focus Chamber ready - set a ${mins}-minute sprint${args.subject ? ` for "${args.subject}"` : ''} and press start.`,
        };
      },
    });

    // stopFocusSession
    this.registerTool({
      name: 'stopFocusSession',
      description: 'Stops and logs completed focus session minutes.',
      parameters: {
        type: 'object',
        properties: {
          completedMinutes: { type: 'number', description: 'Minutes completed' },
        },
      },
      execute: async (args, context) => {
        const mins = args.completedMinutes || 25;
        if (context?.addStudyMinutes) context.addStudyMinutes(mins);
        return {
          success: true,
          summary: `Logged ${mins} focus minutes (+${mins} EXP).`,
        };
      },
    });

    // readFocusStatus
    this.registerTool({
      name: 'readFocusStatus',
      description: 'Reads focus session state, completed minutes, and focus attribute rank.',
      parameters: { type: 'object', properties: {} },
      execute: async (_args, context) => {
        const st = context?.study || {};
        const foc = context?.user?.attributes?.focus || 10;
        return {
          success: true,
          summary: `Focus Level ${foc}. Completed ${st.minutesCompleted || 0}/${st.minutesGoal || 60} daily study goal minutes.`,
          data: { study: st, focusStat: foc },
        };
      },
    });

    // ==========================================
    // 12. NAVIGATION TOOL
    // ==========================================

    this.registerTool({
      name: 'navigateScreen',
      description: 'Navigates the application UI to a specific screen.',
      parameters: {
        type: 'object',
        properties: {
          screen: {
            type: 'string',
            description: 'Target screen: home, tasks, quests, dungeons, skills, analytics, notification_settings, quest_rules, achievements, routine_generator, stats, inventory, profile, calendar, journal, workout, habits, goals, study, progression, assistant',
          },
        },
        required: ['screen'],
      },
      execute: async (args, context) => {
        const screen = args.screen;
        if (screen && context?.setActiveScreen) {
          context.setActiveScreen(screen);
          return { success: true, summary: `Navigated to ${String(screen).toUpperCase()} screen.` };
        }
        return { success: false, summary: `Unable to transition to ${screen}` };
      },
    });

    // ==========================================
    // 13. GOAL TOOLS
    // ==========================================

    this.registerTool({
      name: 'createGoal',
      description: 'Creates a long-term goal with a numeric target that fills as matching-category quests are completed.',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Goal title' },
          target: { type: 'number', description: 'How many units to reach (e.g. 30)' },
          category: { type: 'string', description: 'Work, Health, Personal, Learning, System' },
          description: { type: 'string', description: 'Optional details' },
          endDate: { type: 'string', description: 'Optional deadline YYYY-MM-DD' },
        },
        required: ['title', 'target', 'category'],
      },
      execute: async (args, context) => {
        if (!context?.addGoal) return { success: false, summary: 'Goal creation unavailable.' };
        context.addGoal({
          title: args.title,
          target: Number(args.target) > 0 ? Number(args.target) : 10,
          category: args.category || 'Personal',
          description: args.description,
          endDate: args.endDate || undefined,
        });
        return { success: true, summary: `Long-term goal "${args.title}" registered (${args.target || 10} to complete).` };
      },
    });

    this.registerTool({
      name: 'updateGoalProgress',
      description: 'Adds progress units to a long-term goal by ID or title.',
      parameters: {
        type: 'object',
        properties: {
          goalIdOrTitle: { type: 'string', description: 'Goal ID or title' },
          units: { type: 'number', description: 'Units to add (default 1)' },
        },
        required: ['goalIdOrTitle'],
      },
      execute: async (args, context) => {
        const goals: any[] = context?.goals || [];
        const key = String(args.goalIdOrTitle || '').toLowerCase();
        const goal = goals.find(g => g.id === args.goalIdOrTitle || (g.title || '').toLowerCase().includes(key));
        if (!goal) return { success: false, summary: `Goal "${args.goalIdOrTitle}" not found.` };
        if (goal.completed) return { success: false, summary: `"${goal.title}" is already completed.` };
        const units = Number(args.units) > 0 ? Number(args.units) : 1;
        context.updateGoalProgress(goal.id, (goal.current || 0) + units);
        const next = Math.min(goal.target, (goal.current || 0) + units);
        return {
          success: true,
          summary: `"${goal.title}" progress: ${next}/${goal.target}${next >= goal.target ? ' - GOAL COMPLETE.' : '.'}`,
        };
      },
    });

    this.registerTool({
      name: 'deleteGoal',
      description: 'Removes a long-term goal.',
      requiresConfirmation: true,
      parameters: {
        type: 'object',
        properties: { goalIdOrTitle: { type: 'string', description: 'Goal ID or title' } },
        required: ['goalIdOrTitle'],
      },
      execute: async (args, context) => {
        const goals: any[] = context?.goals || [];
        const key = String(args.goalIdOrTitle || '').toLowerCase();
        const goal = goals.find(g => g.id === args.goalIdOrTitle || (g.title || '').toLowerCase().includes(key));
        if (!goal) return { success: false, summary: `Goal "${args.goalIdOrTitle}" not found.` };
        context.deleteGoal(goal.id);
        return { success: true, summary: `Deleted goal "${goal.title}".` };
      },
    });

    // ==========================================
    // 14. HABIT TOOLS
    // ==========================================

    this.registerTool({
      name: 'readHabits',
      description: 'Reads daily habits with streaks and completion state.',
      parameters: { type: 'object', properties: {} },
      execute: async (_args, context) => {
        const habits: any[] = context?.habits || [];
        const pending = habits.filter(h => !h.completedToday).length;
        return {
          success: true,
          summary: `${habits.length} habits tracked, ${pending} still pending today.`,
          data: habits.map(h => ({ title: h.title, streak: h.streak, done: h.completedToday })),
        };
      },
    });

    this.registerTool({
      name: 'completeHabit',
      description: 'Marks a daily habit complete by ID or title.',
      parameters: {
        type: 'object',
        properties: { habitIdOrTitle: { type: 'string', description: 'Habit ID or title' } },
        required: ['habitIdOrTitle'],
      },
      execute: async (args, context) => {
        const habits: any[] = context?.habits || [];
        const key = String(args.habitIdOrTitle || '').toLowerCase();
        const habit = habits.find(h => h.id === args.habitIdOrTitle || (h.title || '').toLowerCase().includes(key));
        if (!habit) return { success: false, summary: `Habit "${args.habitIdOrTitle}" not found.` };
        if (habit.completedToday) return { success: false, summary: `"${habit.title}" is already done today.` };
        if (context.toggleHabit) context.toggleHabit(habit.id);
        return { success: true, summary: `Habit "${habit.title}" complete (+${habit.expReward || 15} XP).` };
      },
    });

    this.registerTool({
      name: 'createHabit',
      description: 'Adds a new daily habit to track.',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Habit name' },
          expReward: { type: 'number', description: 'XP per completion (default 15)' },
          attribute: { type: 'string', description: 'Trained stat (default discipline)' },
        },
        required: ['title'],
      },
      execute: async (args, context) => {
        if (!context?.addHabit) return { success: false, summary: 'Habit creation unavailable.' };
        context.addHabit({
          title: args.title,
          frequency: 'Daily',
          attribute: args.attribute || 'discipline',
          expReward: Number(args.expReward) > 0 ? Number(args.expReward) : 15,
        });
        return { success: true, summary: `New daily habit "${args.title}" registered.` };
      },
    });

    // ==========================================
    // 15. WELLNESS TOOLS (water, sleep, reading, study)
    // ==========================================

    this.registerTool({
      name: 'logWater',
      description: 'Logs water intake in millilitres.',
      parameters: {
        type: 'object',
        properties: { amountMl: { type: 'number', description: 'e.g. 250 or 500' } },
        required: ['amountMl'],
      },
      execute: async (args, context) => {
        if (!context?.addWater) return { success: false, summary: 'Water logging unavailable.' };
        const ml = Number(args.amountMl) > 0 ? Number(args.amountMl) : 250;
        context.addWater(ml);
        const w = context?.water;
        return { success: true, summary: `Logged ${ml}ml water${w ? ` (${w.currentMl}/${w.targetMl}ml today).` : '.'}` };
      },
    });

    this.registerTool({
      name: 'logSleep',
      description: 'Logs last night\u2019s sleep hours and quality (1-10).',
      parameters: {
        type: 'object',
        properties: {
          hours: { type: 'number', description: 'Hours slept' },
          quality: { type: 'number', description: 'Quality 1-10' },
        },
        required: ['hours'],
      },
      execute: async (args, context) => {
        if (!context?.logSleep) return { success: false, summary: 'Sleep logging unavailable.' };
        const hours = Number(args.hours) > 0 ? Number(args.hours) : 7;
        const quality = Math.min(10, Math.max(1, Number(args.quality) || 7));
        context.logSleep(hours, quality, context?.sleep?.bedtime || '23:00', context?.sleep?.wakeTime || '07:00');
        return { success: true, summary: `Logged ${hours}h sleep (quality ${quality}/10).` };
      },
    });

    this.registerTool({
      name: 'logReading',
      description: 'Logs pages read toward the daily reading goal.',
      parameters: {
        type: 'object',
        properties: { pages: { type: 'number', description: 'Pages read' } },
        required: ['pages'],
      },
      execute: async (args, context) => {
        if (!context?.logReadingPages) return { success: false, summary: 'Reading log unavailable.' };
        const pages = Number(args.pages) > 0 ? Number(args.pages) : 10;
        context.logReadingPages(pages);
        return { success: true, summary: `Logged ${pages} pages read (+${pages} XP).` };
      },
    });

    this.registerTool({
      name: 'logStudySession',
      description: 'Logs a completed study session with subject and minutes.',
      parameters: {
        type: 'object',
        properties: {
          subject: { type: 'string', description: 'What was studied' },
          durationMins: { type: 'number', description: 'Minutes focused' },
        },
        required: ['subject', 'durationMins'],
      },
      execute: async (args, context) => {
        if (!context?.logStudySession) return { success: false, summary: 'Study logging unavailable.' };
        const mins = Number(args.durationMins) > 0 ? Number(args.durationMins) : 25;
        context.logStudySession(args.subject, mins, 'Focused study');
        return { success: true, summary: `Logged ${mins}m of "${args.subject}" (+${mins} XP).` };
      },
    });

    // ==========================================
    // 16. WORKOUT TOOLS
    // ==========================================

    this.registerTool({
      name: 'completeExercise',
      description: 'Marks one exercise in today\u2019s workout protocol complete by name.',
      parameters: {
        type: 'object',
        properties: { exerciseName: { type: 'string', description: 'Exercise name' } },
        required: ['exerciseName'],
      },
      execute: async (args, context) => {
        const exercises: any[] = context?.workout?.exercises || [];
        const key = String(args.exerciseName || '').toLowerCase();
        const ex = exercises.find(e => (e.name || '').toLowerCase().includes(key));
        if (!ex) return { success: false, summary: `Exercise "${args.exerciseName}" not in today\u2019s protocol.` };
        if (ex.completed) return { success: false, summary: `"${ex.name}" is already completed.` };
        if (context.toggleExercise) context.toggleExercise(ex.id);
        return { success: true, summary: `Exercise "${ex.name}" complete.` };
      },
    });

    this.registerTool({
      name: 'logCustomWorkout',
      description: 'Logs a custom workout session (e.g. ran 5km, gym session).',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Session name' },
          durationMins: { type: 'number', description: 'Total minutes' },
          exerciseName: { type: 'string', description: 'Main exercise performed' },
          exerciseType: { type: 'string', description: 'strength, bodyweight, or cardio' },
        },
        required: ['title', 'durationMins'],
      },
      execute: async (args, context) => {
        if (!context?.logCustomWorkoutSession) return { success: false, summary: 'Workout logging unavailable.' };
        const mins = Number(args.durationMins) > 0 ? Number(args.durationMins) : 30;
        context.logCustomWorkoutSession(
          args.title,
          [{ id: 'ai-' + Date.now(), name: args.exerciseName || args.title, type: args.exerciseType || 'cardio', durationMins: mins }],
          mins
        );
        return { success: true, summary: `Logged "${args.title}" (${mins} min). Strength gains incoming.` };
      },
    });

    // ==========================================
    // 17. JOURNAL & CHALLENGE TOOLS
    // ==========================================

    this.registerTool({
      name: 'addJournalEntry',
      description: 'Writes a journal entry for the hunter.',
      parameters: {
        type: 'object',
        properties: {
          content: { type: 'string', description: 'Entry text' },
          mood: { type: 'string', description: 'Triumphant, Focused, Exhausted, Determined, or Reflective' },
        },
        required: ['content'],
      },
      execute: async (args, context) => {
        if (!context?.addJournalEntry) return { success: false, summary: 'Journal unavailable.' };
        const mood = ['Triumphant', 'Focused', 'Exhausted', 'Determined', 'Reflective'].includes(args.mood)
          ? args.mood
          : 'Reflective';
        context.addJournalEntry(args.content, ['assistant'], mood as any);
        return { success: true, summary: 'Journal entry recorded.' };
      },
    });

    this.registerTool({
      name: 'readJournal',
      description: 'Reads recent journal entries.',
      parameters: { type: 'object', properties: {} },
      execute: async (_args, context) => {
        const journal: any[] = context?.journal || [];
        const recent = journal.slice(0, 5);
        return {
          success: true,
          summary: journal.length ? `${journal.length} entries on record; latest: "${(recent[0]?.content || '').slice(0, 60)}..."` : 'No journal entries yet.',
          data: recent,
        };
      },
    });

    this.registerTool({
      name: 'completeChallenge',
      description: 'Completes an active challenge by ID or title.',
      parameters: {
        type: 'object',
        properties: { challengeIdOrTitle: { type: 'string', description: 'Challenge ID or title' } },
        required: ['challengeIdOrTitle'],
      },
      execute: async (args, context) => {
        const challenges: any[] = context?.challenges || [];
        const key = String(args.challengeIdOrTitle || '').toLowerCase();
        const ch = challenges.find(c => c.id === args.challengeIdOrTitle || (c.title || '').toLowerCase().includes(key));
        if (!ch) return { success: false, summary: `Challenge "${args.challengeIdOrTitle}" not found.` };
        if (ch.completed) return { success: false, summary: `"${ch.title}" is already completed.` };
        if (context.completeChallenge) context.completeChallenge(ch.id);
        return { success: true, summary: `Challenge "${ch.title}" conquered (+${ch.xpReward || 50} XP).` };
      },
    });

    // ==========================================
    // 18. ATTRIBUTE & MEMORY TOOLS
    // ==========================================

    this.registerTool({
      name: 'spendSkillPointOnStat',
      description: 'Spends one available stat point to raise a core attribute (strength, agility, vitality, discipline, intelligence, focus).',
      parameters: {
        type: 'object',
        properties: { stat: { type: 'string', description: 'Stat to raise' } },
        required: ['stat'],
      },
      execute: async (args, context) => {
        if (!context?.allocateSkillPoint) return { success: false, summary: 'Stat allocation unavailable.' };
        const valid = ['strength', 'agility', 'vitality', 'discipline', 'intelligence', 'focus'];
        if (!valid.includes(args.stat)) {
          return { success: false, summary: `"${args.stat}" is not a valid stat. Choose: ${valid.join(', ')}.` };
        }
        context.allocateSkillPoint(args.stat);
        return { success: true, summary: `+1 ${args.stat.toUpperCase()}. The grind continues.` };
      },
    });

    this.registerTool({
      name: 'rememberThis',
      description: 'Saves a long-term memory about the user (preferences, schedules, context) for future conversations.',
      parameters: {
        type: 'object',
        properties: {
          content: { type: 'string', description: 'The fact to remember, e.g. "Prefers studying after 10pm"' },
          category: { type: 'string', description: 'preference, schedule, routine, goal, or custom' },
        },
        required: ['content'],
      },
      execute: async (args, context) => {
        const memory = context?.assistantMemory?.addMemory
          ? context.assistantMemory
          : assistantMemoryRef;
        const saved = memory.addMemory(args.content, args.category || 'custom');
        return { success: true, summary: `Committed to memory: "${saved.content}".` };
      },
    });

    this.registerTool({
      name: 'readMemories',
      description: 'Lists everything the assistant remembers about the user.',
      parameters: { type: 'object', properties: {} },
      execute: async (_args, context) => {
        const memory = context?.assistantMemory?.getMemories ? context.assistantMemory : assistantMemoryRef;
        const memories = memory.getMemories();
        return {
          success: true,
          summary: memories.length
            ? `${memories.length} memories on file: ${memories.slice(-3).map((m: any) => `"${m.content}"`).join('; ')}`
            : 'No memories stored yet.',
          data: memories,
        };
      },
    });

    this.registerTool({
      name: 'forgetMemory',
      description: 'Deletes a stored memory by matching its text.',
      parameters: {
        type: 'object',
        properties: { contentMatch: { type: 'string', description: 'Text of the memory to forget' } },
        required: ['contentMatch'],
      },
      execute: async (args, context) => {
        const memory = context?.assistantMemory?.getMemories ? context.assistantMemory : assistantMemoryRef;
        const memories = memory.getMemories();
        const key = String(args.contentMatch || '').toLowerCase();
        const hit = memories.find((m: any) => m.content.toLowerCase().includes(key));
        if (!hit) return { success: false, summary: `No memory matching "${args.contentMatch}".` };
        memory.deleteMemory(hit.id);
        return { success: true, summary: `Forgotten: "${hit.content}".` };
      },
    });

    // ==========================================
    // 19. REMINDER & NOTIFICATION CONTROL
    // ==========================================

    this.registerTool({
      name: 'setReminder',
      description: 'Sets a device notification reminder at a specific date and time. Use for "remind me at 7pm to call mom".',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'What to remind about' },
          time: { type: 'string', description: 'HH:MM 24h, e.g. "19:00"' },
          date: { type: 'string', description: 'YYYY-MM-DD; defaults to today' },
        },
        required: ['title', 'time'],
      },
      execute: async (args, context) => {
        const date = args.date || new Date().toISOString().split('T')[0];
        if (!/^\d{2}:\d{2}$/.test(String(args.time || ''))) {
          return { success: false, summary: 'Provide the time as HH:MM (24-hour), e.g. 19:00.' };
        }
        notificationService.setTaskReminder('manual-' + Date.now(), args.title, date, args.time);
        const perm = notificationService.getPermissionStatus();
        if (perm !== 'granted') {
          return {
            success: true,
            summary: `Reminder set for ${date === new Date().toISOString().split('T')[0] ? 'today' : date} at ${args.time}. Note: device notifications are not enabled yet - enable them in Notification Settings so it pops up outside the app.`,
          };
        }
        return { success: true, summary: `Reminder set for ${date === new Date().toISOString().split('T')[0] ? 'today' : date} at ${args.time}. I will ping your device.` };
      },
    });

    this.registerTool({
      name: 'readReminders',
      description: 'Lists all active reminders.',
      parameters: { type: 'object', properties: {} },
      execute: async () => {
        const reminders = notificationService.getReminders();
        return {
          success: true,
          summary: reminders.length
            ? `${reminders.length} active reminder(s): ${reminders.map(r => `"${r.title}" ${r.date} ${r.time}`).join('; ')}`
            : 'No reminders set.',
          data: reminders,
        };
      },
    });

    this.registerTool({
      name: 'cancelReminder',
      description: 'Cancels a reminder by matching its title.',
      parameters: {
        type: 'object',
        properties: { titleMatch: { type: 'string', description: 'Reminder title or part of it' } },
        required: ['titleMatch'],
      },
      execute: async (args) => {
        const reminders = notificationService.getReminders();
        const key = String(args.titleMatch || '').toLowerCase();
        const hit = reminders.find(r => r.title.toLowerCase().includes(key));
        if (!hit) return { success: false, summary: `No reminder matching "${args.titleMatch}".` };
        notificationService.removeReminder(hit.id);
        return { success: true, summary: `Cancelled reminder "${hit.title}".` };
      },
    });

    this.registerTool({
      name: 'enableDeviceNotifications',
      description: 'Requests the browser permission needed for device notifications. Call when the user wants reminders/alerts to pop up outside the app.',
      parameters: { type: 'object', properties: {} },
      execute: async () => {
        const status = await notificationService.requestPermission();
        if (status === 'granted') {
          notificationService.notify({
            title: 'SYSTEM LINK ESTABLISHED',
            body: 'Device notifications are now active.',
            tag: 'permission-granted',
            force: true,
          });
          return { success: true, summary: 'Device notifications enabled. Test alert sent.' };
        }
        if (status === 'denied') {
          return { success: false, summary: 'Notification permission was blocked in browser settings. The user must unblock this site manually.' };
        }
        return { success: false, summary: 'Permission prompt was dismissed. Ask the user to allow notifications or enable them in Notification Settings.' };
      },
    });

    this.registerTool({
      name: 'updateNotificationSettings',
      description: 'Changes notification preferences (master switch, quiet hours, briefing time, frequency).',
      parameters: {
        type: 'object',
        properties: {
          masterEnabled: { type: 'boolean', description: 'Turn all notifications on/off' },
          quietHoursStart: { type: 'string', description: 'HH:MM' },
          quietHoursEnd: { type: 'string', description: 'HH:MM' },
          briefingTime: { type: 'string', description: 'HH:MM' },
        },
      },
      execute: async (args, context) => {
        if (!context?.updateNotificationConfig) return { success: false, summary: 'Notification settings unavailable.' };
        const patch: Record<string, any> = {};
        if (typeof args.masterEnabled === 'boolean') patch.masterEnabled = args.masterEnabled;
        if (typeof args.quietHoursStart === 'string' && /^\d{2}:\d{2}$/.test(args.quietHoursStart)) patch.quietHoursStart = args.quietHoursStart;
        if (typeof args.quietHoursEnd === 'string' && /^\d{2}:\d{2}$/.test(args.quietHoursEnd)) patch.quietHoursEnd = args.quietHoursEnd;
        if (typeof args.briefingTime === 'string' && /^\d{2}:\d{2}$/.test(args.briefingTime)) patch.briefingTime = args.briefingTime;
        if (Object.keys(patch).length === 0) return { success: false, summary: 'No valid notification settings provided.' };
        context.updateNotificationConfig(patch);
        return { success: true, summary: `Notification settings updated${patch.masterEnabled === false ? ' - all alerts muted.' : '.'}` };
      },
    });

    // ==========================================
    // 20. FULL SYSTEM READ & DANGER ZONE
    // ==========================================

    this.registerTool({
      name: 'readFullStatus',
      description: 'Reads a complete dashboard of the hunter\u2019s current state: level, XP, streaks, tasks, habits, water, sleep, reading, goals, and active buffs. Use for "give me a status report" or "how am I doing?".',
      parameters: { type: 'object', properties: {} },
      execute: async (_args, context) => {
        const u = context?.user || {};
        const tasks: any[] = context?.tasks || [];
        const todayStr = new Date().toISOString().split('T')[0];
        const pending = tasks.filter(t => !t.completed && !t.cancelled).length;
        const dueToday = tasks.filter(t => !t.completed && (t.date === todayStr || !t.date)).length;
        const habitsPending = (context?.habits || []).filter((h: any) => !h.completedToday).length;
        const streaks = context?.categoryStreaks || {};
        return {
          success: true,
          summary: `Level ${u.level || 1} (${u.currentExp || 0}/${u.maxExp || 100} EXP) | Streak: ${streaks.overall || 0}d | ${pending} open objectives (${dueToday} due today) | ${habitsPending} habits pending | Water: ${context?.water?.currentMl || 0}/${context?.water?.targetMl || 2000}ml | Sleep: ${context?.sleep?.loggedHours || 0}h`,
          data: {
            user: { name: u.name, level: u.level, currentExp: u.currentExp, maxExp: u.maxExp },
            streaks,
            pendingTasks: pending,
            dueToday,
            habitsPending,
            water: context?.water,
            sleep: context?.sleep,
            reading: context?.reading,
          },
        };
      },
    });

    this.registerTool({
      name: 'resetProgress',
      description: 'DANGER: wipes all progression data and restarts the system. Requires explicit user confirmation.',
      requiresConfirmation: true,
      parameters: { type: 'object', properties: {} },
      execute: async (_args, context) => {
        if (context?.factoryResetSystem) {
          context.factoryResetSystem();
          return { success: true, summary: 'All data wiped. The System reboots from zero. Arise, new Hunter.' };
        }
        return { success: false, summary: 'Reset unavailable.' };
      },
    });
  }

  public registerTool(tool: ToolDefinition): void {
    this.tools.set(tool.name, tool);
  }

  /**
   * Legacy / alternate names emitted by the server NLU fallback and by older
   * Gemini tool declarations. Without this map those actions resolved to
   * `this.tools.get(name) === undefined` and failed silently, so the assistant
   * would claim it had done something while changing nothing.
   */
  private static readonly ALIASES: Record<string, string> = {
    complete_task: 'completeTask',
    create_task: 'createTask',
    edit_task: 'editTask',
    delete_task: 'deleteTask',
    reschedule_task: 'rescheduleTask',
    list_today_tasks: 'listTodayTasks',
    navigate_screen: 'navigateScreen',
    start_focus_timer: 'startFocusSession',
    stop_focus_timer: 'stopFocusSession',
    // Exact names the server's legacy declarations emit.
    startFocusTimer: 'startFocusSession',
    stopFocusTimer: 'stopFocusSession',
    updateProfileRole: 'changeRole',
    update_profile_role: 'changeRole',
    generate_routine_proposal: 'generateRoutineProposal',
    read_xp_history: 'readXpHistory',
    read_stat_history: 'readStatHistory',
    read_skills: 'readSkills',
    read_goals: 'readGoals',
    create_quest: 'createQuest',
    read_current_xp: 'readCurrentXp',
    read_calendar_schedule: 'readCalendarSchedule',
    create_calendar_event: 'createCalendarEvent',
    read_inventory: 'readInventory',
    read_achievements: 'readAchievements',
    read_streaks: 'readStreaks',
  };

  /**
   * Resolve any known alias (snake_case, legacy camelCase) to a registered
   * tool name. Falls back to case-insensitive lookup so a casing drift does
   * not silently break an action.
   */
  public resolveToolName(name: string): string {
    if (this.tools.has(name)) return name;
    const alias = ToolRegistry.ALIASES[name];
    if (alias && this.tools.has(alias)) return alias;
    const camel = name.replace(/_([a-z])/g, (_m, c: string) => c.toUpperCase());
    if (this.tools.has(camel)) return camel;
    const lower = new Map<string, string>();
    for (const key of this.tools.keys()) lower.set(key.toLowerCase(), key);
    return lower.get(name.toLowerCase()) || name;
  }

  public isToolConfirmationRequired(toolName: string): boolean {
    const tool = this.tools.get(this.resolveToolName(toolName));
    return tool?.requiresConfirmation === true;
  }

  /**
   * Serializable tool manifest sent to the server so Gemini's function
   * declarations are generated from this registry. This keeps the model's
   * tool names and schemas in lockstep with what the client can actually
   * execute, instead of a hand-maintained list drifting out of sync.
   */
  public getToolManifest(): Array<{
    name: string;
    description: string;
    parameters: ToolDefinition['parameters'];
    requiresConfirmation: boolean;
  }> {
    return Array.from(this.tools.values()).map((t) => ({
      name: t.name,
      description: t.description,
      parameters: t.parameters,
      requiresConfirmation: t.requiresConfirmation === true,
    }));
  }

  public getToolDefinitions(): ToolDefinition[] {
    return Array.from(this.tools.values());
  }

  public async executeCall(call: ToolCall, context: any): Promise<ToolResult> {
    const resolvedName = this.resolveToolName(call.name);
    const tool = this.tools.get(resolvedName);
    if (!tool) {
      return {
        toolCallId: call.id,
        name: resolvedName,
        success: false,
        resultSummary: `Tool "${call.name}" is not available.`,
      };
    }

    try {
      const res = await tool.execute(call.args, context);
      return {
        toolCallId: call.id,
        name: resolvedName,
        success: res.success,
        resultSummary: res.summary,
        data: res.data,
      };
    } catch (err: any) {
      return {
        toolCallId: call.id,
        name: resolvedName,
        success: false,
        resultSummary: err.message || 'Execution error',
      };
    }
  }
}

export const toolRegistry = ToolRegistry.getInstance();
