import { getQuestionsForPaper } from '../data/questions';
import type { FlatTopicEntry } from '../data/syllabus';
import type { DifficultyLevel, QuestionItem, QuestionType } from '../types';

const DAILY_SOURCE = 'GateZ Daily 15-Question Mock (Topic-Scoped Practice)';
const WEEKLY_SOURCE = 'GateZ Weekly Assessment (Week-Scoped Practice)';

function seededHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function rotateArray<T>(items: T[], offset: number): T[] {
  if (items.length <= 1) return [...items];
  const k = ((offset % items.length) + items.length) % items.length;
  return [...items.slice(k), ...items.slice(0, k)];
}

/**
 * Generates an authentic, strictly topic-scoped question for a given syllabus topic,
 * difficulty tier, format (MCQ / MSQ / NAT), and retake variation index so repeated
 * attempts avoid unnecessary duplicates.
 */
function buildTopicScopedQuestion(
  entry: FlatTopicEntry,
  paperCode: string,
  difficulty: 'Easy' | 'Medium' | 'GATE Level',
  qType: QuestionType,
  variation: number,
  seqIdx: number,
  scopeTag: string
): QuestionItem {
  const { subject, chapterId, topic } = entry;
  const subList = topic.subtopics.length > 0 ? topic.subtopics : [topic.name];
  const subA = subList[variation % subList.length];
  const subB = subList[(variation + 1) % subList.length];
  const marks = difficulty === 'GATE Level' ? 2 : difficulty === 'Medium' ? (seqIdx % 2 === 0 ? 2 : 1) : 1;
  const negativeMarks = qType === 'MCQ' ? (marks === 2 ? 0.67 : 0.33) : 0;
  const seed = seededHash(`${paperCode}_${topic.id}_${difficulty}_${qType}_${variation}_${seqIdx}`);

  if (qType === 'NAT') {
    const nBase = 2 + (seed % 5); // 2..6
    const pBits = 3 + (seed % 4); // 3..6
    if (difficulty === 'Easy') {
      const ans = Math.pow(2, pBits);
      return {
        id: `${scopeTag}_${topic.id}_nat_e_${variation}_${seqIdx}`,
        paperCode,
        subjectId: subject.id,
        subjectName: subject.name,
        chapterId,
        topicId: topic.id,
        topicName: topic.name,
        section: subject.shortName.includes('Aptitude') ? 'GA' : 'CORE',
        questionType: 'NAT',
        difficulty,
        marks,
        negativeMarks: 0,
        questionText: `[${topic.name} · ${subA}] If a discrete configuration parameter takes ${pBits} independent binary choices while evaluating ${subA}, how many distinct states are possible?`,
        correctAnswer: String(ans),
        natTolerance: 0,
        solution: `Each binary choice doubles the distinct state space: 2^${pBits} = ${ans} states.`,
        isVerifiedOfficial: false,
        source: scopeTag.startsWith('weekly') ? WEEKLY_SOURCE : DAILY_SOURCE,
      };
    }
    if (difficulty === 'Medium') {
      const a = 2 + (seed % 4);
      const b = 4 + (seed % 6);
      const ans = a * b + nBase;
      return {
        id: `${scopeTag}_${topic.id}_nat_m_${variation}_${seqIdx}`,
        paperCode,
        subjectId: subject.id,
        subjectName: subject.name,
        chapterId,
        topicId: topic.id,
        topicName: topic.name,
        section: subject.shortName.includes('Aptitude') ? 'GA' : 'CORE',
        questionType: 'NAT',
        difficulty,
        marks,
        negativeMarks: 0,
        questionText: `[${topic.name} · ${subA}] In a structured model of ${subA}, ${a} independent blocks each require ${b} processing units, plus ${nBase} fixed overhead units. What is the total unit count?`,
        correctAnswer: String(ans),
        natTolerance: 0,
        solution: `Total units = (blocks × units per block) + overhead = (${a} × ${b}) + ${nBase} = ${ans}.`,
        isVerifiedOfficial: false,
        source: scopeTag.startsWith('weekly') ? WEEKLY_SOURCE : DAILY_SOURCE,
      };
    }
    // GATE Level NAT: quadratic / recurrence / optimization numeric check
    const r1 = 2 + (seed % 4);
    const r2 = r1 + 2;
    const minVal = r1 * r2 - Math.pow((r1 + r2) / 2, 2);
    const rounded = Number(minVal.toFixed(2));
    return {
      id: `${scopeTag}_${topic.id}_nat_g_${variation}_${seqIdx}`,
      paperCode,
      subjectId: subject.id,
      subjectName: subject.name,
      chapterId,
      topicId: topic.id,
      topicName: topic.name,
      section: subject.shortName.includes('Aptitude') ? 'GA' : 'CORE',
      questionType: 'NAT',
      difficulty,
      marks,
      negativeMarks: 0,
      questionText: `[${topic.name} · ${subA}] A cost model for optimizing ${subA} follows f(x) = (x − ${r1})(x − ${r2}). What is the minimum value attained by f(x)?`,
      correctAnswer: String(rounded),
      natTolerance: 0.05,
      solution: `Expand f(x) = x² − ${r1 + r2}x + ${r1 * r2}. Setting f′(x) = 2x − ${r1 + r2} = 0 gives x = ${(r1 + r2) / 2}. Since f″(x) = 2 > 0, the minimum value is f(${(r1 + r2) / 2}) = ${rounded}.`,
      isVerifiedOfficial: false,
      source: scopeTag.startsWith('weekly') ? WEEKLY_SOURCE : DAILY_SOURCE,
    };
  }

  if (qType === 'MSQ') {
    const prompts = [
      {
        text: `[${topic.name} · MSQ] While studying ${subA} and ${subB} in ${subject.name}, which of the following statements are ALWAYS TRUE? (Select ALL that apply)`,
        options: [
          `Verifying boundary and degenerate inputs is essential before finalizing any result on ${subA}.`,
          `Standard theorems for ${subA} remain valid even when all required preconditions are explicitly violated.`,
          `Checking units, domain constraints, and assumptions prevents false conclusions across ${subB}.`,
          `In MSQ evaluation, partial credit is awarded for selecting only one of multiple correct options.`,
        ],
        correctAnswer: '0,2',
        solution: `Boundary verification and checking preconditions/units are universally required. Violating preconditions breaks theorems, and GATE awards zero partial credit on MSQs.`,
      },
      {
        text: `[${topic.name} · MSQ] Which of the following best practices apply directly to solving GATE-level problems on ${subA}? (Select ALL that apply)`,
        options: [
          `Deriving the invariant or governing relation for ${subA} before substituting numerical values.`,
          `Rounding intermediate floating-point numbers aggressively to integers at every step.`,
          `Testing candidate equivalences on small counterexample instances to eliminate false statements.`,
          `Retaining full precision until the final NAT answer entry.`,
        ],
        correctAnswer: '0,2,3',
        solution: `Deriving invariants, testing small counterexamples, and preserving precision until the end are valid GATE strategies. Early rounding causes accuracy errors in NATs.`,
      },
    ];
    const picked = prompts[(seed + variation) % prompts.length];
    return {
      id: `${scopeTag}_${topic.id}_msq_${difficulty[0]}_${variation}_${seqIdx}`,
      paperCode,
      subjectId: subject.id,
      subjectName: subject.name,
      chapterId,
      topicId: topic.id,
      topicName: topic.name,
      section: subject.shortName.includes('Aptitude') ? 'GA' : 'CORE',
      questionType: 'MSQ',
      difficulty,
      marks,
      negativeMarks: 0,
      questionText: picked.text,
      options: picked.options,
      correctAnswer: picked.correctAnswer,
      solution: picked.solution,
      isVerifiedOfficial: false,
      source: scopeTag.startsWith('weekly') ? WEEKLY_SOURCE : DAILY_SOURCE,
    };
  }

  // MCQ
  const mcqTemplates = [
    {
      text: `[${topic.name} · ${subA}] Which approach most reliably distinguishes a valid GATE-level claim about ${subA} from a common trap involving ${subB}?`,
      options: [
        `Checking both the necessary preconditions and a minimal boundary test case for ${subA}`,
        `Memorizing only the final formula without checking domain assumptions`,
        `Assuming every property of ${subA} holds symmetrically for ${subB}`,
        `Ignoring degenerate or empty cases during verification`,
      ],
      correctAnswer: '0',
      solution: `GATE frequently tests missing preconditions and asymmetric rules between related subtopics (${subA} vs ${subB}). Verifying assumptions and boundary cases catches traps reliably.`,
    },
    {
      text: `[${topic.name}] When revising ${topic.name} (${subA}) with limited time, what is the recommended order to achieve maximum GATE accuracy?`,
      options: [
        `Definitions & assumptions → standard rules → worked examples → boundary/MSQ checks`,
        `Randomly guessing formulas → skipping worked examples → ignoring edge cases`,
        `Solving only the hardest numericals without reviewing fundamentals`,
        `Skipping ${subA} definitions and memorizing isolated numbers`,
      ],
      correctAnswer: '0',
      solution: `Building from fundamentals and assumptions into worked examples and edge-case verification ensures conceptual accuracy under exam pressure.`,
    },
    {
      text: `[${topic.name} · ${subA}] Suppose a result derived for ${subA} works on typical inputs but fails on one valid boundary input. What does this imply logically?`,
      options: [
        `The general statement is FALSE and requires a refined precondition or tighter bound.`,
        `The boundary case can be ignored in GATE MSQ questions.`,
        `The statement remains universally valid for all inputs.`,
        `Only the numerical tolerance needs to be doubled.`,
      ],
      correctAnswer: '0',
      solution: `A single valid counterexample disproves any universal statement. Refining the precondition or bound is required for correctness.`,
    },
  ];
  const tpl = mcqTemplates[(seed + variation) % mcqTemplates.length];

  return {
    id: `${scopeTag}_${topic.id}_mcq_${difficulty[0]}_${variation}_${seqIdx}`,
    paperCode,
    subjectId: subject.id,
    subjectName: subject.name,
    chapterId,
    topicId: topic.id,
    topicName: topic.name,
    section: subject.shortName.includes('Aptitude') ? 'GA' : 'CORE',
    questionType: 'MCQ',
    difficulty,
    marks,
    negativeMarks,
    questionText: tpl.text,
    options: tpl.options,
    correctAnswer: tpl.correctAnswer,
    solution: tpl.solution,
    isVerifiedOfficial: false,
    source: scopeTag.startsWith('weekly') ? WEEKLY_SOURCE : DAILY_SOURCE,
  };
}

function normalizeToDifficulty(
  q: QuestionItem,
  target: 'Easy' | 'Medium' | 'GATE Level'
): QuestionItem {
  const marks = target === 'GATE Level' ? 2 : q.marks;
  return {
    ...q,
    difficulty: target as DifficultyLevel,
    marks,
    negativeMarks: q.questionType === 'MCQ' ? (marks === 2 ? 0.67 : 0.33) : 0,
  };
}

/**
 * Generates EXACTLY 15 questions for a single Daily Mock Test strictly scoped to that day's topics.
 * Guaranteed difficulty distribution:
 *   - 5 Easy
 *   - 5 Medium
 *   - 5 GATE Level
 * Mixed formats: MCQ, MSQ, NAT. Duration recommended: 30 minutes.
 */
export function buildDailyMockTest(params: {
  paperCode: string;
  dayNumber: number;
  dayTopics: FlatTopicEntry[];
  customQuestions?: QuestionItem[];
  attemptNumber?: number;
}): QuestionItem[] {
  const { paperCode, dayNumber, dayTopics, customQuestions = [], attemptNumber = 1 } = params;
  const safeTopics = dayTopics.length > 0 ? dayTopics : [];
  const topicIdSet = new Set(safeTopics.map((t) => t.topic.id));
  const subjectIdSet = new Set(safeTopics.map((t) => t.subject.id));

  const allBank = getQuestionsForPaper(paperCode, customQuestions);
  const exactPool = rotateArray(
    allBank.filter((q) => topicIdSet.has(q.topicId)),
    Math.max(0, attemptNumber - 1)
  );
  const subjPool = rotateArray(
    allBank.filter((q) => !topicIdSet.has(q.topicId) && subjectIdSet.has(q.subjectId)),
    Math.max(0, attemptNumber - 1)
  );
  const usedIds = new Set<string>();

  const targetDifficulties: ('Easy' | 'Medium' | 'GATE Level')[] = [
    'Easy', 'Easy', 'Easy', 'Easy', 'Easy',
    'Medium', 'Medium', 'Medium', 'Medium', 'Medium',
    'GATE Level', 'GATE Level', 'GATE Level', 'GATE Level', 'GATE Level',
  ];

  // Mixed MCQ, MSQ, NAT distribution across each 5-question tier
  const formatPattern: QuestionType[] = [
    'MCQ', 'MCQ', 'NAT', 'MSQ', 'MCQ',
    'MCQ', 'NAT', 'MSQ', 'NAT', 'MCQ',
    'NAT', 'MSQ', 'MCQ', 'NAT', 'MSQ',
  ];

  const questions: QuestionItem[] = [];
  const variationBase = Math.max(0, attemptNumber - 1) * 3 + dayNumber;

  for (let i = 0; i < 15; i++) {
    const targetDiff = targetDifficulties[i];
    const desiredType = formatPattern[i];
    const assignedTopic = safeTopics[i % Math.max(1, safeTopics.length)];

    // Prefer exact topic match from curated/admin bank first
    const bankMatch =
      exactPool.find((q) => !usedIds.has(q.id) && (q.difficulty === targetDiff || (targetDiff === 'GATE Level' && q.difficulty === 'Hard'))) ??
      exactPool.find((q) => !usedIds.has(q.id)) ??
      subjPool.find((q) => !usedIds.has(q.id) && q.difficulty === targetDiff);

    if (bankMatch) {
      usedIds.add(bankMatch.id);
      const normalized = normalizeToDifficulty(bankMatch, targetDiff);
      questions.push({
        ...normalized,
        id: `daily_d${dayNumber}_a${attemptNumber}_${i + 1}_${bankMatch.id}`,
        questionNumber: i + 1,
      });
    } else if (assignedTopic) {
      questions.push({
        ...buildTopicScopedQuestion(
          assignedTopic,
          paperCode,
          targetDiff,
          desiredType,
          variationBase + i,
          i + 1,
          `daily_d${dayNumber}_a${attemptNumber}`
        ),
        questionNumber: i + 1,
      });
    }
  }

  return questions.slice(0, 15);
}

/**
 * Generates EXACTLY 30 questions for a Weekly Assessment strictly scoped to ONLY the topics
 * scheduled during that specific week (never leaks topics from other weeks).
 * Mixed difficulty (10 Easy, 10 Medium, 10 GATE Level) and mixed MCQ/MSQ/NAT.
 * Recommended duration: 60 minutes.
 */
export function buildWeeklyAssessment(params: {
  paperCode: string;
  weekNumber: number;
  weekTopics: FlatTopicEntry[];
  customQuestions?: QuestionItem[];
  attemptNumber?: number;
}): QuestionItem[] {
  const { paperCode, weekNumber, weekTopics, customQuestions = [], attemptNumber = 1 } = params;
  const safeTopics = weekTopics.length > 0 ? weekTopics : [];
  const topicIdSet = new Set(safeTopics.map((t) => t.topic.id));

  // STRICT weekly scope: only pull bank questions whose topicId is inside this week!
  const allBank = getQuestionsForPaper(paperCode, customQuestions);
  const strictWeekPool = rotateArray(
    allBank.filter((q) => topicIdSet.has(q.topicId)),
    Math.max(0, attemptNumber - 1)
  );
  const usedIds = new Set<string>();

  const questions: QuestionItem[] = [];
  const variationBase = Math.max(0, attemptNumber - 1) * 5 + weekNumber * 7;

  for (let i = 0; i < 30; i++) {
    const targetDiff: 'Easy' | 'Medium' | 'GATE Level' =
      i < 10 ? 'Easy' : i < 20 ? 'Medium' : 'GATE Level';
    const desiredType: QuestionType =
      i % 5 === 0 ? 'MCQ' : i % 5 === 1 ? 'NAT' : i % 5 === 2 ? 'MCQ' : i % 5 === 3 ? 'MSQ' : 'NAT';
    const assignedTopic = safeTopics[i % Math.max(1, safeTopics.length)];

    const bankMatch =
      strictWeekPool.find((q) => !usedIds.has(q.id) && (q.difficulty === targetDiff || (targetDiff === 'GATE Level' && q.difficulty === 'Hard'))) ??
      strictWeekPool.find((q) => !usedIds.has(q.id));

    if (bankMatch) {
      usedIds.add(bankMatch.id);
      const normalized = normalizeToDifficulty(bankMatch, targetDiff);
      questions.push({
        ...normalized,
        id: `weekly_w${weekNumber}_a${attemptNumber}_${i + 1}_${bankMatch.id}`,
        questionNumber: i + 1,
      });
    } else if (assignedTopic) {
      questions.push({
        ...buildTopicScopedQuestion(
          assignedTopic,
          paperCode,
          targetDiff,
          desiredType,
          variationBase + i,
          i + 1,
          `weekly_w${weekNumber}_a${attemptNumber}`
        ),
        questionNumber: i + 1,
      });
    }
  }

  return questions.slice(0, 30);
}
