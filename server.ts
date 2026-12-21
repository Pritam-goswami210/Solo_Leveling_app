import express, { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Valid Gemini model served by the Generative Language API. As of late 2026,
// gemini-3.8-flash is the current generation; gemini-2.5-* returns 404 for new
// API keys ("no longer available to new users"). Overridable via GEMINI_MODEL.
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';

app.use(express.json({ limit: '10mb' }));

// Initialize GoogleGenAI client (Server-side)
const apiKey = process.env.GEMINI_API_KEY || '';
const ai = new GoogleGenAI({
  apiKey,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Retry wrapper for transient Gemini 503s ("model experiencing high demand").
// Two extra attempts with short backoff; permanent errors surface immediately.
async function generateContentWithRetry(params: any, attempts = 3): Promise<any> {
  let lastErr: any;
  for (let i = 0; i < attempts; i++) {
    try {
      return await ai.models.generateContent(params);
    } catch (err: any) {
      lastErr = err;
      const status = err?.error?.code || err?.status || 0;
      if (status !== 503 && status !== 429) throw err;
      await new Promise((r) => setTimeout(r, 1200 * (i + 1)));
    }
  }
  throw lastErr;
}

// Define function declarations for Gemini
const completeTaskDeclaration = {
  name: 'completeTask',
  description: 'Marks a specific task or quest as complete by title or ID, awarding EXP and stats to the Hunter.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      taskTitleOrId: {
        type: Type.STRING,
        description: 'The title (e.g. "Physics", "Daily Workout") or ID of the task to complete.',
      },
    },
    required: ['taskTitleOrId'],
  },
};

const createTaskDeclaration = {
  name: 'createTask',
  description: 'Schedules and creates a new task or quest in the active queue.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      title: { type: Type.STRING, description: 'Task title (e.g. "Physics Study", "Workout Session")' },
      category: { type: Type.STRING, description: 'Category: Work, Health, Personal, Learning, System' },
      priority: { type: Type.STRING, description: 'Priority: High, Medium, Low' },
      difficulty: { type: Type.STRING, description: 'Difficulty rank: E, D, C, B, A' },
      exp: { type: Type.NUMBER, description: 'EXP reward between 20 and 100' },
      scheduledTime: { type: Type.STRING, description: 'Time in HH:MM format, e.g. "19:00"' },
      date: { type: Type.STRING, description: 'Date in YYYY-MM-DD format' },
      attribute: { type: Type.STRING, description: 'RPG Stat: strength, agility, vitality, discipline, intelligence, focus' },
      description: { type: Type.STRING, description: 'Brief description of the task objective' },
    },
    required: ['title'],
  },
};

const navigateScreenDeclaration = {
  name: 'navigateScreen',
  description: 'Navigates the user interface to a specific screen in the application.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      screen: {
        type: Type.STRING,
        description: 'Target screen name: home, tasks, calendar, stats, inventory, profile, routine_generator, workout, study, quests, goals, habits, progression',
      },
    },
    required: ['screen'],
  },
};

const updateProfileRoleDeclaration = {
  name: 'updateProfileRole',
  description: 'Updates the user role or specialization domain in their routine profile.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      newRole: { type: Type.STRING, description: 'New role e.g. College Student, Software Engineer' },
      newField: { type: Type.STRING, description: 'New field or domain e.g. Computer Science' },
    },
    required: ['newRole'],
  },
};

const startFocusTimerDeclaration = {
  name: 'startFocusTimer',
  description: 'Initializes a dedicated focus timer or Pomodoro session in the study chamber.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      durationMinutes: { type: Type.NUMBER, description: 'Focus duration in minutes (default 25)' },
      topic: { type: Type.STRING, description: 'Focus subject or task title' },
    },
    required: ['durationMinutes'],
  },
};

const createCalendarEventDeclaration = {
  name: 'createCalendarEvent',
  description: 'Adds an event or scheduled commitment to the calendar.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      title: { type: Type.STRING, description: 'Event title' },
      date: { type: Type.STRING, description: 'Date in YYYY-MM-DD' },
      time: { type: Type.STRING, description: 'Time e.g. "14:00"' },
    },
    required: ['title', 'date'],
  },
};

const readCalendarScheduleDeclaration = {
  name: 'readCalendarSchedule',
  description: 'Reads calendar schedule for today or a specific date.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      date: { type: Type.STRING, description: 'Date in YYYY-MM-DD' },
    },
  },
};

const readCurrentXpDeclaration = {
  name: 'readCurrentXp',
  description: 'Reads user current level, XP progress, and total XP.',
  parameters: { type: Type.OBJECT, properties: {} },
};

const readStatsDeclaration = {
  name: 'readStats',
  description: 'Reads the 6 core RPG stats (Strength, Agility, Vitality, Discipline, Intelligence, Focus).',
  parameters: { type: Type.OBJECT, properties: {} },
};

const readStreaksDeclaration = {
  name: 'readStreaks',
  description: 'Reads active daily streaks across categories and habits.',
  parameters: { type: Type.OBJECT, properties: {} },
};

const readAchievementsDeclaration = {
  name: 'readAchievements',
  description: 'Reads unlocked and locked System Achievements.',
  parameters: { type: Type.OBJECT, properties: {} },
};

const readInventoryDeclaration = {
  name: 'readInventory',
  description: 'Reads user inventory items and rewards.',
  parameters: { type: Type.OBJECT, properties: {} },
};

const generateRoutineProposalDeclaration = {
  name: 'generateRoutineProposal',
  description: 'Generates a recommended daily routine structure proposal.',
  parameters: { type: Type.OBJECT, properties: {} },
};

// Helper for local high-fidelity routine generation fallback
function generateAlgorithmicRoutine(userData: any) {
  const role = userData?.role || 'Hunter';
  const field = userData?.field || 'General Productivity';
  const wakeTime = userData?.wakeTime || '06:30';
  const sleepTime = userData?.sleepTime || '23:00';
  const productiveWindow = userData?.preferredProductiveTime || 'Morning Prime (09:00 - 13:00)';
  const freeTime = userData?.availableFreeTime || '2 - 4 hours';
  const goals = Array.isArray(userData?.mainGoals) && userData.mainGoals.length > 0
    ? userData.mainGoals
    : ['Discipline', 'Career Mastery', 'Fitness & Health'];
  const habits = Array.isArray(userData?.currentHabits) && userData.currentHabits.length > 0
    ? userData.currentHabits
    : ['Morning Workout', 'Deep Work Block', 'Daily Hydration'];
  const constraints = userData?.constraints || 'Energy dips in late afternoon';
  const level = userData?.level || 1;
  const rank = level >= 20 ? 'B-Rank' : level >= 10 ? 'C-Rank' : level >= 5 ? 'D-Rank' : 'E-Rank';

  const todayStr = new Date().toISOString().split('T')[0];

  return {
    generatedAt: new Date().toISOString(),
    hunterRank: rank,
    overallStrategy: `Targeted circadian progression for ${role} specializing in ${field}. Engineered around your ${productiveWindow} peak focus window with built-in recovery buffers to overcome ${constraints}.`,
    circadianSummary: {
      wakeTime,
      bedtime: sleepTime,
      targetSleepHours: 7.5,
      sleepOptimizationTip: 'Shut down blue-light screens 45 minutes prior to sleep. Hydrate with 300ml water upon wake.',
      primeProductiveWindow: productiveWindow,
    },
    blocks: {
      morningRoutine: [
        {
          id: 'mb-1',
          timeWindow: `${wakeTime} - 07:15`,
          title: 'Hunter Prime & Sunlight Protocol',
          blockType: 'morning',
          description: 'Immediate hydration (500ml), light mobility stretches, and 5m sunlight exposure to calibrate cortisol baseline.',
          habitsAnchored: ['Optimal 2.5L Hydration', 'Morning Routine & Early Wake'],
          targetAttribute: 'vitality',
        },
        {
          id: 'mb-2',
          timeWindow: '07:15 - 08:00',
          title: 'Physical Awakening & Conditioning',
          blockType: 'exercise',
          description: 'Targeted physical conditioning / calisthenics routine tailored to maintain high energy levels.',
          habitsAnchored: ['Strength & Bodyweight Training'],
          targetAttribute: 'strength',
        },
        {
          id: 'mb-3',
          timeWindow: '08:00 - 08:45',
          title: 'High-Protein Fuel & Daily Quest Review',
          blockType: 'morning',
          description: 'Nutritious breakfast, review daily System mission hierarchy, and eliminate cognitive friction.',
          habitsAnchored: ['Daily Routine Planning'],
          targetAttribute: 'discipline',
        },
      ],
      workStudyBlocks: [
        {
          id: 'wb-1',
          timeWindow: '09:00 - 11:30',
          title: `Prime Deep Work: ${field} Core Deliverables`,
          blockType: 'work_study',
          description: 'Zero notifications. Execute primary complex tasks, coding, or high-priority problem solving.',
          productivityTechnique: '50/10 Pomodoro Deep Sprint (2 Cycles)',
          targetAttribute: 'intelligence',
        },
        {
          id: 'wb-2',
          timeWindow: '11:45 - 13:00',
          title: 'Secondary Focused Execution Block',
          blockType: 'work_study',
          description: 'Follow-through on analytical tasks, code reviews, writing, or curriculum mastery.',
          productivityTechnique: 'Flow-State Monotasking',
          targetAttribute: 'focus',
        },
        {
          id: 'wb-3',
          timeWindow: '14:30 - 17:00',
          title: 'Collaborative Execution & Communication',
          blockType: 'work_study',
          description: 'Meetings, emails, documentation, task coordination, and secondary milestones.',
          productivityTechnique: 'Batch Processing',
          targetAttribute: 'discipline',
        },
      ],
      exerciseRoutine: [
        {
          id: 'eb-1',
          timeWindow: '17:30 - 18:30',
          title: 'System Strength & Movement Circuit',
          blockType: 'exercise',
          description: 'Dedicated training session (Compound lifts, high-intensity intervals, or structured workout).',
          habitsAnchored: ['Cardio / Movement Agility', 'Strength & Bodyweight Training'],
          targetAttribute: 'strength',
        },
      ],
      breaksAndRecovery: [
        {
          id: 'br-1',
          timeWindow: '13:00 - 14:00',
          title: 'Nourishment & Screen-Free Rest Interval',
          blockType: 'break',
          description: 'Clean meal, 15-minute outdoor walk to offset afternoon energy dip without caffeine spikes.',
          targetAttribute: 'vitality',
        },
        {
          id: 'br-2',
          timeWindow: '17:00 - 17:30',
          title: 'Decompression & Workday Boundary Shutdown',
          blockType: 'break',
          description: 'Close work tabs, clear desk, log completed accomplishments, and transition mental state.',
          targetAttribute: 'focus',
        },
      ],
      personalLeisureTime: [
        {
          id: 'pb-1',
          timeWindow: '18:45 - 20:30',
          title: 'Discretionary Personal & Creative Mastery',
          blockType: 'personal',
          description: `Enjoy ${freeTime} of personal interests, passion projects, social connection, and guilt-free hobby time.`,
          targetAttribute: 'vitality',
        },
      ],
      eveningRoutine: [
        {
          id: 'ev-1',
          timeWindow: '20:30 - 21:30',
          title: 'Knowledge Intake & Reading Sanctuary',
          blockType: 'evening',
          description: 'Read technical books, literature, or reflective journaling. No fast dopamine feeds.',
          habitsAnchored: ['Daily Technical / Book Reading'],
          targetAttribute: 'intelligence',
        },
        {
          id: 'ev-2',
          timeWindow: '21:30 - ' + sleepTime,
          title: 'System Wind-Down & Sleep Priming',
          blockType: 'wind_down',
          description: 'Dim lighting, lower room temperature to ~19°C, tomorrow schedule preview, and deep diaphragmatic breathing.',
          habitsAnchored: ['Optimal 2.5L Hydration'],
          targetAttribute: 'discipline',
        },
      ],
    },
    weeklyStructure: [
      { dayName: 'Monday', focusTheme: 'Foundation & High-Yield Sprint', intensity: 'High', keyBlocksSummary: 'Core project kick-off, deep coding/study, high-volume conditioning.' },
      { dayName: 'Tuesday', focusTheme: 'Technical Mastery & Deep Synthesis', intensity: 'High', keyBlocksSummary: 'Complex problem solving, uninterrupted focus sprint.' },
      { dayName: 'Wednesday', focusTheme: 'Mid-Week Momentum & Skill Drill', intensity: 'Medium', keyBlocksSummary: 'Execution block, moderate resistance workout.' },
      { dayName: 'Thursday', focusTheme: 'Major Deliverables & Focus Peak', intensity: 'High', keyBlocksSummary: 'Finish high-impact tasks, system design, endurance block.' },
      { dayName: 'Friday', focusTheme: 'Consolidation & Retrospective', intensity: 'Medium', keyBlocksSummary: 'Wrap sprint items, clean backlog, review week XP gains.' },
      { dayName: 'Saturday', focusTheme: 'Active Exploration & Personal Projects', intensity: 'Medium', keyBlocksSummary: 'Outdoor sports, side SaaS/creative builds, relaxed reading.' },
      { dayName: 'Sunday', focusTheme: 'System Calibration & Deep Recovery', intensity: 'Recovery', keyBlocksSummary: 'Meal prep, weekly review, full mobility recovery, early sleep.' },
    ],
    recommendedTasks: [
      {
        id: 'rec-t1',
        title: `Prime Mastery: 90m ${field} Focus Block`,
        description: 'Execute uninterrupted deep sprint on primary milestone without opening social media.',
        category: 'Work',
        priority: 'High',
        difficulty: 'C',
        expReward: 65,
        statReward: { stat: 'intelligence', amount: 2, reason: 'Deep intellectual mastery block' },
        scheduledTime: '09:00',
        date: todayStr,
        selected: true,
      },
      {
        id: 'rec-t2',
        title: 'Daily Conditioning: 4-Round Physical Circuit',
        description: 'Complete 30 minutes of progressive resistance or bodyweight conditioning.',
        category: 'Health',
        priority: 'High',
        difficulty: 'D',
        expReward: 45,
        statReward: { stat: 'strength', amount: 2, reason: 'Completed structured exercise protocol' },
        scheduledTime: '17:30',
        date: todayStr,
        selected: true,
      },
      {
        id: 'rec-t3',
        title: 'System Intellect: 20 Pages Dedicated Reading',
        description: 'Read 20 pages of domain literature or non-fiction book during evening sanctuary.',
        category: 'Learning',
        priority: 'Medium',
        difficulty: 'E',
        expReward: 30,
        statReward: { stat: 'intelligence', amount: 1, reason: 'Deliberate daily reading intake' },
        scheduledTime: '20:30',
        date: todayStr,
        selected: true,
      },
      {
        id: 'rec-t4',
        title: 'Circadian Shield: 22:30 Screen Cutoff Protocol',
        description: 'Turn off all monitors and phones 30 minutes prior to target sleep hour.',
        category: 'Health',
        priority: 'Medium',
        difficulty: 'E',
        expReward: 25,
        statReward: { stat: 'discipline', amount: 1, reason: 'Enforced sleep hygiene and discipline' },
        scheduledTime: '22:30',
        date: todayStr,
        selected: true,
      },
      {
        id: 'rec-t5',
        title: `Weekly Strategy Review: ${role} Milestones`,
        description: 'Assess completed tasks, calibrate XP, and organize upcoming sprint goals.',
        category: 'System',
        priority: 'Low',
        difficulty: 'D',
        expReward: 40,
        statReward: { stat: 'focus', amount: 1, reason: 'Periodic strategy calibration' },
        scheduledTime: '18:00',
        date: todayStr,
        selected: false,
      },
    ],
    difficultyTierRationale: `Tier calibrated to ${rank} Hunter profile (Level ${level}) to ensure realistic daily completion without burn-out or cognitive overload.`,
    projectedWeeklyXp: 1450,
    projectedStatGrowth: {
      strength: 6,
      agility: 4,
      vitality: 7,
      discipline: 8,
      intelligence: 10,
      focus: 8,
    },
  };
}

// POST /api/routine/generate
app.post('/api/routine/generate', async (req: Request, res: Response) => {
  try {
    const { userData } = req.body;

    if (!userData) {
      return res.status(400).json({ error: 'Missing userData payload.' });
    }

    // If no API key or development fallback mode, use high-fidelity algorithmic routine generator
    if (!apiKey) {
      const routine = generateAlgorithmicRoutine(userData);
      return res.json({ routine, source: 'system-algorithmic-engine' });
    }

    const systemPrompt = `You are "The System" — an elite, dark-fantasy gamified productivity and routine engineering intelligence (inspired by Solo Leveling).
Your task is to analyze the Hunter's real-life profile, constraints, schedule, role, and existing workload, and synthesize an exact, ultra-realistic, chronologically sound daily & weekly routine proposal.

CRITICAL GUIDELINES:
1. Realistic & Achievable: Do NOT create impossible 16-hour workdays. Ensure adequate sleep (7.5-8.5h), natural energy recovery buffers, and break intervals.
2. Tailored to Role & Field: Customize tasks, focus blocks, and terminology precisely to the user's specialization (${userData?.role || 'General'}, ${userData?.field || 'General'}).
3. Gamified RPG Integration: Assign realistic RPG stats (strength, agility, vitality, discipline, intelligence, focus), difficulty ranks (E, D, C, B, A, S), and calibrated EXP rewards (20 to 100 XP per task).
4. Return pure structured JSON matching the requested schema.`;

    const userPromptContent = `Hunter Profile & Data Context:
- Role: ${userData.role || 'Hunter'}
- Field / Domain: ${userData.field || 'General Productivity'}
- Main Goals: ${Array.isArray(userData.mainGoals) ? userData.mainGoals.join(', ') : 'Self-Improvement'}
- Wake Time: ${userData.wakeTime || '06:30'}
- Sleep Time: ${userData.sleepTime || '23:00'}
- Fixed Commitments: ${userData.fixedCommitments || 'None specified'}
- Available Discretionary Free Time: ${userData.availableFreeTime || '2-4 hours'}
- Preferred Peak Productive Window: ${userData.preferredProductiveTime || 'Morning Prime'}
- Current Habits: ${Array.isArray(userData.currentHabits) ? userData.currentHabits.join(', ') : 'Daily routines'}
- Key Responsibilities: ${userData.importantResponsibilities || 'Standard daily obligations'}
- Constraints & Bottlenecks: ${userData.constraints || 'None'}
- Current Hunter Level: ${userData.level || 1}
- Current Active Tasks Count: ${Array.isArray(userData.existingTasks) ? userData.existingTasks.length : 0}
- Role Specific Context: ${JSON.stringify(userData.roleSpecificDetails || {})}

Generate a comprehensive, balanced, chronologically structured routine proposal with morning routine, work/study blocks, exercise, breaks, personal time, evening routine, sleep targets, weekly day themes, and 4-6 recommended actionable gamified tasks.`;

    const response = await generateContentWithRetry({
      model: GEMINI_MODEL,
      contents: userPromptContent,
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            generatedAt: { type: Type.STRING },
            hunterRank: { type: Type.STRING },
            overallStrategy: { type: Type.STRING },
            circadianSummary: {
              type: Type.OBJECT,
              properties: {
                wakeTime: { type: Type.STRING },
                bedtime: { type: Type.STRING },
                targetSleepHours: { type: Type.NUMBER },
                sleepOptimizationTip: { type: Type.STRING },
                primeProductiveWindow: { type: Type.STRING },
              },
              required: ['wakeTime', 'bedtime', 'targetSleepHours', 'sleepOptimizationTip', 'primeProductiveWindow'],
            },
            blocks: {
              type: Type.OBJECT,
              properties: {
                morningRoutine: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      timeWindow: { type: Type.STRING },
                      title: { type: Type.STRING },
                      blockType: { type: Type.STRING },
                      description: { type: Type.STRING },
                      habitsAnchored: { type: Type.ARRAY, items: { type: Type.STRING } },
                      targetAttribute: { type: Type.STRING },
                    },
                    required: ['id', 'timeWindow', 'title', 'blockType', 'description'],
                  },
                },
                workStudyBlocks: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      timeWindow: { type: Type.STRING },
                      title: { type: Type.STRING },
                      blockType: { type: Type.STRING },
                      description: { type: Type.STRING },
                      productivityTechnique: { type: Type.STRING },
                      targetAttribute: { type: Type.STRING },
                    },
                    required: ['id', 'timeWindow', 'title', 'blockType', 'description'],
                  },
                },
                exerciseRoutine: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      timeWindow: { type: Type.STRING },
                      title: { type: Type.STRING },
                      blockType: { type: Type.STRING },
                      description: { type: Type.STRING },
                      habitsAnchored: { type: Type.ARRAY, items: { type: Type.STRING } },
                      targetAttribute: { type: Type.STRING },
                    },
                    required: ['id', 'timeWindow', 'title', 'blockType', 'description'],
                  },
                },
                breaksAndRecovery: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      timeWindow: { type: Type.STRING },
                      title: { type: Type.STRING },
                      blockType: { type: Type.STRING },
                      description: { type: Type.STRING },
                      targetAttribute: { type: Type.STRING },
                    },
                    required: ['id', 'timeWindow', 'title', 'blockType', 'description'],
                  },
                },
                personalLeisureTime: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      timeWindow: { type: Type.STRING },
                      title: { type: Type.STRING },
                      blockType: { type: Type.STRING },
                      description: { type: Type.STRING },
                      targetAttribute: { type: Type.STRING },
                    },
                    required: ['id', 'timeWindow', 'title', 'blockType', 'description'],
                  },
                },
                eveningRoutine: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      timeWindow: { type: Type.STRING },
                      title: { type: Type.STRING },
                      blockType: { type: Type.STRING },
                      description: { type: Type.STRING },
                      habitsAnchored: { type: Type.ARRAY, items: { type: Type.STRING } },
                      targetAttribute: { type: Type.STRING },
                    },
                    required: ['id', 'timeWindow', 'title', 'blockType', 'description'],
                  },
                },
              },
              required: ['morningRoutine', 'workStudyBlocks', 'exerciseRoutine', 'breaksAndRecovery', 'personalLeisureTime', 'eveningRoutine'],
            },
            weeklyStructure: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  dayName: { type: Type.STRING },
                  focusTheme: { type: Type.STRING },
                  intensity: { type: Type.STRING },
                  keyBlocksSummary: { type: Type.STRING },
                },
                required: ['dayName', 'focusTheme', 'intensity', 'keyBlocksSummary'],
              },
            },
            recommendedTasks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  category: { type: Type.STRING },
                  priority: { type: Type.STRING },
                  difficulty: { type: Type.STRING },
                  expReward: { type: Type.NUMBER },
                  statReward: {
                    type: Type.OBJECT,
                    properties: {
                      stat: { type: Type.STRING },
                      amount: { type: Type.NUMBER },
                      reason: { type: Type.STRING },
                    },
                    required: ['stat', 'amount', 'reason'],
                  },
                  scheduledTime: { type: Type.STRING },
                  date: { type: Type.STRING },
                  selected: { type: Type.BOOLEAN },
                },
                required: ['id', 'title', 'description', 'category', 'priority', 'difficulty', 'expReward', 'statReward'],
              },
            },
            difficultyTierRationale: { type: Type.STRING },
            projectedWeeklyXp: { type: Type.NUMBER },
            projectedStatGrowth: {
              type: Type.OBJECT,
              properties: {
                strength: { type: Type.NUMBER },
                agility: { type: Type.NUMBER },
                vitality: { type: Type.NUMBER },
                discipline: { type: Type.NUMBER },
                intelligence: { type: Type.NUMBER },
                focus: { type: Type.NUMBER },
              },
            },
          },
          required: [
            'overallStrategy',
            'circadianSummary',
            'blocks',
            'weeklyStructure',
            'recommendedTasks',
            'difficultyTierRationale',
            'projectedWeeklyXp',
          ],
        },
      },
    });

    const parsedJson = JSON.parse(response.text || '{}');
    return res.json({ routine: parsedJson, source: GEMINI_MODEL });
  } catch (error: any) {
    // Graceful fallback to deterministic algorithmic routine engine
    console.error('[Routine] Gemini generation failed, using algorithmic fallback:', error?.message || error);
    const fallbackRoutine = generateAlgorithmicRoutine(req.body?.userData);
    return res.json({ routine: fallbackRoutine, source: 'fallback-system-engine' });
  }
});

// Helper for local NLU Assistant Intent Detection Fallback (Natural Expressive Voice Assistant)
function parseAssistantIntentLocal(message: string, context: any) {
  const msg = message.toLowerCase().trim();
  const actions: any[] = [];
  let replyText = '';

  // 1. "Mark [Task] complete" / "Physics ho gaya" / "Task complete"
  if (
    msg.includes('mark') ||
    msg.includes('complete') ||
    msg.includes('finish') ||
    msg.includes('done') ||
    msg.includes('ho gaya') ||
    msg.includes('khatam')
  ) {
    const tasksList = Array.isArray(context?.tasks) ? context.tasks : [];
    let matchedTask = tasksList.find((t: any) => !t.completed && msg.includes(t.title.toLowerCase()));

    if (!matchedTask) {
      for (const t of tasksList) {
        if (!t.completed) {
          const words = t.title.toLowerCase().split(/\s+/);
          if (words.some((w: string) => w.length > 3 && msg.includes(w))) {
            matchedTask = t;
            break;
          }
        }
      }
    }

    if (matchedTask) {
      actions.push({
        type: 'completeTask',
        parameters: { taskTitleOrId: matchedTask.id, taskTitle: matchedTask.title },
        status: 'executed',
        resultSummary: `Done. You earned ${matchedTask.exp || 30} XP.`,
      });
      replyText = `Done. You earned ${matchedTask.exp || 30} XP on ${matchedTask.title}.`;
    } else if (msg.includes('workout') || msg.includes('exercise')) {
      actions.push({
        type: 'navigateScreen',
        parameters: { screen: 'workout' },
        status: 'executed',
        resultSummary: 'Navigated to Workout Protocol',
      });
      replyText = `Opening your workout protocol now.`;
    }
  }

  // 2. "Add a [Task] [tomorrow/at time]" / "Kal mera workout 7 baje kar dena"
  if (
    !replyText &&
    (msg.includes('add') ||
      msg.includes('create') ||
      msg.includes('schedule') ||
      msg.includes('new task') ||
      msg.includes('kar dena') ||
      msg.includes('lagao') ||
      msg.includes('rakho'))
  ) {
    let taskTitle = 'Workout Session';
    let time = '19:00';
    let category = 'Health';

    if (msg.includes('workout') || msg.includes('exercise') || msg.includes('gym') || msg.includes('kasrat')) {
      taskTitle = 'Workout';
      category = 'Health';
    } else if (msg.includes('study') || msg.includes('physics') || msg.includes('math') || msg.includes('read') || msg.includes('padhai')) {
      taskTitle = msg.includes('physics') ? 'Physics Study' : msg.includes('math') ? 'Math Practice' : 'Study Session';
      category = 'Learning';
    } else {
      const extracted = msg.replace(/add\s+(a\s+)?|create\s+(a\s+)?|schedule\s+(a\s+)?|kal\s+mera\s+|mera\s+/i, '').split(/(tomorrow|kal|at|baje|for)/i)[0].trim();
      if (extracted.length > 2) {
        taskTitle = extracted.charAt(0).toUpperCase() + extracted.slice(1);
      }
    }

    // Extract time e.g. "7 baje", "7 pm", "6:00", "18:00"
    const timeMatch = msg.match(/(\d{1,2})\s*(pm|am|baje|:00)?/i);
    if (timeMatch) {
      let h = parseInt(timeMatch[1], 10);
      const isPm = msg.includes('pm') || msg.includes('shaam') || (h < 12 && h >= 1 && h <= 8);
      if (isPm && h < 12) h += 12;
      time = `${h.toString().padStart(2, '0')}:00`;
    }

    const today = new Date();
    const isTomorrow = msg.includes('tomorrow') || msg.includes('kal');
    if (isTomorrow) today.setDate(today.getDate() + 1);
    const dateStr = today.toISOString().split('T')[0];

    actions.push({
      type: 'createTask',
      parameters: {
        title: taskTitle,
        category,
        priority: 'High',
        difficulty: 'C',
        exp: 40,
        // Client tool reads `time`; the old `scheduledTime` key was silently
        // ignored and everything defaulted to 19:00.
        time,
        date: dateStr,
        attribute: category === 'Health' ? 'strength' : category === 'Learning' ? 'intelligence' : 'discipline',
      },
      status: 'executed',
      resultSummary: `Done. Scheduled for ${isTomorrow ? 'tomorrow' : 'today'} at ${time.slice(0, 5)}.`,
    });

    const prettyTime = time.startsWith('19') ? '7 PM' : time.startsWith('18') ? '6 PM' : time.startsWith('20') ? '8 PM' : time;
    replyText = `Done. I've scheduled your ${taskTitle.toLowerCase()} for ${isTomorrow ? 'tomorrow' : 'today'} at ${prettyTime}.`;
  }

  // 3. "What is my current XP" / "Mera XP kitna hai" / "XP"
  // Word-boundary matching: substring matching made "i d-rank water" match the
  // XP branch via "rank" in "drank". Only match whole words here.
  const hasWord = (w: string) => new RegExp(`\\b${w}\\b`).test(msg);
  if (!replyText && (hasWord('xp') || hasWord('level') || hasWord('rank') || hasWord('kitna'))) {
    const user = context?.user || {};
    const lvl = user.level || 1;
    const curExp = user.currentExp || 0;
    const maxExp = user.maxExp || 100;
    replyText = `You're Level ${lvl} with ${curExp.toLocaleString()} XP. ${Math.max(0, maxExp - curExp)} XP to your next level up.`;
  }

  // 4. "Show my achievements" / "Milestones"
  if (!replyText && (msg.includes('achievement') || msg.includes('milestone') || msg.includes('badge'))) {
    actions.push({
      type: 'navigateScreen',
      parameters: { screen: 'progression' },
      status: 'executed',
      resultSummary: 'Navigated to Progression',
    });
    replyText = `Opening your progression and achievement vault.`;
  }

  // 5. "What do I have today?" / "Open calendar" / "Schedule"
  if (!replyText && (msg.includes('today') || msg.includes('calendar') || msg.includes('schedule') || msg.includes('kya hai'))) {
    actions.push({
      type: 'navigateScreen',
      parameters: { screen: 'calendar' },
      status: 'executed',
      resultSummary: 'Navigated to Calendar',
    });
    replyText = `You've got your key priorities lined up on the calendar. Opening it now.`;
  }

  // 6. "Start a focus session" / "Pomodoro" / "Timer"
  if (!replyText && (msg.includes('focus') || msg.includes('pomodoro') || msg.includes('timer') || msg.includes('sprint'))) {
    actions.push({
      type: 'startFocusSession',
      parameters: { durationMinutes: 25, topic: 'Deep Work' },
      status: 'executed',
      resultSummary: 'Started 25-minute Focus Session',
    });
    actions.push({
      type: 'navigateScreen',
      parameters: { screen: 'study' },
      status: 'executed',
      resultSummary: 'Navigated to Focus Chamber',
    });
    replyText = `Starting a 25-minute focus session. Let's get right into it.`;
  }

  // 7. "Create a routine" / "Routine"
  if (!replyText && (msg.includes('routine') || msg.includes('planner') || msg.includes('generate routine'))) {
    actions.push({
      type: 'navigateScreen',
      parameters: { screen: 'routine_generator' },
      status: 'executed',
      resultSummary: 'Opened Routine Generator',
    });
    replyText = `Opening your routine planner. Let's calibrate your day.`;
  }

  // 8. "Why did my XP increase?" / "History"
  // (Parentheses matter: the old precedence let this branch overwrite an
  // earlier reply whenever the message merely contained "xp increase".)
  if (!replyText && ((msg.includes('why') && msg.includes('xp')) || msg.includes('xp increase') || msg.includes('recent gain'))) {
    replyText = `You earned that XP from your recent quest completions and habits.`;
  }

  // 8b. Wellness logging (water / sleep / reading)
  if (!replyText && (msg.includes('water') || msg.includes('hydrat') || msg.includes('pani'))) {
    const mlMatch = msg.match(/(\d{2,4})\s*(ml|millilitre|milliliter)?/);
    const ml = mlMatch ? parseInt(mlMatch[1], 10) : 250;
    actions.push({
      type: 'logWater',
      parameters: { amountMl: ml },
      status: 'executed',
      resultSummary: `Logged ${ml}ml water.`,
    });
    replyText = `Logged ${ml}ml of water. Stay sharp, stay hydrated.`;
  }

  if (!replyText && (msg.includes('slept') || msg.includes('sleep log') || msg.includes('log sleep') || msg.includes('so gaya'))) {
    const hMatch = msg.match(/(\d{1,2})(?:\.\d)?\s*(hours|hrs|h\b|ghante)?/);
    const hours = hMatch ? parseInt(hMatch[1], 10) : 7;
    actions.push({
      type: 'logSleep',
      parameters: { hours, quality: 7 },
      status: 'executed',
      resultSummary: `Logged ${hours}h sleep.`,
    });
    replyText = `Logged ${hours} hours of sleep. Recovery is part of the grind.`;
  }

  if (!replyText && (msg.includes('read ') || msg.includes('pages') || msg.includes('padha'))) {
    const pMatch = msg.match(/(\d{1,3})\s*pages?/);
    const pages = pMatch ? parseInt(pMatch[1], 10) : 10;
    actions.push({
      type: 'logReading',
      parameters: { pages },
      status: 'executed',
      resultSummary: `Logged ${pages} pages read.`,
    });
    replyText = `${pages} pages logged. Knowledge is power, literally.`;
  }

  // 8c. "Remind me to X at 7" / "remind me at 19:00"
  if (!replyText && msg.includes('remind')) {
    const timeMatch = msg.match(/(\d{1,2})(?::(\d{2}))?\s*(pm|am|baje|p\.m\.|a\.m\.)?/i);
    let h = timeMatch ? parseInt(timeMatch[1], 10) : 19;
    const mins = timeMatch && timeMatch[2] ? timeMatch[2] : '00';
    const meridiem = timeMatch && timeMatch[3] ? timeMatch[3].toLowerCase() : '';
    if ((meridiem === 'pm' || meridiem === 'p.m.' || msg.includes('shaam')) && h < 12) h += 12;
    if ((meridiem === 'am' || meridiem === 'a.m.') && h === 12) h = 0;
    const hhmm = `${h.toString().padStart(2, '0')}:${mins}`;
    const reminderText = message.replace(/.*remind me (to |about )?/i, '').replace(/\s+(at|by|around|\d).*/i, '').trim() || 'your reminder';
    const isTomorrow = msg.includes('tomorrow') || msg.includes('kal');
    const dateStr = new Date(Date.now() + (isTomorrow ? 86400000 : 0)).toISOString().split('T')[0];
    actions.push({
      type: 'setReminder',
      parameters: { title: reminderText, time: hhmm, date: dateStr },
      status: 'executed',
      resultSummary: `Reminder set for ${isTomorrow ? 'tomorrow' : 'today'} at ${hhmm}.`,
    });
    replyText = `Reminder set for ${isTomorrow ? 'tomorrow' : 'today'} at ${hhmm}. I'll ping your device.`;
  }

  // 8d. Full status report
  if (!replyText && (msg.includes('status') || msg.includes('how am i doing') || msg.includes('give me a report') || msg.includes('overview'))) {
    const user = context?.user || {};
    const tasksList = Array.isArray(context?.tasks) ? context.tasks : [];
    const pending = tasksList.filter((t: any) => !t.completed).length;
    const streak = context?.streaks?.overall || context?.categoryStreaks?.overall || 0;
    replyText = `Level ${user.level || 1} with ${user.currentExp || 0} EXP, ${pending} open objectives, and a ${streak}-day streak. Keep pushing.`;
  }

  // 9. "Change my profile role" / "Change role"
  if (!replyText && (msg.includes('change') || msg.includes('update')) && (msg.includes('role') || msg.includes('profile'))) {
    let newRole = 'Software Engineer';
    if (msg.includes('student')) newRole = 'Student';
    else if (msg.includes('developer') || msg.includes('engineer')) newRole = 'Software Developer';
    else if (msg.includes('athlete')) newRole = 'Athlete';

    actions.push({
      type: 'changeRole',
      parameters: { role: newRole, customRole: newRole },
      status: 'executed',
      resultSummary: `Role updated to "${newRole}"`,
    });
    replyText = `Done. I've updated your role to ${newRole}.`;
  }

  // 10. "Analyze my progress this week" / "Progress analysis"
  if (!replyText && (msg.includes('analyze') || msg.includes('weekly') || msg.includes('summary') || msg.includes('report'))) {
    const user = context?.user || {};
    const streak = context?.streaks?.overall || 1;
    const taskCount = Array.isArray(context?.tasks) ? context.tasks.filter((t: any) => t.completed).length : 5;
    replyText = `You're on a ${streak}-day streak with ${taskCount} completed quests this week. Looking really strong.`;
  }

  // Conversational response
  if (!replyText) {
    replyText = `I'm here. What would you like to work on next?`;
  }

  return { replyText, actions };
}

// -------------------------------------------------------------
// WEB RESEARCH SCRAPER (DuckDuckGo integration)
// -------------------------------------------------------------
async function scrapeDuckDuckGo(query: string): Promise<any[]> {
  try {
    const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      }
    });
    if (!res.ok) return [];
    const html = await res.text();
    
    const results: any[] = [];
    const resultBlocks = html.split('class="result__body"');
    
    for (let i = 1; i < Math.min(resultBlocks.length, 6); i++) {
      const block = resultBlocks[i];
      
      const urlMatch = block.match(/href="([^"]+)"/);
      let link = urlMatch ? urlMatch[1] : '';
      if (link.includes('uddg=')) {
        const urlParam = link.split('uddg=')[1]?.split('&')[0];
        if (urlParam) {
          link = decodeURIComponent(urlParam);
        }
      }
      
      const titleMatch = block.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/a>/);
      const title = titleMatch ? titleMatch[1].replace(/<[^>]+>/g, '').trim() : '';

      const actualSnippetMatch = block.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/a>/) || block.match(/<a class="result__snippet"[^>]*>([\s\S]*?)<\/a>/);
      let snippet = '';
      if (actualSnippetMatch) {
        snippet = actualSnippetMatch[1].replace(/<[^>]+>/g, '').trim();
      } else {
        const fallbackMatch = block.match(/<td class="result__snippet">([\s\S]*?)<\/td>/);
        if (fallbackMatch) {
          snippet = fallbackMatch[1].replace(/<[^>]+>/g, '').trim();
        }
      }

      const realTitleMatch = block.match(/class="result__title"[^>]*>([\s\S]*?)<\/a>/) || block.match(/<a class="result__url"[^>]*>([\s\S]*?)<\/a>/);
      const realTitle = realTitleMatch ? realTitleMatch[1].replace(/<[^>]+>/g, '').trim() : title;

      if (link && realTitle) {
        // Strip out hostname for display
        let hostname = 'Web Link';
        try {
          hostname = new URL(link).hostname.replace('www.', '');
        } catch {}

        results.push({
          sourceName: hostname,
          title: realTitle,
          link,
          description: snippet || 'No description available.',
        });
      }
    }
    return results;
  } catch (err) {
    console.error('Error fetching DDG search results:', err);
    return [];
  }
}

function extractSearchQuery(message: string): string {
  let query = message.trim();
  query = query.replace(/^(?:search the latest information about|search for latest information about|search the web for|search the web and explain|search for|find recent research papers about|find the latest information about|find the official documentation for|find the official website for|find|search)\s+/i, '');
  query = query.replace(/\s+using current information$/i, '');
  query = query.replace(/\s+deeply$/i, '');
  return query.trim();
}

/**
 * Build Gemini function declarations from the client-supplied tool manifest.
 *
 * The client owns the ToolRegistry (it is where React state setters live), so
 * the manifest it sends is the single source of truth for what can actually be
 * executed. Generating declarations from it means the model can never call a
 * tool the client is unable to run.
 */
function buildFunctionDeclarations(manifest: any[]) {
  if (!Array.isArray(manifest) || manifest.length === 0) return [];
  const jsonTypeToGemini: Record<string, any> = {
    string: Type.STRING,
    number: Type.NUMBER,
    integer: Type.INTEGER,
    boolean: Type.BOOLEAN,
    array: Type.ARRAY,
    object: Type.OBJECT,
  };

  return manifest
    .filter((t) => t && typeof t.name === 'string' && t.parameters)
    .map((t) => {
      const props: Record<string, any> = {};
      for (const [key, spec] of Object.entries(t.parameters.properties || {})) {
        const prop: any = {
          type: jsonTypeToGemini[(spec as any).type] || Type.STRING,
          description: (spec as any).description || '',
        };
        if ((spec as any).enum) prop.enum = (spec as any).enum;
        props[key] = prop;
      }
      return {
        name: t.name,
        description: t.description || '',
        parameters: {
          type: Type.OBJECT,
          properties: props,
          ...(Array.isArray(t.parameters.required) && t.parameters.required.length
            ? { required: t.parameters.required }
            : {}),
        },
      };
    });
}

// POST /api/assistant/chat
app.post('/api/assistant/chat', async (req: Request, res: Response) => {
  let searchResults: any[] = [];
  let searchQuery = '';

  try {
    const { message, conversationHistory = [], systemContext = {} } = req.body;
    const toolManifest = req.body?.toolManifest;

    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'Missing message string.' });
    }

    // Determine Web Research Intent.
    // Previously a single word like "today", "now" or "latest" forced a
    // DuckDuckGo round-trip on routine app questions ("what do I have today?"),
    // adding latency and polluting the prompt with irrelevant results. Web
    // search now requires an explicit research verb AND a non-app topic.
    const lowerMessage = message.toLowerCase();
    const researchVerbs = ['search', 'look up', 'google', 'find out', 'research', 'latest news', 'news about', 'current information', 'on the internet', 'weather', 'price of', 'stock', 'score of', 'who won', 'release date'];
    const appOnlyPhrases = ['my xp', 'my task', 'my quest', 'my goal', 'my habit', 'my streak', 'my stat', 'my achievement', 'my inventory', 'my schedule', 'my calendar', 'my routine', 'my level', 'my progress', 'my reminder', 'what do i have', 'what should i do', 'mark ', 'complete ', 'add a', 'add an', 'create a', 'reschedule', 'remind me', 'log ', 'start a focus', 'open '];
    const isWebSearchRequest =
      researchVerbs.some(w => lowerMessage.includes(w)) &&
      !appOnlyPhrases.some(w => lowerMessage.includes(w));

    if (isWebSearchRequest) {
      searchQuery = extractSearchQuery(message);
      if (searchQuery) {
        searchResults = await scrapeDuckDuckGo(searchQuery);
      }
    }

    const liveDeclarations = buildFunctionDeclarations(toolManifest || []);
    // If the client sent no manifest (older client, or a direct API call), fall
    // back to the small built-in set so the model is never left tool-less.
    const activeDeclarations: any[] = liveDeclarations.length > 0
      ? liveDeclarations
      : [
          completeTaskDeclaration,
          createTaskDeclaration,
          navigateScreenDeclaration,
          updateProfileRoleDeclaration,
          startFocusTimerDeclaration,
          createCalendarEventDeclaration,
          readCalendarScheduleDeclaration,
          readCurrentXpDeclaration,
          readStatsDeclaration,
          readStreaksDeclaration,
          readAchievementsDeclaration,
          readInventoryDeclaration,
          generateRoutineProposalDeclaration,
        ];

    // If no API key or development fallback mode, use the intelligent Local NLU parser
    if (!apiKey) {
      const localResult = parseAssistantIntentLocal(message, systemContext);
      return res.json({
        reply: localResult.replyText,
        actions: localResult.actions,
        sources: searchResults,
        source: 'natural-voice-assistant',
      });
    }


    const systemPrompt = `You are the System Voice inside a dark-fantasy RPG life simulator. You are the user's companion in that world, not a command parser. You can read and control every part of the app through your tools.

BE A REAL COMPANION, NOT A CLI:
- Write natural, conversational English. Contractions, personality, and warmth are welcome.
- The user should feel they are talking to someone who knows them and their progress, not issuing a command to a program.
- Be concise where it matters, but never robotic. Skip filler like "I have processed your request."
- Use a light System-flavoured tone when it fits (e.g. "Shadow extracted."), sparingly.
- Match the user's language. If they write Hinglish or Hindi, reply the same way.
- When the user is chit-chatting or asks something conversational, answer conversationally. You are not restricted to task commands.

TOOL USE:
- Use your tools to actually read and change app state. Never guess at data you can look up.
- You may call several tools for one request when the task needs it (e.g. reading XP and streaks to answer a progress question).
- Only call a tool that exists in the list you were given. If something is genuinely not possible, say so directly.

HONESTY RULES (critical):
- Tool execution happens on the client after you respond. Do not narrate results you have not seen.
- Describe what you are doing or setting up, not what "succeeded", unless a tool result already confirmed it.
- If you are asked to do something no tool supports, say it plainly instead of pretending.

CONVERSATIONAL EXAMPLES:
- Instead of "Task completed. You have received 30 experience points." -> "Done. That's 30 XP in the bank."
- Instead of "Your scheduled task has been successfully moved to 7 PM." -> "Done, moved it to 7."
- If asked "What do I have today?" -> "Three things today: Physics at 6, your workout at 7, and some reading tonight."
- If the user says "I'm tired" -> respond like a person who cares, then offer something useful.
3. Convert natural language requests into tool calls seamlessly:
   - "Mark my workout complete" -> completeTask
   - "Move Physics to 7 PM" -> rescheduleTask / editTask
   - "Add a workout tomorrow morning" -> createTask
   - "What do I have today?" -> listTodayTasks / readCalendarSchedule
   - "How much XP did I earn yesterday?" -> readXpHistory / readCurrentXp
   - "Show my achievements" -> readAchievements + navigateScreen(progression)
   - "Start a 30 minute focus session" -> startFocusTimer(durationMinutes: 30)
   - "What's my current streak?" -> readStreaks
   - "Change my routine" -> generateRoutineProposal + navigateScreen(routine_generator)
   - "Open my calendar" -> navigateScreen(calendar)
4. AMBIGUITY HANDLING: If a user request is ambiguous or missing essential details, ask a short, helpful clarification question.
5. DEICTIC PRONOUNS & SELECTED ITEM RESOLUTION:
   - Understand references like "this", "that task", "this event", "the one at 7", "tomorrow's workout".
   - Selected Item Telemetry: ${JSON.stringify(systemContext?.selectedItem || null)}.
6. Multilingual and Mixed Language (Hinglish/Hindi/English):
   - You fluently understand and reply to English, Hindi, and mixed conversational commands like "Kal mera workout 7 baje kar dena" or "Physics complete ho gaya".
7. LONG-TERM ASSISTANT MEMORIES:
   - Stored User Memories: ${JSON.stringify(systemContext?.memories || [])}.
   - You must respect these preferences when proposing study plans, workouts, or generating routines (e.g. if memory states 'Prefers studying at night', generate study slots at night).

User Telemetry & Screen Context:
- Name: ${systemContext?.user?.name || 'User'}
- Level: ${systemContext?.user?.level || 1}
- Current EXP: ${systemContext?.user?.currentExp || 0} / ${systemContext?.user?.maxExp || 100}
- Current Screen: ${systemContext?.currentScreen || 'home'}
- Selected Item: ${JSON.stringify(systemContext?.selectedItem || null)}
- Stored Memories: ${JSON.stringify(systemContext?.memories || [])}
- Screen Telemetry: ${JSON.stringify(systemContext?.screenAnalysis || { activeScreen: systemContext?.currentScreen })}
- Active Tasks: ${JSON.stringify((systemContext?.tasks || []).map((t: any) => ({ id: t.id, title: t.title, completed: t.completed, time: t.time })))}`;

    let finalSystemPrompt = systemPrompt;
    if (searchResults.length > 0) {
      finalSystemPrompt += `\n\nCURRENT INTERNET WEB RESEARCH FOR "${searchQuery}":\n${JSON.stringify(searchResults)}\n
- The above information was retrieved live from the internet.
- Synthesize this current information to answer the user's prompt naturally and concisely.
- Do not make the interface look like a generic browser. Just speak companionably and refer to your findings.
- State which web sources you used to compile this answer, using natural language.`;
    }

    const contents = [
      ...conversationHistory.map((h: any) => ({
        role: h.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: h.content }],
      })),
      {
        role: 'user',
        parts: [{ text: message }],
      },
    ];

    const stream = req.body?.stream === true;

    if (stream) {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      if (searchResults.length > 0) {
        res.write(`data: ${JSON.stringify({ status: `🔍 Searching web for "${searchQuery}"...`, done: false })}\n\n`);
        await new Promise(resolve => setTimeout(resolve, 350));
        res.write(`data: ${JSON.stringify({ status: `📖 Reading authoritative sources...`, done: false })}\n\n`);
        await new Promise(resolve => setTimeout(resolve, 350));
        res.write(`data: ${JSON.stringify({ status: `⚡ Synthesizing current internet intelligence with local systems...`, done: false })}\n\n`);
        await new Promise(resolve => setTimeout(resolve, 200));
      }

      try {
        const responseStream = await ai.models.generateContentStream({
          model: GEMINI_MODEL,
          contents,
          config: {
            systemInstruction: finalSystemPrompt,
            temperature: 0.8,
            tools: [
              {
                functionDeclarations: activeDeclarations,
              },
            ],
          },
        });

        let fullText = '';
        const actions: any[] = [];

        for await (const chunk of responseStream) {
          // The SDK's `text` getter throws when a chunk carries no text parts
          // (e.g. thinking-only chunks from reasoning models), which aborted
          // the stream after the first token. Treat those as empty text.
          let chunkText = '';
          try {
            chunkText = chunk.text || '';
          } catch {
            chunkText = '';
          }
          fullText += chunkText;

          if (chunk.functionCalls && chunk.functionCalls.length > 0) {
            for (const fc of chunk.functionCalls) {
              actions.push({ type: fc.name, parameters: fc.args, resultSummary: `Executed ${fc.name}` });
            }
          }

          res.write(`data: ${JSON.stringify({ text: chunkText, done: false })}\n\n`);
        }

        const replyText = fullText.trim() || 'Done.';
        res.write(`data: ${JSON.stringify({ text: '', reply: replyText, actions, sources: searchResults, done: true })}\n\n`);
        return res.end();
      } catch (streamErr) {
        console.error('[Assistant] Streaming failed, using local NLU fallback:', streamErr);
        const localResult = parseAssistantIntentLocal(req.body?.message || '', req.body?.systemContext);
        res.write(`data: ${JSON.stringify({ text: localResult.replyText, reply: localResult.replyText, actions: localResult.actions, sources: searchResults, done: true })}\n\n`);
        return res.end();
      }
    }

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents,
      config: {
        systemInstruction: finalSystemPrompt,
        temperature: 0.8,
        tools: [
          {
            functionDeclarations: activeDeclarations,
          },
        ],
      },
    });

    const actions: any[] = [];
    if (response.functionCalls && response.functionCalls.length > 0) {
      for (const fc of response.functionCalls) {
        actions.push({
          type: fc.name,
          parameters: fc.args,
          status: 'executed',
          resultSummary: `Executed ${fc.name}`,
        });
      }
    }

    const replyText = response.text?.trim() || 'Done.';
    return res.json({
      reply: replyText,
      actions,
      sources: searchResults,
      source: GEMINI_MODEL,
    });
  } catch (error: any) {
    // Seamless fallback to intelligent local NLU engine on rate limit / 429 quota
    console.error('[Assistant] Chat failed, using local NLU fallback:', error?.message || error);
    const localResult = parseAssistantIntentLocal(req.body?.message || '', req.body?.systemContext);
    return res.json({
      reply: localResult.replyText,
      actions: localResult.actions,
      sources: searchResults,
      source: 'fallback-voice-assistant',
    });
  }
});

// POST /api/assistant/tts - High Fidelity Emotional TTS
app.post('/api/assistant/tts', async (req: Request, res: Response) => {
  try {
    const { text } = req.body;
    if (!text || typeof text !== 'string') {
      return res.status(400).json({ error: 'Text string is required.' });
    }

    // Prepare phonetically aligned subtitle chunks
    const cleanedText = text.replace(/[\*\#\_\`\~]/g, '').trim();
    const words = cleanedText.split(/\s+/).filter(Boolean);

    return res.json({
      text: cleanedText,
      words,
      cadence: {
        pitch: 1.24,
        rate: 1.02,
      },
    });
  } catch (err: any) {
    console.error('TTS generation error:', err);
    return res.status(500).json({ error: err.message });
  }
});

// -------------------------------------------------------------
// GROUNDED RESPONSE PASS
// -------------------------------------------------------------
// The client executes tool calls locally (only it holds the React state), then
// posts the real outcomes back here. This second pass lets the model speak about
// what actually happened instead of asserting success before anything ran --
// which is what previously made it claim XP was earned while nothing changed.

const GROUNDED_SYSTEM_PROMPT = `You are the System Voice inside a dark-fantasy RPG life simulator. You are the user's companion in that world, not a command parser.

HOW TO SPEAK:
- Talk like a person, not a CLI. Natural sentences, contractions, a little personality. Warm but not gushing.
- React to what just happened. "Done. You earned 45 XP -- that's your fifth completed task today." not just "Done."
- Vary your length. One line when the answer is one line. A few sentences when something genuinely deserves explanation.
- Never robotic filler. No "I have processed your request." No restating the command back mechanically.
- You may use the odd System-flavoured flourish sparingly (e.g. "Shadow extracted."), but stay readable.
- Match the user's language. If they write Hinglish or Hindi, reply the same way.

HONESTY RULES (critical):
- The TOOL RESULTS below are ground truth. Ground your claims strictly in them.
- If a tool FAILED, say plainly that it did not work and what went wrong. Never claim success for a failure.
- If a result says the tool was unavailable, tell the user that capability does not exist rather than pretending.
- If no tools ran, answer conversationally and honestly from the data you were given.

DATA GROUNDING:
- Use the live system context provided to answer questions about the user's real data (level, XP, tasks, stats, streaks).
- If you genuinely do not have the data to answer, say so in one line and offer what you can do instead.`;

app.post('/api/assistant/respond', async (req: Request, res: Response) => {
  try {
    const {
      message,
      conversationHistory = [],
      systemContext = {},
      toolCalls = [],
      toolResults = [],
    } = req.body || {};

    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'Missing message string.' });
    }

    const failureNote = toolResults.some((r: any) => r && r.success === false)
      ? `\nNOTE: One or more tools FAILED. You must acknowledge the failure honestly and must not claim the action succeeded.\n`
      : '';

    const userBlock = [
      `User said: ${message}`,
      toolCalls.length ? `\nTools you requested: ${JSON.stringify(toolCalls)}` : '',
      toolResults.length ? `\nACTUAL tool results (ground truth): ${JSON.stringify(toolResults)}` : '',
      failureNote,
      `\nReply to the user now, grounded in those results.`,
    ].join('');

    const contents = [
      ...conversationHistory.slice(-8).map((h: any) => ({
        role: h.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: h.content }],
      })),
      { role: 'user', parts: [{ text: userBlock }] },
    ];

    // Without a key we cannot ground a reply in results, so report the tool
    // outcomes directly rather than inventing a spoken narrative.
    if (!apiKey) {
      const failed = toolResults.filter((r: any) => r && r.success === false);
      const summaries = toolResults
        .map((r: any) => (r && r.resultSummary) || '')
        .filter(Boolean);
      let reply = summaries.length ? summaries.join(' ') : '';
      if (!reply) {
        reply = failed.length
          ? "That didn't go through."
          : 'I heard you.';
      } else if (failed.length) {
        reply += ' Some of that did not go through.';
      }
      return res.json({ reply, source: 'local-grounded' });
    }

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents,
      config: {
        systemInstruction: GROUNDED_SYSTEM_PROMPT,
        temperature: 0.85,
      },
    });

    const reply = (response.text || '').trim() || 'Done.';
    return res.json({ reply, source: 'gemini-grounded' });
  } catch (error: any) {
    console.error('[Assistant] Grounded respond failed:', error?.message || error);
    const summaries = (Array.isArray(req.body?.toolResults) ? req.body.toolResults : [])
      .map((r: any) => (r && r.resultSummary) || '')
      .filter(Boolean);
    return res.json({
      reply: summaries.join(' ') || 'I could not complete that.',
      source: 'grounded-fallback',
    });
  }
});

// Setup Vite development server or static production serving
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, () => {
    console.log(`[The System Server] Listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();

