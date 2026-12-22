import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Download,
  FileCode2,
  FlaskConical,
  HelpCircle,
  Layers,
  Lightbulb,
  ListFilter,
  Loader2,
  MessageSquareText,
  RefreshCw,
  ShieldCheck,
  Sigma,
  Sparkles,
  Target,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import type { AiNotePracticeQuestion, AiTopicNotes, TopicItem } from '../../types';
import {
  buildNoteContextSummary,
  exportNotesToPdf,
  getCachedTopicNotesSync,
  loadSavedTopicNotes,
  saveTopicNotesToDb,
  streamTopicNotes,
} from '../../services/notesService';
import { AskAiTutorPanel } from './AskAiTutorPanel';

const MermaidDiagram = React.lazy(() =>
  import('./MermaidDiagram').then((m) => ({ default: m.MermaidDiagram }))
);

type NotesSectionTab =
  | 'theory'
  | 'formulas'
  | 'diagrams'
  | 'examples'
  | 'gate'
  | 'practice'
  | 'revision'
  | 'all';

interface AiNotesViewProps {
  paperCode: string;
  subjectId: string;
  subjectName: string;
  chapterId: string;
  chapterName: string;
  topic: TopicItem;
  onPracticeAttempted: () => void;
}

function gradePracticeQuestion(q: AiNotePracticeQuestion, userValue: string): boolean {
  const ans = userValue.trim();
  if (!ans) return false;
  if (q.format === 'MCQ') {
    return ans === q.correctAnswer.trim();
  }
  if (q.format === 'MSQ') {
    const norm = (s: string) =>
      s
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean)
        .sort()
        .join(',');
    return norm(ans) === norm(q.correctAnswer);
  }
  // NAT numeric comparison with modest rounding tolerance
  const parsedUser = Number(ans);
  const parsedKey = Number(q.correctAnswer.replace(/[^0-9.\-eE]/g, ''));
  if (!Number.isFinite(parsedUser) || !Number.isFinite(parsedKey)) {
    return ans.toLowerCase() === q.correctAnswer.trim().toLowerCase();
  }
  const tol = Math.max(0.02, Math.abs(parsedKey) * 0.015);
  return Math.abs(parsedUser - parsedKey) <= tol;
}

function formatCorrectAnswerLabel(q: AiNotePracticeQuestion): string {
  if (q.format === 'MCQ') {
    const idx = Number(q.correctAnswer.trim());
    if (Number.isInteger(idx) && q.options?.[idx]) {
      return `${String.fromCharCode(65 + idx)}) ${q.options[idx]}`;
    }
    return q.correctAnswer;
  }
  if (q.format === 'MSQ') {
    return q.correctAnswer
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((i) => Number.isInteger(i) && i >= 0)
      .map((i) => String.fromCharCode(65 + i))
      .join(', ');
  }
  return q.correctAnswer;
}

const PracticeQuestionCard: React.FC<{
  q: AiNotePracticeQuestion;
  index: number;
  onAnswered: (isCorrect: boolean) => void;
}> = React.memo(({ q, index, onAnswered }) => {
  const [selectedMcq, setSelectedMcq] = useState('');
  const [selectedMsq, setSelectedMsq] = useState<number[]>([]);
  const [natInput, setNatInput] = useState('');
  const [checked, setChecked] = useState(false);
  const [showExplanation, setShowExplanation] = useState(false);

  const currentVal =
    q.format === 'MCQ'
      ? selectedMcq
      : q.format === 'MSQ'
        ? selectedMsq.slice().sort((a, b) => a - b).join(',')
        : natInput;

  const isCorrect = checked ? gradePracticeQuestion(q, currentVal) : false;

  const handleCheck = () => {
    if (!currentVal.trim()) return;
    const correct = gradePracticeQuestion(q, currentVal);
    if (!checked) onAnswered(correct);
    setChecked(true);
    setShowExplanation(true);
  };

  const toggleMsq = (idx: number) => {
    if (checked) return;
    setSelectedMsq((prev) =>
      prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx]
    );
  };

  const levelCls =
    q.level === 'Basic'
      ? 'bg-[#EAF6F0] text-[#1E8259]'
      : q.level === 'Intermediate'
        ? 'bg-[#FDF4E7] text-[#B86B14]'
        : 'bg-[#EDE7FA] text-[#6E4FBC]';

  return (
    <div className="p-5 rounded-2xl border border-[#E6E1F2] bg-white space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs font-semibold text-[#6E4FBC]">Q{index + 1}</span>
          <span className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${levelCls}`}>{q.level}</span>
          <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#F8F7FC] border border-[#E6E1F2] text-[#4C495C]">
            {q.format}
          </span>
        </div>
        <span className="text-[11px] text-[#858194]">Original practice question</span>
      </div>

      <p className="text-sm leading-relaxed text-[#242234] whitespace-pre-line">{q.question}</p>

      {q.format !== 'NAT' && q.options && q.options.length > 0 && (
        <div className="space-y-2">
          {q.options.map((opt, oIdx) => {
            const label = String.fromCharCode(65 + oIdx);
            const selected =
              q.format === 'MCQ' ? selectedMcq === String(oIdx) : selectedMsq.includes(oIdx);
            const keyIndices = q.correctAnswer
              .split(',')
              .map((s) => Number(s.trim()))
              .filter((n) => Number.isInteger(n));
            const isKeyOpt = keyIndices.includes(oIdx);

            let rowCls = 'border-[#E6E1F2] bg-[#FCFBFE] hover:border-[#9275D8] text-[#3F3C4F]';
            if (checked && isKeyOpt) {
              rowCls = 'border-[#8AD1B2] bg-[#EAF6F0] text-[#1D543D]';
            } else if (checked && selected && !isKeyOpt) {
              rowCls = 'border-[#EBAFAF] bg-[#FDECEC] text-[#8A2A2A]';
            } else if (selected) {
              rowCls = 'border-[#9275D8] bg-[#EDE7FA] text-[#242234]';
            }

            return (
              <button
                key={oIdx}
                type="button"
                disabled={checked}
                onClick={() => (q.format === 'MCQ' ? setSelectedMcq(String(oIdx)) : toggleMsq(oIdx))}
                className={`w-full text-left px-4 py-2.5 rounded-xl border text-xs sm:text-sm flex items-start gap-2.5 transition-colors ${rowCls}`}
              >
                <span className="font-mono font-semibold shrink-0">{label}.</span>
                <span className="leading-relaxed">{opt}</span>
              </button>
            );
          })}
          {q.format === 'MSQ' && !checked && (
            <p className="text-[11px] text-[#777486]">Select all options that apply (MSQ).</p>
          )}
        </div>
      )}

      {q.format === 'NAT' && (
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            value={natInput}
            disabled={checked}
            onChange={(e) => setNatInput(e.target.value)}
            placeholder="Enter numeric answer..."
            className="px-3.5 py-2 rounded-xl border border-[#E6E1F2] bg-[#FCFBFE] focus:bg-white focus:border-[#9275D8] focus:outline-none text-sm font-mono text-[#242234] w-56"
          />
          <span className="text-[11px] text-[#777486]">Numerical Answer Type (NAT)</span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        {!checked ? (
          <button
            type="button"
            disabled={!currentVal.trim()}
            onClick={handleCheck}
            className="px-4 py-1.5 rounded-lg bg-[#6E4FBC] hover:bg-[#5E3FA9] text-white text-xs font-medium disabled:opacity-45"
          >
            Check Answer
          </button>
        ) : (
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium ${
              isCorrect ? 'bg-[#EAF6F0] text-[#1E8259]' : 'bg-[#FDECEC] text-[#C03E3E]'
            }`}
          >
            {isCorrect ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
            {isCorrect ? 'Correct' : 'Review Explanation'}
          </span>
        )}
        <button
          type="button"
          onClick={() => setShowExplanation((s) => !s)}
          className="px-3 py-1.5 rounded-lg border border-[#E6E1F2] bg-[#F8F7FC] hover:bg-[#EDE7FA] text-xs font-medium text-[#4C495C]"
        >
          {showExplanation ? 'Hide Answer & Explanation' : 'Reveal Answer & Explanation'}
        </button>
      </div>

      {showExplanation && (
        <div className="p-4 rounded-xl bg-[#F8F7FC] border border-[#E6E1F2] space-y-1.5 text-xs text-[#3F3C4F] leading-relaxed">
          <div>
            <span className="font-semibold text-[#6E4FBC]">Correct Answer: </span>
            <span className="font-mono text-[#242234]">{formatCorrectAnswerLabel(q)}</span>
          </div>
          <p>{q.explanation}</p>
        </div>
      )}
    </div>
  );
});
PracticeQuestionCard.displayName = 'PracticeQuestionCard';

export const AiNotesView: React.FC<AiNotesViewProps> = ({
  paperCode,
  subjectId,
  subjectName,
  chapterId,
  chapterName,
  topic,
  onPracticeAttempted,
}) => {
  const firebaseUser = useAppStore((s) => s.firebaseUser);
  const bookmarks = useAppStore((s) => s.bookmarks);
  const toggleBookmark = useAppStore((s) => s.toggleBookmark);
  const pushToast = useAppStore((s) => s.pushToast);

  const initialInstant = getCachedTopicNotesSync(firebaseUser?.uid, topic.id);

  const [notes, setNotes] = useState<AiTopicNotes | null>(initialInstant?.notes ?? null);
  const [savedSource, setSavedSource] = useState<'memory' | 'firestore' | 'local' | 'fresh' | null>(
    initialInstant?.source ?? null
  );
  const [phase, setPhase] = useState<'checking' | 'generating' | 'ready' | 'error'>(
    initialInstant ? 'ready' : 'checking'
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [progressStage, setProgressStage] = useState<string>('Preparing official GATE syllabus context...');
  const [progressPercent, setProgressPercent] = useState<number>(8);
  const [completedSections, setCompletedSections] = useState<string[]>([]);
  const [partialSections, setPartialSections] = useState<Record<string, unknown>>({});
  const [streamChars, setStreamChars] = useState<number>(0);
  const [activeTab, setActiveTab] = useState<NotesSectionTab>('theory');
  const [mobileTocOpen, setMobileTocOpen] = useState(false);
  const [showQualityDetails, setShowQualityDetails] = useState(false);
  const [confirmRegen, setConfirmRegen] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const streamAbortRef = useRef<AbortController | null>(null);

  // Keep latest context in a ref so parent re-renders NEVER abort an in-flight stream or duplicate AI calls
  const contextRef = useRef({
    firebaseUser,
    paperCode,
    subjectId,
    subjectName,
    chapterId,
    chapterName,
    topic,
  });
  contextRef.current = {
    firebaseUser,
    paperCode,
    subjectId,
    subjectName,
    chapterId,
    chapterName,
    topic,
  };

  const noteBookmarkId = `note_${topic.id}`;
  const isNoteBookmarked = bookmarks.some(
    (b) => b.itemType === 'note' && b.itemId === noteBookmarkId
  );

  const runGenerate = useCallback(async (forceRegenerate = false) => {
    const ctx = contextRef.current;
    if (!ctx.firebaseUser) {
      setPhase('error');
      setErrorMsg('Please sign in to generate comprehensive AI textbook notes.');
      return;
    }

    streamAbortRef.current?.abort();
    const controller = new AbortController();
    streamAbortRef.current = controller;

    setErrorMsg(null);
    setPhase('generating');
    setConfirmRegen(false);
    setProgressStage('Connecting to notes generator...');
    setProgressPercent(8);
    setCompletedSections([]);
    setPartialSections({});
    setStreamChars(0);

    const uid = ctx.firebaseUser.uid;
    await streamTopicNotes(
      {
        paperCode: ctx.paperCode,
        subjectId: ctx.subjectId,
        subjectName: ctx.subjectName,
        chapterId: ctx.chapterId,
        chapterName: ctx.chapterName,
        topicId: ctx.topic.id,
        topicName: ctx.topic.name,
        subtopicName: ctx.topic.subtopicName,
        subtopics: ctx.topic.subtopics,
        prerequisites: ctx.topic.prerequisites,
        difficulty: ctx.topic.difficulty,
        weightage: ctx.topic.weightage,
        forceRegenerate,
      },
      {
        onProgress: (p) => {
          if (controller.signal.aborted) return;
          setPhase('generating');
          setProgressStage(p.progressStage);
          setProgressPercent(Math.max(8, Math.min(98, p.progressPercent)));
          setCompletedSections(p.completedSections);
          setStreamChars(p.charCount);
        },
        onSection: (sectionKey, _label, data) => {
          if (controller.signal.aborted) return;
          setPartialSections((prev) => ({ ...prev, [sectionKey]: data }));
        },
        onCompleted: (generated, cached) => {
          if (controller.signal.aborted) return;
          setNotes(generated);
          setSavedSource(cached ? 'local' : 'fresh');
          setPartialSections({});
          setAnsweredCount(0);
          setCorrectCount(0);
          setPhase('ready');
          void saveTopicNotesToDb(uid, generated).then((where) => {
            if (!controller.signal.aborted && where === 'firestore') {
              setSavedSource('firestore');
            }
          });
        },
        onError: (msg) => {
          if (controller.signal.aborted) return;
          setPhase('error');
          setErrorMsg(msg);
        },
      },
      controller.signal
    );
  }, []);

  const userUid = firebaseUser?.uid;
  const topicIdKey = topic.id;

  // Instant 3-tier load keyed STRICTLY on primitive IDs (never restarts on parent object ref changes)
  useEffect(() => {
    let cancelled = false;
    streamAbortRef.current?.abort();
    setActiveTab('theory');
    setMobileTocOpen(false);
    setShowQualityDetails(false);
    setConfirmRegen(false);
    setAnsweredCount(0);
    setCorrectCount(0);
    setPartialSections({});

    const instant = getCachedTopicNotesSync(userUid, topicIdKey);
    if (instant) {
      setNotes(instant.notes);
      setSavedSource(instant.source);
      setErrorMsg(null);
      setPhase('ready');
      return () => {
        cancelled = true;
        streamAbortRef.current?.abort();
      };
    }

    const hydrate = async () => {
      if (!userUid) {
        setPhase('error');
        setErrorMsg('Please sign in to access saved AI notes.');
        return;
      }

      setPhase('checking');
      setErrorMsg(null);
      setNotes(null);

      // 1) Fast local L1/L2/L3 (IndexedDB) + timeout-guarded Firestore L4 lookup
      const loaded = await loadSavedTopicNotes(userUid, topicIdKey);
      if (cancelled) return;

      if (loaded.notes) {
        setNotes(loaded.notes);
        setSavedSource(
          loaded.source === 'none' || loaded.source === 'indexeddb' ? 'local' : loaded.source
        );
        setPhase('ready');
        return;
      }

      // 2) Single round-trip stream (checks server cache & active jobs automatically, otherwise streams fresh notes)
      await runGenerate(false);
    };

    void hydrate();
    return () => {
      cancelled = true;
      streamAbortRef.current?.abort();
    };
  }, [userUid, paperCode, topicIdKey, subjectId, runGenerate]);

  const noteContextSummary = useMemo(
    () => (notes ? buildNoteContextSummary(notes) : ''),
    [notes]
  );

  const handleBookmarkNotes = useCallback(() => {
    if (!notes) return;
    void toggleBookmark({
      itemType: 'note',
      itemId: noteBookmarkId,
      subjectName,
      title: `${topic.name} (AI Textbook Notes)`,
      snippet: notes.introduction.overview.slice(0, 180),
    });
  }, [notes, toggleBookmark, noteBookmarkId, subjectName, topic.name]);

  const handleDownloadPdf = useCallback(async () => {
    if (!notes || downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      await exportNotesToPdf(notes);
      pushToast('success', 'Downloaded notes as PDF.');
    } catch {
      pushToast('error', 'Could not export PDF. Please try again.');
    } finally {
      setDownloadingPdf(false);
    }
  }, [notes, downloadingPdf, pushToast]);

  const handleScrollToAskAi = useCallback(() => {
    document.getElementById('sec-ask-ai')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  if (phase === 'checking') {
    return (
      <div className="bg-white border border-[#E6E1F2] rounded-2xl p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-3">
          <Loader2 className="w-5 h-5 text-[#6E4FBC] animate-spin shrink-0" />
          <p className="text-sm font-medium text-[#242234]">Loading saved notes for {topic.name}...</p>
        </div>
        <div className="space-y-2.5 animate-pulse">
          <div className="h-4 bg-[#F0EBFA] rounded-lg w-3/4" />
          <div className="h-4 bg-[#F8F7FC] rounded-lg w-full" />
          <div className="h-4 bg-[#F8F7FC] rounded-lg w-5/6" />
        </div>
      </div>
    );
  }

  if (phase === 'generating') {
    const liveIntro = partialSections.introduction as AiTopicNotes['introduction'] | undefined;
    const livePrereq = partialSections.prerequisites as AiTopicNotes['prerequisites'] | undefined;
    const liveDetail = partialSections.detailedConcept as AiTopicNotes['detailedConcept'] | undefined;
    const liveTypes = partialSections.typesAndClassifications as AiTopicNotes['typesAndClassifications'] | undefined;
    const liveFormulas = partialSections.formulasAndDerivations as AiTopicNotes['formulasAndDerivations'] | undefined;
    const liveDiagrams = partialSections.diagrams as AiTopicNotes['diagrams'] | undefined;
    const liveExamples = partialSections.solvedExamples as AiTopicNotes['solvedExamples'] | undefined;
    const liveProps = partialSections.propertiesAndObservations as AiTopicNotes['propertiesAndObservations'] | undefined;
    const liveGate = partialSections.gatePerspective as AiTopicNotes['gatePerspective'] | undefined;
    const livePractice = partialSections.practiceQuestions as AiTopicNotes['practiceQuestions'] | undefined;
    const liveRevision = partialSections.quickRevision as AiTopicNotes['quickRevision'] | undefined;
    const liveSummary = typeof partialSections.topicSummary === 'string' ? partialSections.topicSummary : '';
    const hasLiveContent = Boolean(
      liveIntro ||
        livePrereq ||
        liveDetail ||
        liveTypes ||
        liveFormulas ||
        liveDiagrams ||
        liveExamples ||
        liveProps ||
        liveGate ||
        livePractice ||
        liveRevision ||
        liveSummary
    );

    return (
      <div className="space-y-5">
        <div className="bg-white border border-[#E6E1F2] rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start gap-4">
            <div className="w-11 h-11 rounded-2xl bg-[#EDE7FA] text-[#6E4FBC] flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5 animate-pulse" />
            </div>
            <div className="space-y-2 flex-1 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-base sm:text-lg font-semibold text-[#242234]">
                  Generating notes for {topic.name}
                </h2>
                <span className="font-mono text-xs font-semibold text-[#6E4FBC] tabular-nums">
                  {progressPercent}%
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#4C495C] leading-relaxed">
                {progressStage}
              </p>
              <div className="h-2 bg-[#EDE7FA] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#6E4FBC] rounded-full transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

              {completedSections.length > 0 && (
                <div className="pt-1.5 space-y-1.5">
                  <div className="text-[11px] font-medium text-[#777486]">
                    Streaming sections ({completedSections.length}/12)
                    {streamChars > 0 ? ` · ${(streamChars / 1000).toFixed(1)}k chars received` : ''}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {completedSections.slice(-8).map((sec) => (
                      <span
                        key={sec}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#EAF6F0] border border-[#C6E8D8] text-[11px] text-[#1E8259]"
                      >
                        <CheckCircle2 className="w-3 h-3 shrink-0" />
                        {sec}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <p className="text-[11px] text-[#858194] leading-relaxed">
                Start reading below as each section arrives. Once completed, this chapter is cached permanently for instant reopening.
              </p>
            </div>
          </div>
        </div>

        {/* Live Progressive Reader — renders all 12 textbook sections immediately as each streams in */}
        {hasLiveContent && (
          <div className="space-y-4">
            {liveIntro?.overview && (
              <section className="bg-white border border-[#E6E1F2] rounded-2xl p-5 sm:p-6 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-bold text-[#242234]">1. Introduction</h3>
                  <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-[#EAF6F0] text-[#1E8259]">Live</span>
                </div>
                <p className="text-sm text-[#3F3C4F] leading-relaxed">{liveIntro.overview}</p>
                {liveIntro.whatIsIt && (
                  <p className="text-xs sm:text-sm text-[#4C495C] leading-relaxed">
                    <span className="font-semibold text-[#6E4FBC]">What is it: </span>
                    {liveIntro.whatIsIt}
                  </p>
                )}
                {liveIntro.whyStudyIt && (
                  <p className="text-xs sm:text-sm text-[#4C495C] leading-relaxed">
                    <span className="font-semibold text-[#6E4FBC]">Why study it: </span>
                    {liveIntro.whyStudyIt}
                  </p>
                )}
                {liveIntro.whereUsed && (
                  <p className="text-xs sm:text-sm text-[#4C495C] leading-relaxed">
                    <span className="font-semibold text-[#6E4FBC]">Where used: </span>
                    {liveIntro.whereUsed}
                  </p>
                )}
                {liveIntro.problemSolved && (
                  <p className="text-xs sm:text-sm text-[#4C495C] leading-relaxed">
                    <span className="font-semibold text-[#6E4FBC]">Problem solved: </span>
                    {liveIntro.problemSolved}
                  </p>
                )}
                {liveIntro.gateImportance && (
                  <p className="text-xs sm:text-sm text-[#4C495C] leading-relaxed">
                    <span className="font-semibold text-[#6E4FBC]">GATE importance: </span>
                    {liveIntro.gateImportance}
                  </p>
                )}
              </section>
            )}

            {livePrereq?.summary && (
              <section className="bg-white border border-[#E6E1F2] rounded-2xl p-5 sm:p-6 space-y-2.5">
                <h3 className="font-display text-base font-bold text-[#242234]">2. Prerequisites & Terminology</h3>
                <p className="text-xs sm:text-sm text-[#3F3C4F] leading-relaxed">{livePrereq.summary}</p>
                {Array.isArray(livePrereq.concepts) && livePrereq.concepts.length > 0 && (
                  <div className="grid sm:grid-cols-2 gap-2 pt-1">
                    {livePrereq.concepts.slice(0, 6).map((c, idx) => (
                      <div key={idx} className="p-2.5 rounded-xl bg-[#FAF8FE] border border-[#E6E1F2] text-xs">
                        <div className="font-semibold text-[#242234]">{c.title}</div>
                        <div className="text-[#4C495C] mt-0.5 leading-relaxed">{c.quickRecap}</div>
                      </div>
                    ))}
                  </div>
                )}
                {Array.isArray(livePrereq.terminology) && livePrereq.terminology.length > 0 && (
                  <ul className="space-y-1.5 text-xs text-[#4C495C] pt-1">
                    {livePrereq.terminology.slice(0, 8).map((t, idx) => (
                      <li key={idx}>
                        <span className="font-semibold text-[#242234]">{t.term}: </span>
                        {t.meaning}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            {liveDetail && ((Array.isArray(liveDetail.paragraphs) && liveDetail.paragraphs.length > 0) ||
              (Array.isArray(liveDetail.subtopicBreakdowns) && liveDetail.subtopicBreakdowns.length > 0)) && (
              <section className="bg-white border border-[#E6E1F2] rounded-2xl p-5 sm:p-6 space-y-3">
                <h3 className="font-display text-base font-bold text-[#242234]">3. Detailed Concept Explanation</h3>
                {Array.isArray(liveDetail.paragraphs) &&
                  liveDetail.paragraphs.map((p, idx) => (
                    <p key={idx} className="text-xs sm:text-sm text-[#3F3C4F] leading-relaxed">
                      {p}
                    </p>
                  ))}
                {Array.isArray(liveDetail.subtopicBreakdowns) && liveDetail.subtopicBreakdowns.length > 0 && (
                  <div className="space-y-3 pt-1">
                    {liveDetail.subtopicBreakdowns.map((sub, idx) => (
                      <div key={idx} className="p-3.5 rounded-xl bg-[#FAF8FE] border border-[#E6E1F2] space-y-1.5">
                        <div className="text-xs sm:text-sm font-semibold text-[#242234]">{sub.title}</div>
                        <p className="text-xs text-[#4C495C] leading-relaxed">{sub.explanation}</p>
                        {Array.isArray(sub.stepByStep) && sub.stepByStep.length > 0 && (
                          <ol className="list-decimal list-inside space-y-1 text-xs text-[#3F3C4F] pl-1">
                            {sub.stepByStep.map((st, si) => (
                              <li key={si}>{st}</li>
                            ))}
                          </ol>
                        )}
                        {sub.keyTakeaway && (
                          <p className="text-[11px] font-medium text-[#6E4FBC] pt-0.5">
                            Takeaway: {sub.keyTakeaway}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {liveTypes?.applicable && (
              <section className="bg-white border border-[#E6E1F2] rounded-2xl p-5 sm:p-6 space-y-3">
                <h3 className="font-display text-base font-bold text-[#242234]">4. Types & Classifications</h3>
                {liveTypes.summary && (
                  <p className="text-xs sm:text-sm text-[#3F3C4F] leading-relaxed">{liveTypes.summary}</p>
                )}
                {Array.isArray(liveTypes.categories) && liveTypes.categories.length > 0 && (
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    {liveTypes.categories.slice(0, 6).map((cat, idx) => (
                      <div key={idx} className="p-3 rounded-xl bg-[#FAF8FE] border border-[#E6E1F2] space-y-1">
                        <div className="text-xs font-semibold text-[#242234]">{cat.name}</div>
                        <p className="text-xs text-[#4C495C] leading-relaxed">{cat.description}</p>
                      </div>
                    ))}
                  </div>
                )}
                {liveTypes.comparisonTable?.headers?.length ? (
                  <div className="overflow-x-auto border border-[#E6E1F2] rounded-xl">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-[#F4F0FC] text-[#242234]">
                        <tr>
                          {liveTypes.comparisonTable.headers.map((h, hi) => (
                            <th key={hi} className="px-3 py-2 font-semibold whitespace-nowrap">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFEAF8]">
                        {(liveTypes.comparisonTable.rows || []).slice(0, 8).map((row, ri) => (
                          <tr key={ri}>
                            {row.map((cell, ci) => (
                              <td key={ci} className="px-3 py-2 text-[#4C495C]">{cell}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </section>
            )}

            {liveFormulas?.applicable && Array.isArray(liveFormulas.items) && liveFormulas.items.length > 0 && (
              <section className="bg-white border border-[#E6E1F2] rounded-2xl p-5 sm:p-6 space-y-2.5">
                <h3 className="font-display text-base font-bold text-[#242234]">5. Formulas & Derivations</h3>
                <div className="space-y-2.5">
                  {liveFormulas.items.map((f, idx) => (
                    <div key={idx} className="p-3.5 rounded-xl bg-[#FAF8FE] border border-[#E6E1F2] space-y-1.5">
                      <div className="text-xs font-semibold text-[#242234]">{f.name}</div>
                      <div className="font-mono text-xs text-[#6E4FBC] break-words">{f.formula}</div>
                      {f.variables && (
                        <p className="text-[11px] text-[#4C495C]">Variables: {f.variables}</p>
                      )}
                      {f.validityConditions && (
                        <p className="text-[11px] text-[#777486]">Valid when: {f.validityConditions}</p>
                      )}
                      {Array.isArray(f.derivationSteps) && f.derivationSteps.length > 0 && (
                        <ol className="list-decimal list-inside space-y-0.5 text-[11px] text-[#3F3C4F]">
                          {f.derivationSteps.slice(0, 5).map((step, si) => (
                            <li key={si}>{step}</li>
                          ))}
                        </ol>
                      )}
                      {f.shortcut && (
                        <p className="text-[11px] font-medium text-[#1E8259]">Shortcut: {f.shortcut}</p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {Array.isArray(liveDiagrams?.items) && liveDiagrams.items.length > 0 && (
              <section className="bg-white border border-[#E6E1F2] rounded-2xl p-5 sm:p-6 space-y-3">
                <h3 className="font-display text-base font-bold text-[#242234]">
                  6. Educational Diagrams ({liveDiagrams.items.length})
                </h3>
                <div className="space-y-3">
                  {liveDiagrams.items.map((d, idx) => (
                    <div key={idx} className="p-3.5 rounded-xl bg-[#FAF8FE] border border-[#E6E1F2] space-y-2">
                      <div>
                        <div className="text-xs font-semibold text-[#242234]">{d.title}</div>
                        {d.caption && <p className="text-[11px] text-[#777486] mt-0.5">{d.caption}</p>}
                      </div>
                      <pre className="text-[11px] font-mono text-[#3F3C4F] bg-white border border-[#E6E1F2] rounded-lg p-3 overflow-x-auto leading-relaxed">
                        {d.code}
                      </pre>
                      {Array.isArray(d.walkthroughSteps) && d.walkthroughSteps.length > 0 && (
                        <ul className="list-disc list-inside text-[11px] text-[#4C495C] space-y-0.5">
                          {d.walkthroughSteps.slice(0, 5).map((w, wi) => (
                            <li key={wi}>{w}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {Array.isArray(liveExamples?.items) && liveExamples.items.length > 0 && (
              <section className="bg-white border border-[#E6E1F2] rounded-2xl p-5 sm:p-6 space-y-3">
                <h3 className="font-display text-base font-bold text-[#242234]">
                  7. Solved Examples ({liveExamples.items.length})
                </h3>
                <div className="space-y-3">
                  {liveExamples.items.map((ex, idx) => (
                    <div key={idx} className="p-3.5 rounded-xl bg-[#FAF8FE] border border-[#E6E1F2] space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#EDE7FA] text-[#5B3CA6]">
                          {ex.level}
                        </span>
                        <span className="text-xs font-semibold text-[#242234]">{ex.title}</span>
                      </div>
                      <p className="text-xs text-[#3F3C4F] leading-relaxed">{ex.problem}</p>
                      {ex.formulaSelected && (
                        <p className="text-[11px] font-mono text-[#6E4FBC]">Formula: {ex.formulaSelected}</p>
                      )}
                      {Array.isArray(ex.steps) && ex.steps.length > 0 && (
                        <ol className="list-decimal list-inside space-y-0.5 text-xs text-[#4C495C]">
                          {ex.steps.map((st, si) => (
                            <li key={si}>{st}</li>
                          ))}
                        </ol>
                      )}
                      {ex.finalAnswer && (
                        <div className="text-xs font-semibold text-[#1E8259] bg-[#EAF6F0] border border-[#C6E8D8] rounded-lg px-3 py-1.5">
                          Final Answer: {ex.finalAnswer}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {liveProps &&
              ((Array.isArray(liveProps.rules) && liveProps.rules.length > 0) ||
                (Array.isArray(liveProps.properties) && liveProps.properties.length > 0) ||
                (Array.isArray(liveProps.frequentlyConfused) && liveProps.frequentlyConfused.length > 0)) && (
                <section className="bg-white border border-[#E6E1F2] rounded-2xl p-5 sm:p-6 space-y-2.5">
                  <h3 className="font-display text-base font-bold text-[#242234]">8. Properties & Observations</h3>
                  {Array.isArray(liveProps.rules) && liveProps.rules.length > 0 && (
                    <ul className="list-disc list-inside space-y-1 text-xs text-[#3F3C4F]">
                      {liveProps.rules.slice(0, 6).map((r, ri) => (
                        <li key={ri}>{r}</li>
                      ))}
                    </ul>
                  )}
                  {Array.isArray(liveProps.properties) && liveProps.properties.length > 0 && (
                    <ul className="list-disc list-inside space-y-1 text-xs text-[#4C495C]">
                      {liveProps.properties.slice(0, 6).map((p, pi) => (
                        <li key={pi}>{p}</li>
                      ))}
                    </ul>
                  )}
                  {Array.isArray(liveProps.frequentlyConfused) && liveProps.frequentlyConfused.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      {liveProps.frequentlyConfused.slice(0, 4).map((fc, fi) => (
                        <div key={fi} className="text-xs p-2.5 rounded-lg bg-[#FDF4E7] border border-[#F0D6B0] text-[#5C3B0C]">
                          <span className="font-semibold">{fc.pair}: </span>
                          {fc.difference}
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}

            {liveGate && (liveGate.howTested || (Array.isArray(liveGate.focusAreas) && liveGate.focusAreas.length > 0)) && (
              <section className="bg-white border border-[#E6E1F2] rounded-2xl p-5 sm:p-6 space-y-2.5">
                <h3 className="font-display text-base font-bold text-[#242234]">9. GATE Examination Perspective</h3>
                {liveGate.howTested && (
                  <p className="text-xs sm:text-sm text-[#3F3C4F] leading-relaxed">{liveGate.howTested}</p>
                )}
                {Array.isArray(liveGate.focusAreas) && liveGate.focusAreas.length > 0 && (
                  <ul className="list-disc list-inside space-y-1 text-xs text-[#4C495C]">
                    {liveGate.focusAreas.slice(0, 6).map((fa, i) => (
                      <li key={i}>{fa}</li>
                    ))}
                  </ul>
                )}
                {Array.isArray(liveGate.typicalMistakes) && liveGate.typicalMistakes.length > 0 && (
                  <div className="pt-1 space-y-1">
                    <div className="text-[11px] font-semibold text-[#C03E3E]">Typical Mistakes to Avoid</div>
                    <ul className="list-disc list-inside space-y-0.5 text-xs text-[#4C495C]">
                      {liveGate.typicalMistakes.slice(0, 4).map((m, i) => (
                        <li key={i}>{m}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            )}

            {Array.isArray(livePractice?.items) && livePractice.items.length > 0 && (
              <section className="bg-white border border-[#E6E1F2] rounded-2xl p-5 sm:p-6 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-bold text-[#242234]">
                    10. Practice Questions ({livePractice.items.length} ready)
                  </h3>
                  <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-[#EDE7FA] text-[#5B3CA6]">
                    Interactive quiz unlocks on finish
                  </span>
                </div>
                <div className="space-y-2">
                  {livePractice.items.slice(0, 3).map((q, qi) => (
                    <div key={qi} className="p-3 rounded-xl bg-[#FAF8FE] border border-[#E6E1F2] space-y-1">
                      <div className="text-[10px] font-semibold text-[#6E4FBC]">
                        Q{qi + 1} · {q.level} · {q.format}
                      </div>
                      <p className="text-xs text-[#3F3C4F] leading-relaxed">{q.question}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {liveRevision &&
              ((Array.isArray(liveRevision.definitions) && liveRevision.definitions.length > 0) ||
                (Array.isArray(liveRevision.formulas) && liveRevision.formulas.length > 0) ||
                (Array.isArray(liveRevision.revisionPoints) && liveRevision.revisionPoints.length > 0)) && (
                <section className="bg-white border border-[#E6E1F2] rounded-2xl p-5 sm:p-6 space-y-2">
                  <h3 className="font-display text-base font-bold text-[#242234]">11. Quick Revision Notes</h3>
                  {Array.isArray(liveRevision.revisionPoints) && liveRevision.revisionPoints.length > 0 && (
                    <ul className="list-disc list-inside space-y-1 text-xs text-[#3F3C4F]">
                      {liveRevision.revisionPoints.slice(0, 8).map((pt, i) => (
                        <li key={i}>{pt}</li>
                      ))}
                    </ul>
                  )}
                  {Array.isArray(liveRevision.formulas) && liveRevision.formulas.length > 0 && (
                    <div className="pt-1 space-y-1">
                      {liveRevision.formulas.slice(0, 6).map((fm, i) => (
                        <div key={i} className="font-mono text-[11px] text-[#6E4FBC] bg-[#FAF8FE] px-2.5 py-1.5 rounded-lg border border-[#E6E1F2]">
                          {fm}
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}

            {liveSummary && (
              <section className="bg-[#FAF8FE] border border-[#D8CCF2] rounded-2xl p-5 space-y-2">
                <h3 className="font-display text-sm font-bold text-[#242234]">12. Topic Summary</h3>
                <p className="text-xs sm:text-sm text-[#3F3C4F] leading-relaxed">{liveSummary}</p>
              </section>
            )}
          </div>
        )}
      </div>
    );
  }

  if (phase === 'error' || !notes) {
    return (
      <div className="bg-white border border-[#F0C8C8] rounded-2xl p-6 sm:p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-[#FDECEC] text-[#C03E3E] flex items-center justify-center mx-auto">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <div className="space-y-1.5 max-w-lg mx-auto">
          <h2 className="font-display text-lg font-semibold text-[#242234]">
            Could not generate notes for {topic.name}
          </h2>
          <p className="text-sm text-[#777486] leading-relaxed">
            {errorMsg || 'The AI notes service did not return a complete chapter. Please try again.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void runGenerate(true)}
          className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-xl bg-[#6E4FBC] hover:bg-[#5E3FA9] text-white text-sm font-medium transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          Retry Generation
        </button>
      </div>
    );
  }

  const tabs: { id: NotesSectionTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'theory', label: 'Complete Theory', icon: BookOpen },
    { id: 'formulas', label: 'Important Formulas', icon: Sigma },
    { id: 'diagrams', label: 'Diagrams', icon: Layers },
    { id: 'examples', label: 'Solved Examples', icon: FlaskConical },
    { id: 'gate', label: 'GATE Preparation', icon: Target },
    { id: 'practice', label: `Practice (${notes.practiceQuestions.items.length})`, icon: ClipboardList },
    { id: 'revision', label: 'Quick Revision', icon: Lightbulb },
    { id: 'all', label: 'All Sections', icon: FileCode2 },
  ];

  const show = (tab: Exclude<NotesSectionTab, 'all'>) => activeTab === 'all' || activeTab === tab;

  const groupedPractice: Array<{
    level: 'Basic' | 'Intermediate' | 'GATE Level';
    items: Array<{ q: AiNotePracticeQuestion; globalIdx: number }>;
  }> = (['Basic', 'Intermediate', 'GATE Level'] as const).map((level) => ({
    level,
    items: notes.practiceQuestions.items
      .map((q, globalIdx) => ({ q, globalIdx }))
      .filter(({ q }) => q.level === level),
  }));

  return (
    <div className="space-y-6">
      {/* Textbook Toolbar: Actions, PDF Export, Quality Check, Regenerate */}
      <div className="bg-white border border-[#E6E1F2] rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#EDE7FA] text-[#5B3CA6] font-medium">
              <Sparkles className="w-3.5 h-3.5" />
              Textbook Notes
            </span>
            <button
              type="button"
              onClick={() => setShowQualityDetails((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-medium transition-colors ${
                notes.qualityReport.passed
                  ? 'bg-[#EAF6F0] border-[#C6E8D8] text-[#1E8259]'
                  : 'bg-[#FDF4E7] border-[#F0D6B0] text-[#B86B14]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Quality Check: {notes.qualityReport.score}%
              {showQualityDetails ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
            <span className="text-[#858194]">
              {savedSource === 'firestore'
                ? 'Saved to account'
                : savedSource === 'memory' || savedSource === 'local'
                  ? 'Loaded instantly'
                  : 'Saved just now'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleBookmarkNotes}
              className={`inline-flex items-center gap-1.5 px-3 min-h-[40px] sm:min-h-0 sm:py-1.5 rounded-xl border text-xs font-medium transition-colors ${
                isNoteBookmarked
                  ? 'border-[#9275D8] bg-[#EDE7FA] text-[#242234]'
                  : 'border-[#E6E1F2] bg-white hover:bg-[#F8F7FC] text-[#4C495C]'
              }`}
            >
              {isNoteBookmarked ? (
                <BookmarkCheck className="w-3.5 h-3.5 text-[#6E4FBC]" />
              ) : (
                <Bookmark className="w-3.5 h-3.5" />
              )}
              {isNoteBookmarked ? 'Notes Saved' : 'Bookmark'}
            </button>

            <button
              type="button"
              disabled={downloadingPdf}
              onClick={() => void handleDownloadPdf()}
              className="inline-flex items-center gap-1.5 px-3 min-h-[40px] sm:min-h-0 sm:py-1.5 rounded-xl border border-[#E6E1F2] bg-white hover:bg-[#F8F7FC] text-xs font-medium text-[#242234] transition-colors disabled:opacity-60"
            >
              {downloadingPdf ? (
                <Loader2 className="w-3.5 h-3.5 text-[#6E4FBC] animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5 text-[#6E4FBC]" />
              )}
              {downloadingPdf ? 'Exporting...' : 'Download PDF'}
            </button>

            <button
              type="button"
              onClick={handleScrollToAskAi}
              className="inline-flex items-center gap-1.5 px-3 min-h-[40px] sm:min-h-0 sm:py-1.5 rounded-xl bg-[#F0EBFA] hover:bg-[#EDE7FA] text-xs font-medium text-[#5B3CA6] transition-colors"
            >
              <MessageSquareText className="w-3.5 h-3.5" />
              Ask AI
            </button>

            {!confirmRegen ? (
              <button
                type="button"
                onClick={() => setConfirmRegen(true)}
                className="inline-flex items-center gap-1.5 px-3 min-h-[40px] sm:min-h-0 sm:py-1.5 rounded-xl border border-[#E6E1F2] bg-white hover:bg-[#F8F7FC] text-xs font-medium text-[#777486] hover:text-[#242234] transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Regenerate
              </button>
            ) : (
              <div className="inline-flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-[#777486]">Replace saved notes?</span>
                <button
                  type="button"
                  onClick={() => void runGenerate(true)}
                  className="px-3 min-h-[36px] sm:min-h-0 sm:py-1 rounded-lg bg-[#6E4FBC] text-white font-medium hover:bg-[#5E3FA9]"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmRegen(false)}
                  className="px-3 min-h-[36px] sm:min-h-0 sm:py-1 rounded-lg border border-[#E6E1F2] bg-white text-[#4C495C]"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Collapsible Quality Control Report */}
        {showQualityDetails && (
          <div className="p-4 rounded-xl bg-[#F8F7FC] border border-[#E6E1F2] space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {notes.qualityReport.checks.map((c) => (
                <div key={c.name} className="flex items-start gap-2 text-xs p-2.5 rounded-lg bg-white border border-[#EFEBF7]">
                  {c.passed ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#1E8259] shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5 text-[#B86B14] shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-medium text-[#242234]">{c.name}</div>
                    <div className="text-[11px] text-[#777486]">{c.detail}</div>
                  </div>
                </div>
              ))}
            </div>
            {notes.qualityReport.warnings.length > 0 && (
              <ul className="text-[11px] text-[#B86B14] space-y-0.5 pt-1">
                {notes.qualityReport.warnings.map((w, i) => (
                  <li key={i}>• {w}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Mobile Collapsible Table of Contents / Section Picker */}
        <div className="md:hidden pt-3 border-t border-[#F0EDF8]">
          <button
            type="button"
            onClick={() => setMobileTocOpen((v) => !v)}
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F8F7FC] border border-[#E6E1F2] flex items-center justify-between gap-2 text-xs font-semibold text-[#242234]"
            aria-expanded={mobileTocOpen}
          >
            <span className="inline-flex items-center gap-2 min-w-0 truncate">
              <ListFilter className="w-4 h-4 text-[#6E4FBC] shrink-0" />
              <span className="truncate">
                Section: {tabs.find((t) => t.id === activeTab)?.label}
              </span>
            </span>
            {mobileTocOpen ? <ChevronUp className="w-4 h-4 shrink-0" /> : <ChevronDown className="w-4 h-4 shrink-0" />}
          </button>
          {mobileTocOpen && (
            <nav aria-label="Notes sections" className="grid grid-cols-1 gap-1.5 mt-2">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      setMobileTocOpen(false);
                    }}
                    className={`w-full min-h-[44px] flex items-center gap-2.5 px-3.5 rounded-xl text-xs font-medium text-left transition-colors ${
                      active
                        ? 'bg-[#6E4FBC] text-white'
                        : 'bg-white border border-[#EFEBF7] text-[#4C495C]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {tab.label}
                  </button>
                );
              })}
            </nav>
          )}
        </div>

        {/* Desktop & Tablet Section Navigation Tabs */}
        <nav
          aria-label="Notes sections"
          className="hidden md:flex flex-wrap gap-1.5 pt-3 border-t border-[#F0EDF8]"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#6E4FBC] text-white'
                    : 'bg-[#F8F7FC] border border-[#EFEBF7] text-[#4C495C] hover:border-[#9275D8] hover:text-[#242234]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* SECTION: COMPLETE THEORY (1. Intro, 2. Prerequisites, 3. Concept Explanation, 4. Types, 8. Properties, 12. Summary) */}
      {show('theory') && (
        <div className="space-y-6">
          {/* 1. Introduction */}
          <article className="bg-white border border-[#E6E1F2] rounded-2xl p-6 sm:p-8 space-y-5">
            <header className="space-y-1 border-b border-[#F0EDF8] pb-4">
              <div className="text-xs font-medium text-[#6E4FBC] uppercase tracking-wider">Section 1</div>
              <h2 className="font-display text-xl font-bold text-[#242234]">Introduction</h2>
            </header>
            <p className="text-[15px] leading-relaxed text-[#3F3C4F]">{notes.introduction.overview}</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {[
                ['What is this concept?', notes.introduction.whatIsIt],
                ['Why do we study it?', notes.introduction.whyStudyIt],
                ['Where is it used?', notes.introduction.whereUsed],
                ['What problem does it solve?', notes.introduction.problemSolved],
              ].map(([label, text]) => (
                <div key={label} className="p-4 rounded-xl bg-[#F8F7FC] border border-[#EFEBF7] space-y-1">
                  <div className="text-xs font-semibold text-[#6E4FBC]">{label}</div>
                  <p className="text-sm leading-relaxed text-[#3F3C4F]">{text}</p>
                </div>
              ))}
            </div>
            <div className="p-4 rounded-xl bg-[#F4F0FC] border border-[#D8CCF2] space-y-1">
              <div className="text-xs font-semibold text-[#5B3CA6]">Importance in GATE CSE</div>
              <p className="text-sm leading-relaxed text-[#242234]">{notes.introduction.gateImportance}</p>
            </div>
          </article>

          {/* 2. Prerequisites */}
          <article className="bg-white border border-[#E6E1F2] rounded-2xl p-6 sm:p-8 space-y-5">
            <header className="space-y-1 border-b border-[#F0EDF8] pb-4">
              <div className="text-xs font-medium text-[#6E4FBC] uppercase tracking-wider">Section 2</div>
              <h2 className="font-display text-xl font-bold text-[#242234]">Prerequisites & Key Terminology</h2>
            </header>
            <p className="text-[15px] leading-relaxed text-[#3F3C4F]">{notes.prerequisites.summary}</p>
            {notes.prerequisites.concepts.length > 0 && (
              <div className="space-y-2.5">
                <h3 className="font-display text-sm font-semibold text-[#242234]">Foundational Concepts to Recall</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {notes.prerequisites.concepts.map((c, idx) => (
                    <div key={idx} className="p-4 rounded-xl border border-[#E6E1F2] bg-[#FCFBFE] space-y-1">
                      <div className="text-xs font-semibold text-[#242234]">{c.title}</div>
                      <p className="text-xs leading-relaxed text-[#4C495C]">{c.quickRecap}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {notes.prerequisites.terminology.length > 0 && (
              <div className="overflow-x-auto border border-[#E6E1F2] rounded-xl">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#F8F7FC] text-[#4C495C] text-xs">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold border-b border-[#E6E1F2] w-1/3">Term</th>
                      <th className="px-4 py-2.5 font-semibold border-b border-[#E6E1F2]">Meaning</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0EDF8]">
                    {notes.prerequisites.terminology.map((t, i) => (
                      <tr key={i} className="bg-white">
                        <td className="px-4 py-2.5 font-medium text-[#242234] align-top">{t.term}</td>
                        <td className="px-4 py-2.5 text-[#3F3C4F] leading-relaxed">{t.meaning}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </article>

          {/* 3. Detailed Concept Explanation */}
          <article className="bg-white border border-[#E6E1F2] rounded-2xl p-6 sm:p-8 space-y-6">
            <header className="space-y-1 border-b border-[#F0EDF8] pb-4">
              <div className="text-xs font-medium text-[#6E4FBC] uppercase tracking-wider">Section 3</div>
              <h2 className="font-display text-xl font-bold text-[#242234]">Detailed Concept Explanation</h2>
            </header>

            <div className="space-y-4">
              {notes.detailedConcept.paragraphs.map((para, i) => (
                <p key={i} className="text-[15px] leading-relaxed text-[#3F3C4F]">
                  {para}
                </p>
              ))}
            </div>

            <div className="space-y-4">
              {notes.detailedConcept.subtopicBreakdowns.map((sub, i) => (
                <div key={i} className="p-5 rounded-2xl bg-[#FCFBFE] border border-[#E6E1F2] space-y-3">
                  <h3 className="font-display text-base font-semibold text-[#242234]">
                    {i + 1}. {sub.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[#3F3C4F]">{sub.explanation}</p>
                  {sub.stepByStep.length > 0 && (
                    <ol className="space-y-2 pt-1 text-sm text-[#3F3C4F]">
                      {sub.stepByStep.map((step, si) => (
                        <li key={si} className="flex gap-2.5 leading-relaxed">
                          <span className="font-mono text-xs font-semibold text-[#6E4FBC] mt-0.5 shrink-0">
                            {si + 1}.
                          </span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                  {sub.keyTakeaway && (
                    <div className="p-3 rounded-xl bg-[#F4F0FC] border border-[#E0D6F5] text-xs text-[#242234] leading-relaxed">
                      <span className="font-semibold text-[#6E4FBC]">Key takeaway: </span>
                      {sub.keyTakeaway}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </article>

          {/* 4. Types and Classifications */}
          {notes.typesAndClassifications.applicable && (
            <article className="bg-white border border-[#E6E1F2] rounded-2xl p-6 sm:p-8 space-y-5">
              <header className="space-y-1 border-b border-[#F0EDF8] pb-4">
                <div className="text-xs font-medium text-[#6E4FBC] uppercase tracking-wider">Section 4</div>
                <h2 className="font-display text-xl font-bold text-[#242234]">Types and Classifications</h2>
              </header>
              <p className="text-[15px] leading-relaxed text-[#3F3C4F]">{notes.typesAndClassifications.summary}</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {notes.typesAndClassifications.categories.map((cat, i) => (
                  <div key={i} className="p-5 rounded-2xl bg-[#F8F7FC] border border-[#E6E1F2] space-y-2.5">
                    <h3 className="font-display text-sm font-semibold text-[#242234]">{cat.name}</h3>
                    <p className="text-xs leading-relaxed text-[#4C495C]">{cat.description}</p>
                    {cat.properties.length > 0 && (
                      <ul className="space-y-1 text-xs text-[#3F3C4F]">
                        {cat.properties.map((p, pi) => (
                          <li key={pi} className="flex gap-2">
                            <span className="text-[#9275D8] shrink-0">•</span>
                            <span>{p}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    {cat.applications.length > 0 && (
                      <div className="text-[11px] text-[#6E4FBC] pt-1">
                        Used in: {cat.applications.join(', ')}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              {notes.typesAndClassifications.comparisonTable && (
                <div className="space-y-2">
                  <h3 className="font-display text-sm font-semibold text-[#242234]">
                    {notes.typesAndClassifications.comparisonTable.title}
                  </h3>
                  <div className="overflow-x-auto border border-[#E6E1F2] rounded-xl">
                    <table className="w-full text-xs sm:text-sm text-left">
                      <thead className="bg-[#F8F7FC] text-[#4C495C]">
                        <tr>
                          {notes.typesAndClassifications.comparisonTable.headers.map((h) => (
                            <th key={h} className="px-4 py-2.5 font-semibold border-b border-[#E6E1F2] whitespace-nowrap">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0EDF8]">
                        {notes.typesAndClassifications.comparisonTable.rows.map((row, ri) => (
                          <tr key={ri} className="bg-white">
                            {row.map((cell, ci) => (
                              <td
                                key={ci}
                                className={`px-4 py-2.5 ${ci === 0 ? 'font-medium text-[#242234]' : 'text-[#3F3C4F]'}`}
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </article>
          )}

          {/* 8. Important Properties and Observations */}
          <article className="bg-white border border-[#E6E1F2] rounded-2xl p-6 sm:p-8 space-y-5">
            <header className="space-y-1 border-b border-[#F0EDF8] pb-4">
              <div className="text-xs font-medium text-[#6E4FBC] uppercase tracking-wider">Section 8</div>
              <h2 className="font-display text-xl font-bold text-[#242234]">Important Properties & Observations</h2>
            </header>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                ['Rules & Invariants', notes.propertiesAndObservations.rules, 'bg-[#F8F7FC] border-[#E6E1F2]'],
                ['Key Properties', notes.propertiesAndObservations.properties, 'bg-[#F8F7FC] border-[#E6E1F2]'],
                ['Special Cases', notes.propertiesAndObservations.specialCases, 'bg-[#FDF4E7] border-[#F0D6B0]'],
                ['Exceptions to Watch', notes.propertiesAndObservations.exceptions, 'bg-[#FDECEC] border-[#F2CACA]'],
              ].map(([title, items, cls]) =>
                (items as string[]).length > 0 ? (
                  <div key={title as string} className={`p-4 rounded-xl border ${cls as string} space-y-2`}>
                    <h3 className="text-xs font-semibold text-[#242234]">{title as string}</h3>
                    <ul className="space-y-1.5 text-xs text-[#3F3C4F] leading-relaxed">
                      {(items as string[]).map((it, idx) => (
                        <li key={idx} className="flex gap-2">
                          <span className="text-[#9275D8] shrink-0">•</span>
                          <span>{it}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null
              )}
            </div>
            {notes.propertiesAndObservations.frequentlyConfused.length > 0 && (
              <div className="space-y-2.5">
                <h3 className="font-display text-sm font-semibold text-[#242234] flex items-center gap-1.5">
                  <HelpCircle className="w-4 h-4 text-[#6E4FBC]" /> Frequently Confused Concepts
                </h3>
                <div className="space-y-2">
                  {notes.propertiesAndObservations.frequentlyConfused.map((fc, i) => (
                    <div key={i} className="p-4 rounded-xl bg-[#FCFBFE] border border-[#E6E1F2] text-sm">
                      <div className="font-semibold text-[#6E4FBC] text-xs">{fc.pair}</div>
                      <p className="text-xs sm:text-sm text-[#3F3C4F] mt-1 leading-relaxed">{fc.difference}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </article>

          {/* 12. Topic Summary */}
          {activeTab === 'theory' && (
            <article className="bg-[#F4F0FC] border border-[#D8CCF2] rounded-2xl p-6 space-y-2">
              <div className="text-xs font-semibold text-[#6E4FBC] uppercase tracking-wider">Topic Summary</div>
              <p className="text-sm leading-relaxed text-[#242234]">{notes.topicSummary}</p>
              <button
                type="button"
                onClick={() => setActiveTab('formulas')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6E4FBC] hover:text-[#4E3198] pt-2"
              >
                Continue to Important Formulas <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </article>
          )}
        </div>
      )}

      {/* SECTION 5: IMPORTANT FORMULAS & DERIVATIONS */}
      {show('formulas') && (
        <article className="bg-white border border-[#E6E1F2] rounded-2xl p-6 sm:p-8 space-y-5">
          <header className="space-y-1 border-b border-[#F0EDF8] pb-4">
            <div className="text-xs font-medium text-[#6E4FBC] uppercase tracking-wider">Section 5</div>
            <h2 className="font-display text-xl font-bold text-[#242234]">Formulas and Derivations</h2>
          </header>
          <p className="text-sm leading-relaxed text-[#4C495C]">{notes.formulasAndDerivations.summary}</p>
          {notes.formulasAndDerivations.items.length === 0 ? (
            <div className="p-5 rounded-xl bg-[#F8F7FC] border border-[#E6E1F2] text-sm text-[#4C495C]">
              This topic is primarily conceptual/procedural rather than equation-based. Focus on rules, algorithms, and diagrams.
            </div>
          ) : (
            <div className="space-y-4">
              {notes.formulasAndDerivations.items.map((f, idx) => {
                const fmId = `${topic.id}_ai_fm_${idx}`;
                const fSaved = bookmarks.some((b) => b.itemType === 'formula' && b.itemId === fmId);
                return (
                  <div key={idx} className="p-5 rounded-2xl bg-[#FCFBFE] border border-[#E6E1F2] space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-display text-sm font-semibold text-[#6E4FBC]">{f.name}</h3>
                      <button
                        type="button"
                        aria-label="Bookmark formula"
                        onClick={() =>
                          void toggleBookmark({
                            itemType: 'formula',
                            itemId: fmId,
                            subjectName,
                            title: `${topic.name}: ${f.name}`,
                            snippet: f.formula,
                          })
                        }
                        className="text-[#9275D8] hover:text-[#6E4FBC] shrink-0"
                      >
                        {fSaved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                      </button>
                    </div>
                    <div className="p-3.5 rounded-xl bg-white border border-[#D8CCF2] font-mono text-sm sm:text-[15px] text-[#242234] overflow-x-auto">
                      {f.formula}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-[#3F3C4F]">
                      <div className="p-3 rounded-xl bg-[#F8F7FC] border border-[#EFEBF7]">
                        <span className="font-semibold text-[#242234]">Variables: </span>
                        {f.variables}
                      </div>
                      <div className="p-3 rounded-xl bg-[#FDF4E7] border border-[#F0D6B0]">
                        <span className="font-semibold text-[#B86B14]">Valid when: </span>
                        {f.validityConditions}
                      </div>
                    </div>
                    {f.derivationSteps.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        <div className="text-xs font-semibold text-[#242234]">Step-by-step derivation</div>
                        <ol className="space-y-1 text-xs sm:text-sm text-[#3F3C4F]">
                          {f.derivationSteps.map((step, si) => (
                            <li key={si} className="flex gap-2 leading-relaxed">
                              <span className="font-mono text-[#6E4FBC] shrink-0">{si + 1}.</span>
                              <span>{step}</span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}
                    {f.shortcut && (
                      <div className="p-3 rounded-xl bg-[#EAF6F0] border border-[#C6E8D8] text-xs text-[#1D543D]">
                        <span className="font-semibold">Mathematically valid shortcut: </span>
                        {f.shortcut}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </article>
      )}

      {/* SECTION 6: DIAGRAMS */}
      {show('diagrams') && (
        <article className="bg-white border border-[#E6E1F2] rounded-2xl p-6 sm:p-8 space-y-5">
          <header className="space-y-1 border-b border-[#F0EDF8] pb-4">
            <div className="text-xs font-medium text-[#6E4FBC] uppercase tracking-wider">Section 6</div>
            <h2 className="font-display text-xl font-bold text-[#242234]">Diagrams and Visual Explanations</h2>
          </header>
          <div className="space-y-5">
            <Suspense
              fallback={
                <div className="p-8 rounded-2xl border border-[#E6E1F2] bg-[#FCFBFE] flex items-center justify-center gap-2 text-xs text-[#777486]">
                  <Loader2 className="w-4 h-4 text-[#6E4FBC] animate-spin" />
                  Loading diagram renderer...
                </div>
              }
            >
              {notes.diagrams.items.map((diag, i) => (
                <MermaidDiagram
                  key={i}
                  title={diag.title}
                  caption={diag.caption}
                  type={diag.type}
                  code={diag.code}
                  walkthroughSteps={diag.walkthroughSteps}
                />
              ))}
            </Suspense>
          </div>
        </article>
      )}

      {/* SECTION 7: SOLVED EXAMPLES */}
      {show('examples') && (
        <article className="bg-white border border-[#E6E1F2] rounded-2xl p-6 sm:p-8 space-y-5">
          <header className="space-y-1 border-b border-[#F0EDF8] pb-4">
            <div className="text-xs font-medium text-[#6E4FBC] uppercase tracking-wider">Section 7</div>
            <h2 className="font-display text-xl font-bold text-[#242234]">Solved Examples</h2>
          </header>
          <div className="space-y-5">
            {notes.solvedExamples.items.map((ex, i) => {
              const badgeCls =
                ex.level === 'Basic'
                  ? 'bg-[#EAF6F0] text-[#1E8259]'
                  : ex.level === 'Intermediate'
                    ? 'bg-[#FDF4E7] text-[#B86B14]'
                    : 'bg-[#EDE7FA] text-[#6E4FBC]';
              return (
                <div key={i} className="p-5 sm:p-6 rounded-2xl bg-[#FCFBFE] border border-[#E6E1F2] space-y-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold ${badgeCls}`}>
                      {ex.level}
                    </span>
                    <span className="px-2 py-0.5 rounded-md text-[11px] bg-white border border-[#E6E1F2] text-[#4C495C] capitalize">
                      {ex.kind}
                    </span>
                    <h3 className="font-display text-sm font-semibold text-[#242234]">{ex.title}</h3>
                  </div>

                  <p className="text-sm font-medium text-[#242234] leading-relaxed">{ex.problem}</p>

                  {(ex.given || ex.required || ex.formulaSelected || ex.substitution) && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                      {ex.given && (
                        <div className="p-3 rounded-xl bg-white border border-[#EFEBF7]">
                          <span className="font-semibold text-[#6E4FBC]">Given: </span>
                          {ex.given}
                        </div>
                      )}
                      {ex.required && (
                        <div className="p-3 rounded-xl bg-white border border-[#EFEBF7]">
                          <span className="font-semibold text-[#6E4FBC]">Required: </span>
                          {ex.required}
                        </div>
                      )}
                      {ex.formulaSelected && (
                        <div className="p-3 rounded-xl bg-white border border-[#EFEBF7] font-mono">
                          <span className="font-sans font-semibold text-[#6E4FBC]">Formula: </span>
                          {ex.formulaSelected}
                        </div>
                      )}
                      {ex.substitution && (
                        <div className="p-3 rounded-xl bg-white border border-[#EFEBF7] font-mono">
                          <span className="font-sans font-semibold text-[#6E4FBC]">Substitution: </span>
                          {ex.substitution}
                        </div>
                      )}
                    </div>
                  )}

                  {ex.algorithmOrCode && (
                    <pre className="p-4 rounded-xl bg-white border border-[#E6E1F2] text-xs font-mono text-[#242234] overflow-x-auto leading-relaxed">
                      {ex.algorithmOrCode}
                    </pre>
                  )}

                  <ol className="space-y-1.5 text-sm text-[#3F3C4F] pl-1">
                    {ex.steps.map((st, si) => (
                      <li key={si} className="flex gap-2.5 leading-relaxed">
                        <span className="font-mono text-xs font-semibold text-[#6E4FBC] mt-0.5 shrink-0">
                          {si + 1}.
                        </span>
                        <span>{st}</span>
                      </li>
                    ))}
                  </ol>

                  {ex.dryRunTable && (
                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-[#242234]">Dry Run / Iteration Table</div>
                      <div className="overflow-x-auto border border-[#E6E1F2] rounded-xl">
                        <table className="w-full text-xs text-left font-mono">
                          <thead className="bg-[#F8F7FC] text-[#4C495C]">
                            <tr>
                              {ex.dryRunTable.headers.map((h) => (
                                <th key={h} className="px-3.5 py-2 font-semibold border-b border-[#E6E1F2] whitespace-nowrap">
                                  {h}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#F0EDF8]">
                            {ex.dryRunTable.rows.map((r, ri) => (
                              <tr key={ri} className="bg-white">
                                {r.map((cell, ci) => (
                                  <td key={ci} className="px-3.5 py-2 text-[#242234] whitespace-nowrap">
                                    {cell}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  <div className="p-4 rounded-xl bg-[#EAF6F0] border border-[#C6E8D8] space-y-1 text-xs sm:text-sm">
                    <div className="font-semibold text-[#1E8259]">Final Answer: {ex.finalAnswer}</div>
                    {ex.explanation && <p className="text-[#1D543D] leading-relaxed">{ex.explanation}</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </article>
      )}

      {/* SECTION 9: GATE PREPARATION */}
      {show('gate') && (
        <article className="bg-white border border-[#E6E1F2] rounded-2xl p-6 sm:p-8 space-y-5">
          <header className="space-y-1 border-b border-[#F0EDF8] pb-4">
            <div className="text-xs font-medium text-[#6E4FBC] uppercase tracking-wider">Section 9</div>
            <h2 className="font-display text-xl font-bold text-[#242234]">GATE Examination Perspective</h2>
          </header>
          <p className="text-[15px] leading-relaxed text-[#3F3C4F]">{notes.gatePerspective.howTested}</p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-[#F8F7FC] border border-[#E6E1F2] space-y-2">
              <h3 className="text-xs font-semibold text-[#242234]">Important Concepts to Focus On</h3>
              <ul className="space-y-1.5 text-xs text-[#3F3C4F]">
                {notes.gatePerspective.focusAreas.map((it, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-[#6E4FBC] shrink-0">•</span>
                    <span>{it}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-xl bg-[#F8F7FC] border border-[#E6E1F2] space-y-2">
              <h3 className="text-xs font-semibold text-[#242234]">Common Question Patterns</h3>
              <ul className="space-y-1.5 text-xs text-[#3F3C4F]">
                {notes.gatePerspective.questionPatterns.map((it, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-[#6E4FBC] shrink-0">•</span>
                    <span>{it}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-xl bg-[#FDF4E7] border border-[#F0D6B0] space-y-2">
              <h3 className="text-xs font-semibold text-[#B86B14]">Typical Mistakes to Avoid</h3>
              <ul className="space-y-1.5 text-xs text-[#5E4115]">
                {notes.gatePerspective.typicalMistakes.map((it, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="shrink-0">!</span>
                    <span>{it}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-xl bg-[#EAF6F0] border border-[#C6E8D8] space-y-2">
              <h3 className="text-xs font-semibold text-[#1E8259]">Efficient Solving Tricks</h3>
              <ul className="space-y-1.5 text-xs text-[#1D543D]">
                {notes.gatePerspective.solvingTricks.map((it, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="shrink-0">✓</span>
                    <span>{it}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {notes.gatePerspective.frequentlyTestedFormulas.length > 0 && (
            <div className="p-4 rounded-xl bg-[#F4F0FC] border border-[#D8CCF2] space-y-1.5">
              <h3 className="text-xs font-semibold text-[#5B3CA6]">Frequently Tested Formulas</h3>
              <ul className="space-y-1 text-xs font-mono text-[#242234]">
                {notes.gatePerspective.frequentlyTestedFormulas.map((fm, i) => (
                  <li key={i}>• {fm}</li>
                ))}
              </ul>
            </div>
          )}

          {notes.references.length > 0 && (
            <div className="p-4 rounded-xl bg-[#FCFBFE] border border-[#E6E1F2] space-y-1.5">
              <h3 className="text-xs font-semibold text-[#777486]">Standard Academic Textbook References</h3>
              <ul className="space-y-1 text-xs text-[#4C495C]">
                {notes.references.map((ref, i) => (
                  <li key={i}>• {ref}</li>
                ))}
              </ul>
            </div>
          )}
        </article>
      )}

      {/* SECTION 10: PRACTICE QUESTIONS (15 MCQ/MSQ/NAT) */}
      {show('practice') && (
        <article className="bg-white border border-[#E6E1F2] rounded-2xl p-6 sm:p-8 space-y-6">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F0EDF8] pb-4">
            <div className="space-y-1">
              <div className="text-xs font-medium text-[#6E4FBC] uppercase tracking-wider">Section 10</div>
              <h2 className="font-display text-xl font-bold text-[#242234]">Practice Questions</h2>
              <p className="text-xs text-[#777486]">
                Original concept and GATE-style practice questions (MCQ, MSQ, and NAT) with detailed solutions.
              </p>
            </div>
            {answeredCount > 0 && (
              <div className="px-3.5 py-2 rounded-xl bg-[#F4F0FC] border border-[#D8CCF2] text-xs font-mono text-[#242234] tabular-nums">
                Score: {correctCount} / {answeredCount} checked
              </div>
            )}
          </header>

          {groupedPractice.map(
            (group) =>
              group.items.length > 0 && (
                <div key={group.level} className="space-y-3">
                  <h3 className="font-display text-sm font-semibold text-[#242234]">
                    {group.level} Questions ({group.items.length})
                  </h3>
                  <div className="space-y-3.5">
                    {group.items.map(({ q, globalIdx }) => (
                      <PracticeQuestionCard
                        key={q.id || globalIdx}
                        q={q}
                        index={globalIdx}
                        onAnswered={(isCorrect) => {
                          setAnsweredCount((c) => c + 1);
                          if (isCorrect) setCorrectCount((c) => c + 1);
                          onPracticeAttempted();
                        }}
                      />
                    ))}
                  </div>
                </div>
              )
          )}
        </article>
      )}

      {/* SECTION 11 & 12: QUICK REVISION + FINAL SUMMARY */}
      {show('revision') && (
        <article className="bg-[#F4F0FC] border border-[#D8CCF2] rounded-2xl p-6 sm:p-8 space-y-5">
          <header className="space-y-1 border-b border-[#DED4F3] pb-4">
            <div className="text-xs font-medium text-[#6E4FBC] uppercase tracking-wider">Sections 11 & 12</div>
            <h2 className="font-display text-xl font-bold text-[#242234]">Quick Revision & Topic Summary</h2>
          </header>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-white border border-[#E6E1F2] space-y-2">
              <h3 className="text-xs font-semibold text-[#6E4FBC]">Important Definitions</h3>
              <ul className="space-y-1.5 text-xs text-[#3F3C4F]">
                {notes.quickRevision.definitions.map((d, i) => (
                  <li key={i}>• {d}</li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-xl bg-white border border-[#E6E1F2] space-y-2">
              <h3 className="text-xs font-semibold text-[#6E4FBC]">Important Formulas</h3>
              <ul className="space-y-1.5 text-xs font-mono text-[#242234]">
                {notes.quickRevision.formulas.map((f, i) => (
                  <li key={i}>• {f}</li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-xl bg-white border border-[#E6E1F2] space-y-2">
              <h3 className="text-xs font-semibold text-[#6E4FBC]">Key Properties</h3>
              <ul className="space-y-1.5 text-xs text-[#3F3C4F]">
                {notes.quickRevision.keyProperties.map((p, i) => (
                  <li key={i}>• {p}</li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-xl bg-white border border-[#E6E1F2] space-y-2">
              <h3 className="text-xs font-semibold text-[#6E4FBC]">Important Differences</h3>
              <ul className="space-y-1.5 text-xs text-[#3F3C4F]">
                {notes.quickRevision.importantDifferences.map((d, i) => (
                  <li key={i}>• {d}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-white border border-[#E6E1F2] space-y-2">
            <h3 className="text-xs font-semibold text-[#6E4FBC]">Short Revision Points</h3>
            <ul className="space-y-1.5 text-xs sm:text-sm text-[#3F3C4F]">
              {notes.quickRevision.revisionPoints.map((r, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-[#9275D8] shrink-0">✓</span>
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="p-5 rounded-xl bg-white border border-[#D8CCF2] space-y-1.5">
            <div className="text-xs font-semibold text-[#5B3CA6] uppercase tracking-wider">Final Summary</div>
            <p className="text-sm leading-relaxed text-[#242234]">{notes.topicSummary}</p>
          </div>
          {notes.accuracyNotes && (
            <p className="text-xs text-[#5E4E86] leading-relaxed">
              Scope note: {notes.accuracyNotes}
            </p>
          )}
        </article>
      )}

      {/* Ask AI About This Topic (Always accessible at bottom of notes!) */}
      <AskAiTutorPanel
        paperCode={paperCode}
        subjectName={subjectName}
        chapterName={chapterName}
        topicName={topic.name}
        subtopicName={topic.subtopicName}
        noteContextSummary={noteContextSummary}
      />
    </div>
  );
};
