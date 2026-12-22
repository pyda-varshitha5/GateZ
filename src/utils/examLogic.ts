import type { QuestionItem } from '../types';

/**
 * Dynamic rolling 15-year PYQ range formula:
 * Start year = Current calendar year - 15
 * End year   = Current calendar year - 1
 */
export function getRollingPyqYears(referenceDate: Date = new Date()): {
  currentYear: number;
  startYear: number;
  endYear: number;
  years: number[];
} {
  const currentYear = referenceDate.getFullYear();
  const startYear = currentYear - 15;
  const endYear = currentYear - 1;
  const years: number[] = [];
  for (let y = endYear; y >= startYear; y--) {
    years.push(y);
  }
  return { currentYear, startYear, endYear, years };
}

export function getDefaultTargetExamYear(referenceDate: Date = new Date()): number {
  const month = referenceDate.getMonth(); // 0 = Jan, 1 = Feb
  const year = referenceDate.getFullYear();
  // GATE typically occurs in February each year
  return month <= 1 ? year : year + 1;
}

export function normalizeMsqAnswer(val: string): string {
  return val
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .sort((a, b) => Number(a) - Number(b))
    .join(',');
}

export function evaluateQuestionResponse(
  q: QuestionItem,
  rawAnswer: string | undefined
): { status: 'correct' | 'incorrect' | 'unattempted'; marksAwarded: number } {
  const answer = (rawAnswer ?? '').trim();
  if (!answer) {
    return { status: 'unattempted', marksAwarded: 0 };
  }

  if (q.questionType === 'MCQ') {
    const isCorrect = answer === q.correctAnswer.trim();
    if (isCorrect) {
      return { status: 'correct', marksAwarded: q.marks };
    }
    return { status: 'incorrect', marksAwarded: -Math.abs(q.negativeMarks) };
  }

  if (q.questionType === 'MSQ') {
    // Official GATE rule: exact match required, no negative marking
    const isCorrect = normalizeMsqAnswer(answer) === normalizeMsqAnswer(q.correctAnswer);
    return {
      status: isCorrect ? 'correct' : 'incorrect',
      marksAwarded: isCorrect ? q.marks : 0,
    };
  }

  // NAT: numerical answer with tolerance, no negative marking
  const studentNum = Number(answer);
  const expectedNum = Number(q.correctAnswer);
  if (Number.isNaN(studentNum) || Number.isNaN(expectedNum)) {
    return { status: 'incorrect', marksAwarded: 0 };
  }
  const tol = q.natTolerance ?? 0.02;
  const isCorrect = Math.abs(studentNum - expectedNum) <= tol;
  return {
    status: isCorrect ? 'correct' : 'incorrect',
    marksAwarded: isCorrect ? q.marks : 0,
  };
}

export interface EvaluatedTestResult {
  totalQuestions: number;
  totalMarks: number;
  marksObtained: number;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  accuracy: number;
  byQuestion: Record<string, { status: 'correct' | 'incorrect' | 'unattempted'; marksAwarded: number }>;
  bySubject: {
    subjectId: string;
    subjectName: string;
    totalMarks: number;
    marksObtained: number;
    correct: number;
    incorrect: number;
    unattempted: number;
    accuracy: number;
  }[];
}

export function evaluateTestAttempt(
  questions: QuestionItem[],
  responses: Record<string, string>
): EvaluatedTestResult {
  let totalMarks = 0;
  let marksObtained = 0;
  let correctCount = 0;
  let incorrectCount = 0;
  let unattemptedCount = 0;
  const byQuestion: EvaluatedTestResult['byQuestion'] = {};
  const subjectMap = new Map<
    string,
    { subjectId: string; subjectName: string; totalMarks: number; marksObtained: number; correct: number; incorrect: number; unattempted: number }
  >();

  for (const q of questions) {
    totalMarks += q.marks;
    const outcome = evaluateQuestionResponse(q, responses[q.id]);
    byQuestion[q.id] = outcome;
    marksObtained += outcome.marksAwarded;

    if (outcome.status === 'correct') correctCount++;
    else if (outcome.status === 'incorrect') incorrectCount++;
    else unattemptedCount++;

    const current = subjectMap.get(q.subjectId) ?? {
      subjectId: q.subjectId,
      subjectName: q.subjectName,
      totalMarks: 0,
      marksObtained: 0,
      correct: 0,
      incorrect: 0,
      unattempted: 0,
    };
    current.totalMarks += q.marks;
    current.marksObtained += outcome.marksAwarded;
    if (outcome.status === 'correct') current.correct++;
    else if (outcome.status === 'incorrect') current.incorrect++;
    else current.unattempted++;
    subjectMap.set(q.subjectId, current);
  }

  const attempted = correctCount + incorrectCount;
  const accuracy = attempted > 0 ? Math.round((correctCount / attempted) * 1000) / 10 : 0;

  return {
    totalQuestions: questions.length,
    totalMarks: Math.round(totalMarks * 100) / 100,
    marksObtained: Math.round(marksObtained * 100) / 100,
    correctCount,
    incorrectCount,
    unattemptedCount,
    accuracy,
    byQuestion,
    bySubject: Array.from(subjectMap.values()).map((s) => {
      const att = s.correct + s.incorrect;
      return {
        ...s,
        marksObtained: Math.round(s.marksObtained * 100) / 100,
        accuracy: att > 0 ? Math.round((s.correct / att) * 1000) / 10 : 0,
      };
    }),
  };
}

export function formatDuration(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function sanitizeId(input: string): string {
  const clean = input.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return clean || 'item';
}

export function getTodayDateStr(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatDisplayAnswer(q: QuestionItem, raw?: string): string {
  if (!raw || !raw.trim()) return 'Not Attempted';
  if (q.questionType === 'NAT') return raw.trim();
  const letters = ['A', 'B', 'C', 'D', 'E', 'F'];
  if (q.questionType === 'MCQ') {
    const idx = Number(raw.trim());
    if (!Number.isNaN(idx) && letters[idx]) return letters[idx];
    return raw.trim();
  }
  // MSQ
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .sort((a, b) => Number(a) - Number(b))
    .map((s) => {
      const idx = Number(s);
      return !Number.isNaN(idx) && letters[idx] ? letters[idx] : s;
    })
    .join(', ');
}
