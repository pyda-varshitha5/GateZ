export type PaperCategory = 'Engineering' | 'Other GATE Papers';

export interface GatePaper {
  code: string;
  name: string;
  shortName: string;
  category: PaperCategory;
  description: string;
  generalAptitudeMarks: number;
  coreMarks: number;
  engineeringMathMarks: number;
  totalMarks: number;
  totalQuestions: number;
  durationMinutes: number;
}

export interface TopicItem {
  id: string;
  name: string;
  subtopicName?: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  estimatedMins: number;
  weightage: 'High' | 'Medium' | 'Low';
  subtopics: string[];
  prerequisites?: string[];
}

export interface ChapterItem {
  id: string;
  name: string;
  topics: TopicItem[];
}

export interface SubjectItem {
  id: string;
  paperCode: string;
  name: string;
  shortName: string;
  weightagePercent: number;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  description: string;
  chapters: ChapterItem[];
}

export interface FormulaEntry {
  label: string;
  expression: string;
  variables?: string;
  whenToUse?: string;
  shortcut?: string;
}

export interface StudyExample {
  level?: 'Basic' | 'Intermediate' | 'GATE Level';
  problem: string;
  solution: string;
  method?: string;
}

export interface TopicStudyContent {
  topicId: string;
  introduction: string;
  introductionPoints?: {
    whatIsIt: string;
    whyImportant: string;
    whereUsed: string;
    gateRelevance: string;
  };
  fundamentals?: {
    summary: string;
    definitions: { term: string; meaning: string }[];
    stepByStep: string[];
  };
  detailedNotes: string[];
  detailedSections?: {
    heading: string;
    content: string;
    bullets: string[];
  }[];
  flowSteps?: string[];
  comparisonTable?: {
    title: string;
    headers: string[];
    rows: string[][];
  };
  importantConcepts: string[];
  formulas: FormulaEntry[];
  examples: StudyExample[];
  solvedNumericals: StudyExample[];
  gateKeyPoints: string[];
  commonMistakes: string[];
  gateFocus?: {
    frequentlyTested: string[];
    questionPatterns: string[];
    commonTraps: string[];
    commonMistakes: string[];
    rememberPoints: string[];
  };
  quickRevision?: {
    definitions: string[];
    formulas: string[];
    keyConcepts: string[];
    summary: string;
  };
}

export type QuestionType = 'MCQ' | 'MSQ' | 'NAT';
export type DifficultyLevel = 'Easy' | 'Medium' | 'Hard' | 'GATE Level';

export interface QuestionItem {
  id: string;
  paperCode: string;
  subjectId: string;
  subjectName: string;
  chapterId?: string;
  topicId: string;
  topicName: string;
  section: 'GA' | 'CORE';
  questionType: QuestionType;
  difficulty: DifficultyLevel;
  marks: number;
  negativeMarks: number;
  questionText: string;
  options?: string[];
  /** For MCQ: single option index as string ("0".."3"); MSQ: sorted comma-joined indices ("0,2"); NAT: numeric string */
  correctAnswer: string;
  natTolerance?: number;
  solution: string;
  examYear?: number;
  questionNumber?: number;
  isVerifiedOfficial: boolean;
  source: string;
}

export type TaskType =
  | 'study'
  | 'revision'
  | 'pyq'
  | 'topic_test'
  | 'weekly_test'
  | 'full_mock';

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  photoURL?: string;
  paperCode?: string;
  examYear?: number;
  durationMonths?: number;
  customDays?: number;
  roadmapStartDate?: string;
  selectedBranch?: string;
  targetYear?: number;
  roadmapDuration?: number;
  onboardingComplete: boolean;
  isPaused?: boolean;
  lastTopicId?: string;
  lastSubjectId?: string;
  studyHoursTotal?: number;
  streakDays?: number;
  lastStudyDate?: string;
  dailyReminders?: boolean;
  mockReminders?: boolean;
  weeklyDigest?: boolean;
  role: 'student' | 'admin';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RoadmapRecord {
  id: string;
  ownerId: string;
  paperCode: string;
  examYear: number;
  durationMonths?: number;
  totalDays: number;
  startDate: string;
  isActive: boolean;
  isPaused: boolean;
  totalTopics: number;
  completedTopics: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RoadmapTaskRecord {
  id: string;
  ownerId: string;
  roadmapId: string;
  dayNumber: number;
  weekNumber: number;
  monthNumber: number;
  subjectId: string;
  subjectName: string;
  chapterId?: string;
  topicId: string;
  topicName: string;
  taskType: TaskType;
  durationMins: number;
  scheduledDate: string;
  completed: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type TopicLearningMode = 'notes' | 'lecture' | 'animation';

export type TopicActivityKey =
  | 'notesOpened'
  | 'lecturesWatched'
  | 'animationViewed'
  | 'practiceAttempted';

export interface YouTubeLectureItem {
  videoId: string;
  title: string;
  channelTitle: string;
  duration: string;
  durationSeconds?: number;
  thumbnailUrl: string;
  publishedAt?: string;
  embeddable: boolean;
  isRecommended?: boolean;
  relevanceScore?: number;
  reason?: string;
}

export interface LectureSearchResponse {
  source: 'youtube_api' | 'youtube_search' | 'unavailable';
  query: string;
  fallbackSearchUrl: string;
  recommended: YouTubeLectureItem | null;
  alternatives: YouTubeLectureItem[];
  cached?: boolean;
  verified?: boolean;
  topicId?: string;
  subjectId?: string;
  message?: string;
}

export interface TopicProgressRecord {
  ownerId: string;
  paperCode: string;
  subjectId: string;
  chapterId?: string;
  topicId: string;
  completed: boolean;
  timeSpentMins: number;
  notesOpened?: boolean;
  lecturesWatched?: boolean;
  animationViewed?: boolean;
  practiceAttempted?: boolean;
  lastVisitedAt?: string;
  updatedAt?: unknown;
}

export interface AiNoteDiagram {
  title: string;
  caption: string;
  type: 'mermaid' | 'svg' | 'ascii';
  code: string;
  walkthroughSteps: string[];
}

export interface AiNoteSolvedExample {
  level: 'Basic' | 'Intermediate' | 'GATE Level';
  kind: 'numerical' | 'algorithmic' | 'conceptual';
  title: string;
  problem: string;
  given?: string;
  required?: string;
  formulaSelected?: string;
  substitution?: string;
  steps: string[];
  algorithmOrCode?: string;
  dryRunTable?: {
    headers: string[];
    rows: string[][];
  };
  finalAnswer: string;
  explanation: string;
}

export interface AiNotePracticeQuestion {
  id: string;
  level: 'Basic' | 'Intermediate' | 'GATE Level';
  format: 'MCQ' | 'MSQ' | 'NAT';
  question: string;
  options?: string[];
  /** For MCQ: option index string ("0".."3"); for MSQ: sorted comma-separated indices ("0,2"); for NAT: exact numeric value/range string */
  correctAnswer: string;
  explanation: string;
}

export interface AiNotesQualityCheck {
  name: string;
  passed: boolean;
  detail: string;
}

export interface AiNotesQualityReport {
  passed: boolean;
  score: number;
  checks: AiNotesQualityCheck[];
  warnings: string[];
  checkedAt: string;
}

export type NoteGenerationStatus = 'not_generated' | 'generating' | 'completed' | 'failed';

export interface AiTopicNotes {
  schemaVersion: number;
  contentVersion?: number;
  generationStatus?: NoteGenerationStatus;
  topicId: string;
  subjectId?: string;
  chapterId?: string;
  paperCode: string;
  subjectName: string;
  chapterName: string;
  topicName: string;
  subtopicName?: string;
  difficulty: string;
  generatedAt: string;
  updatedAt?: string;
  model: string;
  introduction: {
    overview: string;
    whatIsIt: string;
    whyStudyIt: string;
    whereUsed: string;
    problemSolved: string;
    gateImportance: string;
  };
  prerequisites: {
    summary: string;
    concepts: { title: string; quickRecap: string }[];
    terminology: { term: string; meaning: string }[];
  };
  detailedConcept: {
    paragraphs: string[];
    subtopicBreakdowns: {
      title: string;
      explanation: string;
      stepByStep: string[];
      keyTakeaway: string;
    }[];
  };
  typesAndClassifications: {
    applicable: boolean;
    summary: string;
    categories: {
      name: string;
      description: string;
      properties: string[];
      applications: string[];
    }[];
    comparisonTable?: {
      title: string;
      headers: string[];
      rows: string[][];
    };
  };
  formulasAndDerivations: {
    applicable: boolean;
    summary: string;
    items: {
      name: string;
      formula: string;
      variables: string;
      derivationSteps: string[];
      validityConditions: string;
      shortcut?: string;
    }[];
  };
  diagrams: {
    items: AiNoteDiagram[];
  };
  solvedExamples: {
    items: AiNoteSolvedExample[];
  };
  propertiesAndObservations: {
    rules: string[];
    properties: string[];
    specialCases: string[];
    exceptions: string[];
    frequentlyConfused: { pair: string; difference: string }[];
    examObservations: string[];
  };
  gatePerspective: {
    howTested: string;
    focusAreas: string[];
    questionPatterns: string[];
    frequentlyTestedFormulas: string[];
    typicalMistakes: string[];
    solvingTricks: string[];
  };
  practiceQuestions: {
    items: AiNotePracticeQuestion[];
  };
  quickRevision: {
    definitions: string[];
    formulas: string[];
    keyProperties: string[];
    importantDifferences: string[];
    revisionPoints: string[];
  };
  topicSummary: string;
  references: string[];
  accuracyNotes?: string;
  qualityReport: AiNotesQualityReport;
}

export interface AiTutorMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
}

export interface TestAttemptRecord {
  id: string;
  ownerId: string;
  testType: 'topic' | 'subject' | 'full_mock' | 'daily' | 'weekly';
  testId: string;
  testTitle: string;
  paperCode: string;
  subjectId?: string;
  topicId?: string;
  difficulty?: string;
  totalQuestions: number;
  totalMarks: number;
  marksObtained: number;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  accuracy: number;
  timeTakenSecs: number;
  createdAt?: unknown;
}

export type BookmarkItemType = 'topic' | 'question' | 'pyq' | 'formula' | 'note';

export interface BookmarkRecord {
  id: string;
  ownerId: string;
  itemType: BookmarkItemType;
  itemId: string;
  paperCode: string;
  subjectName?: string;
  title: string;
  snippet?: string;
  createdAt?: unknown;
}

export interface PyqProgressRecord {
  ownerId: string;
  pyqId: string;
  paperCode: string;
  subjectId: string;
  examYear: number;
  isCorrect: boolean;
  selectedAnswer?: string;
  updatedAt?: unknown;
}

export interface StudySessionRecord {
  id: string;
  ownerId: string;
  dateStr: string;
  minutes: number;
  tasksCompleted: number;
  updatedAt?: unknown;
}

export interface CustomContentRecord {
  id: string;
  authorId: string;
  contentType: 'pyq' | 'question' | 'topic_note';
  paperCode: string;
  subjectId: string;
  topicId?: string;
  examYear?: number;
  questionType?: QuestionType;
  difficulty?: DifficultyLevel;
  marks?: number;
  negativeMarks?: number;
  title: string;
  body: string;
  options?: string[];
  correctAnswer?: string;
  solution?: string;
  isVerifiedOfficial: boolean;
  source?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type PyqDocumentType = 'question_paper' | 'answer_key';
export type PyqVerificationStatus =
  | 'verified_official'
  | 'pending_review'
  | 'approved_alternative'
  | 'broken'
  | 'not_found';

export interface PyqDocumentRecord {
  paperId: string;
  authorId: string;
  branch: string;
  paperCode: string;
  paperSet?: string;
  examinationYear: number;
  documentType: PyqDocumentType;
  documentTitle: string;
  pdfUrl: string;
  storagePath?: string;
  uploadedAt?: unknown;
  updatedAt?: unknown;
  isVerifiedOfficial: boolean;
  sourceUrl?: string;
  sourceDomain?: string;
  verificationStatus?: PyqVerificationStatus;
  lastCheckedAt?: string;
  isBroken?: boolean;
  httpStatus?: number;
  fileSizeBytes?: number;
}

export type OnboardingStage =
  | 'unauthenticated'
  | 'authenticated_without_paper'
  | 'paper_selected_without_timeline'
  | 'onboarding_completed';

export type NavRoute =
  | 'dashboard'
  | 'roadmap'
  | 'subjects'
  | 'topic-tests'
  | 'mock-exams'
  | 'pyqs'
  | 'analytics'
  | 'bookmarks'
  | 'profile'
  | 'settings'
  | 'paper-selection'
  | 'timeline-setup'
  | 'admin';

export interface ActiveTestConfig {
  testId: string;
  testType: 'topic' | 'subject' | 'full_mock' | 'daily' | 'weekly';
  title: string;
  paperCode: string;
  subjectId?: string;
  topicId?: string;
  dayNumber?: number;
  weekNumber?: number;
  topicIds?: string[];
  attemptNumber?: number;
  difficulty: DifficultyLevel | 'Mixed';
  durationMinutes: number;
  questions: QuestionItem[];
}
