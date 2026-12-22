import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Clapperboard,
  ClipboardCheck,
  Lock,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Trophy,
  Tv,
} from 'lucide-react';
import { getPaperByCode } from '../data/papers';
import { customContentToQuestion } from '../services/firestoreService';
import { useAppStore } from '../store/useAppStore';
import type { TestAttemptRecord, TopicLearningMode } from '../types';
import { buildDailyMockTest, buildWeeklyAssessment } from '../utils/dailyWeeklyTests';
import { getTodayDateStr } from '../utils/examLogic';
import {
  buildRoadmapHierarchy,
  DURATION_MONTH_OPTIONS,
  getCalendarEndDateForMonths,
  getDaysForDurationMonths,
  getPhaseLabelForTaskType,
  getRoadmapTargetDate,
  MAX_DURATION_MONTHS,
  MIN_DURATION_MONTHS,
  type DayStatus,
  type RoadmapDayGroup,
  type RoadmapWeekGroup,
  type WeekStatus,
} from '../utils/roadmapGenerator';

type DayFilter = 'all' | 'active' | 'completed';

function getDayStatusBadge(status: DayStatus): string {
  switch (status) {
    case 'Day Completed':
      return 'bg-[#EAF6F0] text-[#1E8259] border-[#C6E8D8]';
    case 'Daily Test Completed':
      return 'bg-[#EDE7FA] text-[#6E4FBC] border-[#D8CCF2]';
    case 'Topics Completed':
      return 'bg-[#F0EBFA] text-[#6E4FBC] border-[#DDD2F5]';
    case 'In Progress':
      return 'bg-[#FDF4E7] text-[#B86B14] border-[#F0D6B0]';
    default:
      return 'bg-[#F8F7FC] text-[#777486] border-[#E6E1F2]';
  }
}

function getWeekStatusBadge(status: WeekStatus): string {
  switch (status) {
    case 'Weekly Assessment Completed':
      return 'bg-[#EAF6F0] text-[#1E8259] border-[#C6E8D8]';
    case 'Weekly Assessment Pending':
      return 'bg-[#FDF4E7] text-[#B86B14] border-[#F0D6B0]';
    default:
      return 'bg-[#F0EBFA] text-[#6E4FBC] border-[#DDD2F5]';
  }
}

export const RoadmapView: React.FC = () => {
  const profile = useAppStore((s) => s.profile);
  const roadmap = useAppStore((s) => s.roadmap);
  const tasks = useAppStore((s) => s.tasks);
  const topicProgress = useAppStore((s) => s.topicProgress);
  const testAttempts = useAppStore((s) => s.testAttempts);
  const customContent = useAppStore((s) => s.customContent);
  const loadingData = useAppStore((s) => s.loadingData);
  const toggleTopicCompletion = useAppStore((s) => s.toggleTopicCompletion);
  const toggleTaskCompletion = useAppStore((s) => s.toggleTaskCompletion);
  const togglePauseRoadmap = useAppStore((s) => s.togglePauseRoadmap);
  const regenerateRoadmap = useAppStore((s) => s.regenerateRoadmap);
  const openTopic = useAppStore((s) => s.openTopic);
  const setActiveTest = useAppStore((s) => s.setActiveTest);
  const setRoute = useAppStore((s) => s.setRoute);
  const roadmapViewState = useAppStore((s) => s.roadmapViewState);
  const setRoadmapViewState = useAppStore((s) => s.setRoadmapViewState);

  const { selectedMonth, dayFilter, collapsedWeeks } = roadmapViewState;
  const setSelectedMonth = (month: number) => {
    setRoadmapViewState({ selectedMonth: month });
    if (month > 0) {
      setCollapsedMonths((prev) => (prev[month] ? { ...prev, [month]: false } : prev));
    }
  };
  const setDayFilter = (filter: DayFilter) => setRoadmapViewState({ dayFilter: filter });
  const restoredScrollRef = useRef(false);

  const [selectedWeeklyResult, setSelectedWeeklyResult] = useState<TestAttemptRecord | null>(null);
  const [showRegenModal, setShowRegenModal] = useState(false);
  const [showDurationConfirm, setShowDurationConfirm] = useState(false);
  const [collapsedMonths, setCollapsedMonths] = useState<Record<number, boolean>>({});
  const [newMonths, setNewMonths] = useState<number>(() => {
    const initial = roadmap?.durationMonths || 6;
    return DURATION_MONTH_OPTIONS.includes(initial as (typeof DURATION_MONTH_OPTIONS)[number])
      ? initial
      : 6;
  });
  const [useCustomMonths, setUseCustomMonths] = useState<boolean>(() => {
    const initial = roadmap?.durationMonths || 6;
    return !DURATION_MONTH_OPTIONS.includes(initial as (typeof DURATION_MONTH_OPTIONS)[number]);
  });
  const [customMonthsInput, setCustomMonthsInput] = useState<string>(() =>
    String(roadmap?.durationMonths && roadmap.durationMonths > 12 ? roadmap.durationMonths : 14)
  );

  const paper = getPaperByCode(profile?.paperCode);
  const paperCode = paper.code;
  const todayStr = getTodayDateStr();

  const customQuestions = useMemo(
    () =>
      customContent
        .filter((c) => c.contentType === 'question' || c.contentType === 'pyq')
        .map(customContentToQuestion),
    [customContent]
  );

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
    [
      tasks,
      paperCode,
      topicProgress,
      testAttempts,
      todayStr,
      roadmap?.id,
      roadmap?.totalDays,
      roadmap?.durationMonths,
    ]
  );

  const { months, summary } = hierarchy;
  const syllabusPct =
    summary.totalTopics > 0 ? Math.round((summary.completedTopics / summary.totalTopics) * 100) : 0;

  const visibleMonths = useMemo(() => {
    const base = selectedMonth > 0 ? months.filter((m) => m.monthNumber === selectedMonth) : months;
    if (dayFilter === 'all') return base;
    return base
      .map((m) => ({
        ...m,
        weeks: m.weeks
          .map((w) => ({
            ...w,
            days: w.days.filter((d) =>
              dayFilter === 'completed'
                ? d.status === 'Day Completed'
                : d.status !== 'Day Completed'
            ),
          }))
          .filter((w) => w.days.length > 0),
      }))
      .filter((m) => m.weeks.length > 0);
  }, [months, selectedMonth, dayFilter]);

  // Restore scroll position when returning from a roadmap day topic
  useEffect(() => {
    if (restoredScrollRef.current) return;
    if (visibleMonths.length === 0) return;
    restoredScrollRef.current = true;
    const { scrollY, lastDayNumber } = roadmapViewState;
    if (scrollY <= 0 && lastDayNumber == null) return;

    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        if (scrollY > 0) {
          window.scrollTo({ top: scrollY, behavior: 'auto' });
        } else if (lastDayNumber != null) {
          const el = document.querySelector(`[data-roadmap-day="${lastDayNumber}"]`);
          if (el) {
            el.scrollIntoView({ behavior: 'auto', block: 'center' });
          }
        }
      });
    });

    return () => {
      window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
    };
  }, [visibleMonths.length, roadmapViewState]);

  const handleOpenRoadmapTopic = (
    dayNumber: number,
    subjectId: string,
    topicId: string,
    mode: TopicLearningMode = 'notes'
  ) => {
    const scrollY = typeof window !== 'undefined' ? window.scrollY : 0;
    openTopic(subjectId, topicId, {
      mode,
      returnContext: {
        route: 'roadmap',
        dayNumber,
        scrollY,
      },
    });
  };

  const handleStartDailyTest = (day: RoadmapDayGroup) => {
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
      title: `Day ${day.dayNumber} Daily Mock Test (15 Qs) — ${day.subjectName}`,
      paperCode,
      subjectId: day.subjectId,
      topicId: day.topicEntries[0]?.topic.id,
      dayNumber: day.dayNumber,
      weekNumber: day.weekNumber,
      topicIds: day.topicEntries.map((t) => t.topic.id),
      attemptNumber,
      difficulty: 'Mixed',
      durationMinutes: 30,
      questions,
    });
  };

  const handleStartWeeklyAssessment = (week: RoadmapWeekGroup) => {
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
      title: `Week ${week.weekNumber} Weekly Assessment (30 Qs)`,
      paperCode,
      subjectId: week.days[0]?.subjectId,
      weekNumber: week.weekNumber,
      topicIds: week.weekTopics.map((t) => t.topic.id),
      attemptNumber,
      difficulty: 'Mixed',
      durationMinutes: 60,
      questions,
    });
  };

  const parsedCustomMonths = Number(customMonthsInput);
  const isCustomMonthsValid =
    Number.isFinite(parsedCustomMonths) &&
    Number.isInteger(parsedCustomMonths) &&
    parsedCustomMonths >= MIN_DURATION_MONTHS &&
    parsedCustomMonths <= MAX_DURATION_MONTHS;
  const selectedNewMonths = useCustomMonths
    ? Math.max(
        MIN_DURATION_MONTHS,
        Math.min(MAX_DURATION_MONTHS, Math.round(Number.isFinite(parsedCustomMonths) ? parsedCustomMonths : 14))
      )
    : newMonths;
  const selectedNewDays = getDaysForDurationMonths(selectedNewMonths);
  const selectedNewEndDate = getCalendarEndDateForMonths(todayStr, selectedNewMonths);
  const currentDurationDays =
    roadmap?.totalDays ||
    profile?.customDays ||
    getDaysForDurationMonths(profile?.durationMonths || 6);
  const currentDurationMonths =
    roadmap?.durationMonths ||
    profile?.durationMonths ||
    Math.max(1, Math.round(currentDurationDays / 30));
  const roadmapStartDate = roadmap?.startDate || profile?.roadmapStartDate || todayStr;
  const roadmapEndDate = getRoadmapTargetDate(roadmapStartDate, currentDurationDays);
  const currentDurationLabel = `${currentDurationMonths} ${currentDurationMonths === 1 ? 'Month' : 'Months'} (${currentDurationDays} days)`;
  const newDurationLabel = `${selectedNewMonths} ${selectedNewMonths === 1 ? 'Month' : 'Months'}${useCustomMonths ? ' (Custom)' : ''} · ${selectedNewDays} days`;
  const isLegacyShortRoadmap = Boolean(
    roadmap &&
      months.length > 0 &&
      currentDurationMonths > 1 &&
      months.length < currentDurationMonths
  );
  const allVisibleExpanded =
    visibleMonths.length > 0 && visibleMonths.every((m) => !collapsedMonths[m.monthNumber]);

  const handleOpenRegenModal = () => {
    const cur = roadmap?.durationMonths || profile?.durationMonths || 6;
    if (DURATION_MONTH_OPTIONS.includes(cur as (typeof DURATION_MONTH_OPTIONS)[number])) {
      setUseCustomMonths(false);
      setNewMonths(cur);
    } else {
      setUseCustomMonths(true);
      setCustomMonthsInput(String(Math.max(MIN_DURATION_MONTHS, Math.min(MAX_DURATION_MONTHS, cur))));
    }
    setShowRegenModal(true);
  };

  const handleToggleAllMonths = () => {
    if (allVisibleExpanded) {
      const next: Record<number, boolean> = { ...collapsedMonths };
      visibleMonths.forEach((m) => {
        next[m.monthNumber] = true;
      });
      setCollapsedMonths(next);
    } else {
      const next: Record<number, boolean> = { ...collapsedMonths };
      visibleMonths.forEach((m) => {
        next[m.monthNumber] = false;
      });
      setCollapsedMonths(next);
    }
  };

  const handleRequestRegenerate = () => {
    if (useCustomMonths && !isCustomMonthsValid) return;
    setShowRegenModal(false);
    setShowDurationConfirm(true);
  };

  const handleConfirmRegenerate = async () => {
    await regenerateRoadmap(paper.code, selectedNewMonths, selectedNewDays);
    setShowDurationConfirm(false);
    setShowRegenModal(false);
    setCollapsedMonths({});
    setRoadmapViewState({
      selectedMonth: 0,
      dayFilter: 'all',
      collapsedWeeks: {},
      scrollY: 0,
      lastDayNumber: null,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header & Separate Progress Trackers */}
      <div className="bg-white border border-[#E6E1F2] rounded-2xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#6E4FBC] font-medium tabular-nums">
              6+1 Weekly Structure · Days 1–6: Preparation + 15-Question Daily Mock · Day 7: Weekly Assessment (30 Questions)
            </p>
            <h1 className="font-display text-2xl font-bold text-[#242234] mt-1">
              GATE {paper.code} Learning Roadmap
            </h1>
            <p className="text-xs text-[#777486] mt-1">
              Click any topic to read complete beginner-to-GATE notes. Mark topics completed explicitly — taking a test never auto-completes a topic.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={togglePauseRoadmap}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#E6E1F2] bg-white hover:bg-[#F8F7FC] text-sm font-medium text-[#242234] transition-colors whitespace-nowrap"
            >
              {roadmap?.isPaused ? (
                <>
                  <Play className="w-4 h-4 text-[#1E8259]" /> Resume Prep
                </>
              ) : (
                <>
                  <Pause className="w-4 h-4 text-[#B86B14]" /> Pause Prep
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleOpenRegenModal}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] text-white text-sm font-medium transition-colors whitespace-nowrap"
            >
              <RefreshCw className="w-4 h-4" /> Regenerate Roadmap
            </button>
          </div>
        </div>

        {/* Non-destructive notice for legacy shorter roadmaps */}
        {isLegacyShortRoadmap && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#FDF4E7] border border-[#F0D6B0]">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-[#B86B14] shrink-0 mt-0.5" />
              <div className="text-xs text-[#7D4B10] leading-relaxed">
                <span className="font-semibold text-[#643A0A]">Older saved roadmap detected:</span>{' '}
                Your currently saved plan contains <span className="font-semibold tabular-nums">{months.length} month{months.length === 1 ? '' : 's'}</span> ({summary.totalTopics} topics), while your selected duration is <span className="font-semibold tabular-nums">{currentDurationMonths} months</span>. We kept your saved data untouched so nothing is lost.
              </div>
            </div>
            <button
              type="button"
              onClick={handleOpenRegenModal}
              className="px-3.5 py-2 rounded-lg bg-[#B86B14] hover:bg-[#9C590F] text-white text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
            >
              Upgrade &amp; Regenerate
            </button>
          </div>
        )}

        {/* 8 Required Roadmap KPI Metrics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-4 border-t border-[#F0EDF8] tabular-nums">
          <div className="p-3.5 rounded-xl bg-[#FAF8FE] border border-[#EFEBF7]">
            <div className="text-[11px] text-[#777486]">Selected Duration</div>
            <div className="font-mono text-lg font-bold text-[#242234] mt-1">
              {currentDurationMonths} {currentDurationMonths === 1 ? 'Month' : 'Months'}
            </div>
            <div className="text-[11px] text-[#777486] mt-0.5">
              {roadmapStartDate} → {roadmapEndDate}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FAF8FE] border border-[#EFEBF7]">
            <div className="text-[11px] text-[#777486]">Total Preparation Days</div>
            <div className="font-mono text-lg font-bold text-[#242234] mt-1">
              {summary.totalDays || currentDurationDays} Days
            </div>
            <div className="text-[11px] text-[#777486] mt-0.5">
              {summary.completedDays} done · Day 1–{summary.totalDays || currentDurationDays}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FAF8FE] border border-[#EFEBF7]">
            <div className="text-[11px] text-[#777486]">Total Months</div>
            <div className="font-mono text-lg font-bold text-[#6E4FBC] mt-1">
              {months.length} {months.length === 1 ? 'Month' : 'Months'}
            </div>
            <div className="text-[11px] text-[#777486] mt-0.5">
              {summary.completedPrepDays}/{summary.totalPrepDays} prep days done
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FAF8FE] border border-[#EFEBF7]">
            <div className="text-[11px] text-[#777486]">Total Topics</div>
            <div className="font-mono text-lg font-bold text-[#242234] mt-1">
              {summary.totalTopics}
            </div>
            <div className="text-[11px] text-[#777486] mt-0.5">
              Across GATE {paper.code} syllabus
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#F8F7FC] border border-[#E6E1F2]">
            <div className="text-[11px] text-[#777486]">Completed Topics</div>
            <div className="font-mono text-lg font-bold text-[#1E8259] mt-1">
              {summary.completedTopics} / {summary.totalTopics}
            </div>
            <div className="text-[11px] text-[#1E8259] mt-0.5">{syllabusPct}% syllabus</div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#F8F7FC] border border-[#E6E1F2]">
            <div className="text-[11px] text-[#777486]">Daily Tests</div>
            <div className="font-mono text-lg font-bold text-[#242234] mt-1">
              {summary.uniqueDailyTestsCompleted} / {summary.totalStudyDays}
            </div>
            <div className="text-[11px] text-[#777486] mt-0.5">
              {summary.dailyTestsAttempted} attempts · Avg {summary.avgDailyScorePct !== null ? `${summary.avgDailyScorePct}%` : '—'}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#F8F7FC] border border-[#E6E1F2]">
            <div className="text-[11px] text-[#777486]">Weekly Assessments</div>
            <div className="font-mono text-lg font-bold text-[#242234] mt-1">
              {summary.weeklyAssessmentsCompleted} / {summary.totalAssessmentDays}
            </div>
            <div className="text-[11px] text-[#777486] mt-0.5">
              Avg {summary.avgWeeklyScorePct !== null ? `${summary.avgWeeklyScorePct}%` : '—'}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#F0EBFA] border border-[#DDD2F5]">
            <div className="text-[11px] text-[#6E4FBC] font-medium">Roadmap Completion</div>
            <div className="font-mono text-lg font-bold text-[#6E4FBC] mt-1">
              {summary.overallRoadmapPct}%
            </div>
            <div className="text-[11px] text-[#6E4FBC]/80 mt-0.5">
              {roadmap?.isPaused ? 'Paused' : 'Active'}
            </div>
          </div>
        </div>

        <div className="h-2.5 bg-[#EDE7FA] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#9275D8] rounded-full transition-all duration-300"
            style={{ width: `${summary.overallRoadmapPct}%` }}
          />
        </div>
      </div>

      {/* Month & Status Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1 bg-white border border-[#E6E1F2] rounded-xl overflow-x-auto">
          <button
            type="button"
            onClick={() => setSelectedMonth(0)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              selectedMonth === 0 ? 'bg-[#EDE7FA] text-[#242234]' : 'text-[#777486] hover:text-[#242234]'
            }`}
          >
            All Months ({months.length})
          </button>
          {months.map((m) => (
            <button
              key={m.monthNumber}
              type="button"
              onClick={() => setSelectedMonth(m.monthNumber)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                selectedMonth === m.monthNumber ? 'bg-[#EDE7FA] text-[#242234]' : 'text-[#777486] hover:text-[#242234]'
              }`}
            >
              Month {m.monthNumber}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start max-w-full">
          {visibleMonths.length > 1 && (
            <button
              type="button"
              onClick={handleToggleAllMonths}
              className="min-h-[38px] px-3 py-2 rounded-xl bg-white border border-[#E6E1F2] hover:bg-[#F8F7FC] text-xs font-medium text-[#6E4FBC] whitespace-nowrap transition-colors"
            >
              {allVisibleExpanded ? 'Collapse All Months' : 'Expand All Months'}
            </button>
          )}
          <div className="flex items-center gap-1 p-1 bg-white border border-[#E6E1F2] rounded-xl overflow-x-auto max-w-full">
            {([
              ['all', 'All Days'],
              ['active', 'In Progress / Pending'],
              ['completed', 'Day Completed'],
            ] as [DayFilter, string][]).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setDayFilter(id)}
                className={`min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  dayFilter === id ? 'bg-[#EDE7FA] text-[#242234]' : 'text-[#777486] hover:text-[#242234]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Month -> Week -> Day Interactive Structure */}
      {visibleMonths.length === 0 ? (
        <div className="bg-white border border-[#E6E1F2] rounded-2xl p-10 text-center text-sm text-[#777486]">
          No roadmap days match the selected filter.
        </div>
      ) : (
        <div className="space-y-5">
          {visibleMonths.map((month) => {
            const isMonthCollapsed = Boolean(collapsedMonths[month.monthNumber]);
            const monthTopicPct =
              month.totalTopicsCount > 0
                ? Math.round((month.completedTopicsCount / month.totalTopicsCount) * 100)
                : month.totalWeeks > 0
                  ? Math.round((month.weeklyAssessmentsDone / month.totalWeeks) * 100)
                  : 0;
            const subjectPreview = month.subjectNames.slice(0, 4).join(', ');
            const extraSubjectsCount = Math.max(0, month.subjectNames.length - 4);
            return (
            <section
              key={month.monthNumber}
              className="bg-[#FAF8FE]/70 border border-[#E6E1F2] rounded-2xl overflow-hidden"
            >
              {/* Expandable Month Header */}
              <button
                type="button"
                onClick={() =>
                  setCollapsedMonths((prev) => ({
                    ...prev,
                    [month.monthNumber]: !prev[month.monthNumber],
                  }))
                }
                aria-expanded={!isMonthCollapsed}
                className="w-full px-5 sm:px-6 py-4 bg-white hover:bg-[#FAF8FE] transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-left border-b border-[#EFEBF7]"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="mt-1 shrink-0 text-[#6E4FBC]">
                    {isMonthCollapsed ? (
                      <ChevronRight className="w-5 h-5" />
                    ) : (
                      <ChevronDown className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-lg font-bold text-[#242234]">
                        Month {month.monthNumber}
                      </h2>
                      <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-md bg-[#EDE7FA] text-[#6E4FBC]">
                        {month.phaseLabel}
                      </span>
                      {month.startDate && month.endDate && (
                        <span className="text-xs text-[#777486] tabular-nums">
                          {month.startDate} → {month.endDate}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#777486] tabular-nums">
                      {month.totalDays} days · {month.completedTopicsCount}/{month.totalTopicsCount} topics · {month.dailyTestsDone}/{month.totalStudyDays} daily tests · {month.weeklyAssessmentsDone}/{month.totalWeeks} weekly assessments
                      {month.revisionDaysCount > 0 ? ` · ${month.revisionDaysCount} revision` : ''}
                      {month.practiceDaysCount > 0 ? ` · ${month.practiceDaysCount} practice/PYQ` : ''}
                      {month.mockDaysCount > 0 ? ` · ${month.mockDaysCount} full mocks` : ''}
                    </p>
                    {subjectPreview && (
                      <p className="text-[11px] text-[#858194] truncate">
                        Subjects: {subjectPreview}
                        {extraSubjectsCount > 0 ? ` +${extraSubjectsCount} more` : ''}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 pl-8 lg:pl-0 tabular-nums">
                  <div className="w-28 h-2 bg-[#EDE7FA] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#9275D8] rounded-full transition-all duration-300"
                      style={{ width: `${monthTopicPct}%` }}
                    />
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#6E4FBC] w-10 text-right">
                    {monthTopicPct}%
                  </span>
                </div>
              </button>

              {/* Weeks inside Month */}
              {!isMonthCollapsed && (
              <div className="p-4 sm:p-5 space-y-4">
                {month.weeks.map((week) => {
                  const isCollapsed = Boolean(collapsedWeeks[week.weekNumber]);
                  return (
                    <div
                      key={week.weekNumber}
                      className="bg-white border border-[#E6E1F2] rounded-2xl overflow-hidden"
                    >
                      {/* Week Header */}
                      <button
                        type="button"
                        onClick={() =>
                          setRoadmapViewState((prev) => ({
                            collapsedWeeks: {
                              ...prev.collapsedWeeks,
                              [week.weekNumber]: !prev.collapsedWeeks[week.weekNumber],
                            },
                          }))
                        }
                        className="w-full px-5 sm:px-6 py-4 bg-[#F8F7FC] border-b border-[#E6E1F2] flex flex-wrap items-center justify-between gap-3 text-left hover:bg-[#F2EEF9] transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {isCollapsed ? (
                            <ChevronRight className="w-4 h-4 text-[#6E4FBC] shrink-0" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-[#6E4FBC] shrink-0" />
                          )}
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-display font-bold text-[#242234] text-sm sm:text-base">
                                Week {week.weekInMonth}
                              </span>
                              {week.weekNumber !== week.weekInMonth && (
                                <span className="text-[11px] font-mono text-[#6E4FBC] bg-[#EDE7FA] px-1.5 py-0.5 rounded">
                                  Global W{week.weekNumber}
                                </span>
                              )}
                              <span className="text-xs text-[#777486]">
                                ({week.startDate} → {week.assessmentDate})
                              </span>
                            </div>
                            <div className="text-[11px] text-[#777486] mt-0.5 tabular-nums">
                              {week.days.length} preparation day{week.days.length === 1 ? '' : 's'}
                              {week.hasAssessmentDay ? ' + 1 weekly assessment day' : ''}
                              {week.totalTopicsCount > 0 ? ` · ${week.completedTopicsCount}/${week.totalTopicsCount} topics completed` : ''}
                              {week.isShortFinalWeek ? ' · Final week' : ''}
                            </div>
                          </div>
                        </div>

                        <span
                          className={`text-[11px] font-medium px-2.5 py-1 rounded-lg border whitespace-nowrap ${getWeekStatusBadge(
                            week.status
                          )}`}
                        >
                          {week.status}
                        </span>
                      </button>

                      {/* Week Days + End-of-Week Assessment */}
                      {!isCollapsed && (
                        <div className="p-4 sm:p-5 space-y-4">
                          {week.days.map((day) => {
                            const isToday = day.scheduledDate === todayStr;
                            const isStudyDay = day.dayType === 'study';
                            const phaseLabel = getPhaseLabelForTaskType(day.dayType);
                            const actionRoute =
                              day.dayType === 'pyq'
                                ? 'pyqs'
                                : day.dayType === 'topic_test'
                                  ? 'topic-tests'
                                  : day.dayType === 'full_mock'
                                    ? 'mock-exams'
                                    : 'subjects';
                            const actionLabel =
                              day.dayType === 'pyq'
                                ? 'Open PYQ Practice'
                                : day.dayType === 'topic_test'
                                  ? 'Open Practice Tests'
                                  : day.dayType === 'full_mock'
                                    ? 'Open Mock Exams'
                                    : 'Open Revision Notes';

                            return (
                              <div
                                key={day.dayNumber}
                                data-roadmap-day={day.dayNumber}
                                className={`rounded-2xl border p-4 sm:p-5 space-y-4 transition-colors ${
                                  isToday
                                    ? 'border-[#9275D8] bg-[#FCFAFF]'
                                    : 'border-[#E6E1F2] bg-white'
                                }`}
                              >
                                {/* Day Header */}
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="font-mono text-xs font-bold text-[#6E4FBC] bg-[#EDE7FA] px-2 py-0.5 rounded-md tabular-nums">
                                        DAY {day.dayNumber}
                                      </span>
                                      <span className="text-[11px] font-medium text-[#777486]">
                                        Week {day.weekNumber} · {phaseLabel}
                                      </span>
                                      {isToday && (
                                        <span className="text-[11px] font-semibold text-[#9275D8]">
                                          Today
                                        </span>
                                      )}
                                      <span className="text-xs text-[#777486] tabular-nums">
                                        {day.scheduledDate}
                                      </span>
                                    </div>
                                    <h3 className="font-display text-sm sm:text-base font-semibold text-[#242234] mt-1.5">
                                      {isStudyDay ? `Subject: ${day.subjectName}` : day.primaryTaskTitle}
                                    </h3>
                                    <p className="text-xs text-[#777486] mt-0.5">
                                      {isStudyDay ? (
                                        <>
                                          Chapter: <span className="text-[#242234] font-medium">{day.chapterName}</span>
                                          {' · '}
                                          {day.completedTopicsCount}/{day.totalTopicsCount} topics marked complete
                                        </>
                                      ) : (
                                        <>
                                          {day.subjectName} · ~{day.primaryTaskDurationMins} min · {phaseLabel}
                                        </>
                                      )}
                                    </p>
                                  </div>

                                  <span
                                    className={`text-[11px] font-medium px-2.5 py-1 rounded-lg border whitespace-nowrap ${getDayStatusBadge(
                                      day.status
                                    )}`}
                                  >
                                    {day.status}
                                  </span>
                                </div>

                                {isStudyDay ? (
                                  <>
                                    {/* Clickable Daily Topics List */}
                                    <div className="divide-y divide-[#F0EDF8] border border-[#EFEBF7] rounded-xl overflow-hidden bg-white">
                                      {day.topicEntries.map((entry, idx) => {
                                        const tp = topicProgress[entry.topic.id];
                                        const isDone = Boolean(tp?.completed);
                                        return (
                                          <div
                                            key={entry.topic.id}
                                            className="px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-[#FAF8FE] transition-colors"
                                          >
                                            <div className="flex items-start gap-3 min-w-0">
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  void toggleTopicCompletion(
                                                    entry.subject.id,
                                                    entry.chapterId,
                                                    entry.topic.id
                                                  )
                                                }
                                                className="mt-0.5 shrink-0"
                                                aria-label={isDone ? 'Mark topic incomplete' : 'Mark topic completed'}
                                                title={isDone ? 'Completed (click to undo)' : 'Mark as Completed'}
                                              >
                                                {isDone ? (
                                                  <CheckCircle2 className="w-5 h-5 text-[#1E8259]" />
                                                ) : (
                                                  <Circle className="w-5 h-5 text-[#BFB5DC] hover:text-[#9275D8]" />
                                                )}
                                              </button>
                                              <div className="min-w-0 space-y-1">
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    handleOpenRoadmapTopic(
                                                      day.dayNumber,
                                                      entry.subject.id,
                                                      entry.topic.id,
                                                      'notes'
                                                    )
                                                  }
                                                  className="text-left min-w-0 group block"
                                                >
                                                  <div
                                                    className={`text-sm font-medium leading-snug group-hover:text-[#6E4FBC] transition-colors ${
                                                      isDone ? 'text-[#5C586C]' : 'text-[#242234]'
                                                    }`}
                                                  >
                                                    {idx + 1}. {entry.topic.name}
                                                  </div>
                                                  <div className="text-[11px] text-[#777486] mt-0.5 tabular-nums">
                                                    {entry.topic.difficulty} · ~{entry.topic.estimatedMins} min · Notes, Lecture &amp; Animation
                                                    {entry.topic.subtopicName ? ` · ${entry.topic.subtopicName}` : ''}
                                                  </div>
                                                </button>
                                                {entry.topic.prerequisites && entry.topic.prerequisites.length > 0 && (
                                                  <div className="text-[10px] text-[#858194]">
                                                    Prerequisites: {entry.topic.prerequisites.slice(0, 3).join(', ')}
                                                  </div>
                                                )}
                                                {(tp?.notesOpened || tp?.lecturesWatched || tp?.animationViewed || tp?.practiceAttempted) && (
                                                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[10px]">
                                                    {tp.notesOpened && (
                                                      <span className="px-1.5 py-0.5 rounded bg-[#F0EBFA] text-[#6E4FBC]">Notes read</span>
                                                    )}
                                                    {tp.lecturesWatched && (
                                                      <span className="px-1.5 py-0.5 rounded bg-[#EAF6F0] text-[#1E8259]">Lecture watched</span>
                                                    )}
                                                    {tp.animationViewed && (
                                                      <span className="px-1.5 py-0.5 rounded bg-[#FDF4E7] text-[#B86B14]">Animation viewed</span>
                                                    )}
                                                    {tp.practiceAttempted && (
                                                      <span className="px-1.5 py-0.5 rounded bg-[#EDE7FA] text-[#5D3FA8]">Practiced</span>
                                                    )}
                                                  </div>
                                                )}
                                              </div>
                                            </div>

                                            <div className="flex flex-wrap items-center gap-1.5 pl-8 lg:pl-0 shrink-0">
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  handleOpenRoadmapTopic(
                                                    day.dayNumber,
                                                    entry.subject.id,
                                                    entry.topic.id,
                                                    'notes'
                                                  )
                                                }
                                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F0EBFA] hover:bg-[#9275D8] text-[#242234] hover:text-white text-xs font-medium whitespace-nowrap transition-colors"
                                              >
                                                <BookOpen className="w-3.5 h-3.5" />
                                                Open Notes
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  handleOpenRoadmapTopic(
                                                    day.dayNumber,
                                                    entry.subject.id,
                                                    entry.topic.id,
                                                    'lecture'
                                                  )
                                                }
                                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E6E1F2] bg-white hover:border-[#9275D8] hover:bg-[#F4F0FC] text-[#242234] text-xs font-medium whitespace-nowrap transition-colors"
                                              >
                                                <Tv className="w-3.5 h-3.5 text-[#6E4FBC]" />
                                                Watch Lecture
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  handleOpenRoadmapTopic(
                                                    day.dayNumber,
                                                    entry.subject.id,
                                                    entry.topic.id,
                                                    'animation'
                                                  )
                                                }
                                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E6E1F2] bg-white hover:border-[#9275D8] hover:bg-[#F4F0FC] text-[#242234] text-xs font-medium whitespace-nowrap transition-colors"
                                              >
                                                <Clapperboard className="w-3.5 h-3.5 text-[#9275D8]" />
                                                View Animation
                                              </button>
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>

                                    {/* Daily 15-Question Mock Test Bar (Exactly ONE per concept learning day) */}
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-[#F8F7FC] border border-[#E6E1F2]">
                                      <div className="min-w-0">
                                        <div className="flex items-center gap-2 text-xs font-semibold text-[#242234]">
                                          <ClipboardCheck className="w-4 h-4 text-[#9275D8] shrink-0" />
                                          <span>Daily Mock Test — 15 Questions</span>
                                        </div>
                                        <p className="text-[11px] text-[#777486] mt-0.5 tabular-nums">
                                          5 Easy · 5 Medium · 5 GATE Level · MCQ / MSQ / NAT · 30 min · Scoped to Day {day.dayNumber} topics
                                          {day.latestDailyAttempt && (
                                            <>
                                              {' · '}
                                              <span className="font-semibold text-[#1E8259]">
                                                Latest: {day.latestDailyAttempt.marksObtained}/{day.latestDailyAttempt.totalMarks} ({day.latestDailyAttempt.accuracy}%)
                                              </span>
                                              {day.dailyAttempts.length > 1 && ` · ${day.dailyAttempts.length} attempts`}
                                            </>
                                          )}
                                        </p>
                                      </div>

                                      <button
                                        type="button"
                                        onClick={() => handleStartDailyTest(day)}
                                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] text-white text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
                                      >
                                        {day.dailyAttempts.length > 0 ? (
                                          <>
                                            <RotateCcw className="w-3.5 h-3.5" /> Retake Daily Test
                                          </>
                                        ) : (
                                          <>
                                            Start Daily Mock Test <ArrowRight className="w-3.5 h-3.5" />
                                          </>
                                        )}
                                      </button>
                                    </div>
                                  </>
                                ) : (
                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-[#F8F7FC] border border-[#E6E1F2]">
                                    <div className="flex items-start gap-3 min-w-0">
                                      <button
                                        type="button"
                                        onClick={() => void toggleTaskCompletion(day.primaryTaskId)}
                                        className="mt-0.5 shrink-0"
                                        aria-label={day.primaryTaskCompleted ? 'Mark day incomplete' : 'Mark day completed'}
                                        title={day.primaryTaskCompleted ? 'Completed (click to undo)' : 'Mark as Completed'}
                                      >
                                        {day.primaryTaskCompleted ? (
                                          <CheckCircle2 className="w-5 h-5 text-[#1E8259]" />
                                        ) : (
                                          <Circle className="w-5 h-5 text-[#BFB5DC] hover:text-[#9275D8]" />
                                        )}
                                      </button>
                                      <div className="min-w-0">
                                        <div className="text-xs font-semibold text-[#242234]">
                                          {day.primaryTaskTitle}
                                        </div>
                                        <p className="text-[11px] text-[#777486] mt-0.5 tabular-nums">
                                          {phaseLabel} · {day.subjectName} · ~{day.primaryTaskDurationMins} min
                                        </p>
                                      </div>
                                    </div>

                                    <button
                                      type="button"
                                      onClick={() => setRoute(actionRoute)}
                                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#F0EBFA] hover:bg-[#9275D8] text-[#242234] hover:text-white text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
                                    >
                                      {actionLabel} <ArrowRight className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                )}
                              </div>
                            );
                          })}

                          {/* Day 7 — Dedicated Weekly Assessment Day (NO new chapter/topic scheduled) */}
                          {week.hasAssessmentDay && (
                            <div
                              data-roadmap-day={week.assessmentDayNumber}
                              className={`rounded-2xl border p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                                week.assessmentDate === todayStr
                                  ? 'border-[#6E4FBC] bg-[#F1ECFA]'
                                  : 'border-[#D8CCF2] bg-[#F4F0FC]'
                              }`}
                            >
                              <div className="space-y-1.5 min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-xs font-bold text-white bg-[#6E4FBC] px-2 py-0.5 rounded-md tabular-nums">
                                    DAY {week.assessmentDayNumber}
                                  </span>
                                  <span className="text-[11px] font-semibold text-[#6E4FBC]">
                                    Day 7 · Weekly Assessment Day
                                  </span>
                                  {week.assessmentDate === todayStr && (
                                    <span className="text-[11px] font-semibold text-[#9275D8]">
                                      Today
                                    </span>
                                  )}
                                  <span className="text-xs text-[#777486] tabular-nums">
                                    {week.assessmentDate}
                                  </span>
                                  <span
                                    className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${getWeekStatusBadge(
                                      week.status
                                    )}`}
                                  >
                                    {week.status}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <Trophy className="w-4 h-4 text-[#6E4FBC] shrink-0" />
                                  <h4 className="font-display text-sm sm:text-base font-bold text-[#242234]">
                                    Week {week.weekNumber} Weekly Assessment — 30 Questions
                                  </h4>
                                </div>
                                <p className="text-xs text-[#4C495C] leading-relaxed tabular-nums">
                                  No new chapter or topic scheduled. Covers topics studied during Days 1–{week.days.length} of Week {week.weekNumber} · Mixed difficulty (MCQ / MSQ / NAT) · 60 min · GATE marking.
                                </p>
                                {week.latestWeeklyAttempt ? (
                                  <p className="text-xs font-medium text-[#1E8259] tabular-nums">
                                    Latest score: {week.latestWeeklyAttempt.marksObtained}/{week.latestWeeklyAttempt.totalMarks} ({week.latestWeeklyAttempt.accuracy}% accuracy) · {week.weeklyAttempts.length} attempt{week.weeklyAttempts.length === 1 ? '' : 's'}
                                  </p>
                                ) : !week.isUnlocked ? (
                                  <p className="inline-flex items-center gap-1.5 text-[11px] text-[#777486]">
                                    <Lock className="w-3.5 h-3.5" />
                                    Unlocks on Day 7 ({week.assessmentDate}) or after completing all Days 1–{week.days.length} topics ({week.completedTopicsCount}/{week.totalTopicsCount}).
                                  </p>
                                ) : null}
                              </div>

                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                {week.latestWeeklyAttempt && (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedWeeklyResult(week.latestWeeklyAttempt)}
                                    className="px-3.5 py-2 rounded-xl bg-white border border-[#D8CCF2] hover:bg-[#EDE7FA] text-xs font-medium text-[#242234] whitespace-nowrap"
                                  >
                                    View Result
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={!week.isUnlocked}
                                  onClick={() => handleStartWeeklyAssessment(week)}
                                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#6E4FBC] hover:bg-[#5E3FA9] disabled:bg-[#BFB5DC] disabled:cursor-not-allowed text-white text-xs font-medium whitespace-nowrap transition-colors"
                                >
                                  {week.isUnlocked ? (
                                    week.weeklyAttempts.length > 0 ? (
                                      <>
                                        <RotateCcw className="w-3.5 h-3.5" /> Retake Weekly Assessment
                                      </>
                                    ) : (
                                      <>
                                        Start Weekly Assessment <ArrowRight className="w-3.5 h-3.5" />
                                      </>
                                    )
                                  ) : (
                                    <>
                                      <Lock className="w-3.5 h-3.5" /> Locked Until Week End
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Monthly Assessment & Milestone Summary */}
                <div className="bg-white border border-[#D8CCF2] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-[#6E4FBC] bg-[#EDE7FA] px-2 py-0.5 rounded-md">
                        Month {month.monthNumber} Assessment &amp; Summary
                      </span>
                      <span className="text-xs text-[#777486] tabular-nums">
                        {month.phaseLabel}
                      </span>
                    </div>
                    <p className="text-xs text-[#4C495C] tabular-nums">
                      Topics completed: <span className="font-semibold text-[#242234]">{month.completedTopicsCount}/{month.totalTopicsCount}</span>
                      {' · '}Weekly assessments: <span className="font-semibold text-[#242234]">{month.weeklyAssessmentsDone}/{month.totalWeeks}</span>
                      {' · '}Daily mocks: <span className="font-semibold text-[#242234]">{month.dailyTestsDone}/{month.totalStudyDays}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRoute('analytics')}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F0EBFA] hover:bg-[#9275D8] text-[#242234] hover:text-white text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
                  >
                    Review Month Progress <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              )}
            </section>
            );
          })}
        </div>
      )}

      {/* Weekly Result Summary Modal */}
      {selectedWeeklyResult && (
        <div
          className="fixed inset-0 z-50 bg-[#242234]/35 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#E6E1F2] rounded-2xl max-w-md w-full p-6 shadow-lg space-y-4">
            <h2 className="font-display text-lg font-bold text-[#242234]">
              {selectedWeeklyResult.testTitle}
            </h2>
            <div className="grid grid-cols-2 gap-3 tabular-nums">
              <div className="p-3.5 rounded-xl bg-[#F8F7FC]">
                <div className="text-[11px] text-[#777486]">Weekly Score</div>
                <div className="font-mono text-xl font-bold text-[#6E4FBC] mt-1">
                  {selectedWeeklyResult.marksObtained}/{selectedWeeklyResult.totalMarks}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F8F7FC]">
                <div className="text-[11px] text-[#777486]">Accuracy</div>
                <div className="font-mono text-xl font-bold text-[#242234] mt-1">
                  {selectedWeeklyResult.accuracy}%
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#EAF6F0]">
                <div className="text-[11px] text-[#1E8259]">Correct</div>
                <div className="font-mono text-lg font-bold text-[#1E8259]">{selectedWeeklyResult.correctCount}</div>
              </div>
              <div className="p-3 rounded-xl bg-[#FDECEC]">
                <div className="text-[11px] text-[#C03E3E]">Incorrect</div>
                <div className="font-mono text-lg font-bold text-[#C03E3E]">{selectedWeeklyResult.incorrectCount}</div>
              </div>
            </div>
            <div className="text-xs text-[#777486] flex justify-between tabular-nums">
              <span>Unattempted: {selectedWeeklyResult.unattemptedCount}</span>
              <span>Time: {Math.round(selectedWeeklyResult.timeTakenSecs / 60)} min</span>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelectedWeeklyResult(null)}
                className="px-4 py-2 rounded-xl border border-[#E6E1F2] text-xs font-medium text-[#242234]"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedWeeklyResult(null);
                  setRoute('analytics');
                }}
                className="px-4 py-2 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] text-white text-xs font-medium"
              >
                View Analytics
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Regenerate Roadmap Duration Picker Modal */}
      {showRegenModal && (
        <div className="fixed inset-0 z-50 bg-[#242234]/35 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white border border-[#E6E1F2] rounded-2xl max-w-md w-full p-6 shadow-lg">
            <h2 className="font-display text-lg font-bold text-[#242234]">
              Regenerate GATE {paper.code} Daily Roadmap
            </h2>
            <p className="text-xs text-[#777486] mt-1.5 leading-relaxed">
              How many months do you want to prepare for GATE? Every week uses the 6+1 Day structure (Days 1–6 preparation + 15-question daily mock, Day 7 weekly assessment with 30 questions). Regenerating creates a brand-new study plan and resets active roadmap progress.
            </p>

            <div className="mt-4 grid grid-cols-2 sm:grid-cols-5 gap-2">
              {DURATION_MONTH_OPTIONS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setUseCustomMonths(false);
                    setNewMonths(m);
                  }}
                  className={`py-2 px-2.5 rounded-xl border text-center transition-colors ${
                    !useCustomMonths && newMonths === m
                      ? 'border-[#9275D8] bg-[#EDE7FA] text-[#242234]'
                      : 'border-[#E6E1F2] text-[#777486] hover:bg-[#F8F7FC]'
                  }`}
                >
                  <div className="text-xs font-semibold">{m} Months</div>
                  <div className="text-[10px] text-[#777486] tabular-nums">{getDaysForDurationMonths(m)}d</div>
                </button>
              ))}
            </div>

            <div className="mt-3 space-y-2">
              <button
                type="button"
                onClick={() => setUseCustomMonths(true)}
                className={`w-full py-2 px-3 rounded-xl border text-left text-xs font-semibold transition-colors ${
                  useCustomMonths
                    ? 'border-[#9275D8] bg-[#EDE7FA] text-[#242234]'
                    : 'border-[#E6E1F2] text-[#777486] hover:bg-[#F8F7FC]'
                }`}
              >
                Custom Months (e.g. 13, 14, 15, 16, 18, 20, 24)
              </button>

              {useCustomMonths && (
                <div className="p-3 rounded-xl bg-[#FAF8FE] border border-[#E6E1F2] space-y-1.5">
                  <label className="block text-xs font-medium text-[#242234]">
                    Enter your preparation duration in months.
                  </label>
                  <input
                    type="number"
                    min={MIN_DURATION_MONTHS}
                    max={MAX_DURATION_MONTHS}
                    step={1}
                    value={customMonthsInput}
                    onChange={(e) => setCustomMonthsInput(e.target.value)}
                    placeholder="e.g. 14"
                    className="w-full px-3 py-2 rounded-xl border border-[#E6E1F2] bg-white font-mono text-sm tabular-nums focus:outline-none focus:border-[#9275D8]"
                  />
                  {!isCustomMonthsValid ? (
                    <p className="text-[11px] text-[#C03E3E]">
                      Please enter a whole number between {MIN_DURATION_MONTHS} and {MAX_DURATION_MONTHS} months.
                    </p>
                  ) : (
                    <p className="text-[11px] text-[#6E4FBC] tabular-nums">
                      Automatically calculated: {selectedNewDays} days · Ends {selectedNewEndDate}
                    </p>
                  )}
                </div>
              )}

              {!useCustomMonths && (
                <div className="text-[11px] text-[#6E4FBC] tabular-nums pt-0.5">
                  Automatically calculated: {selectedNewDays} days · Ends {selectedNewEndDate}
                </div>
              )}
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowRegenModal(false)}
                className="px-4 py-2 rounded-xl border border-[#E6E1F2] text-sm font-medium text-[#777486] hover:bg-[#F8F7FC]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={loadingData || (useCustomMonths && !isCustomMonthsValid)}
                onClick={handleRequestRegenerate}
                className="px-4 py-2 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] text-white text-sm font-medium disabled:opacity-60"
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Popup: Complete Roadmap Regeneration */}
      {showDurationConfirm && (
        <div className="fixed inset-0 z-50 bg-[#242234]/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white border border-[#E6E1F2] rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#FDF4E7] border border-[#F0D6B0] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-[#B86B14]" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-[#242234]">
                  Change Your Preparation Plan?
                </h2>
                <p className="text-xs text-[#777486] mt-1 leading-relaxed">
                  Changing your roadmap duration will create a completely new study plan. Your existing roadmap progress will be reset.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#F8F7FC] border border-[#E6E1F2] text-xs">
              <div>
                <div className="text-[#858194]">Current duration</div>
                <div className="font-semibold text-[#242234] mt-0.5 tabular-nums">{currentDurationLabel}</div>
              </div>
              <div>
                <div className="text-[#858194]">New duration</div>
                <div className="font-semibold text-[#6E4FBC] mt-0.5 tabular-nums">{newDurationLabel}</div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#FDF4E7] border border-[#F0D6B0] text-xs text-[#B86B14] leading-relaxed">
              Completed topics, chapters, roadmap checkmarks, daily/weekly schedules, and your current study streak will reset to 0. Previous test attempts and account details remain safely stored in history.
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={loadingData}
                onClick={() => setShowDurationConfirm(false)}
                className="px-4 py-2 rounded-xl border border-[#E6E1F2] text-sm font-medium text-[#777486] hover:bg-[#F8F7FC] disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={loadingData}
                onClick={handleConfirmRegenerate}
                className="px-4 py-2 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] text-white text-sm font-medium disabled:opacity-60"
              >
                {loadingData ? 'Generating...' : 'Generate New Roadmap'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
