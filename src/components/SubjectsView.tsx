import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Binary,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Brain,
  CheckCircle2,
  Circle,
  Clapperboard,
  ClipboardCheck,
  Clock,
  Code2,
  Cpu,
  Database,
  FileCode2,
  GitBranch,
  Globe,
  HardDrive,
  Loader2,
  Network,
  Sigma,
  Tv,
  Wrench,
} from 'lucide-react';
import { getTopicStudyContent } from '../data/studyContent';
import { getAllTopicsForPaper, getSyllabusForPaper } from '../data/syllabus';
import { customContentToQuestion } from '../services/firestoreService';
import { prefetchCachedTopicNotes } from '../services/notesService';
import { useAppStore } from '../store/useAppStore';
import type { TopicLearningMode } from '../types';
import { buildDailyMockTest } from '../utils/dailyWeeklyTests';
import { getTodayDateStr } from '../utils/examLogic';
import { buildRoadmapHierarchy } from '../utils/roadmapGenerator';

const AnimationStudioView = React.lazy(() =>
  import('./AnimationStudioView').then((m) => ({ default: m.AnimationStudioView }))
);
const LecturePlayerView = React.lazy(() =>
  import('./LecturePlayerView').then((m) => ({ default: m.LecturePlayerView }))
);
const AiNotesView = React.lazy(() =>
  import('./notes/AiNotesView').then((m) => ({ default: m.AiNotesView }))
);

function getSubjectIcon(subjectName: string): React.ComponentType<{ className?: string }> {
  const n = subjectName.toLowerCase();
  if (n.includes('math')) return Sigma;
  if (n.includes('digital')) return Binary;
  if (n.includes('organization') || n.includes('coa')) return Cpu;
  if (n.includes('programming') || n.includes('data structure')) return Code2;
  if (n.includes('algorithm')) return GitBranch;
  if (n.includes('computation') || n.includes('toc')) return Network;
  if (n.includes('compiler')) return FileCode2;
  if (n.includes('operating')) return HardDrive;
  if (n.includes('database') || n.includes('dbms')) return Database;
  if (n.includes('network')) return Globe;
  if (n.includes('software')) return Wrench;
  if (n.includes('aptitude')) return Brain;
  return BookOpen;
}

export const SubjectsView: React.FC = () => {
  const firebaseUser = useAppStore((s) => s.firebaseUser);
  const profile = useAppStore((s) => s.profile);
  const selectedSubjectId = useAppStore((s) => s.selectedSubjectId);
  const selectedTopicId = useAppStore((s) => s.selectedTopicId);
  const selectedTopicMode = useAppStore((s) => s.selectedTopicMode);
  const topicReturnContext = useAppStore((s) => s.topicReturnContext);
  const openSubject = useAppStore((s) => s.openSubject);
  const openTopic = useAppStore((s) => s.openTopic);
  const setSelectedTopicMode = useAppStore((s) => s.setSelectedTopicMode);
  const closeTopicView = useAppStore((s) => s.closeTopicView);
  const topicProgress = useAppStore((s) => s.topicProgress);
  const toggleTopicCompletion = useAppStore((s) => s.toggleTopicCompletion);
  const markTopicActivity = useAppStore((s) => s.markTopicActivity);
  const recordTopicTime = useAppStore((s) => s.recordTopicTime);
  const bookmarks = useAppStore((s) => s.bookmarks);
  const toggleBookmark = useAppStore((s) => s.toggleBookmark);
  const customContent = useAppStore((s) => s.customContent);
  const roadmap = useAppStore((s) => s.roadmap);
  const tasks = useAppStore((s) => s.tasks);
  const testAttempts = useAppStore((s) => s.testAttempts);
  const setActiveTest = useAppStore((s) => s.setActiveTest);
  const setRoute = useAppStore((s) => s.setRoute);

  const [sessionSecs, setSessionSecs] = useState(0);
  const trackedRef = useRef<{ subjectId: string; chapterId: string; topicId: string; secs: number } | null>(null);
  const browsingSubjectId = selectedSubjectId;

  const paperCode = profile?.paperCode || 'CS';
  const subjects = useMemo(() => getSyllabusForPaper(paperCode), [paperCode]);
  const allFlat = useMemo(() => getAllTopicsForPaper(paperCode), [paperCode]);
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
    [tasks, paperCode, topicProgress, testAttempts, todayStr, roadmap?.id, roadmap?.totalDays, roadmap?.durationMonths]
  );

  const activeTopicEntry = useMemo(() => {
    if (!selectedTopicId) return null;
    return allFlat.find((t) => t.topic.id === selectedTopicId) ?? null;
  }, [allFlat, selectedTopicId]);

  const activeIdx = activeTopicEntry
    ? allFlat.findIndex((t) => t.topic.id === activeTopicEntry.topic.id)
    : -1;
  const prevTopic = activeIdx > 0 ? allFlat[activeIdx - 1] : null;
  const nextTopic = activeIdx >= 0 && activeIdx < allFlat.length - 1 ? allFlat[activeIdx + 1] : null;

  // Live topic timer — commits minutes on topic exit (NEVER auto-marks complete!)
  useEffect(() => {
    if (!activeTopicEntry) return;
    setSessionSecs(0);
    trackedRef.current = {
      subjectId: activeTopicEntry.subject.id,
      chapterId: activeTopicEntry.chapterId,
      topicId: activeTopicEntry.topic.id,
      secs: 0,
    };

    const interval = setInterval(() => {
      setSessionSecs((s) => s + 1);
      if (trackedRef.current) trackedRef.current.secs += 1;
    }, 1000);

    return () => {
      clearInterval(interval);
      if (trackedRef.current && trackedRef.current.secs >= 30) {
        const mins = Math.max(1, Math.round(trackedRef.current.secs / 60));
        void recordTopicTime(
          trackedRef.current.subjectId,
          trackedRef.current.chapterId,
          trackedRef.current.topicId,
          mins
        );
      }
      trackedRef.current = null;
    };
  }, [activeTopicEntry?.topic.id, recordTopicTime]);

  // Track mode-specific activity separately — NEVER auto-completes a topic!
  useEffect(() => {
    if (!activeTopicEntry) return;
    if (selectedTopicMode === 'notes') {
      void markTopicActivity(activeTopicEntry.subject.id, activeTopicEntry.chapterId, activeTopicEntry.topic.id, 'notesOpened', true);
    } else if (selectedTopicMode === 'animation') {
      void markTopicActivity(activeTopicEntry.subject.id, activeTopicEntry.chapterId, activeTopicEntry.topic.id, 'animationViewed', true);
    }
  }, [activeTopicEntry?.topic.id, selectedTopicMode, markTopicActivity]);

  // Gently prefetch next topic's ALREADY-SAVED notes only (strictly never calls AI!)
  useEffect(() => {
    if (!firebaseUser?.uid || !nextTopic?.topic.id || selectedTopicMode !== 'notes') return;
    const t = setTimeout(() => {
      prefetchCachedTopicNotes(firebaseUser.uid, nextTopic.topic.id);
    }, 1200);
    return () => clearTimeout(t);
  }, [firebaseUser?.uid, nextTopic?.topic.id, selectedTopicMode]);

  const handleBackToSubjects = () => {
    if (topicReturnContext && topicReturnContext.route !== 'subjects') {
      closeTopicView();
      return;
    }
    openSubject(activeTopicEntry?.subject.id || browsingSubjectId);
  };

  // --- Complete 7-Section Topic Learning Page ---
  if (activeTopicEntry) {
    const { subject, chapterId, chapterName, topic } = activeTopicEntry;
    const content = getTopicStudyContent(topic, subject.name);
    const tp = topicProgress[topic.id];
    const isCompleted = tp?.completed ?? false;
    const notesOpened = Boolean(tp?.notesOpened);
    const lecturesWatched = Boolean(tp?.lecturesWatched);
    const animationViewed = Boolean(tp?.animationViewed);
    const practiceAttempted = Boolean(tp?.practiceAttempted);
    const isBookmarked = bookmarks.some((b) => b.itemType === 'topic' && b.itemId === topic.id);

    // Match the scheduled roadmap day containing this topic so "Start Daily Mock Test" uses that exact day's topics!
    const scheduledDay =
      hierarchy.days.find((d) => d.dayType === 'study' && d.topicEntries.some((te) => te.topic.id === topic.id)) ??
      hierarchy.days.find((d) => d.topicEntries.some((te) => te.topic.id === topic.id)) ??
      null;

    const handleLaunchDailyMock = () => {
      void markTopicActivity(subject.id, chapterId, topic.id, 'practiceAttempted', true);
      const dayTopics = scheduledDay ? scheduledDay.topicEntries : [activeTopicEntry];
      const dayNumber = scheduledDay ? scheduledDay.dayNumber : 1;
      const testId = scheduledDay ? scheduledDay.dailyTestId : `daily_${paperCode}_topic_${topic.id}`;
      const attemptNumber = scheduledDay ? scheduledDay.dailyAttempts.length + 1 : 1;

      const questions = buildDailyMockTest({
        paperCode,
        dayNumber,
        dayTopics,
        customQuestions,
        attemptNumber,
      });

      setActiveTest({
        testId,
        testType: 'daily',
        title: scheduledDay
          ? `Day ${dayNumber} Daily Mock Test (15 Qs) — ${scheduledDay.subjectName}`
          : `${topic.name} — Daily Mock Test (15 Qs)`,
        paperCode,
        subjectId: subject.id,
        topicId: topic.id,
        dayNumber,
        weekNumber: scheduledDay?.weekNumber,
        topicIds: dayTopics.map((d) => d.topic.id),
        attemptNumber,
        difficulty: 'Mixed',
        durationMinutes: 30,
        questions,
      });
    };

    const progressPct = allFlat.length > 0 ? Math.round(((activeIdx + 1) / allFlat.length) * 100) : 0;
    const modeTabs: { id: TopicLearningMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
      { id: 'notes', label: 'Read Notes', icon: BookOpen },
      { id: 'lecture', label: 'Watch Lecture', icon: Tv },
      { id: 'animation', label: 'View Animation', icon: Clapperboard },
    ];

    return (
      <div className="space-y-6">
        {/* Top Breadcrumb & Timer */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleBackToSubjects}
            className="inline-flex items-center gap-1.5 text-sm text-[#777486] hover:text-[#242234]"
          >
            <ArrowLeft className="w-4 h-4" />
            {topicReturnContext?.route === 'roadmap'
              ? topicReturnContext.dayNumber
                ? `Back to Roadmap (Day ${topicReturnContext.dayNumber})`
                : 'Back to Roadmap'
              : `Back to ${subject.shortName}`}
          </button>

          <div className="flex flex-wrap items-center gap-3 text-xs text-[#777486] font-mono tabular-nums">
            <span>
              Topic {activeIdx + 1} / {allFlat.length} ({progressPct}%)
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#9275D8]" />
              {Math.floor(sessionSecs / 60)}m {String(sessionSecs % 60).padStart(2, '0')}s
            </span>
          </div>
        </div>

        {/* Topic Title & Quick Actions */}
        <div className="bg-white border border-[#E6E1F2] rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#777486]">
            <span className="font-semibold text-[#6E4FBC]">{subject.name}</span>
            <span aria-hidden="true">·</span>
            <span>{chapterName}</span>
            <span aria-hidden="true">·</span>
            <span>{topic.difficulty}</span>
            <span aria-hidden="true">·</span>
            <span>{topic.weightage} Weightage</span>
            {scheduledDay && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#6E4FBC] font-medium">
                  Day {scheduledDay.dayNumber} (Week {scheduledDay.weekNumber} · Prep Day {scheduledDay.dayOfWeek}/6)
                </span>
              </>
            )}
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <h1 className="font-display text-2xl font-bold text-[#242234]">{topic.name}</h1>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  toggleBookmark({
                    itemType: 'topic',
                    itemId: topic.id,
                    subjectName: subject.name,
                    title: topic.name,
                    snippet: content.introduction.slice(0, 180),
                  })
                }
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap ${
                  isBookmarked
                    ? 'border-[#9275D8] bg-[#EDE7FA] text-[#242234]'
                    : 'border-[#E6E1F2] bg-white text-[#777486] hover:text-[#242234]'
                }`}
              >
                {isBookmarked ? <BookmarkCheck className="w-4 h-4 text-[#9275D8]" /> : <Bookmark className="w-4 h-4" />}
                {isBookmarked ? 'Bookmarked' : 'Bookmark'}
              </button>

              <button
                type="button"
                onClick={() => void toggleTopicCompletion(subject.id, chapterId, topic.id)}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                  isCompleted
                    ? 'bg-[#EAF6F0] border border-[#C6E8D8] text-[#1E8259]'
                    : 'bg-[#9275D8] hover:bg-[#7F61C9] text-white'
                }`}
              >
                {isCompleted ? <CheckCircle2 className="w-4 h-4" /> : <Circle className="w-4 h-4" />}
                {isCompleted ? 'Completed' : 'Mark as Completed'}
              </button>
            </div>
          </div>

          {/* Three Connected Learning Methods */}
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#F0EDF8]">
            {modeTabs.map((tab) => {
              const Icon = tab.icon;
              const active = selectedTopicMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSelectedTopicMode(tab.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#6E4FBC] text-white shadow-xs'
                      : 'bg-[#F8F7FC] border border-[#E6E1F2] text-[#242234] hover:border-[#9275D8] hover:bg-[#F0EBFA]'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${active ? 'text-white' : 'text-[#6E4FBC]'}`} />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* 5-Step Separate Learning Activity Progress Strip */}
          <div className="flex flex-wrap items-center gap-2 text-[11px] pt-1">
            {[
              { label: 'Notes opened', done: notesOpened },
              { label: 'Lecture watched', done: lecturesWatched },
              { label: 'Animation viewed', done: animationViewed },
              { label: 'Practice attempted', done: practiceAttempted },
              { label: 'Topic completed', done: isCompleted },
            ].map((item) => (
              <span
                key={item.label}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border ${
                  item.done
                    ? 'bg-[#EAF6F0] border-[#C6E8D8] text-[#1E8259]'
                    : 'bg-white border-[#EFEBF7] text-[#858194]'
                }`}
              >
                {item.done ? <CheckCircle2 className="w-3 h-3" /> : <Circle className="w-3 h-3" />}
                {item.label}
              </span>
            ))}
          </div>
        </div>

        <Suspense
          fallback={
            <div className="bg-white border border-[#E6E1F2] rounded-2xl p-8 flex items-center justify-center gap-2.5 text-sm text-[#777486]">
              <Loader2 className="w-5 h-5 text-[#6E4FBC] animate-spin" />
              Loading learning studio...
            </div>
          }
        >
          {/* WATCH LECTURE MODE */}
          {selectedTopicMode === 'lecture' && (
            <LecturePlayerView
              subjectId={subject.id}
              subjectName={subject.name}
              chapterName={chapterName}
              topicName={topic.name}
              topicId={topic.id}
              subtopicName={topic.subtopicName}
              subtopics={topic.subtopics}
              lecturesWatched={lecturesWatched}
              onMarkLectureWatched={(watched) =>
                void markTopicActivity(subject.id, chapterId, topic.id, 'lecturesWatched', watched)
              }
            />
          )}

          {/* VIEW ANIMATION MODE */}
          {selectedTopicMode === 'animation' && (
            <AnimationStudioView
              subjectId={subject.id}
              subjectName={subject.name}
              chapterName={chapterName}
              topicName={topic.name}
              topicId={topic.id}
              subtopics={topic.subtopics}
              content={content}
              animationViewed={animationViewed}
              onMarkAnimationViewed={(viewed) =>
                void markTopicActivity(subject.id, chapterId, topic.id, 'animationViewed', viewed)
              }
            />
          )}

          {/* READ NOTES MODE (AI-Powered Textbook Notes + Diagrams + Practice + Ask AI) */}
          {selectedTopicMode === 'notes' && (
            <AiNotesView
              paperCode={paperCode}
              subjectId={subject.id}
              subjectName={subject.name}
              chapterId={chapterId}
              chapterName={chapterName}
              topic={topic}
              onPracticeAttempted={() =>
                void markTopicActivity(subject.id, chapterId, topic.id, 'practiceAttempted', true)
              }
            />
          )}
        </Suspense>

        {/* Topic Completion & Bottom Navigation Bar */}
        <div className="bg-white border border-[#E6E1F2] rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => void toggleTopicCompletion(subject.id, chapterId, topic.id)}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                isCompleted
                  ? 'bg-[#EAF6F0] border border-[#C6E8D8] text-[#1E8259]'
                  : 'bg-[#9275D8] hover:bg-[#7F61C9] text-white'
              }`}
            >
              {isCompleted ? <CheckCircle2 className="w-4 h-4" /> : <Circle className="w-4 h-4" />}
              {isCompleted ? 'Completed' : 'Mark as Completed'}
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              {prevTopic && (
                <button
                  type="button"
                  onClick={() =>
                    openTopic(
                      prevTopic.subject.id,
                      prevTopic.topic.id,
                      {
                        mode: selectedTopicMode,
                        ...(topicReturnContext ? { returnContext: topicReturnContext } : {}),
                      }
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-[#E6E1F2] hover:bg-[#F8F7FC] text-xs font-medium text-[#242234] max-w-[200px]"
                >
                  <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Previous Topic</span>
                </button>
              )}
              {nextTopic && (
                <button
                  type="button"
                  onClick={() =>
                    openTopic(
                      nextTopic.subject.id,
                      nextTopic.topic.id,
                      {
                        mode: selectedTopicMode,
                        ...(topicReturnContext ? { returnContext: topicReturnContext } : {}),
                      }
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-[#E6E1F2] hover:bg-[#F8F7FC] text-xs font-medium text-[#242234] max-w-[200px]"
                >
                  <span className="truncate">Next Topic</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleLaunchDailyMock}
              className="w-full sm:flex-1 sm:min-w-[240px] min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#6E4FBC] hover:bg-[#5E3FA9] text-white text-sm font-semibold transition-colors"
            >
              <ClipboardCheck className="w-4 h-4 shrink-0" />
              <span className="truncate">
                {scheduledDay
                  ? `Start Today's 15-Question Mock Test (Day ${scheduledDay.dayNumber})`
                  : "Start Today's 15-Question Mock Test"}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setRoute('pyqs')}
              className="w-full sm:w-auto min-h-[44px] px-5 py-3 rounded-xl border border-[#D8CCF2] bg-[#F4F0FC] hover:bg-[#EDE7FA] text-[#6E4FBC] text-sm font-semibold transition-colors whitespace-nowrap"
            >
              GATE PYQs
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- Subject / Chapters Browser ---
  const activeSubject = subjects.find((s) => s.id === browsingSubjectId) ?? null;

  if (activeSubject) {
    const SubjectIcon = getSubjectIcon(activeSubject.name);
    const subjTopics = activeSubject.chapters.flatMap((c) => c.topics);
    const subjDone = subjTopics.filter((t) => topicProgress[t.id]?.completed).length;
    const subjPct = subjTopics.length > 0 ? Math.round((subjDone / subjTopics.length) * 100) : 0;

    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => openSubject(null)}
          className="inline-flex items-center gap-1.5 text-sm text-[#777486] hover:text-[#242234]"
        >
          <ArrowLeft className="w-4 h-4" />
          All Subjects (GATE {paperCode})
        </button>

        <div className="bg-white border border-[#E6E1F2] rounded-2xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-[#EDE7FA] text-[#6E4FBC] flex items-center justify-center shrink-0">
                <SubjectIcon className="w-6 h-6" />
              </div>
              <div>
                <div className="text-xs text-[#777486] tabular-nums">
                  GATE {paperCode} · ~{activeSubject.weightagePercent}% Weightage · {activeSubject.difficulty}
                </div>
                <h1 className="font-display text-2xl font-bold text-[#242234] mt-0.5">
                  {activeSubject.name}
                </h1>
                <p className="text-sm text-[#777486] mt-1">{activeSubject.description}</p>
              </div>
            </div>
            <div className="shrink-0 sm:text-right tabular-nums">
              <div className="font-mono text-xl font-bold text-[#6E4FBC]">{subjPct}%</div>
              <div className="text-xs text-[#777486]">{subjDone} / {subjTopics.length} completed</div>
            </div>
          </div>
          <div className="h-2 bg-[#EDE7FA] rounded-full overflow-hidden">
            <div className="h-full bg-[#9275D8] rounded-full transition-all duration-300" style={{ width: `${subjPct}%` }} />
          </div>
        </div>

        <div className="space-y-4">
          {activeSubject.chapters.map((chapter) => (
            <section key={chapter.id} className="bg-white border border-[#E6E1F2] rounded-2xl overflow-hidden">
              <div className="px-6 py-4 bg-[#F8F7FC] border-b border-[#E6E1F2] flex items-center justify-between gap-2">
                <h2 className="font-display text-[15px] font-semibold text-[#242234]">{chapter.name}</h2>
                <span className="text-xs text-[#777486] tabular-nums">{chapter.topics.length} topics</span>
              </div>
              <div className="divide-y divide-[#F0EDF8]">
                {chapter.topics.map((topic) => {
                  const tp = topicProgress[topic.id];
                  const done = tp?.completed ?? false;
                  return (
                    <div key={topic.id} className="px-5 sm:px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-[#FAF9FD]">
                      <div className="flex items-start gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => void toggleTopicCompletion(activeSubject.id, chapter.id, topic.id)}
                          aria-label={done ? 'Mark topic incomplete' : 'Mark topic complete'}
                          className="mt-0.5 shrink-0"
                        >
                          {done ? (
                            <CheckCircle2 className="w-5 h-5 text-[#1E8259]" />
                          ) : (
                            <Circle className="w-5 h-5 text-[#BFB5DC]" />
                          )}
                        </button>
                        <div className="min-w-0 space-y-1">
                          <button
                            type="button"
                            onClick={() => openTopic(activeSubject.id, topic.id, { mode: 'notes' })}
                            className="text-left text-sm font-medium text-[#242234] hover:text-[#6E4FBC] transition-colors"
                          >
                            {topic.name}
                          </button>
                          <div className="text-xs text-[#777486] tabular-nums">
                            {topic.difficulty} · {topic.weightage} weightage · ~{topic.estimatedMins} min · {topic.subtopics.length} subtopics
                          </div>
                          {(tp?.notesOpened || tp?.lecturesWatched || tp?.animationViewed || tp?.practiceAttempted) && (
                            <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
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
                          onClick={() => openTopic(activeSubject.id, topic.id, { mode: 'notes' })}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#EDE7FA] hover:bg-[#9275D8] hover:text-white text-xs font-medium text-[#242234] transition-colors whitespace-nowrap"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          Open Notes
                        </button>
                        <button
                          type="button"
                          onClick={() => openTopic(activeSubject.id, topic.id, { mode: 'lecture' })}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E6E1F2] bg-white hover:border-[#9275D8] hover:bg-[#F4F0FC] text-xs font-medium text-[#242234] transition-colors whitespace-nowrap"
                        >
                          <Tv className="w-3.5 h-3.5 text-[#6E4FBC]" />
                          Watch Lecture
                        </button>
                        <button
                          type="button"
                          onClick={() => openTopic(activeSubject.id, topic.id, { mode: 'animation' })}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E6E1F2] bg-white hover:border-[#9275D8] hover:bg-[#F4F0FC] text-xs font-medium text-[#242234] transition-colors whitespace-nowrap"
                        >
                          <Clapperboard className="w-3.5 h-3.5 text-[#9275D8]" />
                          View Animation
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>
    );
  }

  // --- Explore GATE CSE Subjects Landing Page (Always opens first!) ---
  const totalPaperTopics = subjects.reduce(
    (sum, s) => sum + s.chapters.reduce((cs, c) => cs + c.topics.length, 0),
    0
  );
  const totalDoneTopics = subjects.reduce(
    (sum, s) =>
      sum + s.chapters.flatMap((c) => c.topics).filter((t) => topicProgress[t.id]?.completed).length,
    0
  );

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E6E1F2] rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#242234]">
            Explore GATE {paperCode} Subjects
          </h1>
          <p className="text-sm text-[#777486] mt-1">
            Master every subject with structured notes, video lectures, animations and practice questions.
          </p>
        </div>
        <div className="flex items-center gap-4 shrink-0 tabular-nums text-xs">
          <div className="px-3.5 py-2 rounded-xl bg-[#FAF8FE] border border-[#EFEBF7]">
            <div className="text-[#858194]">Subjects</div>
            <div className="font-mono text-base font-bold text-[#242234]">{subjects.length}</div>
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-[#FAF8FE] border border-[#EFEBF7]">
            <div className="text-[#858194]">Topics Done</div>
            <div className="font-mono text-base font-bold text-[#6E4FBC]">
              {totalDoneTopics} / {totalPaperTopics}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {subjects.map((subject) => {
          const SubjectIcon = getSubjectIcon(subject.name);
          const allTopics = subject.chapters.flatMap((c) => c.topics);
          const doneCount = allTopics.filter((t) => topicProgress[t.id]?.completed).length;
          const pct = allTopics.length > 0 ? Math.round((doneCount / allTopics.length) * 100) : 0;
          const diffBadge =
            subject.difficulty === 'Easy'
              ? 'bg-[#EAF6F0] text-[#1E8259]'
              : subject.difficulty === 'Hard'
                ? 'bg-[#FDECEC] text-[#C03E3E]'
                : 'bg-[#FDF4E7] text-[#B86B14]';

          return (
            <div
              key={subject.id}
              onClick={() => openSubject(subject.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openSubject(subject.id);
                }
              }}
              className="cursor-pointer text-left bg-white border border-[#E6E1F2] hover:border-[#9275D8] rounded-2xl p-6 transition-all flex flex-col justify-between group"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="w-11 h-11 rounded-xl bg-[#EDE7FA] group-hover:bg-[#9275D8] text-[#6E4FBC] group-hover:text-white flex items-center justify-center transition-colors shrink-0">
                    <SubjectIcon className="w-5 h-5" />
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-md text-[11px] font-medium ${diffBadge}`}>
                    {subject.difficulty}
                  </span>
                </div>

                <div>
                  <h2 className="font-display text-base font-semibold text-[#242234] leading-snug group-hover:text-[#6E4FBC] transition-colors">
                    {subject.name}
                  </h2>
                  <p className="text-xs text-[#777486] mt-1.5 line-clamp-2 leading-relaxed">
                    {subject.description}
                  </p>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-[#F0EDF8] space-y-3">
                <div className="grid grid-cols-3 gap-2 text-center text-xs tabular-nums">
                  <div className="p-1.5 rounded-lg bg-[#FAF8FE]">
                    <div className="text-[10px] text-[#858194]">Topics</div>
                    <div className="font-mono font-semibold text-[#242234]">{allTopics.length}</div>
                  </div>
                  <div className="p-1.5 rounded-lg bg-[#FAF8FE]">
                    <div className="text-[10px] text-[#858194]">Completed</div>
                    <div className="font-mono font-semibold text-[#1E8259]">{doneCount}</div>
                  </div>
                  <div className="p-1.5 rounded-lg bg-[#FAF8FE]">
                    <div className="text-[10px] text-[#858194]">Progress</div>
                    <div className="font-mono font-semibold text-[#6E4FBC]">{pct}%</div>
                  </div>
                </div>

                <div className="h-1.5 bg-[#EDE7FA] rounded-full overflow-hidden">
                  <div className="h-full bg-[#9275D8] rounded-full transition-all duration-300" style={{ width: `${pct}%` }} />
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    openSubject(subject.id);
                  }}
                  className="w-full py-2.5 rounded-xl bg-[#F0EBFA] group-hover:bg-[#9275D8] text-[#242234] group-hover:text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5"
                >
                  {doneCount > 0 ? 'Continue Learning' : 'Explore Subject'}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
