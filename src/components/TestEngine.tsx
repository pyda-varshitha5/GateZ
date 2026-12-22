import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flag,
  LayoutGrid,
  Printer,
  RefreshCw,
  RotateCcw,
  X,
  XCircle,
} from 'lucide-react';
import { getAllTopicsForPaper } from '../data/syllabus';
import { customContentToQuestion } from '../services/firestoreService';
import { useAppStore } from '../store/useAppStore';
import type { ActiveTestConfig } from '../types';
import { buildDailyMockTest, buildWeeklyAssessment } from '../utils/dailyWeeklyTests';
import {
  evaluateTestAttempt,
  formatDisplayAnswer,
  formatDuration,
  normalizeMsqAnswer,
} from '../utils/examLogic';

interface TestEngineProps {
  config: ActiveTestConfig;
  onExit: () => void;
}

const TEST_TYPE_LABELS: Record<ActiveTestConfig['testType'], string> = {
  topic: 'Topic Test',
  subject: 'Subject Test',
  full_mock: 'Full Mock Exam',
  daily: 'Daily 15-Question Mock Test',
  weekly: 'Weekly Assessment',
};

export const TestEngine: React.FC<TestEngineProps> = ({ config, onExit }) => {
  const submitTestAttempt = useAppStore((s) => s.submitTestAttempt);
  const customContent = useAppStore((s) => s.customContent);
  const setActiveTest = useAppStore((s) => s.setActiveTest);
  const openTopic = useAppStore((s) => s.openTopic);
  const questions = config.questions;

  const [currentIdx, setCurrentIdx] = useState(0);
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [markedReview, setMarkedReview] = useState<Record<string, boolean>>({});
  const [visited, setVisited] = useState<Record<string, boolean>>({
    [questions[0]?.id ?? '']: true,
  });
  const [timeLeft, setTimeLeft] = useState(config.durationMinutes * 60);
  const [sectionFilter, setSectionFilter] = useState<'ALL' | 'GA' | 'CORE'>('ALL');
  const [submitted, setSubmitted] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(false);
  const [timeTakenSecs, setTimeTakenSecs] = useState(0);
  const submittedRef = useRef(false);
  const responsesRef = useRef<Record<string, string>>({});
  const timeLeftRef = useRef(config.durationMinutes * 60);

  useEffect(() => {
    responsesRef.current = responses;
  }, [responses]);

  useEffect(() => {
    timeLeftRef.current = timeLeft;
  }, [timeLeft]);

  const hasMultipleSections = useMemo(() => {
    const secs = new Set(questions.map((q) => q.section));
    return secs.size > 1;
  }, [questions]);

  const handleFinalSubmit = async () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    const finalResponses = responsesRef.current;
    const elapsed = Math.max(1, config.durationMinutes * 60 - timeLeftRef.current);
    setTimeTakenSecs(elapsed);
    setSubmitted(true);
    setShowSubmitModal(false);

    const evaluated = evaluateTestAttempt(questions, finalResponses);
    await submitTestAttempt({
      testType: config.testType,
      testId: config.testId,
      testTitle: config.title,
      paperCode: config.paperCode,
      subjectId: config.subjectId || '',
      topicId: config.topicId || '',
      difficulty: config.difficulty,
      totalQuestions: evaluated.totalQuestions,
      totalMarks: evaluated.totalMarks,
      marksObtained: evaluated.marksObtained,
      correctCount: evaluated.correctCount,
      incorrectCount: evaluated.incorrectCount,
      unattemptedCount: evaluated.unattemptedCount,
      accuracy: evaluated.accuracy,
      timeTakenSecs: elapsed,
    });
  };

  useEffect(() => {
    if (submitted) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          timeLeftRef.current = 0;
          void handleFinalSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [submitted]);

  const handleRetake = () => {
    const nextAttempt = (config.attemptNumber ?? 1) + 1;
    const allTopics = getAllTopicsForPaper(config.paperCode);
    const idSet = new Set(config.topicIds ?? questions.map((item) => item.topicId));
    const scopedTopics = allTopics.filter((entry) => idSet.has(entry.topic.id));
    const customQuestions = customContent
      .filter((c) => c.contentType !== 'topic_note' && c.paperCode === config.paperCode)
      .map(customContentToQuestion);

    if (config.testType === 'daily' && scopedTopics.length > 0) {
      const nextQuestions = buildDailyMockTest({
        paperCode: config.paperCode,
        dayNumber: config.dayNumber ?? 1,
        dayTopics: scopedTopics,
        customQuestions,
        attemptNumber: nextAttempt,
      });
      setActiveTest({
        ...config,
        attemptNumber: nextAttempt,
        questions: nextQuestions,
      });
      return;
    }

    if (config.testType === 'weekly' && scopedTopics.length > 0) {
      const nextQuestions = buildWeeklyAssessment({
        paperCode: config.paperCode,
        weekNumber: config.weekNumber ?? 1,
        weekTopics: scopedTopics,
        customQuestions,
        attemptNumber: nextAttempt,
      });
      setActiveTest({
        ...config,
        attemptNumber: nextAttempt,
        questions: nextQuestions,
      });
    }
  };

  const jumpTo = (idx: number) => {
    const clamped = Math.max(0, Math.min(questions.length - 1, idx));
    setCurrentIdx(clamped);
    const qId = questions[clamped]?.id;
    if (qId) setVisited((v) => ({ ...v, [qId]: true }));
  };

  const handleSwitchSection = (sec: 'ALL' | 'GA' | 'CORE') => {
    setSectionFilter(sec);
    if (sec === 'ALL') return;
    const firstIdx = questions.findIndex((q) => q.section === sec);
    if (firstIdx >= 0) jumpTo(firstIdx);
  };

  const q = questions[currentIdx];

  const handleToggleMsqOption = (optionIdx: string) => {
    const current = (responses[q.id] || '').split(',').map((s) => s.trim()).filter(Boolean);
    const exists = current.includes(optionIdx);
    const next = exists ? current.filter((x) => x !== optionIdx) : [...current, optionIdx];
    setResponses((r) => ({ ...r, [q.id]: normalizeMsqAnswer(next.join(',')) }));
  };

  const paletteIndices = useMemo(() => {
    return questions
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => sectionFilter === 'ALL' || item.section === sectionFilter);
  }, [questions, sectionFilter]);

  const answeredCount = questions.filter((item) => Boolean((responses[item.id] || '').trim())).length;
  const markedCount = questions.filter((item) => markedReview[item.id]).length;

  // --- Comprehensive Result Report ---
  if (submitted) {
    const result = evaluateTestAttempt(questions, responses);
    const strongest = [...result.bySubject].sort((a, b) => b.accuracy - a.accuracy)[0];
    const weakest = [...result.bySubject].sort((a, b) => a.accuracy - b.accuracy)[0];

    const difficultyOrder: ('Easy' | 'Medium' | 'GATE Level')[] = ['Easy', 'Medium', 'GATE Level'];
    const difficultyBreakdown = difficultyOrder
      .map((tier) => {
        const tierQs = questions.filter((item) =>
          tier === 'GATE Level'
            ? item.difficulty === 'GATE Level' || item.difficulty === 'Hard'
            : item.difficulty === tier
        );
        if (tierQs.length === 0) return null;
        let correct = 0;
        let incorrect = 0;
        let unattempted = 0;
        let marksObtained = 0;
        let totalMarks = 0;
        for (const item of tierQs) {
          const out = result.byQuestion[item.id];
          totalMarks += item.marks;
          marksObtained += out.marksAwarded;
          if (out.status === 'correct') correct++;
          else if (out.status === 'incorrect') incorrect++;
          else unattempted++;
        }
        const attempted = correct + incorrect;
        return {
          tier,
          total: tierQs.length,
          correct,
          incorrect,
          unattempted,
          marksObtained: Math.round(marksObtained * 100) / 100,
          totalMarks: Math.round(totalMarks * 100) / 100,
          accuracy: attempted > 0 ? Math.round((correct / attempted) * 1000) / 10 : 0,
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null);

    const topicMap = new Map<
      string,
      {
        topicId: string;
        topicName: string;
        subjectId: string;
        subjectName: string;
        total: number;
        correct: number;
        incorrect: number;
        unattempted: number;
        marksObtained: number;
        totalMarks: number;
      }
    >();
    for (const item of questions) {
      const out = result.byQuestion[item.id];
      const existing = topicMap.get(item.topicId) ?? {
        topicId: item.topicId,
        topicName: item.topicName || item.subjectName,
        subjectId: item.subjectId,
        subjectName: item.subjectName,
        total: 0,
        correct: 0,
        incorrect: 0,
        unattempted: 0,
        marksObtained: 0,
        totalMarks: 0,
      };
      existing.total++;
      existing.totalMarks += item.marks;
      existing.marksObtained += out.marksAwarded;
      if (out.status === 'correct') existing.correct++;
      else if (out.status === 'incorrect') existing.incorrect++;
      else existing.unattempted++;
      topicMap.set(item.topicId, existing);
    }

    const topicBreakdown = Array.from(topicMap.values())
      .map((t) => {
        const attempted = t.correct + t.incorrect;
        return {
          ...t,
          marksObtained: Math.round(t.marksObtained * 100) / 100,
          totalMarks: Math.round(t.totalMarks * 100) / 100,
          accuracy: attempted > 0 ? Math.round((t.correct / attempted) * 1000) / 10 : 0,
          attempted,
        };
      })
      .sort((a, b) => a.accuracy - b.accuracy);

    const weakTopics = topicBreakdown.filter((t) => t.attempted > 0 && t.accuracy < 60);
    const canRetake = config.testType === 'daily' || config.testType === 'weekly';

    return (
      <div className="space-y-6">
        <div className="bg-white border border-[#E6E1F2] rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#777486]">
              GATE {config.paperCode} · {TEST_TYPE_LABELS[config.testType]}
              {config.attemptNumber && config.attemptNumber > 1 ? ` · Attempt #${config.attemptNumber}` : ''}
              {' '}· Practice evaluation (not an official GATE rank/score)
            </p>
            <h1 className="font-display text-2xl font-bold text-[#242234] mt-1">{config.title}</h1>
            <p className="text-xs text-[#777486] mt-1">
              Submitting this test records your score separately and does not auto-mark any topic as completed.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 no-print shrink-0">
            {canRetake && (
              <button
                type="button"
                onClick={handleRetake}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#CFC1F0] bg-[#F4F0FC] hover:bg-[#EDE7FA] text-sm font-medium text-[#6E4FBC]"
              >
                <RefreshCw className="w-4 h-4" /> Retake Test
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#E6E1F2] bg-white hover:bg-[#F8F7FC] text-sm font-medium text-[#242234]"
            >
              <Printer className="w-4 h-4" /> Download PDF
            </button>
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] text-white text-sm font-medium"
            >
              Done
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-white border border-[#E6E1F2] rounded-2xl p-5">
            <div className="text-xs text-[#777486]">Marks Obtained</div>
            <div className="font-mono text-2xl font-bold text-[#9275D8] mt-1 tabular-nums">
              {result.marksObtained} / {result.totalMarks}
            </div>
          </div>
          <div className="bg-white border border-[#E6E1F2] rounded-2xl p-5">
            <div className="text-xs text-[#777486]">Accuracy</div>
            <div className="font-mono text-2xl font-bold text-[#242234] mt-1 tabular-nums">
              {result.accuracy}%
            </div>
          </div>
          <div className="bg-white border border-[#E6E1F2] rounded-2xl p-5">
            <div className="text-xs text-[#777486]">Correct</div>
            <div className="font-mono text-2xl font-bold text-[#1E8259] mt-1 tabular-nums">
              {result.correctCount}
            </div>
          </div>
          <div className="bg-white border border-[#E6E1F2] rounded-2xl p-5">
            <div className="text-xs text-[#777486]">Incorrect / Skipped</div>
            <div className="font-mono text-2xl font-bold text-[#C03E3E] mt-1 tabular-nums">
              {result.incorrectCount} <span className="text-base text-[#777486] font-normal">/ {result.unattemptedCount}</span>
            </div>
          </div>
          <div className="bg-white border border-[#E6E1F2] rounded-2xl p-5">
            <div className="text-xs text-[#777486]">Time Taken</div>
            <div className="font-mono text-2xl font-bold text-[#242234] mt-1 tabular-nums">
              {formatDuration(timeTakenSecs)}
            </div>
          </div>
        </div>

        {/* Weak Areas Highlight */}
        {weakTopics.length > 0 && (
          <section className="bg-[#FEF8F5] border border-[#F2DEC0] rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-[#B86B14]">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <h2 className="font-display text-sm font-semibold text-[#242234]">
                Weak Areas to Revise ({weakTopics.length} topic{weakTopics.length === 1 ? '' : 's'} below 60% accuracy)
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {weakTopics.map((wt) => (
                <div
                  key={wt.topicId}
                  className="bg-white border border-[#F2DEC0] rounded-xl p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#242234] truncate">{wt.topicName}</div>
                    <div className="text-xs text-[#777486] tabular-nums">
                      {wt.correct} correct · {wt.incorrect} wrong · {wt.accuracy}% accuracy
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      openTopic(wt.subjectId, wt.topicId);
                      onExit();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#F0EBFA] hover:bg-[#E2D8F7] text-xs font-medium text-[#6E4FBC] whitespace-nowrap shrink-0 no-print"
                  >
                    Revise Notes
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Difficulty Breakdown */}
        {difficultyBreakdown.length > 0 && (
          <section className="bg-white border border-[#E6E1F2] rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-[#242234]">
              Difficulty Breakdown
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 tabular-nums">
              {difficultyBreakdown.map((row) => {
                const badgeTone =
                  row.tier === 'Easy'
                    ? 'bg-[#EAF6F0] text-[#1E8259]'
                    : row.tier === 'Medium'
                      ? 'bg-[#FDF4E7] text-[#B86B14]'
                      : 'bg-[#F0EBFA] text-[#6E4FBC]';
                return (
                  <div key={row.tier} className="p-4 rounded-xl bg-[#F8F7FC] border border-[#E6E1F2] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-lg ${badgeTone}`}>
                        {row.tier}
                      </span>
                      <span className="font-mono text-xs text-[#777486]">{row.total} Qs</span>
                    </div>
                    <div className="flex items-baseline justify-between">
                      <div className="font-mono text-xl font-bold text-[#242234]">
                        {row.marksObtained}/{row.totalMarks}
                      </div>
                      <div className="font-mono text-sm font-semibold text-[#9275D8]">
                        {row.accuracy}%
                      </div>
                    </div>
                    <div className="text-[11px] text-[#777486]">
                      {row.correct} correct · {row.incorrect} wrong · {row.unattempted} skipped
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Topic-Wise Performance Breakdown */}
        {topicBreakdown.length > 0 && (
          <section className="bg-white border border-[#E6E1F2] rounded-2xl p-6">
            <h2 className="font-display text-base font-semibold text-[#242234] mb-4">
              Topic-Wise Performance
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E6E1F2] text-left text-xs text-[#777486]">
                    <th className="pb-2.5 pr-4 font-medium">Topic</th>
                    <th className="pb-2.5 px-3 font-medium text-right">Questions</th>
                    <th className="pb-2.5 px-3 font-medium text-right">Marks</th>
                    <th className="pb-2.5 px-3 font-medium text-right">Correct</th>
                    <th className="pb-2.5 px-3 font-medium text-right">Incorrect</th>
                    <th className="pb-2.5 px-3 font-medium text-right">Skipped</th>
                    <th className="pb-2.5 pl-3 font-medium text-right">Accuracy</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EDF8] tabular-nums">
                  {topicBreakdown.map((t) => {
                    const isWeak = t.attempted > 0 && t.accuracy < 60;
                    return (
                      <tr key={t.topicId}>
                        <td className="py-3 pr-4">
                          <div className="font-medium text-[#242234]">{t.topicName}</div>
                          <div className="text-[11px] text-[#777486]">{t.subjectName}</div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-[#777486]">{t.total}</td>
                        <td className="py-3 px-3 text-right font-mono">{t.marksObtained}/{t.totalMarks}</td>
                        <td className="py-3 px-3 text-right font-mono text-[#1E8259]">{t.correct}</td>
                        <td className="py-3 px-3 text-right font-mono text-[#C03E3E]">{t.incorrect}</td>
                        <td className="py-3 px-3 text-right font-mono text-[#777486]">{t.unattempted}</td>
                        <td className={`py-3 pl-3 text-right font-mono font-semibold ${isWeak ? 'text-[#C03E3E]' : 'text-[#242234]'}`}>
                          {t.attempted > 0 ? `${t.accuracy}%` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Subject Breakdown */}
        <section className="bg-white border border-[#E6E1F2] rounded-2xl p-6">
          <h2 className="font-display text-base font-semibold text-[#242234] mb-4">
            Subject-Wise Performance
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E6E1F2] text-left text-xs text-[#777486]">
                  <th className="pb-2.5 pr-4 font-medium">Subject</th>
                  <th className="pb-2.5 px-3 font-medium text-right">Marks</th>
                  <th className="pb-2.5 px-3 font-medium text-right">Correct</th>
                  <th className="pb-2.5 px-3 font-medium text-right">Incorrect</th>
                  <th className="pb-2.5 px-3 font-medium text-right">Skipped</th>
                  <th className="pb-2.5 pl-3 font-medium text-right">Accuracy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EDF8] tabular-nums">
                {result.bySubject.map((s) => (
                  <tr key={s.subjectId}>
                    <td className="py-3 pr-4 font-medium text-[#242234]">{s.subjectName}</td>
                    <td className="py-3 px-3 text-right font-mono">{s.marksObtained}/{s.totalMarks}</td>
                    <td className="py-3 px-3 text-right font-mono text-[#1E8259]">{s.correct}</td>
                    <td className="py-3 px-3 text-right font-mono text-[#C03E3E]">{s.incorrect}</td>
                    <td className="py-3 px-3 text-right font-mono text-[#777486]">{s.unattempted}</td>
                    <td className="py-3 pl-3 text-right font-mono font-semibold">{s.accuracy}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {strongest && weakest && result.bySubject.length > 1 && (
            <div className="mt-4 pt-4 border-t border-[#F0EDF8] grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3 rounded-xl bg-[#EAF6F0] text-[#1E8259]">
                Strongest section: <span className="font-semibold">{strongest.subjectName}</span> ({strongest.accuracy}% accuracy)
              </div>
              <div className="p-3 rounded-xl bg-[#FDF4E7] text-[#B86B14]">
                Needs revision: <span className="font-semibold">{weakest.subjectName}</span> ({weakest.accuracy}% accuracy)
              </div>
            </div>
          )}
        </section>

        {/* Detailed Answer Key & Solutions */}
        <section className="bg-white border border-[#E6E1F2] rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-[#242234]">
            Detailed Answer Key & Step-by-Step Solutions
          </h2>
          <div className="divide-y divide-[#F0EDF8]">
            {questions.map((item, idx) => {
              const out = result.byQuestion[item.id];
              return (
                <div key={item.id} className="py-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-[#777486] tabular-nums">
                      Q{idx + 1} · {item.section} · {item.questionType} · +{item.marks}
                      {item.negativeMarks > 0 ? ` / −${item.negativeMarks}` : ' / 0'} · {item.subjectName}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 font-medium ${
                        out.status === 'correct'
                          ? 'text-[#1E8259]'
                          : out.status === 'incorrect'
                          ? 'text-[#C03E3E]'
                          : 'text-[#777486]'
                      }`}
                    >
                      {out.status === 'correct' && <CheckCircle2 className="w-3.5 h-3.5" />}
                      {out.status === 'incorrect' && <XCircle className="w-3.5 h-3.5" />}
                      {out.status} ({out.marksAwarded >= 0 ? `+${out.marksAwarded}` : out.marksAwarded})
                    </span>
                  </div>
                  <p className="text-sm font-medium text-[#242234] leading-relaxed">{item.questionText}</p>
                  <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs">
                    <span className="text-[#777486]">
                      Your answer:{' '}
                      <span className="font-mono font-medium text-[#242234]">
                        {formatDisplayAnswer(item, responses[item.id])}
                      </span>
                    </span>
                    <span className="text-[#1E8259]">
                      Correct answer:{' '}
                      <span className="font-mono font-semibold">
                        {formatDisplayAnswer(item, item.correctAnswer)}
                      </span>
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F8F7FC] text-xs text-[#4C495C] leading-relaxed">
                    <span className="font-semibold text-[#242234]">Solution: </span>
                    {item.solution}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  // --- Live CBT Exam Interface ---
  const renderPaletteContent = (onAfterSelect?: () => void) => (
    <>
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-sm font-semibold text-[#242234]">Question Palette</h2>
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono text-[#777486] tabular-nums">
            {answeredCount}/{questions.length}
          </span>
          {onAfterSelect && (
            <button
              type="button"
              onClick={onAfterSelect}
              className="lg:hidden min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#777486] hover:bg-[#F8F7FC]"
              aria-label="Close question palette"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-5 gap-2 max-h-[50vh] lg:max-h-[340px] overflow-y-auto pr-1">
        {paletteIndices.map(({ item, idx }) => {
          const isAns = Boolean((responses[item.id] || '').trim());
          const isMark = Boolean(markedReview[item.id]);
          const isVis = Boolean(visited[item.id]);
          const isCurrent = idx === currentIdx;

          let cls = 'bg-[#F8F7FC] text-[#777486] border-[#E6E1F2]';
          if (isAns && isMark) cls = 'bg-[#EDE7FA] text-[#6E4FBC] border-[#9275D8]';
          else if (isAns) cls = 'bg-[#EAF6F0] text-[#1E8259] border-[#B6E2CC]';
          else if (isMark) cls = 'bg-[#FDF4E7] text-[#B86B14] border-[#F0D3A8]';
          else if (isVis) cls = 'bg-[#FDECEC] text-[#C03E3E] border-[#F2CCCC]';

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                jumpTo(idx);
                onAfterSelect?.();
              }}
              className={`min-h-[42px] sm:h-10 rounded-lg border font-mono text-xs font-semibold tabular-nums transition-all ${cls} ${
                isCurrent ? 'ring-2 ring-[#9275D8]' : ''
              }`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>

      <div className="pt-3 border-t border-[#F0EDF8] grid grid-cols-2 gap-2 text-[11px] text-[#777486]">
        <div><span className="inline-block w-2.5 h-2.5 rounded bg-[#EAF6F0] border border-[#B6E2CC] mr-1.5" />Answered ({answeredCount})</div>
        <div><span className="inline-block w-2.5 h-2.5 rounded bg-[#FDF4E7] border border-[#F0D3A8] mr-1.5" />Review ({markedCount})</div>
        <div><span className="inline-block w-2.5 h-2.5 rounded bg-[#FDECEC] border border-[#F2CCCC] mr-1.5" />Unanswered</div>
        <div><span className="inline-block w-2.5 h-2.5 rounded bg-[#F8F7FC] border border-[#E6E1F2] mr-1.5" />Not Visited</div>
      </div>

      <button
        type="button"
        onClick={onExit}
        className="w-full min-h-[42px] py-2 rounded-xl border border-[#E6E1F2] text-xs font-medium text-[#777486] hover:bg-[#FDECEC] hover:text-[#C03E3E] transition-colors"
      >
        Exit Test Without Saving
      </button>
    </>
  );

  return (
    <div className="min-h-screen bg-[#F8F7FC] flex flex-col">
      {/* Exam Header */}
      <header className="bg-white/95 backdrop-blur-sm border-b border-[#E6E1F2] px-3 sm:px-6 min-h-16 py-2 flex items-center justify-between gap-2 sm:gap-4 sticky top-0 z-30">
        <div className="min-w-0 flex-1">
          <div className="font-display font-semibold text-[#242234] text-xs sm:text-base truncate">
            {config.title}
          </div>
          <div className="text-[10.5px] sm:text-[11px] text-[#777486] tabular-nums truncate">
            GATE {config.paperCode} · {questions.length} Qs
            <span className="hidden sm:inline"> · MCQ / MSQ / NAT</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          <div
            className={`inline-flex items-center gap-1 sm:gap-2 px-2.5 sm:px-3.5 py-2 rounded-xl font-mono text-xs sm:text-sm font-semibold tabular-nums border ${
              timeLeft < 300
                ? 'bg-[#FDECEC] border-[#F5D0D0] text-[#C03E3E]'
                : 'bg-[#F8F7FC] border-[#E6E1F2] text-[#242234]'
            }`}
          >
            <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            {formatDuration(timeLeft)}
          </div>
          <button
            type="button"
            onClick={() => setMobilePaletteOpen(true)}
            className="lg:hidden min-h-[40px] px-2.5 rounded-xl border border-[#E6E1F2] bg-white hover:bg-[#F8F7FC] text-[#242234] inline-flex items-center gap-1 text-xs font-medium shrink-0"
            aria-label="Open question palette"
          >
            <LayoutGrid className="w-4 h-4 text-[#6E4FBC]" />
            <span className="font-mono tabular-nums">{answeredCount}/{questions.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowSubmitModal(true)}
            className="min-h-[40px] px-3 sm:px-4 py-2 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap"
          >
            Submit
            <span className="hidden sm:inline"> Test</span>
          </button>
        </div>
      </header>

      <div className="flex-1 max-w-[1380px] w-full mx-auto p-3 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 safe-bottom">
        {/* Main Question Area */}
        <div className="lg:col-span-8 xl:col-span-9 flex flex-col gap-3 sm:gap-4 min-w-0">
          {hasMultipleSections && (
            <div className="flex items-center gap-1 p-1 bg-white border border-[#E6E1F2] rounded-xl self-start max-w-full overflow-x-auto">
              {([
                ['ALL', 'All Questions'],
                ['GA', 'General Aptitude (10 Qs)'],
                ['CORE', `Core ${config.paperCode} (55 Qs)`],
              ] as const).map(([sec, label]) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => handleSwitchSection(sec)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
                    sectionFilter === sec ? 'bg-[#EDE7FA] text-[#242234]' : 'text-[#777486] hover:text-[#242234]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {q && (
            <div className="bg-white border border-[#E6E1F2] rounded-2xl p-4 sm:p-8 flex-1 flex flex-col min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#F0EDF8]">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#777486] tabular-nums">
                  <span className="font-mono font-semibold text-[#242234] text-sm">
                    Question {currentIdx + 1} of {questions.length}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{q.questionType}</span>
                  <span aria-hidden="true">·</span>
                  <span>{q.section === 'GA' ? 'General Aptitude' : q.subjectName}</span>
                </div>
                <div className="text-xs font-mono tabular-nums">
                  <span className="text-[#1E8259] font-medium">+{q.marks}M</span>
                  <span className="text-[#CFC9E2] mx-1.5">|</span>
                  <span className={q.negativeMarks > 0 ? 'text-[#C03E3E]' : 'text-[#777486]'}>
                    {q.negativeMarks > 0 ? `−${q.negativeMarks}M` : 'No Negative'}
                  </span>
                </div>
              </div>

              <p className="mt-5 sm:mt-6 text-[15px] sm:text-[15.5px] font-medium text-[#242234] leading-relaxed break-words overflow-x-auto">
                {q.questionText}
              </p>

              {/* Options / NAT input */}
              <div className="mt-5 sm:mt-6 space-y-3">
                {q.questionType === 'MCQ' && q.options && (
                  q.options.map((opt, idx) => {
                    const selected = responses[q.id] === String(idx);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setResponses((r) => ({ ...r, [q.id]: String(idx) }))}
                        className={`w-full min-h-[48px] text-left p-3.5 sm:p-4 rounded-xl border transition-colors flex items-start gap-3 ${
                          selected
                            ? 'border-[#9275D8] bg-[#F4F0FC]'
                            : 'border-[#E6E1F2] hover:bg-[#FAF9FD]'
                        }`}
                      >
                        <span className={`w-6 h-6 rounded-full border text-xs font-mono font-semibold flex items-center justify-center shrink-0 mt-0.5 ${
                          selected ? 'border-[#9275D8] bg-[#9275D8] text-white' : 'border-[#CFC9E2] text-[#777486]'
                        }`}>
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <span className="text-sm text-[#242234] leading-snug pt-0.5 break-words min-w-0">{opt}</span>
                      </button>
                    );
                  })
                )}

                {q.questionType === 'MSQ' && q.options && (
                  <>
                    <p className="text-xs text-[#777486]">Select ALL correct options (exact match required, no negative marking).</p>
                    {q.options.map((opt, idx) => {
                      const selectedSet = (responses[q.id] || '').split(',').filter(Boolean);
                      const checked = selectedSet.includes(String(idx));
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleToggleMsqOption(String(idx))}
                          className={`w-full min-h-[48px] text-left p-3.5 sm:p-4 rounded-xl border transition-colors flex items-start gap-3 ${
                            checked
                              ? 'border-[#9275D8] bg-[#F4F0FC]'
                              : 'border-[#E6E1F2] hover:bg-[#FAF9FD]'
                          }`}
                        >
                          <span className={`w-6 h-6 rounded-md border text-xs font-mono font-semibold flex items-center justify-center shrink-0 mt-0.5 ${
                            checked ? 'border-[#9275D8] bg-[#9275D8] text-white' : 'border-[#CFC9E2] text-[#777486]'
                          }`}>
                            {String.fromCharCode(65 + idx)}
                          </span>
                          <span className="text-sm text-[#242234] leading-snug pt-0.5 break-words min-w-0">{opt}</span>
                        </button>
                      );
                    })}
                  </>
                )}

                {q.questionType === 'NAT' && (
                  <div className="max-w-xs space-y-2">
                    <label className="block text-xs font-medium text-[#777486]">
                      Numerical Answer (no negative marking):
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={responses[q.id] || ''}
                      onChange={(e) => setResponses((r) => ({ ...r, [q.id]: e.target.value }))}
                      placeholder="e.g. 120 or 5.88"
                      className="w-full min-h-[44px] px-4 py-3 rounded-xl border border-[#E6E1F2] font-mono text-base text-[#242234] tabular-nums focus:outline-none focus:border-[#9275D8] focus:ring-2 focus:ring-[#EDE7FA]"
                    />
                  </div>
                )}
              </div>

              <div className="mt-auto pt-6 sm:pt-8 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3 border-t border-[#F0EDF8]">
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setMarkedReview((m) => ({ ...m, [q.id]: !m[q.id] }))
                    }
                    className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium whitespace-nowrap ${
                      markedReview[q.id]
                        ? 'border-[#B86B14] bg-[#FDF4E7] text-[#B86B14]'
                        : 'border-[#E6E1F2] text-[#777486] hover:text-[#242234]'
                    }`}
                  >
                    <Flag className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{markedReview[q.id] ? 'Marked' : 'Mark Review'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setResponses((r) => ({ ...r, [q.id]: '' }))}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#E6E1F2] text-xs font-medium text-[#777486] hover:text-[#242234] whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" /> Clear
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentIdx === 0}
                    onClick={() => jumpTo(currentIdx - 1)}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1 px-4 py-2 rounded-xl border border-[#E6E1F2] text-xs font-medium text-[#242234] disabled:opacity-40 whitespace-nowrap"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> Previous
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      currentIdx < questions.length - 1 ? jumpTo(currentIdx + 1) : setShowSubmitModal(true)
                    }
                    className="min-h-[44px] inline-flex items-center justify-center gap-1 px-4 py-2 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] text-white text-xs font-medium whitespace-nowrap"
                  >
                    {currentIdx < questions.length - 1 ? (
                      <>
                        Save & Next <ArrowRight className="w-3.5 h-3.5" />
                      </>
                    ) : (
                      'Review & Submit'
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Desktop Question Palette Sidebar */}
        <aside className="hidden lg:block lg:col-span-4 xl:col-span-3">
          <div className="bg-white border border-[#E6E1F2] rounded-2xl p-5 sticky top-20 space-y-4">
            {renderPaletteContent()}
          </div>
        </aside>
      </div>

      {/* Mobile Collapsible Question Palette Sheet */}
      {mobilePaletteOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end">
          <div
            className="fixed inset-0 bg-[#242234]/35 backdrop-blur-[1px]"
            onClick={() => setMobilePaletteOpen(false)}
          />
          <div className="relative z-10 bg-white border-t border-[#E6E1F2] rounded-t-2xl p-5 space-y-4 shadow-xl safe-bottom max-h-[82vh] overflow-y-auto">
            {renderPaletteContent(() => setMobilePaletteOpen(false))}
          </div>
        </div>
      )}

      {/* Submit Confirmation Modal */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 bg-[#242234]/35 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white border border-[#E6E1F2] rounded-2xl max-w-md w-full p-6 shadow-lg">
            <h2 className="font-display text-lg font-bold text-[#242234]">Submit Test?</h2>
            <p className="text-sm text-[#777486] mt-2 leading-relaxed tabular-nums">
              You have answered <span className="font-semibold text-[#242234]">{answeredCount}</span> of{' '}
              <span className="font-semibold text-[#242234]">{questions.length}</span> questions
              {markedCount > 0 ? ` (${markedCount} marked for review)` : ''}. Once submitted, your score and solutions will be recorded.
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowSubmitModal(false)}
                className="px-4 py-2 rounded-xl border border-[#E6E1F2] text-sm font-medium text-[#777486] hover:bg-[#F8F7FC]"
              >
                Continue Test
              </button>
              <button
                type="button"
                onClick={handleFinalSubmit}
                className="px-4 py-2 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] text-white text-sm font-medium"
              >
                Confirm Submit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
