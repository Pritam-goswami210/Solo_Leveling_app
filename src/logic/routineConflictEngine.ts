import { RecommendedRoutineTask, Task, CalendarTask, UserRoutineProfile } from '../types/system';

export interface ScheduleConflict {
  id: string;
  proposedTaskId: string;
  proposedTaskTitle: string;
  proposedTime: string;
  conflictType: 'time_overlap' | 'duplicate_task' | 'fixed_commitment_overlap' | 'impossible_schedule';
  conflictSeverity: 'warning' | 'critical';
  existingSourceTitle: string;
  existingSourceTime: string;
  existingSourceType: 'calendar_task' | 'task' | 'fixed_commitment' | 'sleep_boundary';
  description: string;
  resolved: boolean;
  resolutionAction?: 'change_time' | 'keep_existing' | 'skip_new' | 'edited';
}

// Convert "HH:MM" or "HH:MM - HH:MM" to start and end minutes from midnight
export function parseTimeInterval(timeStr?: string, defaultDurationMinutes: number = 45): { start: number; end: number } | null {
  if (!timeStr || !timeStr.trim()) return null;

  const str = timeStr.trim().toLowerCase();

  // Range format "18:00 - 19:30" or "18:00–19:30" or "6:00pm - 7:30pm"
  if (str.includes('-') || str.includes('–') || str.includes('to')) {
    const parts = str.split(/[-–]|to/).map(s => s.trim());
    if (parts.length >= 2) {
      const start = parseSingleTimeToMinutes(parts[0]);
      const end = parseSingleTimeToMinutes(parts[1]);
      if (start !== null && end !== null) {
        return { start, end: end > start ? end : start + defaultDurationMinutes };
      }
    }
  }

  // Single time "18:00"
  const single = parseSingleTimeToMinutes(str);
  if (single !== null) {
    return { start: single, end: single + defaultDurationMinutes };
  }

  return null;
}

export function parseSingleTimeToMinutes(timeStr: string): number | null {
  if (!timeStr) return null;
  const match = timeStr.match(/(\d{1,2}):(\d{2})\s*(am|pm)?/i);
  if (!match) return null;

  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const period = match[3]?.toLowerCase();

  if (period === 'pm' && hours < 12) hours += 12;
  if (period === 'am' && hours === 12) hours = 0;

  return hours * 60 + minutes;
}

export function formatMinutesToTime(mins: number): string {
  const normalized = Math.max(0, Math.min(24 * 60 - 1, mins));
  const hours = Math.floor(normalized / 60);
  const minutes = normalized % 60;
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
}

// Main Conflict Detection Engine
export function detectRoutineConflicts(params: {
  proposedTasks: RecommendedRoutineTask[];
  existingTasks: Task[];
  existingCalendarTasks: CalendarTask[];
  fixedCommitments?: string;
  sleepTime?: string;
  wakeTime?: string;
  targetDate?: string;
}): ScheduleConflict[] {
  const {
    proposedTasks,
    existingTasks,
    existingCalendarTasks,
    fixedCommitments,
    sleepTime = '23:00',
    targetDate = new Date().toISOString().split('T')[0],
  } = params;

  const conflicts: ScheduleConflict[] = [];
  const sleepMinutes = parseSingleTimeToMinutes(sleepTime) || 23 * 60;

  // 1. Parse fixed commitments interval if present (e.g. "9:00 - 17:00 Work" or "9am-5pm")
  const fixedInterval = parseTimeInterval(fixedCommitments || '');

  // 2. Iterate through each proposed task
  proposedTasks.forEach((pTask, index) => {
    if (!pTask.selected && pTask.selected !== undefined) return;

    const pInterval = parseTimeInterval(pTask.scheduledTime, 45);

    // A. Check for Duplicate Tasks by title
    const pTitleClean = pTask.title.toLowerCase().trim();
    const duplicateExisting = existingTasks.find(
      t => !t.completed && (t.title.toLowerCase().trim() === pTitleClean || t.title.toLowerCase().includes(pTitleClean))
    );

    if (duplicateExisting) {
      conflicts.push({
        id: `conf-dup-${pTask.id}-${index}`,
        proposedTaskId: pTask.id,
        proposedTaskTitle: pTask.title,
        proposedTime: pTask.scheduledTime || 'Unscheduled',
        conflictType: 'duplicate_task',
        conflictSeverity: 'warning',
        existingSourceTitle: duplicateExisting.title,
        existingSourceTime: duplicateExisting.time || duplicateExisting.deadline || 'Active Queue',
        existingSourceType: 'task',
        description: `Task "${duplicateExisting.title}" is already in your active queue.`,
        resolved: false,
      });
    }

    // If proposed task has no time, we cannot do interval overlap checks
    if (!pInterval) return;

    // B. Check for Impossible Schedule (Past bedtime)
    if (pInterval.end > sleepMinutes + 15 && pInterval.start >= (parseSingleTimeToMinutes('21:00') || 0)) {
      conflicts.push({
        id: `conf-sleep-${pTask.id}-${index}`,
        proposedTaskId: pTask.id,
        proposedTaskTitle: pTask.title,
        proposedTime: `${formatMinutesToTime(pInterval.start)} – ${formatMinutesToTime(pInterval.end)}`,
        conflictType: 'impossible_schedule',
        conflictSeverity: 'critical',
        existingSourceTitle: 'Circadian Sleep Boundary',
        existingSourceTime: `${sleepTime} Bedtime`,
        existingSourceType: 'sleep_boundary',
        description: `Scheduled past your ${sleepTime} bedtime. Will compromise recovery.`,
        resolved: false,
      });
    }

    // C. Check for Fixed Commitment Overlaps
    if (fixedInterval) {
      const overlapsFixed = pInterval.start < fixedInterval.end && pInterval.end > fixedInterval.start;
      if (overlapsFixed) {
        conflicts.push({
          id: `conf-fixed-${pTask.id}-${index}`,
          proposedTaskId: pTask.id,
          proposedTaskTitle: pTask.title,
          proposedTime: `${formatMinutesToTime(pInterval.start)} – ${formatMinutesToTime(pInterval.end)}`,
          conflictType: 'fixed_commitment_overlap',
          conflictSeverity: 'critical',
          existingSourceTitle: fixedCommitments || 'Fixed Commitment',
          existingSourceTime: `${formatMinutesToTime(fixedInterval.start)} – ${formatMinutesToTime(fixedInterval.end)}`,
          existingSourceType: 'fixed_commitment',
          description: `Overlaps with non-negotiable fixed commitment: "${fixedCommitments}".`,
          resolved: false,
        });
      }
    }

    // D. Check for Calendar Tasks Overlap for the same target date
    existingCalendarTasks.forEach(calTask => {
      if (calTask.completed) return;
      if (calTask.date && calTask.date !== targetDate) return;

      const calInterval = parseTimeInterval(calTask.time, 45);
      if (!calInterval) return;

      const overlaps = pInterval.start < calInterval.end && pInterval.end > calInterval.start;
      if (overlaps) {
        conflicts.push({
          id: `conf-cal-${pTask.id}-${calTask.id}`,
          proposedTaskId: pTask.id,
          proposedTaskTitle: pTask.title,
          proposedTime: `${formatMinutesToTime(pInterval.start)} – ${formatMinutesToTime(pInterval.end)}`,
          conflictType: 'time_overlap',
          conflictSeverity: 'critical',
          existingSourceTitle: calTask.title,
          existingSourceTime: `${formatMinutesToTime(calInterval.start)} – ${formatMinutesToTime(calInterval.end)}`,
          existingSourceType: 'calendar_task',
          description: `Overlaps with scheduled calendar task "${calTask.title}".`,
          resolved: false,
        });
      }
    });

    // E. Check for overlap between other proposed tasks
    proposedTasks.forEach((otherPTask, otherIdx) => {
      if (otherIdx <= index) return;
      if (!otherPTask.selected && otherPTask.selected !== undefined) return;

      const otherInterval = parseTimeInterval(otherPTask.scheduledTime, 45);
      if (!otherInterval) return;

      const overlapsOther = pInterval.start < otherInterval.end && pInterval.end > otherInterval.start;
      if (overlapsOther) {
        conflicts.push({
          id: `conf-prop-overlap-${pTask.id}-${otherPTask.id}`,
          proposedTaskId: pTask.id,
          proposedTaskTitle: pTask.title,
          proposedTime: `${formatMinutesToTime(pInterval.start)} – ${formatMinutesToTime(pInterval.end)}`,
          conflictType: 'time_overlap',
          conflictSeverity: 'warning',
          existingSourceTitle: otherPTask.title,
          existingSourceTime: `${formatMinutesToTime(otherInterval.start)} – ${formatMinutesToTime(otherInterval.end)}`,
          existingSourceType: 'task',
          description: `Overlaps with another proposed task in this routine: "${otherPTask.title}".`,
          resolved: false,
        });
      }
    });
  });

  return conflicts;
}
