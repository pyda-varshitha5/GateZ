import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Award,
  Bookmark,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Clock,
  FileText,
  Flame,
  ListChecks,
  Lock,
  PauseCircle,
  Play,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getPaperByCode } from '../data/papers';
import { VERIFIED_OFFICIAL_ARCHIVES } from '../data/verifiedOfficialArchives';
import { findTopicById, getAllTopicsForPaper, getSyllabusForPaper } from '../data/syllabus';
import { customContentToQuestion } from '../services/firestoreService';
import { useAppStore } from '../store/useAppStore';
import type { TestAttemptRecord } from '../types';
import { buildDailyMockTest, buildWeeklyAssessment } from '../utils/dailyWeeklyTests';
import { getRollingPyqYears, getTodayDateStr } from '../utils/examLogic';
import {
  buildRoadmapHierarchy,
  getRoadmapTargetDate,
  type RoadmapDayGroup,
  type RoadmapWeekGroup,
} from '../utils/roadmapGenerator';

function formatShortDate(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function getTimestampMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'string') return Date.parse(ts) || 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'object' && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return 0;
}

function formatDateTime(ts: unknown): string {
  const ms = getTimestampMillis(ts);
  if (!ms) return '';
  return new Date(ms).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function addDaysToDateStr(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + delta);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export const DashboardView: React.FC = () => {
  const profile = useAppStore((s) => s.profile);
  const loadingData = useAppStore((s) => s.loadingData);
  const roadmap = useAppStore((s) => s.roadmap);
  const tasks = useAppStore((s) => s.tasks);
  const topicProgress = useAppStore((s) => s.topicProgress);
  const testAttempts = useAppStore((s) => s.testAttempts);
  const bookmarks = useAppStore((s) => s.bookmarks);
  const pyqProgress = useAppStore((s) => s.pyqProgress);
  const studySessions = useAppStore((s) => s.studySessions);
  const pyqDocuments = useAppStore((s) => s.pyqDocuments);
  const customContent = useAppStore((s) => s.customContent);
  const toggleTopicCompletion = useAppStore((s) => s.toggleTopicCompletion);
  const setActiveTest = useAppStore((s) => s.setActiveTest);
  const openTopic = useAppStore((s) => s.openTopic);
  const setRoute = useAppStore((s) => s.setRoute);

  const [activityRange, setActivityRange] = useState<7 | 30>(7);
  const [selectedAttempt, setSelectedAttempt] = useState<TestAttemptRecord | null>(null);

  const paperCode = profile?.paperCode || 'CS';
  const paper = getPaperByCode(paperCode);
  const subjects = useMemo(() => getSyllabusForPaper(paperCode), [paperCode]);
  const allTopics = useMemo(() => getAllTopicsForPaper(paperCode), [paperCode]);
  const todayStr = getTodayDateStr();
  const rollingWindow = useMemo(() => getRollingPyqYears(), []);

  const customQuestions = useMemo(
    () =>
      customContent
        .filter((c) => c.contentType !== 'topic_note' && c.paperCode === paperCode)
        .map(customContentToQuestion),
    [customContent, paperCode]
  );

  // --- Interactive Daily Roadmap Hierarchy ---
  const hierarchy = useMemo(
    () =>
      buildRoadmapHierarchy(
        tasks,
        paperCode,
        topicProgress,
        testAttempts,
        todayStr,
        roadmap?.id,
        roadmap?.totalDays,
        roadmap?.durationMonths
      ),
    [tasks, paperCode, topicProgress, testAttempts, todayStr, roadmap?.id, roadmap?.totalDays, roadmap?.durationMonths]
  );

  const todayAssessmentWeek: RoadmapWeekGroup | null = useMemo(
    () => hierarchy.weeks.find((w) => w.assessmentDate === todayStr) ?? null,
    [hierarchy.weeks, todayStr]
  );

  const todayDay: RoadmapDayGroup | null = useMemo(() => {
    const exact = hierarchy.days.find((d) => d.scheduledDate === todayStr);
    if (exact) return exact;
    return hierarchy.days.find((d) => d.status !== 'Day Completed') ?? hierarchy.days[0] ?? null;
  }, [hierarchy.days, todayStr]);

  const currentWeek: RoadmapWeekGroup | null = useMemo(() => {
    if (todayAssessmentWeek) return todayAssessmentWeek;
    if (todayDay) {
      const match = hierarchy.weeks.find((w) => w.weekNumber === todayDay.weekNumber);
      if (match) return match;
    }
    return hierarchy.weeks.find((w) => w.status !== 'Weekly Assessment Completed') ?? hierarchy.weeks[0] ?? null;
  }, [hierarchy.weeks, todayAssessmentWeek, todayDay]);

  const dailyTestPerf = useMemo(() => {
    const allDaily = hierarchy.days
      .flatMap((d) => d.dailyAttempts)
      .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
    const latest = allDaily[0] ?? null;
    const avgScore =
      allDaily.length > 0
        ? Math.round((allDaily.reduce((s, a) => s + a.marksObtained, 0) / allDaily.length) * 10) / 10
        : null;
    return {
      attempted: allDaily.length,
      latest,
      avgScore,
      avgPct: hierarchy.summary.avgDailyScorePct,
    };
  }, [hierarchy.days, hierarchy.summary.avgDailyScorePct]);

  const weeklyTestPerf = useMemo(() => {
    const allWeekly = hierarchy.weeks
      .flatMap((w) => w.weeklyAttempts)
      .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
    return {
      attempted: allWeekly.length,
      completedWeeks: hierarchy.summary.weeklyAssessmentsCompleted,
      totalWeeks: hierarchy.summary.totalWeeks,
      latest: allWeekly[0] ?? null,
      avgPct: hierarchy.summary.avgWeeklyScorePct,
    };
  }, [hierarchy.weeks, hierarchy.summary.weeklyAssessmentsCompleted, hierarchy.summary.totalWeeks, hierarchy.summary.avgWeeklyScorePct]);

  const handleLaunchDailyTest = (day: RoadmapDayGroup) => {
    const attemptNumber = day.dailyAttempts.length + 1;
    const questions = buildDailyMockTest({
      paperCode,
      dayNumber: day.dayNumber,
      dayTopics: day.topicEntries,
      customQuestions,
      attemptNumber,
    });
    setActiveTest({
      testId: day.dailyTestId,
      testType: 'daily',
      title: `Day ${day.dayNumber} Daily Mock Test · ${day.subjectName}`,
      paperCode,
      subjectId: day.subjectId,
      topicId: day.topicEntries[0]?.topic.id || '',
      difficulty: 'Mixed',
      durationMinutes: 30,
      dayNumber: day.dayNumber,
      weekNumber: day.weekNumber,
      topicIds: day.topicEntries.map((t) => t.topic.id),
      attemptNumber,
      questions,
    });
  };

  const handleLaunchWeeklyTest = (week: RoadmapWeekGroup) => {
    const attemptNumber = week.weeklyAttempts.length + 1;
    const questions = buildWeeklyAssessment({
      paperCode,
      weekNumber: week.weekNumber,
      weekTopics: week.weekTopics,
      customQuestions,
      attemptNumber,
    });
    setActiveTest({
      testId: week.weeklyTestId,
      testType: 'weekly',
      title: `Week ${week.weekNumber} Assessment (${week.weekTopics.length} Topics)`,
      paperCode,
      subjectId: week.days[0]?.subjectId || '',
      difficulty: 'Mixed',
      durationMinutes: 60,
      weekNumber: week.weekNumber,
      topicIds: week.weekTopics.map((t) => t.topic.id),
      attemptNumber,
      questions,
    });
  };

  // --- 1. Preparation Status, Target Completion Date & Days Remaining ---
  const targetEndDate = useMemo(() => {
    if (!roadmap?.startDate) return null;
    return getRoadmapTargetDate(roadmap.startDate, roadmap.totalDays);
  }, [roadmap]);

  const daysRemaining = useMemo(() => {
    if (!roadmap?.startDate) return profile?.customDays || 180;
    const [y, m, d] = roadmap.startDate.split('-').map(Number);
    const start = new Date(y, (m || 1) - 1, d || 1);
    const end = new Date(start);
    end.setDate(end.getDate() + Math.max(0, roadmap.totalDays - 1));
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.max(0, Math.ceil((end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)) + 1);
  }, [roadmap, profile]);

  // --- 2. Overall Progress Tracker (4 Real Metrics) ---
  const progressStats = useMemo(() => {
    const validIds = new Set(allTopics.map((t) => t.topic.id));
    const totalTopics = allTopics.length;
    const completedTopics = Object.values(topicProgress).filter(
      (tp) => tp.completed && validIds.has(tp.topicId)
    ).length;
    const remainingTopics = Math.max(0, totalTopics - completedTopics);
    const syllabusPct = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

    let totalChapters = 0;
    let completedChapters = 0;
    let completedSubjects = 0;
    let inProgressSubjects = 0;

    for (const subj of subjects) {
      let subjDone = 0;
      let subjTotal = 0;
      for (const chap of subj.chapters) {
        totalChapters++;
        const chapDone = chap.topics.filter((t) => topicProgress[t.id]?.completed).length;
        subjDone += chapDone;
        subjTotal += chap.topics.length;
        if (chap.topics.length > 0 && chapDone === chap.topics.length) {
          completedChapters++;
        }
      }
      if (subjTotal > 0 && subjDone === subjTotal) {
        completedSubjects++;
      } else if (subjDone > 0) {
        inProgressSubjects++;
      }
    }

    const totalTasks = tasks.length;
    const completedTasks = tasks.filter((t) => t.completed).length;
    const pendingTasks = Math.max(0, totalTasks - completedTasks);
    const overdueTasks = tasks.filter((t) => !t.completed && t.scheduledDate < todayStr).length;

    return {
      totalTopics,
      completedTopics,
      remainingTopics,
      syllabusPct,
      totalSubjects: subjects.length,
      completedSubjects,
      inProgressSubjects,
      totalChapters,
      completedChapters,
      remainingChapters: Math.max(0, totalChapters - completedChapters),
      totalTasks,
      completedTasks,
      pendingTasks,
      overdueTasks,
    };
  }, [allTopics, subjects, topicProgress, tasks, todayStr]);

  const roadmapStatus: 'Active' | 'Paused' | 'Completed' = useMemo(() => {
    if (progressStats.totalTopics > 0 && progressStats.completedTopics >= progressStats.totalTopics) {
      return 'Completed';
    }
    if (roadmap?.isPaused) return 'Paused';
    return 'Active';
  }, [roadmap, progressStats]);

  // --- Next Incomplete Topic (for Continue Learning) ---
  const continueTarget = useMemo(() => {
    const nextTask = tasks.find((t) => !t.completed && t.taskType === 'study');
    if (nextTask) {
      const found = findTopicById(paperCode, nextTask.topicId);
      if (found) return found;
    }
    const nextPending = allTopics.find((t) => !topicProgress[t.topic.id]?.completed);
    if (nextPending) return nextPending;
    if (profile?.lastTopicId) {
      const last = findTopicById(paperCode, profile.lastTopicId);
      if (last) return last;
    }
    return allTopics[0] || null;
  }, [tasks, paperCode, allTopics, topicProgress, profile?.lastTopicId]);

  const todaysStartTarget = useMemo(() => {
    if (todayDay && todayDay.topicEntries.length > 0) {
      const firstIncomplete =
        todayDay.topicEntries.find((t) => !topicProgress[t.topic.id]?.completed) ??
        todayDay.topicEntries[0];
      return firstIncomplete;
    }
    return continueTarget;
  }, [todayDay, topicProgress, continueTarget]);

  // --- 4. Subject Performance ---
  const subjectPerformance = useMemo(() => {
    return subjects.map((subj) => {
      const sTopics = subj.chapters.flatMap((c) => c.topics);
      const done = sTopics.filter((t) => topicProgress[t.id]?.completed).length;
      const completionPct = sTopics.length > 0 ? Math.round((done / sTopics.length) * 100) : 0;
      const subjAttempts = testAttempts.filter((a) => a.subjectId === subj.id);
      const testsAttempted = subjAttempts.length;

      let avgScore: number | null = null;
      let accuracy: number | null = null;
      if (testsAttempted > 0) {
        const totalObt = subjAttempts.reduce((acc, a) => acc + a.marksObtained, 0);
        const totalMax = subjAttempts.reduce((acc, a) => acc + a.totalMarks, 0);
        avgScore = totalMax > 0 ? Math.round((totalObt / totalMax) * 100) : 0;

        const cSum = subjAttempts.reduce((acc, a) => acc + a.correctCount, 0);
        const iSum = subjAttempts.reduce((acc, a) => acc + a.incorrectCount, 0);
        accuracy = cSum + iSum > 0 ? Math.round((cSum / (cSum + iSum)) * 100) : 0;
      }

      let status: 'Excellent' | 'Good' | 'Needs Improvement' | 'Not Started' = 'Not Started';
      if (testsAttempted > 0 && accuracy !== null) {
        if (accuracy >= 75) status = 'Excellent';
        else if (accuracy >= 55) status = 'Good';
        else status = 'Needs Improvement';
      } else if (done > 0) {
        status = 'Good';
      }

      const incompleteChapter = subj.chapters.find(
        (c) => c.topics.some((t) => !topicProgress[t.id]?.completed)
      );

      return {
        subjectId: subj.id,
        name: subj.name,
        shortName: subj.shortName,
        totalTopics: sTopics.length,
        completedTopics: done,
        completionPct,
        testsAttempted,
        avgScore,
        accuracy,
        status,
        incompleteChapter,
      };
    });
  }, [subjects, topicProgress, testAttempts]);

  // --- 5. Weekly Study Activity & Streak Tracker ---
  const sessionMap = useMemo(() => {
    const map = new Map<string, { minutes: number; tasksCompleted: number }>();
    for (const s of studySessions) {
      map.set(s.dateStr, { minutes: s.minutes || 0, tasksCompleted: s.tasksCompleted || 0 });
    }
    return map;
  }, [studySessions]);

  const activityData = useMemo(() => {
    const days: { dateStr: string; label: string; hours: number; minutes: number; active: boolean }[] = [];
    for (let i = activityRange - 1; i >= 0; i--) {
      const ds = addDaysToDateStr(todayStr, -i);
      const entry = sessionMap.get(ds);
      const mins = entry?.minutes ?? 0;
      const tasksDone = entry?.tasksCompleted ?? 0;
      days.push({
        dateStr: ds,
        label: activityRange === 7 ? formatShortDate(ds) : ds.slice(5),
        hours: Math.round((mins / 60) * 100) / 100,
        minutes: mins,
        active: mins > 0 || tasksDone > 0,
      });
    }
    const totalMins = days.reduce((sum, d) => sum + d.minutes, 0);
    const totalHours = Math.round((totalMins / 60) * 10) / 10;
    const avgDailyMins = Math.round(totalMins / Math.max(1, days.length));
    const bestDay = days.reduce(
      (best, cur) => (cur.minutes > best.minutes ? cur : best),
      days[0]
    );
    return { days, totalHours, avgDailyMins, bestDay };
  }, [activityRange, todayStr, sessionMap]);

  const streakStats = useMemo(() => {
    const activeDates = Array.from(sessionMap.entries())
      .filter(([, v]) => v.minutes > 0 || v.tasksCompleted > 0)
      .map(([k]) => k)
      .sort();

    const activeSet = new Set(activeDates);
    let currentStreak = 0;
    let cursor = todayStr;
    if (!activeSet.has(cursor)) {
      cursor = addDaysToDateStr(todayStr, -1);
    }
    while (activeSet.has(cursor)) {
      currentStreak++;
      cursor = addDaysToDateStr(cursor, -1);
    }

    let longestStreak = 0;
    let run = 0;
    let prevDate: string | null = null;
    for (const d of activeDates) {
      if (prevDate && addDaysToDateStr(prevDate, 1) === d) {
        run++;
      } else {
        run = 1;
      }
      if (run > longestStreak) longestStreak = run;
      prevDate = d;
    }

    // 28-day heatmap grid
    const heatmap: { dateStr: string; minutes: number; intensity: 0 | 1 | 2 | 3 }[] = [];
    for (let i = 27; i >= 0; i--) {
      const ds = addDaysToDateStr(todayStr, -i);
      const mins = sessionMap.get(ds)?.minutes ?? 0;
      const done = sessionMap.get(ds)?.tasksCompleted ?? 0;
      let intensity: 0 | 1 | 2 | 3 = 0;
      if (mins >= 90) intensity = 3;
      else if (mins >= 30) intensity = 2;
      else if (mins > 0 || done > 0) intensity = 1;
      heatmap.push({ dateStr: ds, minutes: mins, intensity });
    }

    return {
      currentStreak,
      longestStreak,
      totalActiveDays: activeDates.length,
      heatmap,
    };
  }, [sessionMap, todayStr]);

  // --- 6. Mock Test Performance ---
  const mockStats = useMemo(() => {
    const mocks = [...testAttempts]
      .filter((a) => a.testType === 'full_mock')
      .sort((a, b) => getTimestampMillis(a.createdAt) - getTimestampMillis(b.createdAt));

    const latest = mocks.length > 0 ? mocks[mocks.length - 1] : null;
    const highest =
      mocks.length > 0
        ? mocks.reduce((best, cur) => (cur.marksObtained > best.marksObtained ? cur : best), mocks[0])
        : null;
    const avgScore =
      mocks.length > 0
        ? Math.round((mocks.reduce((s, a) => s + a.marksObtained, 0) / mocks.length) * 10) / 10
        : null;

    const cAll = testAttempts.reduce((s, a) => s + a.correctCount, 0);
    const iAll = testAttempts.reduce((s, a) => s + a.incorrectCount, 0);
    const overallAccuracy = cAll + iAll > 0 ? Math.round((cAll / (cAll + iAll)) * 1000) / 10 : null;

    const chartData = mocks.map((a, idx) => ({
      name: formatDateTime(a.createdAt).split(',')[0] || `Mock ${idx + 1}`,
      score: a.marksObtained,
      accuracy: a.accuracy,
      title: a.testTitle,
    }));

    return {
      totalMocks: mocks.length,
      totalAllTests: testAttempts.length,
      latest,
      highest,
      avgScore,
      overallAccuracy,
      chartData,
    };
  }, [testAttempts]);

  // --- 7. PYQ Progress ---
  const pyqStats = useMemo(() => {
    const records = Object.values(pyqProgress);
    const attempted = records.length;
    const correct = records.filter((r) => r.isCorrect).length;
    const incorrect = Math.max(0, attempted - correct);
    const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : null;

    // Available official PDFs in current rolling window for this branch
    const availableOfficialSet = new Set<string>();
    const combined = [...VERIFIED_OFFICIAL_ARCHIVES, ...pyqDocuments];
    for (const d of combined) {
      if (
        d.paperCode === paperCode &&
        d.documentType === 'question_paper' &&
        d.examinationYear >= rollingWindow.startYear
      ) {
        availableOfficialSet.add(`${d.examinationYear}_${d.paperSet || d.paperCode}`);
      }
    }

    const totalPdfPapers = availableOfficialSet.size;
    const unattemptedEstimate = Math.max(0, totalPdfPapers - attempted);

    return {
      attempted,
      correct,
      incorrect,
      accuracy,
      totalPdfPapers,
      unattempted: unattemptedEstimate,
      practicePct: totalPdfPapers > 0 ? Math.min(100, Math.round((attempted / totalPdfPapers) * 100)) : 0,
    };
  }, [pyqProgress, pyqDocuments, paperCode, rollingWindow.startYear]);

  // --- 8. Focus Areas & Smart Recommendations (100% real data) ---
  const focusRecommendations = useMemo(() => {
    const recs: {
      id: string;
      tone: 'error' | 'warning' | 'info';
      title: string;
      message: string;
      actionLabel: string;
      onAction: () => void;
    }[] = [];

    if (progressStats.overdueTasks > 0) {
      recs.push({
        id: 'overdue',
        tone: 'error',
        title: 'Overdue Roadmap Tasks',
        message: `You have ${progressStats.overdueTasks} overdue task${progressStats.overdueTasks === 1 ? '' : 's'} in your study plan. Catch up to stay on track.`,
        actionLabel: 'View Roadmap',
        onAction: () => setRoute('roadmap'),
      });
    }

    const weakSubjects = subjectPerformance
      .filter((s) => s.testsAttempted > 0 && s.accuracy !== null && s.accuracy < 60)
      .sort((a, b) => (a.accuracy ?? 0) - (b.accuracy ?? 0));

    for (const ws of weakSubjects.slice(0, 2)) {
      const targetTopic = ws.incompleteChapter?.topics.find((t) => !topicProgress[t.id]?.completed)
        ?? ws.incompleteChapter?.topics[0];
      recs.push({
        id: `weak_${ws.subjectId}`,
        tone: 'warning',
        title: `${ws.shortName} Accuracy Needs Attention`,
        message: `Your ${ws.shortName} accuracy is ${ws.accuracy}% across ${ws.testsAttempted} test${ws.testsAttempted === 1 ? '' : 's'}. Revise key concepts before retaking.`,
        actionLabel: 'Revise Topic',
        onAction: () => {
          if (targetTopic) openTopic(ws.subjectId, targetTopic.id);
          else useAppStore.setState({ activeRoute: 'subjects', selectedSubjectId: ws.subjectId, selectedTopicId: null });
        },
      });
    }

    const untestedStarted = subjectPerformance.filter(
      (s) => s.completedTopics > 0 && s.testsAttempted === 0
    );
    if (untestedStarted.length > 0) {
      const first = untestedStarted[0];
      recs.push({
        id: `untested_${first.subjectId}`,
        tone: 'info',
        title: `Test ${first.shortName}`,
        message: `You have completed ${first.completedTopics} topic${first.completedTopics === 1 ? '' : 's'} in ${first.shortName}, but have not attempted a test yet.`,
        actionLabel: 'Take Test',
        onAction: () => setRoute('topic-tests'),
      });
    }

    const incompleteSubj = subjectPerformance.find(
      (s) => s.completedTopics > 0 && s.completedTopics < s.totalTopics && s.incompleteChapter
    );
    if (incompleteSubj && incompleteSubj.incompleteChapter) {
      const nextT = incompleteSubj.incompleteChapter.topics.find((t) => !topicProgress[t.id]?.completed);
      recs.push({
        id: `chap_${incompleteSubj.incompleteChapter.id}`,
        tone: 'info',
        title: `Complete ${incompleteSubj.incompleteChapter.name}`,
        message: `Your ${incompleteSubj.incompleteChapter.name} chapter in ${incompleteSubj.shortName} is in progress. Continue learning to finish it.`,
        actionLabel: 'Continue Chapter',
        onAction: () => {
          if (nextT) openTopic(incompleteSubj.subjectId, nextT.id);
          else useAppStore.setState({ activeRoute: 'subjects', selectedSubjectId: incompleteSubj.subjectId, selectedTopicId: null });
        },
      });
    }

    const wrongPyqs = Object.values(pyqProgress).filter((p) => !p.isCorrect);
    if (wrongPyqs.length > 0) {
      recs.push({
        id: 'wrong_pyq',
        tone: 'warning',
        title: 'Review Missed PYQs',
        message: `You have ${wrongPyqs.length} previously incorrect PYQ attempt${wrongPyqs.length === 1 ? '' : 's'}. Revisit official papers and answer keys.`,
        actionLabel: 'Open PYQs',
        onAction: () => setRoute('pyqs'),
      });
    }

    return recs.slice(0, 5);
  }, [progressStats.overdueTasks, subjectPerformance, topicProgress, pyqProgress, openTopic, setRoute]);

  // --- 9. Recent Activity ---
  const recentActivity = useMemo(() => {
    const items: {
      id: string;
      kind: 'topic' | 'test' | 'pyq' | 'bookmark';
      title: string;
      subtitle: string;
      timeMs: number;
      timeLabel: string;
    }[] = [];

    for (const att of testAttempts.slice(0, 5)) {
      const ms = getTimestampMillis(att.createdAt);
      items.push({
        id: `act_test_${att.id}`,
        kind: 'test',
        title: att.testTitle,
        subtitle: `${att.marksObtained}/${att.totalMarks} marks · ${att.accuracy}% accuracy`,
        timeMs: ms,
        timeLabel: formatDateTime(att.createdAt),
      });
    }

    for (const tp of Object.values(topicProgress).filter((p) => p.completed)) {
      const found = findTopicById(paperCode, tp.topicId);
      const ms = getTimestampMillis(tp.lastVisitedAt || tp.updatedAt);
      items.push({
        id: `act_topic_${tp.topicId}`,
        kind: 'topic',
        title: found?.topic.name || tp.topicId,
        subtitle: `Completed topic${found ? ` · ${found.subject.shortName}` : ''}`,
        timeMs: ms,
        timeLabel: formatDateTime(tp.lastVisitedAt || tp.updatedAt),
      });
    }

    for (const pyq of Object.values(pyqProgress).slice(0, 4)) {
      const ms = getTimestampMillis(pyq.updatedAt);
      items.push({
        id: `act_pyq_${pyq.pyqId}`,
        kind: 'pyq',
        title: `${pyq.paperCode} ${pyq.examYear} PYQ`,
        subtitle: pyq.isCorrect ? 'Solved correctly' : 'Attempted — needs revision',
        timeMs: ms,
        timeLabel: formatDateTime(pyq.updatedAt),
      });
    }

    for (const bm of bookmarks.slice(0, 4)) {
      const ms = getTimestampMillis(bm.createdAt);
      items.push({
        id: `act_bm_${bm.id}`,
        kind: 'bookmark',
        title: bm.title,
        subtitle: `Bookmarked ${bm.itemType}`,
        timeMs: ms,
        timeLabel: formatDateTime(bm.createdAt),
      });
    }

    return items.sort((a, b) => b.timeMs - a.timeMs).slice(0, 8);
  }, [testAttempts, topicProgress, pyqProgress, bookmarks, paperCode]);

  if (loadingData && !roadmap && tasks.length === 0) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-32 bg-[#F0EBFA] rounded-2xl" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-white border border-[#E6E1F2] rounded-2xl" />
          ))}
        </div>
        <div className="h-64 bg-white border border-[#E6E1F2] rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. WELCOME & PREPARATION OVERVIEW */}
      <section className="bg-white border border-[#E6E1F2] rounded-2xl p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#858194] tabular-nums">
              <span className="font-semibold text-[#6E4FBC]">GATE {paper.code}</span>
              <span aria-hidden="true">·</span>
              <span>Target {roadmap?.examYear || profile?.examYear || new Date().getFullYear() + 1}</span>
              <span aria-hidden="true">·</span>
              <span>{roadmap?.totalDays || profile?.customDays || 180}-Day ({roadmap?.durationMonths || profile?.durationMonths || 6}-Mo) Roadmap</span>
              <span aria-hidden="true">·</span>
              <span>
                Started {roadmap?.startDate ? formatShortDate(roadmap.startDate) : 'Today'}
              </span>
              {targetEndDate && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Target completion {formatShortDate(targetEndDate)}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[#272438]">{daysRemaining} days left</span>
              <span aria-hidden="true">·</span>
              <span
                className={`inline-flex items-center gap-1 font-medium ${
                  roadmapStatus === 'Completed'
                    ? 'text-[#1E8259]'
                    : roadmapStatus === 'Paused'
                      ? 'text-[#B86B14]'
                      : 'text-[#1E8259]'
                }`}
              >
                {roadmapStatus === 'Paused' && <PauseCircle className="w-3.5 h-3.5" />}
                {roadmapStatus === 'Completed' && <Trophy className="w-3.5 h-3.5" />}
                {roadmapStatus}
              </span>
            </div>

            <h1 className="font-display text-2xl font-bold text-[#272438]">
              Welcome back, {profile?.fullName || 'Aspirant'}!
            </h1>
            <p className="text-sm text-[#858194]">
              {paper.name} — track your syllabus completion, today's targets, test accuracy, and weak areas in one view.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setRoute('paper-selection')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#E6E1F2] bg-white hover:bg-[#F8F7FC] text-sm font-medium text-[#242234] transition-colors whitespace-nowrap cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-[#9275D8]" />
              Select Paper
            </button>
            <button
              type="button"
              onClick={() => setRoute('roadmap')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#E6E1F2] bg-white hover:bg-[#F8F7FC] text-sm font-medium text-[#272438] transition-colors whitespace-nowrap cursor-pointer"
            >
              <CalendarDays className="w-4 h-4 text-[#9275D8]" />
              View My Roadmap
            </button>
            {continueTarget && (
              <button
                type="button"
                onClick={() => openTopic(continueTarget.subject.id, continueTarget.topic.id)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] text-white text-sm font-medium transition-colors whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Continue Learning
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 2. OVERALL PROGRESS TRACKER */}
      <section className="bg-white border border-[#E6E1F2] rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-[#272438]">
              Overall Preparation Progress
            </h2>
            <p className="text-xs text-[#858194] mt-0.5 tabular-nums">
              Completed: {progressStats.completedTopics} topics · Remaining: {progressStats.remainingTopics} topics
            </p>
          </div>
          <div className="font-mono text-3xl font-bold text-[#9275D8] tabular-nums leading-none">
            {progressStats.syllabusPct}%
          </div>
        </div>

        <div className="h-3 bg-[#F0EBFA] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#9275D8] rounded-full transition-all duration-300"
            style={{ width: `${progressStats.syllabusPct}%` }}
          />
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
          <div className="p-4 rounded-xl bg-[#F8F7FC] border border-[#E6E1F2]">
            <div className="flex items-center gap-1.5 text-xs text-[#858194]">
              <BookOpen className="w-3.5 h-3.5 text-[#9275D8]" />
              Topics Completed
            </div>
            <div className="font-mono text-xl font-bold text-[#272438] mt-1.5 tabular-nums">
              {progressStats.completedTopics}/{progressStats.totalTopics}
            </div>
            <div className="text-[11px] text-[#858194] mt-1 tabular-nums">
              {progressStats.syllabusPct}% syllabus · {progressStats.completedSubjects}/{progressStats.totalSubjects} subjects
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#F8F7FC] border border-[#E6E1F2]">
            <div className="flex items-center gap-1.5 text-xs text-[#858194]">
              <ListChecks className="w-3.5 h-3.5 text-[#9275D8]" />
              Daily Tests Completed
            </div>
            <div className="font-mono text-xl font-bold text-[#272438] mt-1.5 tabular-nums">
              {hierarchy.summary.uniqueDailyTestsCompleted}/{hierarchy.summary.totalStudyDays}
            </div>
            <div className="text-[11px] text-[#858194] mt-1 tabular-nums">
              {dailyTestPerf.attempted} total attempt{dailyTestPerf.attempted === 1 ? '' : 's'}
              {dailyTestPerf.avgPct !== null ? ` · Avg ${dailyTestPerf.avgPct}%` : ''}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#F8F7FC] border border-[#E6E1F2]">
            <div className="flex items-center gap-1.5 text-xs text-[#858194]">
              <Award className="w-3.5 h-3.5 text-[#9275D8]" />
              Weekly Assessments
            </div>
            <div className="font-mono text-xl font-bold text-[#272438] mt-1.5 tabular-nums">
              {hierarchy.summary.weeklyAssessmentsCompleted}/{hierarchy.summary.totalAssessmentDays}
            </div>
            <div className="text-[11px] text-[#858194] mt-1 tabular-nums">
              {weeklyTestPerf.avgPct !== null ? `Avg ${weeklyTestPerf.avgPct}%` : 'Day 7 · 30 Qs each'}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#F8F7FC] border border-[#E6E1F2]">
            <div className="flex items-center gap-1.5 text-xs text-[#858194]">
              <ClipboardCheck className="w-3.5 h-3.5 text-[#9275D8]" />
              Overall Roadmap
            </div>
            <div className="font-mono text-xl font-bold text-[#9275D8] mt-1.5 tabular-nums">
              {hierarchy.summary.overallRoadmapPct}%
            </div>
            <div className="text-[11px] text-[#858194] mt-1 tabular-nums">
              {hierarchy.summary.completedDays}/{hierarchy.summary.totalDays} days (6+1 cycle)
              {progressStats.overdueTasks > 0 ? (
                <span className="text-[#C03E3E] font-medium"> · {progressStats.overdueTasks} overdue</span>
              ) : (
                ` · ${progressStats.completedChapters}/${progressStats.totalChapters} chapters`
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 3. TODAY'S LEARNING (Prep Day 1–6 OR Day 7 Weekly Assessment Day) */}
      <section className="bg-white border border-[#E6E1F2] rounded-2xl p-6 space-y-5">
        {todayAssessmentWeek ? (
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-semibold text-[#272438]">
                  Today: Day 7 — Weekly Assessment
                </h2>
                <span className="text-xs font-medium text-white bg-[#6E4FBC] px-2.5 py-0.5 rounded-lg tabular-nums">
                  DAY {todayAssessmentWeek.assessmentDayNumber} · Week {todayAssessmentWeek.weekNumber}
                </span>
                <span
                  className={`text-xs font-medium px-2.5 py-0.5 rounded-lg ${
                    todayAssessmentWeek.status === 'Weekly Assessment Completed'
                      ? 'bg-[#EAF6F0] text-[#1E8259]'
                      : 'bg-[#F0EBFA] text-[#6E4FBC]'
                  }`}
                >
                  {todayAssessmentWeek.status}
                </span>
              </div>
              <p className="text-xs text-[#858194] tabular-nums">
                No new chapter or topic scheduled today. Take your 30-question Week {todayAssessmentWeek.weekNumber} assessment covering all{' '}
                <span className="font-semibold text-[#272438]">{todayAssessmentWeek.totalTopicsCount}</span> topics from Days 1–{todayAssessmentWeek.days.length}.
              </p>
              {todayAssessmentWeek.latestWeeklyAttempt && (
                <p className="text-xs font-medium text-[#1E8259] tabular-nums">
                  Latest score: {todayAssessmentWeek.latestWeeklyAttempt.marksObtained}/{todayAssessmentWeek.latestWeeklyAttempt.totalMarks} ({todayAssessmentWeek.latestWeeklyAttempt.accuracy}% accuracy)
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setRoute('roadmap')}
                className="px-3.5 py-2 rounded-xl border border-[#E6E1F2] bg-white hover:bg-[#F8F7FC] text-xs font-medium text-[#272438] whitespace-nowrap"
              >
                Open Roadmap
              </button>
              <button
                type="button"
                onClick={() => handleLaunchWeeklyTest(todayAssessmentWeek)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#6E4FBC] hover:bg-[#5E3FA9] text-white text-xs font-medium whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                {todayAssessmentWeek.weeklyAttempts.length > 0
                  ? 'Retake Weekly Assessment (30 Qs)'
                  : 'Start Weekly Assessment (30 Qs)'}
              </button>
            </div>
          </div>
        ) : (
        <>
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-semibold text-[#272438]">Today's Learning</h2>
              {todayDay && (
                <>
                  <span className="text-xs font-medium text-[#6E4FBC] bg-[#F0EBFA] px-2.5 py-0.5 rounded-lg tabular-nums">
                    Day {todayDay.dayNumber} · Week {todayDay.weekNumber} Prep {todayDay.dayOfWeek}/6
                  </span>
                  <span
                    className={`text-xs font-medium px-2.5 py-0.5 rounded-lg ${
                      todayDay.status === 'Day Completed'
                        ? 'bg-[#EAF6F0] text-[#1E8259]'
                        : todayDay.status === 'Not Started'
                          ? 'bg-[#F8F7FC] text-[#858194]'
                          : 'bg-[#FDF4E7] text-[#B86B14]'
                    }`}
                  >
                    {todayDay.status}
                  </span>
                </>
              )}
            </div>
            {todayDay ? (
              <p className="text-xs text-[#858194] tabular-nums">
                Subject: <span className="font-medium text-[#272438]">{todayDay.subjectName}</span>
                <span aria-hidden="true"> · </span>
                Chapter: <span className="font-medium text-[#272438]">{todayDay.chapterName}</span>
                <span aria-hidden="true"> · </span>
                Topics completed:{' '}
                <span className="font-semibold text-[#272438]">
                  {todayDay.completedTopicsCount}/{todayDay.totalTopicsCount}
                </span>
              </p>
            ) : (
              <p className="text-xs text-[#858194]">
                Dynamically pulled from your personalized GATE {paperCode} 6+1 weekly roadmap.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setRoute('roadmap')}
              className="px-3.5 py-2 rounded-xl border border-[#E6E1F2] bg-white hover:bg-[#F8F7FC] text-xs font-medium text-[#272438] whitespace-nowrap"
            >
              Open Roadmap
            </button>
            {todaysStartTarget && (
              <button
                type="button"
                onClick={() => openTopic(todaysStartTarget.subject.id, todaysStartTarget.topic.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#CFC1F0] bg-[#F4F0FC] hover:bg-[#EDE7FA] text-[#6E4FBC] text-xs font-medium whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5" />
                Open Notes
              </button>
            )}
            {todayDay && (
              <button
                type="button"
                onClick={() => handleLaunchDailyTest(todayDay)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] text-white text-xs font-medium whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                {todayDay.dailyAttempts.length > 0 ? 'Retake Daily Mock (15 Qs)' : 'Start Daily Mock Test (15 Qs)'}
              </button>
            )}
          </div>
        </div>

        {!todayDay ? (
          <div className="py-8 px-4 rounded-xl bg-[#F8F7FC] text-center space-y-2">
            <p className="text-sm font-medium text-[#272438]">No daily roadmap scheduled yet.</p>
            <p className="text-xs text-[#858194]">
              Open your roadmap to start studying topics with complete notes and daily 15-question mock tests.
            </p>
            <button
              type="button"
              onClick={() => setRoute('roadmap')}
              className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#6E4FBC] hover:underline"
            >
              Go to Roadmap <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : todayDay.dayType !== 'study' || todayDay.topicEntries.length === 0 ? (
          <div className="p-5 rounded-xl bg-[#F8F7FC] border border-[#E6E1F2] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#6E4FBC] tabular-nums">
                Day {todayDay.dayNumber} · {todayDay.subjectName}
              </p>
              <p className="text-sm font-semibold text-[#272438]">
                {todayDay.primaryTaskTitle}
              </p>
              <p className="text-xs text-[#858194] tabular-nums">
                Estimated duration: ~{todayDay.primaryTaskDurationMins} min · Status: {todayDay.status}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRoute('roadmap')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] text-white text-xs font-medium whitespace-nowrap shrink-0"
            >
              Open in Roadmap <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <>
            {/* Daily Topics Progress Bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs tabular-nums">
                <span className="font-medium text-[#272438]">
                  {todayDay.completedTopicsCount}/{todayDay.totalTopicsCount} topics completed
                  {todayDay.latestDailyAttempt && (
                    <span className="text-[#858194] font-normal">
                      {' '}· Latest Daily Mock: {todayDay.latestDailyAttempt.marksObtained}/{todayDay.latestDailyAttempt.totalMarks} ({todayDay.latestDailyAttempt.accuracy}%)
                    </span>
                  )}
                </span>
                <span className="font-mono font-semibold text-[#9275D8]">
                  {Math.round((todayDay.completedTopicsCount / todayDay.totalTopicsCount) * 100)}%
                </span>
              </div>
              <div className="h-2 bg-[#F0EBFA] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#1E8259] rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.round((todayDay.completedTopicsCount / todayDay.totalTopicsCount) * 100)}%`,
                  }}
                />
              </div>
            </div>

            {todayDay.status === 'Day Completed' && (
              <div className="p-4 rounded-xl bg-[#EAF6F0] border border-[#C6E8D8] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-xs text-[#1E8259]">
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span className="font-medium">
                    Day {todayDay.dayNumber} completed — all topics finished and daily 15-question mock test submitted!
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setRoute('roadmap')}
                  className="text-xs font-semibold text-[#1E8259] hover:underline whitespace-nowrap"
                >
                  Next Day →
                </button>
              </div>
            )}

            <div className="divide-y divide-[#F0EDF8] border border-[#E6E1F2] rounded-xl overflow-hidden">
              {todayDay.topicEntries.map((entry, idx) => {
                const isDone = Boolean(topicProgress[entry.topic.id]?.completed);
                return (
                  <div
                    key={entry.topic.id}
                    className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#FCFBFE] transition-colors"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() =>
                          void toggleTopicCompletion(entry.subject.id, entry.chapterId, entry.topic.id)
                        }
                        aria-label={isDone ? 'Mark topic incomplete' : 'Mark topic complete'}
                        className="mt-0.5 shrink-0 transition-transform hover:scale-105"
                      >
                        {isDone ? (
                          <CheckCircle2 className="w-5 h-5 text-[#1E8259]" />
                        ) : (
                          <Circle className="w-5 h-5 text-[#BFB5DC]" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => openTopic(entry.subject.id, entry.topic.id)}
                          className={`text-left text-sm font-medium leading-snug hover:text-[#9275D8] transition-colors ${
                            isDone ? 'line-through text-[#9995A8]' : 'text-[#272438]'
                          }`}
                        >
                          {idx + 1}. {entry.topic.name}
                        </button>
                        <div className="text-[11px] text-[#858194] mt-0.5 tabular-nums">
                          {entry.subject.name} · {entry.chapterName} · {entry.topic.estimatedMins} min · {entry.topic.difficulty}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openTopic(entry.subject.id, entry.topic.id)}
                      className="text-xs font-medium text-[#6E4FBC] hover:underline whitespace-nowrap shrink-0 hidden sm:inline-flex items-center gap-1"
                    >
                      Read Notes <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        )}
        </>
        )}
      </section>

      {/* 3B. DAILY TEST PERFORMANCE & WEEKLY ASSESSMENT */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-[#E6E1F2] rounded-2xl p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-[#272438]">Daily Test Performance</h2>
                <p className="text-xs text-[#858194] mt-0.5">
                  15 questions every day (5 Easy, 5 Medium, 5 GATE Level · MCQ/MSQ/NAT)
                </p>
              </div>
              <span className="w-9 h-9 rounded-xl bg-[#F0EBFA] text-[#6E4FBC] flex items-center justify-center shrink-0">
                <Target className="w-4 h-4" />
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3 tabular-nums">
              <div className="p-3 rounded-xl bg-[#F8F7FC]">
                <div className="text-[11px] text-[#858194]">Latest Score</div>
                <div className="font-mono text-lg font-bold text-[#272438] mt-1">
                  {dailyTestPerf.latest
                    ? `${dailyTestPerf.latest.marksObtained}/${dailyTestPerf.latest.totalMarks}`
                    : '—'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#F8F7FC]">
                <div className="text-[11px] text-[#858194]">Attempted</div>
                <div className="font-mono text-lg font-bold text-[#272438] mt-1">
                  {dailyTestPerf.attempted}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#F8F7FC]">
                <div className="text-[11px] text-[#858194]">Avg Score</div>
                <div className="font-mono text-lg font-bold text-[#9275D8] mt-1">
                  {dailyTestPerf.avgPct !== null ? `${dailyTestPerf.avgPct}%` : '—'}
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F0EDF8]">
            <span className="text-xs text-[#858194] tabular-nums">
              {dailyTestPerf.latest
                ? `Last: ${dailyTestPerf.latest.accuracy}% accuracy`
                : 'No daily mock submitted yet'}
            </span>
            {todayDay && (
              <button
                type="button"
                onClick={() => handleLaunchDailyTest(todayDay)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F0EBFA] hover:bg-[#E2D8F7] text-xs font-medium text-[#6E4FBC]"
              >
                <Play className="w-3 h-3 fill-current" />
                Day {todayDay.dayNumber} Mock
              </button>
            )}
          </div>
        </section>

        <section className="bg-white border border-[#E6E1F2] rounded-2xl p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-[#272438]">Weekly Assessment</h2>
                <p className="text-xs text-[#858194] mt-0.5 tabular-nums">
                  {currentWeek
                    ? `Week ${currentWeek.weekNumber} · Day 7 Assessment (${currentWeek.weekTopics.length} topics from Days 1–${currentWeek.days.length}) · 30 questions`
                    : 'One 30-question Day 7 assessment after every 6 preparation days'}
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-lg whitespace-nowrap shrink-0 ${
                  !currentWeek
                    ? 'bg-[#F8F7FC] text-[#858194]'
                    : currentWeek.status === 'Weekly Assessment Completed'
                      ? 'bg-[#EAF6F0] text-[#1E8259]'
                      : currentWeek.isUnlocked
                        ? 'bg-[#F0EBFA] text-[#6E4FBC]'
                        : 'bg-[#FDF4E7] text-[#B86B14]'
                }`}
              >
                {currentWeek && !currentWeek.isUnlocked && <Lock className="w-3 h-3" />}
                {currentWeek
                  ? currentWeek.status === 'Weekly Assessment Completed'
                    ? 'Completed'
                    : currentWeek.isUnlocked
                      ? 'Unlocked'
                      : 'Locked'
                  : 'Pending'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3 tabular-nums">
              <div className="p-3 rounded-xl bg-[#F8F7FC]">
                <div className="text-[11px] text-[#858194]">Last Score</div>
                <div className="font-mono text-lg font-bold text-[#272438] mt-1">
                  {weeklyTestPerf.latest
                    ? `${weeklyTestPerf.latest.marksObtained}/${weeklyTestPerf.latest.totalMarks}`
                    : '—'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#F8F7FC]">
                <div className="text-[11px] text-[#858194]">Weeks Done</div>
                <div className="font-mono text-lg font-bold text-[#272438] mt-1">
                  {weeklyTestPerf.completedWeeks}/{weeklyTestPerf.totalWeeks}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#F8F7FC]">
                <div className="text-[11px] text-[#858194]">Avg Score</div>
                <div className="font-mono text-lg font-bold text-[#9275D8] mt-1">
                  {weeklyTestPerf.avgPct !== null ? `${weeklyTestPerf.avgPct}%` : '—'}
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F0EDF8]">
            <span className="text-xs text-[#858194] tabular-nums">
              {currentWeek
                ? currentWeek.isUnlocked
                  ? `${currentWeek.completedTopicsCount}/${currentWeek.totalTopicsCount} week topics done`
                  : `Unlocks Day 7 (${formatShortDate(currentWeek.assessmentDate)}) or when Days 1–${currentWeek.days.length} complete`
                : 'No active week yet'}
            </span>
            {currentWeek && (
              <button
                type="button"
                disabled={!currentWeek.isUnlocked}
                onClick={() => handleLaunchWeeklyTest(currentWeek)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap ${
                  currentWeek.isUnlocked
                    ? 'bg-[#9275D8] hover:bg-[#7F61C9] text-white'
                    : 'bg-[#F8F7FC] text-[#9995A8] border border-[#E6E1F2] cursor-not-allowed'
                }`}
              >
                {currentWeek.isUnlocked ? (
                  <>
                    <Play className="w-3 h-3 fill-current" />
                    {currentWeek.weeklyAttempts.length > 0
                      ? 'Retake Weekly Assessment'
                      : 'Start Weekly Assessment'}
                  </>
                ) : (
                  <>
                    <Lock className="w-3 h-3" /> Locked
                  </>
                )}
              </button>
            )}
          </div>
        </section>
      </div>

      {/* 4. SUBJECT PERFORMANCE */}
      <section className="bg-white border border-[#E6E1F2] rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-[#272438]">Subject Performance</h2>
            <p className="text-xs text-[#858194] mt-0.5">
              Syllabus progress and real test accuracy for all {subjects.length} GATE {paperCode} subjects. Click any subject to open its syllabus.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRoute('analytics')}
            className="text-xs font-medium text-[#9275D8] hover:text-[#6E4FBC] whitespace-nowrap"
          >
            Full Analytics
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {subjectPerformance.map((subj) => {
            const statusClass =
              subj.status === 'Excellent'
                ? 'text-[#1E8259] bg-[#EAF6F0]'
                : subj.status === 'Good'
                  ? 'text-[#6E4FBC] bg-[#F0EBFA]'
                  : subj.status === 'Needs Improvement'
                    ? 'text-[#C03E3E] bg-[#FDECEC]'
                    : 'text-[#858194] bg-[#F8F7FC]';

            return (
              <button
                key={subj.subjectId}
                type="button"
                onClick={() =>
                  useAppStore.setState({
                    activeRoute: 'subjects',
                    selectedSubjectId: subj.subjectId,
                    selectedTopicId: null,
                  })
                }
                className="text-left p-4 rounded-xl border border-[#E6E1F2] hover:border-[#9275D8] bg-white transition-all space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#272438] truncate">{subj.name}</div>
                    <div className="text-[11px] text-[#858194] mt-0.5 tabular-nums">
                      {subj.testsAttempted > 0
                        ? `Tests attempted: ${subj.testsAttempted} · Avg score: ${subj.avgScore}%`
                        : 'No tests attempted'}
                    </div>
                  </div>
                  <span className={`text-[11px] font-medium px-2.5 py-0.5 rounded-lg whitespace-nowrap shrink-0 ${statusClass}`}>
                    {subj.status}
                  </span>
                </div>

                <div className="space-y-2">
                  <div>
                    <div className="flex justify-between text-[11px] mb-1 tabular-nums">
                      <span className="text-[#858194]">Syllabus ({subj.completedTopics}/{subj.totalTopics})</span>
                      <span className="font-mono font-semibold text-[#272438]">{subj.completionPct}%</span>
                    </div>
                    <div className="h-1.5 bg-[#F0EBFA] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#9275D8] rounded-full"
                        style={{ width: `${subj.completionPct}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] mb-1 tabular-nums">
                      <span className="text-[#858194]">Test Accuracy</span>
                      <span className="font-mono font-semibold text-[#272438]">
                        {subj.accuracy !== null ? `${subj.accuracy}%` : '—'}
                      </span>
                    </div>
                    <div className="h-1.5 bg-[#F8F7FC] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          subj.accuracy === null
                            ? 'bg-transparent'
                            : subj.accuracy >= 75
                              ? 'bg-[#1E8259]'
                              : subj.accuracy >= 55
                                ? 'bg-[#B86B14]'
                                : 'bg-[#C03E3E]'
                        }`}
                        style={{ width: `${subj.accuracy ?? 0}%` }}
                      />
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 5. WEEKLY STUDY ACTIVITY & STUDY STREAK */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-8 bg-white border border-[#E6E1F2] rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-[#272438]">Your Weekly Activity</h2>
              <p className="text-xs text-[#858194] mt-0.5 tabular-nums">
                Total: <span className="font-mono font-semibold text-[#272438]">{activityData.totalHours}h</span>
                <span aria-hidden="true"> · </span>
                Avg daily: <span className="font-mono font-semibold text-[#272438]">{activityData.avgDailyMins}m</span>
                <span aria-hidden="true"> · </span>
                Best day:{' '}
                <span className="font-medium text-[#272438]">
                  {activityData.bestDay && activityData.bestDay.minutes > 0
                    ? `${formatShortDate(activityData.bestDay.dateStr)} (${activityData.bestDay.hours}h)`
                    : 'No sessions yet'}
                </span>
              </p>
            </div>
            <div className="inline-flex items-center gap-1 p-1 bg-[#F8F7FC] border border-[#E6E1F2] rounded-xl">
              {([7, 30] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setActivityRange(r)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                    activityRange === r ? 'bg-white text-[#272438] shadow-xs' : 'text-[#858194]'
                  }`}
                >
                  Last {r} days
                </button>
              ))}
            </div>
          </div>

          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={activityData.days} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F0EDF8" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#858194' }}
                  interval={activityRange === 30 ? 4 : 0}
                  axisLine={{ stroke: '#E6E1F2' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#858194' }}
                  axisLine={false}
                  tickLine={false}
                  unit="h"
                />
                <Tooltip
                  formatter={(value: unknown) => [`${value} hrs`, 'Study Time']}
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #E6E1F2',
                    fontSize: 12,
                    boxShadow: '0 4px 12px rgba(36,34,52,0.06)',
                  }}
                />
                <Bar dataKey="hours" fill="#9275D8" radius={[6, 6, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Study Streak Tracker */}
        <section className="xl:col-span-4 bg-white border border-[#E6E1F2] rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div>
            <div className="flex items-center gap-2">
              <Flame className="w-5 h-5 text-[#B86B14]" />
              <h2 className="font-display text-base font-semibold text-[#272438]">Study Streak</h2>
            </div>
            <p className="text-xs text-[#858194] mt-1">
              Counts days with completed tasks, timed study, or submitted tests.
            </p>

            <div className="grid grid-cols-3 gap-2.5 mt-4 tabular-nums">
              <div className="p-3 rounded-xl bg-[#F8F7FC] text-center">
                <div className="font-mono text-xl font-bold text-[#272438]">{streakStats.currentStreak}</div>
                <div className="text-[11px] text-[#858194] mt-0.5">Current</div>
              </div>
              <div className="p-3 rounded-xl bg-[#F8F7FC] text-center">
                <div className="font-mono text-xl font-bold text-[#272438]">{streakStats.longestStreak}</div>
                <div className="text-[11px] text-[#858194] mt-0.5">Longest</div>
              </div>
              <div className="p-3 rounded-xl bg-[#F8F7FC] text-center">
                <div className="font-mono text-xl font-bold text-[#272438]">{streakStats.totalActiveDays}</div>
                <div className="text-[11px] text-[#858194] mt-0.5">Active Days</div>
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-[11px] text-[#858194] mb-2">
              <span>Last 28 Days</span>
              <span className="inline-flex items-center gap-1">
                Less
                <span className="w-2.5 h-2.5 rounded-xs bg-[#F0EBFA]" />
                <span className="w-2.5 h-2.5 rounded-xs bg-[#CFC1F0]" />
                <span className="w-2.5 h-2.5 rounded-xs bg-[#9275D8]" />
                <span className="w-2.5 h-2.5 rounded-xs bg-[#6E4FBC]" />
                More
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {streakStats.heatmap.map((cell) => {
                const bg =
                  cell.intensity === 3
                    ? 'bg-[#6E4FBC]'
                    : cell.intensity === 2
                      ? 'bg-[#9275D8]'
                      : cell.intensity === 1
                        ? 'bg-[#CFC1F0]'
                        : 'bg-[#F0EBFA]';
                return (
                  <div
                    key={cell.dateStr}
                    title={`${formatShortDate(cell.dateStr)}: ${cell.minutes} min`}
                    className={`aspect-square rounded-md ${bg}`}
                  />
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* 6. MOCK TEST PERFORMANCE */}
      <section className="bg-white border border-[#E6E1F2] rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-[#272438]">Mock Test Performance</h2>
            <p className="text-xs text-[#858194] mt-0.5">
              Full-length mock score trajectory and recent submitted test attempts.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRoute('mock-exams')}
            className="px-4 py-2 rounded-xl bg-[#F0EBFA] hover:bg-[#E2D8F7] text-xs font-medium text-[#272438] whitespace-nowrap"
          >
            Take Mock Exam
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 tabular-nums">
          <div className="p-3.5 rounded-xl bg-[#F8F7FC]">
            <div className="text-[11px] text-[#858194]">Total Tests</div>
            <div className="font-mono text-lg font-bold text-[#272438] mt-1">{mockStats.totalAllTests}</div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F8F7FC]">
            <div className="text-[11px] text-[#858194]">Latest Mock</div>
            <div className="font-mono text-lg font-bold text-[#272438] mt-1">
              {mockStats.latest ? `${mockStats.latest.marksObtained}/${mockStats.latest.totalMarks}` : '—'}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F8F7FC]">
            <div className="text-[11px] text-[#858194]">Highest Mock</div>
            <div className="font-mono text-lg font-bold text-[#1E8259] mt-1">
              {mockStats.highest ? `${mockStats.highest.marksObtained}/${mockStats.highest.totalMarks}` : '—'}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F8F7FC]">
            <div className="text-[11px] text-[#858194]">Average Mock</div>
            <div className="font-mono text-lg font-bold text-[#272438] mt-1">
              {mockStats.avgScore !== null ? `${mockStats.avgScore}` : '—'}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F8F7FC]">
            <div className="text-[11px] text-[#858194]">Overall Accuracy</div>
            <div className="font-mono text-lg font-bold text-[#9275D8] mt-1">
              {mockStats.overallAccuracy !== null ? `${mockStats.overallAccuracy}%` : '—'}
            </div>
          </div>
        </div>

        {mockStats.chartData.length > 0 ? (
          <div className="h-[210px] w-full">
            <ResponsiveContainer width="100%" height={210}>
              <LineChart data={mockStats.chartData} margin={{ top: 8, right: 16, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F0EDF8" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#858194' }} axisLine={{ stroke: '#E6E1F2' }} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#858194' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #E6E1F2',
                    fontSize: 12,
                  }}
                />
                <Line type="monotone" dataKey="score" name="Score" stroke="#9275D8" strokeWidth={2.5} dot={{ r: 4, fill: '#9275D8' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="p-6 rounded-xl bg-[#F8F7FC] text-center text-xs text-[#858194]">
            Complete your first full-length mock exam to visualize your score trend over time.
          </div>
        )}

        {testAttempts.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E6E1F2] text-left text-xs text-[#858194]">
                  <th className="py-2.5 pr-3 font-medium">Test Name</th>
                  <th className="py-2.5 px-3 font-medium">Date</th>
                  <th className="py-2.5 px-3 font-medium text-right">Score</th>
                  <th className="py-2.5 px-3 font-medium text-right">Accuracy</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EDF8] tabular-nums">
                {testAttempts.slice(0, 5).map((att) => (
                  <tr key={att.id}>
                    <td className="py-3 pr-3 font-medium text-[#272438] max-w-[260px] truncate">{att.testTitle}</td>
                    <td className="py-3 px-3 text-xs text-[#858194] whitespace-nowrap">{formatDateTime(att.createdAt) || '—'}</td>
                    <td className="py-3 px-3 text-right font-mono font-semibold text-[#272438]">
                      {att.marksObtained}/{att.totalMarks}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs text-[#272438]">{att.accuracy}%</td>
                    <td className="py-3 pl-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedAttempt(att)}
                        className="text-xs font-medium text-[#6E4FBC] hover:underline whitespace-nowrap"
                      >
                        View Result
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 7. PYQ PROGRESS & 8. FOCUS AREAS */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-5 bg-white border border-[#E6E1F2] rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div>
              <h2 className="font-display text-base font-semibold text-[#272438]">Previous Year Questions</h2>
              <p className="text-xs text-[#858194] mt-0.5 tabular-nums">
                Rolling 15-Year Archive ({rollingWindow.startYear}–{rollingWindow.endYear}) · {pyqStats.totalPdfPapers} official papers linked for GATE {paperCode}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 tabular-nums">
              <div className="p-3.5 rounded-xl bg-[#F8F7FC]">
                <div className="text-[11px] text-[#858194]">Attempted</div>
                <div className="font-mono text-xl font-bold text-[#272438] mt-1">{pyqStats.attempted}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F8F7FC]">
                <div className="text-[11px] text-[#858194]">Accuracy</div>
                <div className="font-mono text-xl font-bold text-[#9275D8] mt-1">
                  {pyqStats.accuracy !== null ? `${pyqStats.accuracy}%` : '—'}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#EAF6F0]">
                <div className="text-[11px] text-[#1E8259]">Correct</div>
                <div className="font-mono text-lg font-bold text-[#1E8259] mt-0.5">{pyqStats.correct}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#FDECEC]">
                <div className="text-[11px] text-[#C03E3E]">Incorrect</div>
                <div className="font-mono text-lg font-bold text-[#C03E3E] mt-0.5">{pyqStats.incorrect}</div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs tabular-nums">
                <span className="text-[#858194]">Unattempted papers est.: {pyqStats.unattempted}</span>
                <span className="font-mono font-semibold text-[#272438]">{pyqStats.practicePct}%</span>
              </div>
              <div className="h-2 bg-[#F0EBFA] rounded-full overflow-hidden">
                <div className="h-full bg-[#9275D8] rounded-full" style={{ width: `${pyqStats.practicePct}%` }} />
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setRoute('pyqs')}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] text-white text-sm font-medium transition-colors"
          >
            Continue PYQ Practice <ArrowRight className="w-4 h-4" />
          </button>
        </section>

        {/* 8. FOCUS AREAS & SMART RECOMMENDATIONS */}
        <section className="xl:col-span-7 bg-white border border-[#E6E1F2] rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-[#9275D8]" />
            <div>
              <h2 className="font-display text-base font-semibold text-[#272438]">Focus Areas</h2>
              <p className="text-xs text-[#858194]">
                Smart recommendations based strictly on your actual test results, syllabus progress, and roadmap.
              </p>
            </div>
          </div>

          {focusRecommendations.length === 0 ? (
            <div className="p-8 rounded-xl bg-[#F8F7FC] text-center text-sm text-[#858194]">
              Start studying topics and taking tests so GateZ can surface personalized focus recommendations.
            </div>
          ) : (
            <div className="space-y-3">
              {focusRecommendations.map((rec) => {
                const borderTone =
                  rec.tone === 'error'
                    ? 'border-[#F3C5C5] bg-[#FEF8F8]'
                    : rec.tone === 'warning'
                      ? 'border-[#F2DEC0] bg-[#FEFBF5]'
                      : 'border-[#E6E1F2] bg-[#F8F7FC]';
                const iconColor =
                  rec.tone === 'error'
                    ? 'text-[#C03E3E]'
                    : rec.tone === 'warning'
                      ? 'text-[#B86B14]'
                      : 'text-[#6E4FBC]';

                return (
                  <div
                    key={rec.id}
                    className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${borderTone}`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <AlertCircle className={`w-4 h-4 shrink-0 mt-0.5 ${iconColor}`} />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#272438]">{rec.title}</div>
                        <p className="text-xs text-[#5E5A6E] mt-0.5 leading-relaxed">{rec.message}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={rec.onAction}
                      className="px-3.5 py-2 rounded-xl bg-white border border-[#E6E1F2] hover:bg-[#F0EBFA] text-xs font-medium text-[#272438] whitespace-nowrap shrink-0"
                    >
                      {rec.actionLabel}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* 9. RECENT ACTIVITY */}
      <section className="bg-white border border-[#E6E1F2] rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-[#272438]">Recent Activity</h2>
        {recentActivity.length === 0 ? (
          <p className="text-sm text-[#858194] py-4 text-center">
            Your completed topics, submitted tests, PYQs, and bookmarks will appear here.
          </p>
        ) : (
          <div className="divide-y divide-[#F0EDF8]">
            {recentActivity.map((item) => (
              <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-[#F0EBFA] text-[#6E4FBC] flex items-center justify-center shrink-0">
                    {item.kind === 'topic' && <CheckCircle2 className="w-4 h-4" />}
                    {item.kind === 'test' && <ClipboardCheck className="w-4 h-4" />}
                    {item.kind === 'pyq' && <FileText className="w-4 h-4" />}
                    {item.kind === 'bookmark' && <Bookmark className="w-4 h-4" />}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#272438] truncate">{item.title}</div>
                    <div className="text-xs text-[#858194] truncate">{item.subtitle}</div>
                  </div>
                </div>
                {item.timeLabel && (
                  <div className="text-[11px] text-[#858194] whitespace-nowrap shrink-0 inline-flex items-center gap-1 tabular-nums">
                    <Clock className="w-3 h-3" />
                    {item.timeLabel}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Inline Test Attempt Result Modal */}
      {selectedAttempt && (
        <div
          className="fixed inset-0 z-50 bg-[#272438]/40 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Test result details"
        >
          <div className="bg-white border border-[#E6E1F2] rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-[#858194] uppercase tracking-wide">
                  {selectedAttempt.testType.replace('_', ' ')} result
                </p>
                <h3 className="font-display text-lg font-bold text-[#272438] mt-0.5">
                  {selectedAttempt.testTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAttempt(null)}
                className="p-1.5 rounded-lg hover:bg-[#F8F7FC] text-[#858194]"
                aria-label="Close result dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 tabular-nums">
              <div className="p-3.5 rounded-xl bg-[#F8F7FC]">
                <div className="text-[11px] text-[#858194]">Marks Obtained</div>
                <div className="font-mono text-xl font-bold text-[#272438] mt-1">
                  {selectedAttempt.marksObtained}/{selectedAttempt.totalMarks}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F8F7FC]">
                <div className="text-[11px] text-[#858194]">Accuracy</div>
                <div className="font-mono text-xl font-bold text-[#9275D8] mt-1">
                  {selectedAttempt.accuracy}%
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#EAF6F0]">
                <div className="text-[11px] text-[#1E8259]">Correct</div>
                <div className="font-mono text-base font-bold text-[#1E8259]">{selectedAttempt.correctCount}</div>
              </div>
              <div className="p-3 rounded-xl bg-[#FDECEC]">
                <div className="text-[11px] text-[#C03E3E]">Incorrect</div>
                <div className="font-mono text-base font-bold text-[#C03E3E]">{selectedAttempt.incorrectCount}</div>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-[#858194] tabular-nums pt-1">
              <span>Unattempted: {selectedAttempt.unattemptedCount}</span>
              <span>Time: {Math.round(selectedAttempt.timeTakenSecs / 60)} min</span>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelectedAttempt(null)}
                className="px-4 py-2 rounded-xl border border-[#E6E1F2] text-xs font-medium text-[#272438] hover:bg-[#F8F7FC]"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedAttempt(null);
                  setRoute('analytics');
                }}
                className="px-4 py-2 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] text-white text-xs font-medium"
              >
                Open Full Analytics
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
