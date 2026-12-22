import { findTopicById, getAllTopicsForPaper, getSyllabusForPaper, type FlatTopicEntry } from '../data/syllabus';
import type {
  RoadmapTaskRecord,
  TaskType,
  TestAttemptRecord,
  TopicProgressRecord,
} from '../types';
import { getDefaultTargetExamYear, getTodayDateStr, sanitizeId } from './examLogic';

export interface GeneratedTaskSeed {
  dayNumber: number;
  weekNumber: number;
  monthNumber: number;
  subjectId: string;
  subjectName: string;
  chapterId: string;
  topicId: string;
  topicName: string;
  taskType: TaskType;
  durationMins: number;
  scheduledDate: string;
  completed: boolean;
}

export interface GeneratedRoadmapBundle {
  paperCode: string;
  examYear: number;
  durationMonths: number;
  totalDays: number;
  startDate: string;
  endDate: string;
  totalTopics: number;
  tasks: GeneratedTaskSeed[];
}

export type DayStatus =
  | 'Not Started'
  | 'In Progress'
  | 'Topics Completed'
  | 'Daily Test Completed'
  | 'Day Completed';

export type WeekStatus =
  | 'In Progress'
  | 'Weekly Assessment Pending'
  | 'Weekly Assessment Completed';

export interface RoadmapDayGroup {
  dayNumber: number;
  dayOfWeek: number; // 1..6 for preparation days within a 6+1 week
  weekNumber: number;
  monthNumber: number;
  scheduledDate: string;
  dayType: TaskType;
  primaryTaskId: string;
  primaryTaskTitle: string;
  primaryTaskDurationMins: number;
  primaryTaskCompleted: boolean;
  subjectId: string;
  subjectName: string;
  chapterId: string;
  chapterName: string;
  tasks: RoadmapTaskRecord[];
  topicEntries: FlatTopicEntry[];
  completedTopicsCount: number;
  totalTopicsCount: number;
  dailyTestId: string;
  dailyAttempts: TestAttemptRecord[];
  latestDailyAttempt: TestAttemptRecord | null;
  bestDailyScore: number | null;
  status: DayStatus;
}

export interface RoadmapWeekGroup {
  weekNumber: number;
  weekInMonth: number; // 1..4 (or 5) within its month
  monthNumber: number;
  startDate: string;
  endDate: string; // Last preparation day date
  assessmentDayNumber: number; // Day 7 of this week (dedicated weekly assessment day)
  assessmentDate: string; // Calendar date of Day 7
  hasAssessmentDay: boolean;
  isShortFinalWeek: boolean;
  days: RoadmapDayGroup[]; // Preparation days only (up to 6)
  weekTopics: FlatTopicEntry[];
  completedTopicsCount: number;
  totalTopicsCount: number;
  weeklyTestId: string;
  weeklyAttempts: TestAttemptRecord[];
  latestWeeklyAttempt: TestAttemptRecord | null;
  bestWeeklyScore: number | null;
  isUnlocked: boolean;
  status: WeekStatus;
}

export interface RoadmapMonthGroup {
  monthNumber: number;
  startDate: string;
  endDate: string;
  phaseLabel: string;
  subjectNames: string[];
  weeks: RoadmapWeekGroup[];
  completedTopicsCount: number;
  totalTopicsCount: number;
  dailyTestsDone: number;
  totalDays: number; // All preparation + assessment days in this monthly phase
  totalPrepDays: number;
  totalStudyDays: number;
  weeklyAssessmentsDone: number;
  totalWeeks: number;
  revisionDaysCount: number;
  practiceDaysCount: number;
  mockDaysCount: number;
}

export const PREP_DAYS_PER_WEEK = 6;
export const DAYS_PER_WEEK = 7; // 6 Preparation Days + 1 Weekly Assessment Day
export const WEEKS_PER_MONTH = 4;

/** Exact duration-to-days mapping (single source of truth across frontend & persistence). */
export const DURATION_DAYS_MAP: Record<number, number> = {
  3: 90,
  4: 120,
  5: 150,
  6: 180,
  7: 210,
  8: 240,
  9: 270,
  10: 300,
  11: 330,
  12: 365,
};

export const DURATION_MONTH_OPTIONS = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;
export const MIN_DURATION_MONTHS = 1;
export const MAX_DURATION_MONTHS = 36;

/** Exact month-to-days mapping (single source of truth across frontend & persistence). */
export function getDaysForDurationMonths(months: number): number {
  const safe = Math.max(MIN_DURATION_MONTHS, Math.min(MAX_DURATION_MONTHS, Math.round(months || 6)));
  if (DURATION_DAYS_MAP[safe] !== undefined) return DURATION_DAYS_MAP[safe];
  return Math.max(7, Math.min(1095, Math.round((safe * 365) / 12)));
}

/**
 * Computes actual calendar end date for a start date and duration in months.
 * Uses DURATION_DAYS_MAP for 3–12 months and Math.round(months * 365 / 12) for custom months
 * (12 -> 365 days, 14 -> 426 days, 18 -> 548 days, 24 -> 730 days).
 */
export function getCalendarEndDateForMonths(startDate: string, months: number): string {
  const totalDays = getDaysForDurationMonths(months);
  return getRoadmapTargetDate(startDate, totalDays);
}

/** Label for a month's focus based on its position across the full duration (never caps month count!). */
export function getMonthPhaseLabel(monthNumber: number, totalMonths: number): string {
  const ratio = monthNumber / Math.max(1, totalMonths);
  if (totalMonths <= 2) return 'Intensive Syllabus & Revision';
  if (monthNumber === totalMonths) return 'Final Revision & Full-Length Mocks';
  if (ratio <= 0.68) return 'Core Concepts & Practice';
  if (ratio <= 0.88) return 'Revision & PYQ Consolidation';
  return 'Mock Tests & Error Analysis';
}

export function getMonthNumberForDay(
  dayNumber: number,
  totalDays: number,
  durationMonths: number
): number {
  const safeMonths = Math.max(1, Math.round(durationMonths || 1));
  const safeTotal = Math.max(1, Math.round(totalDays || 1));
  const clampedDay = Math.max(1, Math.min(safeTotal, Math.round(dayNumber || 1)));
  return Math.min(safeMonths, Math.floor(((clampedDay - 1) * safeMonths) / safeTotal) + 1);
}

export function getPhaseLabelForTaskType(taskType: TaskType): string {
  switch (taskType) {
    case 'study':
      return 'Concept Learning';
    case 'topic_test':
      return 'Practice Problems';
    case 'pyq':
      return 'PYQ Practice';
    case 'revision':
      return 'Revision';
    case 'full_mock':
      return 'Mock Test & Analysis';
    case 'weekly_test':
      return 'Weekly Assessment';
    default:
      return 'Preparation';
  }
}

export function getDailyTestId(paperCode: string, dayNumber: number, roadmapId?: string): string {
  if (roadmapId) {
    return `daily_${sanitizeId(roadmapId)}_d${dayNumber}`.slice(0, 120);
  }
  return `daily_${paperCode.toUpperCase()}_day_${dayNumber}`;
}

export function getWeeklyTestId(paperCode: string, weekNumber: number, roadmapId?: string): string {
  if (roadmapId) {
    return `weekly_${sanitizeId(roadmapId)}_w${weekNumber}`.slice(0, 120);
  }
  return `weekly_${paperCode.toUpperCase()}_week_${weekNumber}`;
}

function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function getRoadmapTargetDate(startDate: string, totalDays: number): string {
  return addDays(startDate, Math.max(0, totalDays - 1));
}

function getAttemptTimeMs(att: TestAttemptRecord): number {
  const ts = att.createdAt;
  if (!ts) return 0;
  if (typeof ts === 'string') return Date.parse(ts) || 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'object' && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return 0;
}

/**
 * Generates a COMPLETE Day 1 .. Day N roadmap covering the EXACT requested duration:
 *   - 3 Months -> 90 days (3 monthly phases)
 *   - 4 Months -> 120 days (4 monthly phases)
 *   - ...
 *   - 12 Months -> 365 days (12 monthly phases)
 *
 * Weekly rhythm (6+1):
 *   - Every 7th day (Day 7, 14, 21, ...): Dedicated Weekly Assessment & Revision day (weekly_test)
 *   - All other days (Days 1–6 of each week + any final partial week days):
 *       1. Concept Learning ('study') — covers 100% of the paper's syllabus topics with zero omissions
 *       2. Practice Problems ('topic_test') — interleaved with concept learning subjects
 *       3. PYQ Practice ('pyq') — official previous-year questions by subject/chapter
 *       4. Subject-Wise Revision ('revision') — cycles across all subjects
 *       5. Final Revision & Full-Length Mock Tests ('full_mock' + 'revision') — closing sprint
 *
 * Guarantees:
 *   - Exact Day 1 .. Day totalDays with zero missing or duplicate day numbers
 *   - Exact durationMonths monthly phases (1..durationMonths)
 *   - Zero omitted syllabus topics
 */
export function generatePersonalizedRoadmap(
  paperCode: string,
  durationMonths: number,
  customDays?: number,
  roadmapId?: string,
  customStartDate?: string,
  customExamYear?: number
): GeneratedRoadmapBundle {
  const safeDurationMonths = Math.max(
    MIN_DURATION_MONTHS,
    Math.min(MAX_DURATION_MONTHS, Math.round(durationMonths || 6))
  );
  const resolvedDays =
    typeof customDays === 'number' && Number.isFinite(customDays) && customDays >= 7
      ? Math.round(customDays)
      : getDaysForDurationMonths(safeDurationMonths);
  const totalDays = Math.max(7, Math.min(1095, resolvedDays));

  const startDate =
    customStartDate && /^\d{4}-\d{2}-\d{2}$/.test(customStartDate.trim())
      ? customStartDate.trim()
      : getTodayDateStr();
  const endDate = getRoadmapTargetDate(startDate, totalDays);
  const examYear =
    customExamYear && customExamYear >= 2020 && customExamYear <= 2100
      ? Math.round(customExamYear)
      : getDefaultTargetExamYear();

  const allTopics = getAllTopicsForPaper(paperCode);
  const allSubjects = getSyllabusForPaper(paperCode);
  const tasks: GeneratedTaskSeed[] = [];

  if (allTopics.length === 0) {
    return {
      paperCode,
      examYear,
      durationMonths: safeDurationMonths,
      totalDays,
      startDate,
      endDate,
      totalTopics: 0,
      tasks,
    };
  }

  // Partition exact calendar days 1..totalDays into:
  //   - Assessment days: every 7th day (7, 14, 21, ...)
  //   - Preparation days: all other days (never truncated!)
  interface CalendarSlot {
    dayNumber: number;
    weekNumber: number;
    monthNumber: number;
  }

  const prepSlots: CalendarSlot[] = [];
  const assessmentSlots: CalendarSlot[] = [];

  for (let day = 1; day <= totalDays; day++) {
    const weekNumber = Math.floor((day - 1) / DAYS_PER_WEEK) + 1;
    const monthNumber = getMonthNumberForDay(day, totalDays, safeDurationMonths);
    if (day % DAYS_PER_WEEK === 0) {
      assessmentSlots.push({ dayNumber: day, weekNumber, monthNumber });
    } else {
      prepSlots.push({ dayNumber: day, weekNumber, monthNumber });
    }
  }

  const totalPrepCount = prepSlots.length;

  // Allocate preparation days across phases based on actual plan length:
  //   - Keep enough room for final mock/revision sprint + subject revision phase
  //   - Always reserve at least ceil(allTopics / 2) days for core concept learning so topics never get overcrowded
  let finalSprintCount = 0;
  let subjectRevisionCount = 0;

  if (totalPrepCount >= 400) {
    // 15–36 month plans: generous revision, PYQs & mock-test sprints
    finalSprintCount = Math.round(totalPrepCount * 0.14);
    subjectRevisionCount = Math.round(totalPrepCount * 0.18);
  } else if (totalPrepCount >= 220) {
    // 9–14 month plans: dedicated revision + final mock & analysis phases
    finalSprintCount = Math.round(totalPrepCount * 0.12);
    subjectRevisionCount = Math.round(totalPrepCount * 0.16);
  } else if (totalPrepCount >= 110) {
    // 5–8 month plans
    finalSprintCount = Math.round(totalPrepCount * 0.10);
    subjectRevisionCount = Math.round(totalPrepCount * 0.12);
  } else if (totalPrepCount >= 60) {
    // 3–4 month plans
    finalSprintCount = Math.min(10, Math.round(totalPrepCount * 0.11));
    subjectRevisionCount = Math.min(8, Math.round(totalPrepCount * 0.09));
  } else {
    // Very short custom plans (1–2 months): prioritize syllabus + quick final mocks
    finalSprintCount = totalPrepCount >= 18 ? Math.max(2, Math.round(totalPrepCount * 0.12)) : 0;
    subjectRevisionCount = totalPrepCount >= 30 ? Math.max(2, Math.round(totalPrepCount * 0.08)) : 0;
  }

  // Ensure enough core days so even ~512 topics stay comfortably paced (~1–3 per day on 6–12m plans)
  const targetCoreFloor = Math.min(
    totalPrepCount,
    Math.ceil(allTopics.length / (totalPrepCount >= 200 ? 2 : totalPrepCount >= 120 ? 3 : 5))
  );
  let corePhaseCount = totalPrepCount - subjectRevisionCount - finalSprintCount;
  if (corePhaseCount < targetCoreFloor && totalPrepCount >= targetCoreFloor) {
    const deficit = targetCoreFloor - corePhaseCount;
    const trimRev = Math.min(subjectRevisionCount, deficit);
    subjectRevisionCount -= trimRev;
    const trimFinal = Math.min(finalSprintCount, deficit - trimRev);
    finalSprintCount -= trimFinal;
    corePhaseCount = totalPrepCount - subjectRevisionCount - finalSprintCount;
  }

  // If even after trimming there are fewer prep days than topics, pack multiple topics per study day
  const coreSlots = prepSlots.slice(0, corePhaseCount);
  const revisionSlots = prepSlots.slice(corePhaseCount, corePhaseCount + subjectRevisionCount);
  const finalSlots = prepSlots.slice(corePhaseCount + subjectRevisionCount);

  const weekAnchorTopic = new Map<number, FlatTopicEntry>();
  const registerWeekAnchor = (weekNumber: number, entry: FlatTopicEntry) => {
    if (!weekAnchorTopic.has(weekNumber)) {
      weekAnchorTopic.set(weekNumber, entry);
    }
  };

  // --- PHASE 1: Core Concept Learning ('study') + interleaved Practice ('topic_test') & PYQs ('pyq') ---
  if (coreSlots.length > 0) {
    if (allTopics.length >= coreSlots.length) {
      // Effort-weighted packing: preserves official subject/prerequisite order while balancing
      // daily study minutes (Hard/High-weightage topics get fewer companion topics per day).
      const totalMins = allTopics.reduce(
        (sum, e) => sum + Math.max(25, e.topic.estimatedMins || 45),
        0
      );
      let idx = 0;
      let consumedMins = 0;
      for (let s = 0; s < coreSlots.length; s++) {
        const slot = coreSlots[s];
        const slotsLeft = coreSlots.length - s;
        const topicsLeft = allTopics.length - idx;
        let count = 1;
        if (slotsLeft === 1) {
          count = topicsLeft;
        } else {
          const targetCumulative = ((s + 1) / coreSlots.length) * totalMins;
          let picked = 0;
          let dayMins = 0;
          while (
            idx + picked < allTopics.length &&
            allTopics.length - (idx + picked) >= slotsLeft &&
            (picked === 0 || consumedMins + dayMins < targetCumulative)
          ) {
            dayMins += Math.max(25, allTopics[idx + picked].topic.estimatedMins || 45);
            picked++;
          }
          count = Math.max(1, picked);
          consumedMins += dayMins;
        }
        const slice = allTopics.slice(idx, idx + count);
        idx += count;
        for (const entry of slice) {
          registerWeekAnchor(slot.weekNumber, entry);
          tasks.push({
            dayNumber: slot.dayNumber,
            weekNumber: slot.weekNumber,
            monthNumber: slot.monthNumber,
            subjectId: entry.subject.id,
            subjectName: entry.subject.name,
            chapterId: entry.chapterId,
            topicId: entry.topic.id,
            topicName: entry.topic.name,
            taskType: 'study',
            durationMins: Math.max(15, Math.min(360, entry.topic.estimatedMins || 45)),
            scheduledDate: addDays(startDate, slot.dayNumber - 1),
            completed: false,
          });
        }
      }
    } else {
      // We have MORE core days than unique syllabus topics:
      // Place all unique topics evenly across coreSlots, filling remaining slots with
      // targeted Practice Problems ('topic_test') and PYQ Practice ('pyq') for the most recent topic/subject.
      const studySlotIndices = new Set<number>();
      for (let i = 0; i < allTopics.length; i++) {
        const slotIdx = Math.floor((i * coreSlots.length) / allTopics.length);
        studySlotIndices.add(slotIdx);
      }

      // Guard against floating-point collision (guarantee exact allTopics.length study days)
      let fillCursor = 0;
      while (studySlotIndices.size < allTopics.length && fillCursor < coreSlots.length) {
        studySlotIndices.add(fillCursor++);
      }

      let topicIdx = 0;
      let lastTopic: FlatTopicEntry = allTopics[0];
      let practiceCounter = 0;

      for (let s = 0; s < coreSlots.length; s++) {
        const slot = coreSlots[s];
        if (studySlotIndices.has(s) && topicIdx < allTopics.length) {
          const entry = allTopics[topicIdx++];
          lastTopic = entry;
          registerWeekAnchor(slot.weekNumber, entry);
          tasks.push({
            dayNumber: slot.dayNumber,
            weekNumber: slot.weekNumber,
            monthNumber: slot.monthNumber,
            subjectId: entry.subject.id,
            subjectName: entry.subject.name,
            chapterId: entry.chapterId,
            topicId: entry.topic.id,
            topicName: entry.topic.name,
            taskType: 'study',
            durationMins: Math.max(15, Math.min(360, entry.topic.estimatedMins || 60)),
            scheduledDate: addDays(startDate, slot.dayNumber - 1),
            completed: false,
          });
        } else {
          // Alternate Practice Problems and PYQ Practice aligned with the active topic
          practiceCounter++;
          const isPyq = practiceCounter % 2 === 0;
          registerWeekAnchor(slot.weekNumber, lastTopic);
          tasks.push({
            dayNumber: slot.dayNumber,
            weekNumber: slot.weekNumber,
            monthNumber: slot.monthNumber,
            subjectId: lastTopic.subject.id,
            subjectName: lastTopic.subject.name,
            chapterId: lastTopic.chapterId,
            topicId: `${isPyq ? 'pyq' : 'prac'}_${sanitizeId(lastTopic.topic.id).slice(0, 48)}_d${slot.dayNumber}`.slice(0, 120),
            topicName: isPyq
              ? `PYQ Practice: ${lastTopic.topic.name}`.slice(0, 195)
              : `Practice Problems: ${lastTopic.topic.name}`.slice(0, 195),
            taskType: isPyq ? 'pyq' : 'topic_test',
            durationMins: isPyq ? 75 : 60,
            scheduledDate: addDays(startDate, slot.dayNumber - 1),
            completed: false,
          });
        }
      }
    }
  }

  // --- PHASE 2: Structured Subject-Wise Revision & PYQ Consolidation ---
  const subjectList = allSubjects.length > 0 ? allSubjects : [allTopics[0].subject];
  for (let i = 0; i < revisionSlots.length; i++) {
    const slot = revisionSlots[i];
    const subject = subjectList[i % subjectList.length];
    const subjTopics = allTopics.filter((t) => t.subject.id === subject.id);
    const topicRef = subjTopics[Math.floor(i / subjectList.length) % Math.max(1, subjTopics.length)] ?? allTopics[i % allTopics.length];
    const isPyqFocus = i % 3 === 2;
    registerWeekAnchor(slot.weekNumber, topicRef);
    tasks.push({
      dayNumber: slot.dayNumber,
      weekNumber: slot.weekNumber,
      monthNumber: slot.monthNumber,
      subjectId: subject.id,
      subjectName: subject.name,
      chapterId: topicRef.chapterId,
      topicId: `${isPyqFocus ? 'revpyq' : 'rev'}_${sanitizeId(subject.id).slice(0, 40)}_d${slot.dayNumber}`.slice(0, 120),
      topicName: isPyqFocus
        ? `PYQ Consolidation: ${subject.shortName || subject.name}`.slice(0, 195)
        : `Revision & Formula Recap: ${subject.shortName || subject.name} — ${topicRef.chapterName}`.slice(0, 195),
      taskType: isPyqFocus ? 'pyq' : 'revision',
      durationMins: 90,
      scheduledDate: addDays(startDate, slot.dayNumber - 1),
      completed: false,
    });
  }

  // --- PHASE 3: Final Revision & Full-Length Mock Test Phase ---
  let mockCounter = 0;
  for (let i = 0; i < finalSlots.length; i++) {
    const slot = finalSlots[i];
    const subject = subjectList[i % subjectList.length];
    const topicRef = allTopics[i % allTopics.length];
    const isLastDay = slot.dayNumber === totalDays;
    const isFullMock = !isLastDay && i % 2 === 0;

    registerWeekAnchor(slot.weekNumber, topicRef);

    if (isFullMock) {
      mockCounter++;
      tasks.push({
        dayNumber: slot.dayNumber,
        weekNumber: slot.weekNumber,
        monthNumber: slot.monthNumber,
        subjectId: subject.id,
        subjectName: 'Full-Length Mock Exam',
        chapterId: '',
        topicId: `mock_${sanitizeId(paperCode.toLowerCase())}_${mockCounter}_d${slot.dayNumber}`.slice(0, 120),
        topicName: `Full-Length GATE ${paperCode} Mock Test #${mockCounter} & Performance Analysis`,
        taskType: 'full_mock',
        durationMins: 180,
        scheduledDate: addDays(startDate, slot.dayNumber - 1),
        completed: false,
      });
    } else if (isLastDay) {
      tasks.push({
        dayNumber: slot.dayNumber,
        weekNumber: slot.weekNumber,
        monthNumber: slot.monthNumber,
        subjectId: subject.id,
        subjectName: 'Final Revision',
        chapterId: '',
        topicId: `final_rev_d${slot.dayNumber}`,
        topicName: `Final Formula Sheet Recap, Mock Analysis & Exam-Day Readiness`,
        taskType: 'revision',
        durationMins: 120,
        scheduledDate: addDays(startDate, slot.dayNumber - 1),
        completed: false,
      });
    } else {
      tasks.push({
        dayNumber: slot.dayNumber,
        weekNumber: slot.weekNumber,
        monthNumber: slot.monthNumber,
        subjectId: subject.id,
        subjectName: subject.name,
        chapterId: topicRef.chapterId,
        topicId: `finrev_${sanitizeId(subject.id).slice(0, 40)}_d${slot.dayNumber}`.slice(0, 120),
        topicName: `Mock Error Analysis & Rapid Revision: ${subject.shortName || subject.name}`.slice(0, 195),
        taskType: 'revision',
        durationMins: 90,
        scheduledDate: addDays(startDate, slot.dayNumber - 1),
        completed: false,
      });
    }
  }

  // --- DAY 7 OF EVERY WEEK: Weekly Revision & Assessment ('weekly_test') ---
  for (const slot of assessmentSlots) {
    const anchor = weekAnchorTopic.get(slot.weekNumber) ?? allTopics[(slot.weekNumber - 1) % allTopics.length];
    tasks.push({
      dayNumber: slot.dayNumber,
      weekNumber: slot.weekNumber,
      monthNumber: slot.monthNumber,
      subjectId: anchor.subject.id,
      subjectName: 'Weekly Assessment',
      chapterId: '',
      topicId: getWeeklyTestId(paperCode, slot.weekNumber, roadmapId),
      topicName: `Week ${slot.weekNumber} Weekly Revision & Assessment (30 Questions)`,
      taskType: 'weekly_test',
      durationMins: 60,
      scheduledDate: addDays(startDate, slot.dayNumber - 1),
      completed: false,
    });
  }

  tasks.sort((a, b) => a.dayNumber - b.dayNumber || (a.taskType === 'study' ? -1 : 1));

  return {
    paperCode,
    examYear,
    durationMonths: safeDurationMonths,
    totalDays,
    startDate,
    endDate,
    totalTopics: allTopics.length,
    tasks,
  };
}

/**
 * Builds the complete Month -> Week -> Day hierarchy from stored roadmapTasks.
 * Supports ALL day types (study, topic_test, pyq, revision, full_mock, weekly_test)
 * and guarantees exact month phases and accurate progress ratios across the real totalDays.
 */
export function buildRoadmapHierarchy(
  tasks: RoadmapTaskRecord[],
  paperCode: string,
  topicProgress: Record<string, TopicProgressRecord>,
  testAttempts: TestAttemptRecord[],
  todayStr: string,
  roadmapId?: string,
  totalDaysOverride?: number,
  durationMonthsOverride?: number
): {
  months: RoadmapMonthGroup[];
  weeks: RoadmapWeekGroup[];
  days: RoadmapDayGroup[];
  summary: {
    totalTopics: number;
    completedTopics: number;
    totalDays: number; // Total unique roadmap days (prep + assessment)
    completedDays: number;
    totalPrepDays: number;
    completedPrepDays: number;
    totalStudyDays: number; // Concept learning days with 15-Q Daily Mock Test
    totalAssessmentDays: number;
    completedAssessmentDays: number;
    dailyTestsAttempted: number;
    uniqueDailyTestsCompleted: number;
    avgDailyScorePct: number | null;
    totalWeeks: number;
    totalMonths: number;
    weeklyAssessmentsCompleted: number;
    avgWeeklyScorePct: number | null;
    overallRoadmapPct: number;
  };
} {
  // Detect whether this roadmap uses roadmapId-scoped daily/weekly test IDs (prevents old attempts leaking)
  const hasScopedWeeklyTask = tasks.some(
    (t) => t.taskType === 'weekly_test' && t.topicId.startsWith('weekly_rm_')
  );
  const scopedRoadmapId = hasScopedWeeklyTask
    ? roadmapId || tasks.find((t) => t.roadmapId)?.roadmapId
    : undefined;

  const storedWeeklyTaskMap = new Map<number, RoadmapTaskRecord>();
  for (const t of tasks) {
    if (t.taskType === 'weekly_test' && t.topicId.startsWith('weekly_')) {
      storedWeeklyTaskMap.set(t.weekNumber, t);
    }
  }

  // All non-weekly-test tasks represent daily preparation slots (study, topic_test, pyq, revision, full_mock)
  const prepTasks = tasks.filter((t) => t.taskType !== 'weekly_test');
  const allPaperTopics = getAllTopicsForPaper(paperCode);

  // Derive accurate totalDays and durationMonths from persisted roadmap metadata or tasks
  const maxTaskDay = tasks.reduce((max, t) => Math.max(max, t.dayNumber || 0), 0);
  const resolvedTotalDays = Math.max(maxTaskDay, totalDaysOverride || 0);
  const maxTaskMonth = tasks.reduce((max, t) => Math.max(max, t.monthNumber || 0), 0);
  const resolvedDurationMonths =
    durationMonthsOverride && durationMonthsOverride >= 1
      ? durationMonthsOverride
      : maxTaskMonth >= 1
        ? maxTaskMonth
        : Math.max(1, Math.round((resolvedTotalDays || 180) / 30));

  const dayMap = new Map<number, RoadmapTaskRecord[]>();
  for (const t of prepTasks) {
    const arr = dayMap.get(t.dayNumber) ?? [];
    arr.push(t);
    dayMap.set(t.dayNumber, arr);
  }

  const days: RoadmapDayGroup[] = Array.from(dayMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([dayNumber, dayTasks]) => {
      const first = dayTasks[0];
      const hasStudyTask = dayTasks.some((t) => t.taskType === 'study');
      const primaryTask = dayTasks.find((t) => t.taskType === 'study') ?? first;
      const computedWeekNumber = first.weekNumber || Math.floor((dayNumber - 1) / DAYS_PER_WEEK) + 1;
      const dayOfWeek = ((dayNumber - 1) % DAYS_PER_WEEK) + 1;
      const computedMonthNumber =
        first.monthNumber && first.monthNumber <= resolvedDurationMonths
          ? first.monthNumber
          : getMonthNumberForDay(dayNumber, resolvedTotalDays || maxTaskDay || 1, resolvedDurationMonths);

      const topicEntries: FlatTopicEntry[] = [];
      const seenTopicIds = new Set<string>();

      if (hasStudyTask) {
        for (const task of dayTasks) {
          if (task.taskType !== 'study') continue;
          if (seenTopicIds.has(task.topicId)) continue;
          seenTopicIds.add(task.topicId);
          const found = findTopicById(paperCode, task.topicId);
          if (found) {
            topicEntries.push(found);
          } else {
            const fallbackSubj = allPaperTopics[0]?.subject;
            if (fallbackSubj) {
              topicEntries.push({
                subject: fallbackSubj,
                chapterId: task.chapterId || '',
                chapterName: task.subjectName,
                topic: {
                  id: task.topicId,
                  name: task.topicName,
                  difficulty: 'Medium',
                  estimatedMins: task.durationMins,
                  weightage: 'Medium',
                  subtopics: [task.topicName],
                },
              });
            }
          }
        }
      }

      const completedTopicsCount = topicEntries.filter((e) => topicProgress[e.topic.id]?.completed).length;
      const totalTopicsCount = topicEntries.length;
      const dailyTestId = getDailyTestId(paperCode, dayNumber, scopedRoadmapId);
      const dailyAttempts = testAttempts
        .filter((a) => a.testId === dailyTestId)
        .sort((a, b) => getAttemptTimeMs(b) - getAttemptTimeMs(a));
      const latestDailyAttempt = dailyAttempts[0] ?? null;
      const bestDailyScore =
        dailyAttempts.length > 0
          ? Math.max(...dailyAttempts.map((a) => a.marksObtained))
          : null;

      let status: DayStatus = 'Not Started';
      if (hasStudyTask) {
        const allTopicsDone = totalTopicsCount > 0 && completedTopicsCount >= totalTopicsCount;
        const testDone = dailyAttempts.length > 0;
        if (allTopicsDone && testDone) status = 'Day Completed';
        else if (testDone) status = 'Daily Test Completed';
        else if (allTopicsDone) status = 'Topics Completed';
        else if (completedTopicsCount > 0) status = 'In Progress';
      } else {
        const allTasksDone = dayTasks.every((t) => t.completed);
        status = allTasksDone ? 'Day Completed' : 'Not Started';
      }

      return {
        dayNumber,
        dayOfWeek,
        weekNumber: computedWeekNumber,
        monthNumber: computedMonthNumber,
        scheduledDate: first.scheduledDate,
        dayType: hasStudyTask ? 'study' : primaryTask.taskType,
        primaryTaskId: primaryTask.id,
        primaryTaskTitle: primaryTask.topicName,
        primaryTaskDurationMins: primaryTask.durationMins,
        primaryTaskCompleted: Boolean(primaryTask.completed),
        subjectId: primaryTask.subjectId,
        subjectName: primaryTask.subjectName,
        chapterId: topicEntries[0]?.chapterId || primaryTask.chapterId || '',
        chapterName: topicEntries[0]?.chapterName || primaryTask.subjectName,
        tasks: dayTasks,
        topicEntries,
        completedTopicsCount,
        totalTopicsCount,
        dailyTestId,
        dailyAttempts,
        latestDailyAttempt,
        bestDailyScore,
        status,
      };
    });

  // Group into Weeks (including any week that only has an assessment task)
  const weekNumbersSet = new Set<number>();
  for (const d of days) weekNumbersSet.add(d.weekNumber);
  for (const wn of storedWeeklyTaskMap.keys()) weekNumbersSet.add(wn);

  const weekMap = new Map<number, RoadmapDayGroup[]>();
  for (const d of days) {
    const arr = weekMap.get(d.weekNumber) ?? [];
    arr.push(d);
    weekMap.set(d.weekNumber, arr);
  }

  const weeks: RoadmapWeekGroup[] = Array.from(weekNumbersSet)
    .sort((a, b) => a - b)
    .map((weekNumber) => {
      const weekDays = weekMap.get(weekNumber) ?? [];
      const uniqueTopicsMap = new Map<string, FlatTopicEntry>();
      for (const d of weekDays) {
        for (const te of d.topicEntries) {
          uniqueTopicsMap.set(te.topic.id, te);
        }
      }
      const weekTopics = Array.from(uniqueTopicsMap.values());
      const completedTopicsCount = weekTopics.filter((e) => topicProgress[e.topic.id]?.completed).length;
      const totalTopicsCount = weekTopics.length;
      const storedWeeklyTask = storedWeeklyTaskMap.get(weekNumber);
      const startDate = weekDays[0]?.scheduledDate || storedWeeklyTask?.scheduledDate || todayStr;
      const endDate = weekDays[weekDays.length - 1]?.scheduledDate || startDate;
      const lastPrepDayNumber = weekDays[weekDays.length - 1]?.dayNumber || weekNumber * DAYS_PER_WEEK - 1;
      const hasAssessmentDay = Boolean(storedWeeklyTask);
      const assessmentDayNumber = storedWeeklyTask
        ? storedWeeklyTask.dayNumber
        : lastPrepDayNumber + 1;
      const assessmentDate = storedWeeklyTask?.scheduledDate || addDays(endDate, 1);
      const isShortFinalWeek = weekDays.length < PREP_DAYS_PER_WEEK;

      const weeklyTestId = storedWeeklyTask?.topicId || getWeeklyTestId(paperCode, weekNumber, scopedRoadmapId);
      const weeklyAttempts = testAttempts
        .filter((a) => a.testId === weeklyTestId)
        .sort((a, b) => getAttemptTimeMs(b) - getAttemptTimeMs(a));
      const latestWeeklyAttempt = weeklyAttempts[0] ?? null;
      const bestWeeklyScore =
        weeklyAttempts.length > 0
          ? Math.max(...weeklyAttempts.map((a) => a.marksObtained))
          : null;

      // Unlock Day 7 weekly assessment on Day 7 OR once all study topics for that week are completed
      const allWeekTopicsDone = totalTopicsCount > 0 && completedTopicsCount >= totalTopicsCount;
      const isUnlocked =
        allWeekTopicsDone ||
        (totalTopicsCount === 0 && weekDays.length > 0 && weekDays.every((d) => d.status === 'Day Completed')) ||
        todayStr >= assessmentDate ||
        weeklyAttempts.length > 0;

      let status: WeekStatus = 'In Progress';
      if (weeklyAttempts.length > 0) status = 'Weekly Assessment Completed';
      else if (isUnlocked) status = 'Weekly Assessment Pending';

      const monthNumber =
        storedWeeklyTask?.monthNumber && storedWeeklyTask.monthNumber <= resolvedDurationMonths
          ? storedWeeklyTask.monthNumber
          : weekDays[0]?.monthNumber ||
            getMonthNumberForDay(assessmentDayNumber, resolvedTotalDays || maxTaskDay || 1, resolvedDurationMonths);

      return {
        weekNumber,
        weekInMonth: 1, // populated when grouped into months below
        monthNumber,
        startDate,
        endDate,
        assessmentDayNumber,
        assessmentDate,
        hasAssessmentDay,
        isShortFinalWeek,
        days: weekDays,
        weekTopics,
        completedTopicsCount,
        totalTopicsCount,
        weeklyTestId,
        weeklyAttempts,
        latestWeeklyAttempt,
        bestWeeklyScore,
        isUnlocked,
        status,
      };
    });

  // Group into exact Monthly Sections (1..resolvedDurationMonths)
  const monthMap = new Map<number, RoadmapWeekGroup[]>();
  for (const w of weeks) {
    const arr = monthMap.get(w.monthNumber) ?? [];
    arr.push(w);
    monthMap.set(w.monthNumber, arr);
  }

  const months: RoadmapMonthGroup[] = Array.from(monthMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([monthNumber, monthWeeks]) => {
      const sortedWeeks = [...monthWeeks].sort((a, b) => a.weekNumber - b.weekNumber);
      sortedWeeks.forEach((w, idx) => {
        w.weekInMonth = idx + 1;
      });
      const monthPrepDays = days.filter((d) => d.monthNumber === monthNumber);
      const monthStudyDays = monthPrepDays.filter((d) => d.dayType === 'study');
      const monthAssessmentWeeks = sortedWeeks.filter((w) => w.hasAssessmentDay);
      const monthUniqueTopics = new Set<string>();
      const monthSubjectSet = new Set<string>();
      let monthCompletedTopics = 0;
      for (const d of monthPrepDays) {
        if (d.subjectName && d.subjectName !== 'Full-Length Mock Exam' && d.subjectName !== 'Final Revision') {
          monthSubjectSet.add(d.subjectName);
        }
      }
      for (const d of monthStudyDays) {
        for (const te of d.topicEntries) {
          if (!monthUniqueTopics.has(te.topic.id)) {
            monthUniqueTopics.add(te.topic.id);
            if (topicProgress[te.topic.id]?.completed) monthCompletedTopics++;
          }
        }
      }
      const startDate =
        monthPrepDays[0]?.scheduledDate ||
        sortedWeeks[0]?.startDate ||
        todayStr;
      const lastPrepDate = monthPrepDays[monthPrepDays.length - 1]?.scheduledDate;
      const lastAssessDate = monthAssessmentWeeks[monthAssessmentWeeks.length - 1]?.assessmentDate;
      const endDate =
        lastAssessDate && (!lastPrepDate || lastAssessDate > lastPrepDate)
          ? lastAssessDate
          : lastPrepDate || startDate;

      return {
        monthNumber,
        startDate,
        endDate,
        phaseLabel: getMonthPhaseLabel(monthNumber, resolvedDurationMonths),
        subjectNames: Array.from(monthSubjectSet),
        weeks: sortedWeeks,
        completedTopicsCount: monthCompletedTopics,
        totalTopicsCount: monthUniqueTopics.size,
        dailyTestsDone: monthStudyDays.filter((d) => d.dailyAttempts.length > 0).length,
        totalDays: monthPrepDays.length + monthAssessmentWeeks.length,
        totalPrepDays: monthPrepDays.length,
        totalStudyDays: monthStudyDays.length,
        weeklyAssessmentsDone: monthAssessmentWeeks.filter((w) => w.weeklyAttempts.length > 0).length,
        totalWeeks: monthAssessmentWeeks.length,
        revisionDaysCount: monthPrepDays.filter((d) => d.dayType === 'revision').length,
        practiceDaysCount: monthPrepDays.filter((d) => d.dayType === 'topic_test' || d.dayType === 'pyq').length,
        mockDaysCount: monthPrepDays.filter((d) => d.dayType === 'full_mock').length,
      };
    });

  const studyDays = days.filter((d) => d.dayType === 'study');
  const assessmentWeeks = weeks.filter((w) => w.hasAssessmentDay);

  const uniqueDailyTestsCompleted = studyDays.filter((d) => d.dailyAttempts.length > 0).length;
  const completedPrepDays = days.filter((d) => d.status === 'Day Completed').length;
  const completedAssessmentDays = assessmentWeeks.filter((w) => w.weeklyAttempts.length > 0).length;
  const totalPrepDays = days.length;
  const totalAssessmentDays = assessmentWeeks.length;
  const totalCalendarDays = totalPrepDays + totalAssessmentDays;
  const completedCalendarDays = completedPrepDays + completedAssessmentDays;

  const dailyAttemptsAll = studyDays.flatMap((d) => d.dailyAttempts);
  const weeklyAttemptsAll = assessmentWeeks.flatMap((w) => w.weeklyAttempts);

  const avgDailyScorePct =
    dailyAttemptsAll.length > 0
      ? Math.round(
          dailyAttemptsAll.reduce(
            (s, a) => s + (a.totalMarks > 0 ? Math.max(0, (a.marksObtained / a.totalMarks) * 100) : 0),
            0
          ) / dailyAttemptsAll.length
        )
      : null;

  const avgWeeklyScorePct =
    weeklyAttemptsAll.length > 0
      ? Math.round(
          weeklyAttemptsAll.reduce(
            (s, a) => s + (a.totalMarks > 0 ? Math.max(0, (a.marksObtained / a.totalMarks) * 100) : 0),
            0
          ) / weeklyAttemptsAll.length
        )
      : null;

  const validTopicIds = new Set(allPaperTopics.map((t) => t.topic.id));
  const totalTopics = allPaperTopics.length;
  const completedTopics = Object.values(topicProgress).filter(
    (tp) => tp.completed && validTopicIds.has(tp.topicId)
  ).length;

  const totalUnits = totalTopics + totalPrepDays + totalAssessmentDays;
  const doneUnits = completedTopics + completedPrepDays + completedAssessmentDays;
  const overallRoadmapPct =
    totalCalendarDays > 0
      ? Math.round((doneUnits / Math.max(1, totalUnits)) * 100)
      : 0;

  return {
    months,
    weeks,
    days,
    summary: {
      totalTopics,
      completedTopics,
      totalDays: totalCalendarDays,
      completedDays: completedCalendarDays,
      totalPrepDays,
      completedPrepDays,
      totalStudyDays: studyDays.length,
      totalAssessmentDays,
      completedAssessmentDays,
      dailyTestsAttempted: dailyAttemptsAll.length,
      uniqueDailyTestsCompleted,
      avgDailyScorePct,
      totalWeeks: weeks.length,
      totalMonths: months.length,
      weeklyAssessmentsCompleted: completedAssessmentDays,
      avgWeeklyScorePct,
      overallRoadmapPct,
    },
  };
}
