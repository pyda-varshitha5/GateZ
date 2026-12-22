import type { User } from 'firebase/auth';
import { create } from 'zustand';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL, diagnoseFirestoreFailure } from '../firebase';
import { getAllTopicsForPaper } from '../data/syllabus';
import {
  addBookmarkDoc,
  checkIsAdminRecord,
  createCustomContentDoc,
  createOrRegenerateRoadmap,
  createPyqDocumentDoc,
  createUserProfile,
  deleteCustomContentDoc,
  deletePyqDocumentDoc,
  fetchPyqDocuments,
  fetchUserProfile,
  loadAllUserData,
  recordStudySessionDelta,
  removeBookmarkDoc,
  resetLearningProgress,
  savePyqProgressDoc,
  saveTestAttemptDoc,
  setRoadmapPausedDoc,
  toggleRoadmapTaskDoc,
  updatePyqDocumentDoc,
  updateRoadmapCompletedCount,
  updateUserProfileFields,
  upsertTopicProgressDoc,
} from '../services/firestoreService';
import type {
  ActiveTestConfig,
  BookmarkItemType,
  BookmarkRecord,
  CustomContentRecord,
  NavRoute,
  OnboardingStage,
  PyqDocumentRecord,
  PyqProgressRecord,
  RoadmapRecord,
  RoadmapTaskRecord,
  StudySessionRecord,
  TestAttemptRecord,
  TopicActivityKey,
  TopicLearningMode,
  TopicProgressRecord,
  UserProfile,
} from '../types';
import { getTodayDateStr } from '../utils/examLogic';

export interface ToastMessage {
  id: string;
  tone: 'success' | 'error' | 'info';
  text: string;
}

export interface TopicReturnContext {
  route: NavRoute;
  dayNumber?: number;
  scrollY?: number;
}

export interface RoadmapViewState {
  selectedMonth: number;
  dayFilter: 'all' | 'active' | 'completed';
  collapsedWeeks: Record<number, boolean>;
  scrollY: number;
  lastDayNumber: number | null;
}

export interface OpenTopicOptions {
  returnContext?: TopicReturnContext;
  mode?: TopicLearningMode;
}

type TopicActivityFlags = Partial<Record<TopicActivityKey, boolean>>;

const LEARNING_META_PREFIX = 'gatez_learning_meta_v1_';

function readLocalLearningMeta(uid: string): Record<string, TopicActivityFlags> {
  if (typeof window === 'undefined' || !uid) return {};
  try {
    const raw = window.localStorage.getItem(`${LEARNING_META_PREFIX}${uid}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, TopicActivityFlags>) : {};
  } catch {
    return {};
  }
}

function writeLocalLearningMeta(uid: string, map: Record<string, TopicActivityFlags>): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    window.localStorage.setItem(`${LEARNING_META_PREFIX}${uid}`, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function mergeRemoteAndLocalTopicProgress(
  uid: string,
  remote: Record<string, TopicProgressRecord>
): Record<string, TopicProgressRecord> {
  const localMeta = readLocalLearningMeta(uid);
  const merged: Record<string, TopicProgressRecord> = { ...remote };
  for (const [topicId, flags] of Object.entries(localMeta)) {
    const existing = merged[topicId];
    if (existing) {
      merged[topicId] = {
        ...existing,
        notesOpened: Boolean(existing.notesOpened || flags.notesOpened),
        lecturesWatched: Boolean(existing.lecturesWatched || flags.lecturesWatched),
        animationViewed: Boolean(existing.animationViewed || flags.animationViewed),
        practiceAttempted: Boolean(existing.practiceAttempted || flags.practiceAttempted),
      };
    }
  }
  return merged;
}

function saveActivityFlagLocally(uid: string, topicId: string, key: TopicActivityKey, val: boolean): void {
  const current = readLocalLearningMeta(uid);
  current[topicId] = { ...(current[topicId] || {}), [key]: val };
  writeLocalLearningMeta(uid, current);
}

const DEFAULT_ROADMAP_VIEW_STATE: RoadmapViewState = {
  selectedMonth: 0,
  dayFilter: 'all',
  collapsedWeeks: {},
  scrollY: 0,
  lastDayNumber: null,
};

interface AppState {
  authReady: boolean;
  firebaseUser: User | null;
  profile: UserProfile | null;
  profileSyncError: string | null;
  profileSyncConsoleUrl: string | null;
  profileSyncConsoleLabel: string | null;
  workspaceRulesError: string | null;
  workspaceRulesPaths: string[];
  isAdmin: boolean;
  loadingData: boolean;
  currentPath: string;
  activeRoute: NavRoute;
  selectedSubjectId: string | null;
  selectedTopicId: string | null;
  selectedTopicMode: TopicLearningMode;
  topicReturnContext: TopicReturnContext | null;
  roadmapViewState: RoadmapViewState;
  activeTest: ActiveTestConfig | null;

  roadmap: RoadmapRecord | null;
  tasks: RoadmapTaskRecord[];
  topicProgress: Record<string, TopicProgressRecord>;
  testAttempts: TestAttemptRecord[];
  bookmarks: BookmarkRecord[];
  pyqProgress: Record<string, PyqProgressRecord>;
  studySessions: StudySessionRecord[];
  customContent: CustomContentRecord[];
  pyqDocuments: PyqDocumentRecord[];
  loadingPyqDocs: boolean;
  toasts: ToastMessage[];

  navigateToPath: (path: string, replace?: boolean) => void;
  setRoute: (route: NavRoute) => void;
  openSubject: (subjectId: string | null) => void;
  openTopic: (subjectId: string, topicId: string, options?: OpenTopicOptions) => void;
  setSelectedTopicMode: (mode: TopicLearningMode) => void;
  closeTopicView: () => void;
  setRoadmapViewState: (
    patch:
      | Partial<RoadmapViewState>
      | ((prev: RoadmapViewState) => Partial<RoadmapViewState>)
  ) => void;
  setActiveTest: (config: ActiveTestConfig | null) => void;
  pushToast: (tone: ToastMessage['tone'], text: string) => void;
  dismissToast: (id: string) => void;

  hydrateAuthUser: (user: User | null, pendingFullName?: string) => Promise<void>;
  refreshUserData: () => Promise<void>;
  saveSelectedPaper: (paperCode: string) => Promise<boolean>;
  completeOnboarding: (
    paperCode: string,
    durationMonths: number,
    customDays?: number,
    startDate?: string,
    targetExamYear?: number
  ) => Promise<void>;
  regenerateRoadmap: (paperCode: string, durationMonths: number, customDays?: number) => Promise<void>;
  toggleTaskCompletion: (taskId: string) => Promise<void>;
  toggleTopicCompletion: (subjectId: string, chapterId: string, topicId: string) => Promise<void>;
  markTopicActivity: (
    subjectId: string,
    chapterId: string,
    topicId: string,
    activity: TopicActivityKey,
    value?: boolean
  ) => Promise<void>;
  recordTopicTime: (subjectId: string, chapterId: string, topicId: string, minutes: number) => Promise<void>;
  togglePauseRoadmap: () => Promise<void>;
  submitTestAttempt: (attempt: Omit<TestAttemptRecord, 'id' | 'ownerId' | 'createdAt'>) => Promise<TestAttemptRecord | null>;
  toggleBookmark: (input: { itemType: BookmarkItemType; itemId: string; subjectName?: string; title: string; snippet?: string }) => Promise<void>;
  recordPyqAnswer: (pyqId: string, subjectId: string, examYear: number, isCorrect: boolean, selectedAnswer: string) => Promise<void>;
  updateProfile: (fields: Partial<UserProfile>) => Promise<void>;
  resetProgress: () => Promise<void>;
  addAdminContent: (input: Omit<CustomContentRecord, 'id' | 'authorId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  deleteAdminContent: (id: string) => Promise<void>;
  loadPyqDocuments: (paperCode?: string, loadAllAdmin?: boolean) => Promise<void>;
  addPyqDocument: (input: Omit<PyqDocumentRecord, 'paperId' | 'authorId' | 'uploadedAt' | 'updatedAt'>) => Promise<PyqDocumentRecord | null>;
  updatePyqDocument: (
    paperId: string,
    updates: Partial<
      Pick<
        PyqDocumentRecord,
        | 'branch'
        | 'paperCode'
        | 'paperSet'
        | 'examinationYear'
        | 'documentType'
        | 'documentTitle'
        | 'pdfUrl'
        | 'storagePath'
        | 'isVerifiedOfficial'
        | 'sourceUrl'
        | 'sourceDomain'
        | 'verificationStatus'
        | 'lastCheckedAt'
        | 'isBroken'
        | 'httpStatus'
        | 'fileSizeBytes'
      >
    >
  ) => Promise<void>;
  deletePyqDocument: (paperId: string, storagePath?: string) => Promise<void>;
  clearSession: () => void;
}

const PROTECTED_ROUTES: ReadonlySet<NavRoute> = new Set([
  'dashboard',
  'roadmap',
  'subjects',
  'topic-tests',
  'mock-exams',
  'pyqs',
  'analytics',
  'bookmarks',
  'profile',
  'settings',
  'paper-selection',
  'timeline-setup',
  'admin',
]);

export function getSavedPaperCode(profile: UserProfile | null): string {
  if (!profile) return '';
  const code = (profile.paperCode || profile.selectedBranch || '').trim().toUpperCase();
  return code.length >= 2 ? code : '';
}

export function hasCompletedTimeline(
  profile: UserProfile | null,
  roadmap?: RoadmapRecord | null
): boolean {
  if (!profile) return false;
  const hasSavedDuration =
    Number(profile.customDays ?? 0) >= 7 ||
    Number(profile.durationMonths ?? 0) >= 1 ||
    Number(profile.roadmapDuration ?? 0) >= 1;
  const hasSavedStart = Boolean(
    (profile.roadmapStartDate && profile.roadmapStartDate.trim().length >= 8) ||
      (roadmap?.startDate && roadmap.startDate.trim().length >= 8)
  );
  const hasSavedRoadmap = Boolean(roadmap && roadmap.totalDays >= 7);
  return Boolean(
    (profile.onboardingComplete === true && (hasSavedDuration || hasSavedRoadmap)) ||
      (hasSavedStart && hasSavedDuration)
  );
}

export function getOnboardingStage(
  firebaseUser: User | null,
  profile: UserProfile | null,
  roadmap?: RoadmapRecord | null
): OnboardingStage {
  if (!firebaseUser) return 'unauthenticated';
  if (!getSavedPaperCode(profile)) return 'authenticated_without_paper';
  if (!hasCompletedTimeline(profile, roadmap)) return 'paper_selected_without_timeline';
  return 'onboarding_completed';
}

export function getOnboardingDestinationRoute(
  firebaseUser: User | null,
  profile: UserProfile | null,
  roadmap?: RoadmapRecord | null
): NavRoute {
  const stage = getOnboardingStage(firebaseUser, profile, roadmap);
  if (stage === 'authenticated_without_paper') return 'paper-selection';
  if (stage === 'paper_selected_without_timeline') return 'timeline-setup';
  return 'dashboard';
}

export function normalizeAppPath(pathname?: string): string {
  const raw = (pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '/'))
    .trim()
    .toLowerCase();
  if (!raw || raw === '/') return '/';
  const cleaned = `/${raw.replace(/^\/+|\/+$/g, '')}`;
  return cleaned || '/';
}

export function resolveProtectedRouteFromPath(pathname?: string): NavRoute | null {
  const normalized = normalizeAppPath(pathname);
  if (normalized === '/') return null;
  const raw = normalized.slice(1);
  if (PROTECTED_ROUTES.has(raw as NavRoute)) {
    return raw as NavRoute;
  }
  return null;
}

let pendingRegistrationName: string | null = null;
let activeHydrationUid: string | null = null;
let activeHydrationPromise: Promise<void> | null = null;

export function setPendingRegistrationName(name: string | null): void {
  pendingRegistrationName = name && name.trim() ? name.trim() : null;
}

export const useAppStore = create<AppState>((set, get) => ({
  authReady: false,
  firebaseUser: null,
  profile: null,
  profileSyncError: null,
  profileSyncConsoleUrl: null,
  profileSyncConsoleLabel: null,
  workspaceRulesError: null,
  workspaceRulesPaths: [],
  isAdmin: false,
  loadingData: false,
  currentPath: normalizeAppPath(),
  activeRoute: resolveProtectedRouteFromPath() || 'dashboard',
  selectedSubjectId: null,
  selectedTopicId: null,
  selectedTopicMode: 'notes',
  topicReturnContext: null,
  roadmapViewState: { ...DEFAULT_ROADMAP_VIEW_STATE },
  activeTest: null,

  roadmap: null,
  tasks: [],
  topicProgress: {},
  testAttempts: [],
  bookmarks: [],
  pyqProgress: {},
  studySessions: [],
  customContent: [],
  pyqDocuments: [],
  loadingPyqDocs: false,
  toasts: [],

  navigateToPath: (path, replace = false) => {
    const normalized = normalizeAppPath(path);
    const matched = resolveProtectedRouteFromPath(normalized);
    if (matched) {
      set({ currentPath: normalized, activeRoute: matched });
    } else {
      set({ currentPath: normalized });
    }
    if (typeof window !== 'undefined' && window.location.pathname !== normalized) {
      if (replace) {
        window.history.replaceState(null, '', normalized);
      } else {
        window.history.pushState(null, '', normalized);
      }
    }
  },

  setRoute: (route) => {
    const targetPath = `/${route}`;
    const hadRoadmapTopic = get().topicReturnContext?.route === 'roadmap';
    const resetSubject = hadRoadmapTopic || route === 'subjects';
    set({
      activeRoute: route,
      currentPath: targetPath,
      selectedTopicId: null,
      selectedTopicMode: 'notes',
      topicReturnContext: null,
      ...(resetSubject ? { selectedSubjectId: null } : {}),
    });
    if (
      typeof window !== 'undefined' &&
      (window.location.pathname !== targetPath || window.location.search)
    ) {
      window.history.pushState(null, '', targetPath);
    }
  },

  openSubject: (subjectId) => {
    set({
      activeRoute: 'subjects',
      currentPath: '/subjects',
      selectedSubjectId: subjectId,
      selectedTopicId: null,
      selectedTopicMode: 'notes',
      topicReturnContext: null,
    });
    if (
      typeof window !== 'undefined' &&
      (window.location.pathname !== '/subjects' || window.location.search)
    ) {
      window.history.pushState(null, '', '/subjects');
    }
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  },

  setRoadmapViewState: (patch) => {
    set((state) => {
      const nextPatch = typeof patch === 'function' ? patch(state.roadmapViewState) : patch;
      return {
        roadmapViewState: {
          ...state.roadmapViewState,
          ...nextPatch,
        },
      };
    });
  },

  setSelectedTopicMode: (mode) => {
    set({ selectedTopicMode: mode });
    if (typeof window !== 'undefined' && get().topicReturnContext?.route === 'roadmap') {
      const params = new URLSearchParams(window.location.search);
      if (params.has('topic')) {
        if (mode === 'notes') params.delete('mode');
        else params.set('mode', mode);
        window.history.replaceState(window.history.state, '', `/roadmap?${params.toString()}`);
      }
    }
  },

  openTopic: (subjectId, topicId, options) => {
    const returnContext = options?.returnContext ?? null;
    const mode: TopicLearningMode = options?.mode ?? 'notes';
    const isFromRoadmap = returnContext?.route === 'roadmap';

    if (isFromRoadmap) {
      const alreadyInsideRoadmapTopic =
        get().selectedTopicId !== null && get().topicReturnContext?.route === 'roadmap';
      const prevRoadmapState = get().roadmapViewState;
      const savedScrollY =
        typeof returnContext.scrollY === 'number'
          ? returnContext.scrollY
          : prevRoadmapState.scrollY;
      const savedDayNumber = returnContext.dayNumber ?? prevRoadmapState.lastDayNumber;

      set({
        activeRoute: 'roadmap',
        currentPath: '/roadmap',
        selectedSubjectId: subjectId,
        selectedTopicId: topicId,
        selectedTopicMode: mode,
        topicReturnContext: {
          route: 'roadmap',
          dayNumber: savedDayNumber ?? undefined,
          scrollY: savedScrollY,
        },
        roadmapViewState: {
          ...prevRoadmapState,
          scrollY: savedScrollY,
          lastDayNumber: savedDayNumber ?? null,
        },
      });

      if (typeof window !== 'undefined') {
        const params = new URLSearchParams();
        if (savedDayNumber != null) params.set('day', String(savedDayNumber));
        params.set('topic', topicId);
        if (mode !== 'notes') params.set('mode', mode);
        const nextUrl = `/roadmap?${params.toString()}`;
        const currentUrl = `${window.location.pathname}${window.location.search}`;
        if (currentUrl !== nextUrl) {
          const prevHistoryState = window.history.state as {
            gatezFromRoadmapList?: boolean;
          } | null;
          const historyState = {
            gatezTopicFrom: 'roadmap',
            gatezFromRoadmapList: alreadyInsideRoadmapTopic
              ? Boolean(prevHistoryState?.gatezFromRoadmapList)
              : true,
            dayNumber: savedDayNumber ?? null,
            topicId,
            mode,
          };
          if (alreadyInsideRoadmapTopic) {
            window.history.replaceState(historyState, '', nextUrl);
          } else {
            window.history.pushState(historyState, '', nextUrl);
          }
        }
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    } else {
      set({
        activeRoute: 'subjects',
        currentPath: '/subjects',
        selectedSubjectId: subjectId,
        selectedTopicId: topicId,
        selectedTopicMode: mode,
        topicReturnContext: returnContext,
      });
      if (
        typeof window !== 'undefined' &&
        (window.location.pathname !== '/subjects' || window.location.search)
      ) {
        window.history.pushState(null, '', '/subjects');
      }
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    }

    const { profile, firebaseUser } = get();
    if (firebaseUser && profile) {
      void updateUserProfileFields(firebaseUser.uid, { lastSubjectId: subjectId, lastTopicId: topicId });
      set({ profile: { ...profile, lastSubjectId: subjectId, lastTopicId: topicId } });
    }
  },

  closeTopicView: () => {
    const returnContext = get().topicReturnContext;
    if (!returnContext) {
      set({ selectedTopicId: null });
      return;
    }

    const targetRoute = returnContext.route;
    const targetPath = `/${targetRoute}`;
    set({
      activeRoute: targetRoute,
      currentPath: targetPath,
      selectedTopicId: null,
      topicReturnContext: null,
      ...(targetRoute !== 'subjects' ? { selectedSubjectId: null } : {}),
    });

    if (typeof window !== 'undefined') {
      const historyState = window.history.state as { gatezFromRoadmapList?: boolean } | null;
      if (targetRoute === 'roadmap' && historyState?.gatezFromRoadmapList === true) {
        window.history.back();
      } else if (window.location.pathname !== targetPath || window.location.search) {
        window.history.replaceState(null, '', targetPath);
      }
    }
  },

  setActiveTest: (config) => set({ activeTest: config }),

  pushToast: (tone, text) => {
    const id = `t_${Date.now()}_${Math.random()}`;
    set((s) => ({ toasts: [...s.toasts.slice(-2), { id, tone, text }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 3600);
  },

  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  clearSession: () =>
    set({
      firebaseUser: null,
      profile: null,
      profileSyncError: null,
      profileSyncConsoleUrl: null,
      profileSyncConsoleLabel: null,
      workspaceRulesError: null,
      workspaceRulesPaths: [],
      isAdmin: false,
      loadingData: false,
      activeRoute: 'dashboard',
      selectedSubjectId: null,
      selectedTopicId: null,
      selectedTopicMode: 'notes',
      topicReturnContext: null,
      roadmapViewState: { ...DEFAULT_ROADMAP_VIEW_STATE },
      activeTest: null,
      roadmap: null,
      tasks: [],
      topicProgress: {},
      testAttempts: [],
      bookmarks: [],
      pyqProgress: {},
      studySessions: [],
      customContent: [],
      pyqDocuments: [],
      loadingPyqDocs: false,
    }),

  hydrateAuthUser: async (user, pendingFullName) => {
    if (!user) {
      pendingRegistrationName = null;
      activeHydrationUid = null;
      activeHydrationPromise = null;
      get().clearSession();
      set({ authReady: true });
      return;
    }

    const capturedName = (pendingFullName || pendingRegistrationName || '').trim() || undefined;
    if (pendingFullName || pendingRegistrationName) {
      pendingRegistrationName = null;
    }

    // Deduplicate concurrent hydration calls triggered by onAuthStateChanged + login/register handlers
    if (activeHydrationUid === user.uid && activeHydrationPromise) {
      return activeHydrationPromise;
    }

    activeHydrationUid = user.uid;
    activeHydrationPromise = (async () => {
      set({
        firebaseUser: user,
        loadingData: true,
        profileSyncError: null,
        profileSyncConsoleUrl: null,
        profileSyncConsoleLabel: null,
      });
      try {
        let profile = await fetchUserProfile(user.uid);
        const safeGooglePhoto =
          user.photoURL && /^https?:\/\//i.test(user.photoURL.trim())
            ? user.photoURL.trim().slice(0, 500)
            : '';

        if (!profile) {
          profile = await createUserProfile(
            user.uid,
            capturedName || user.displayName || user.email?.split('@')[0] || 'GATE Aspirant',
            user.email || 'student@gatez.app',
            safeGooglePhoto || undefined
          );
        }

        const isBootstrapped =
          user.emailVerified && user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
        const hasAdminDoc = isBootstrapped ? true : await checkIsAdminRecord(user.uid);

        const profilePatches: Partial<{ fullName: string; photoURL: string }> = {};
        if (capturedName && profile.fullName !== capturedName) {
          profilePatches.fullName = capturedName;
        }
        if (safeGooglePhoto && profile.photoURL !== safeGooglePhoto) {
          profilePatches.photoURL = safeGooglePhoto;
        }
        if (Object.keys(profilePatches).length > 0) {
          try {
            await updateUserProfileFields(user.uid, profilePatches);
            profile = { ...profile, ...profilePatches };
          } catch (patchErr) {
            // Non-blocking: preserve sign-in even if remote rules haven't been updated for optional photoURL yet
            console.warn('Optional profile metadata sync skipped:', patchErr);
          }
        }

        const isAdmin = isBootstrapped || hasAdminDoc || profile.role === 'admin';
        const urlRoute = resolveProtectedRouteFromPath();
        const candidateRoute = get().profile ? get().activeRoute : (urlRoute || 'dashboard');
        const nextRoute: NavRoute = candidateRoute === 'admin' && !isAdmin ? 'dashboard' : candidateRoute;

        try {
          const data = await loadAllUserData(user.uid, profile.paperCode);
          const projectId = auth.app.options.projectId || 'gatez-ec39b';
          const shortDenied = data.deniedPaths.map((p) => p.split('/').pop() || p);
          const rulesMessage =
            data.deniedPaths.length > 0
              ? `Firestore security rules on ${projectId} are blocking access to your study collections (${shortDenied.join(', ')}). Copy and publish firestore.rules in Firebase Console to restore saving and loading.`
              : null;
          set({
            profile,
            profileSyncError: null,
            profileSyncConsoleUrl: null,
            profileSyncConsoleLabel: null,
            workspaceRulesError: rulesMessage,
            workspaceRulesPaths: shortDenied,
            isAdmin,
            activeRoute: nextRoute,
            roadmap: data.roadmap,
            tasks: data.tasks,
            topicProgress: mergeRemoteAndLocalTopicProgress(user.uid, data.topicProgress),
            testAttempts: data.testAttempts,
            bookmarks: data.bookmarks,
            pyqProgress: data.pyqProgress,
            studySessions: data.studySessions,
            customContent: data.customContent,
            authReady: true,
            loadingData: false,
          });
        } catch (dataErr) {
          console.error('Failed to load workspace data:', dataErr);
          const rawDataMsg = dataErr instanceof Error ? dataErr.message.toLowerCase() : String(dataErr).toLowerCase();
          const projectId = auth.app.options.projectId || 'gatez-ec39b';
          const isRulesErr =
            rawDataMsg.includes('missing or insufficient permissions') || rawDataMsg.includes('permission-denied');
          const errMsg = isRulesErr
            ? `Firestore security rules on ${projectId} blocked reading study data. Copy and publish firestore.rules in Firebase Console → Firestore Database → Rules.`
            : 'Signed in, but some study data could not load. Please refresh.';
          set({
            profile,
            profileSyncError: null,
            profileSyncConsoleUrl: null,
            profileSyncConsoleLabel: null,
            workspaceRulesError: isRulesErr ? errMsg : null,
            workspaceRulesPaths: isRulesErr ? ['roadmaps', 'roadmapTasks', 'topicProgress', 'testAttempts', 'bookmarks', 'pyqProgress', 'studySessions'] : [],
            isAdmin,
            activeRoute: nextRoute,
            authReady: true,
            loadingData: false,
          });
          get().pushToast('error', errMsg);
        }
      } catch (err) {
        console.error('Failed to hydrate user profile:', err);
        const rawMessage = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
        const projectId = auth.app.options.projectId || 'gatez-ec39b';
        let syncMessage = `Unable to sync your GateZ profile from Firestore (${projectId}). Please try again.`;
        let consoleUrl: string | null = `https://console.firebase.google.com/project/${projectId}/firestore`;
        let consoleLabel: string | null = 'Open Firestore Console';

        if (rawMessage.includes('client is offline') || rawMessage.includes('unavailable')) {
          const diagnostic = await diagnoseFirestoreFailure(user.uid);
          syncMessage = diagnostic.message;
          consoleUrl = diagnostic.consoleUrl;
          consoleLabel = diagnostic.consoleLabel;
        } else if (rawMessage.includes('permission-denied') || rawMessage.includes('missing or insufficient permissions')) {
          syncMessage = `Firestore access was denied on ${projectId}. Publish firestore.rules in Firebase Console under Firestore Database → Rules.`;
          consoleUrl = `https://console.firebase.google.com/project/${projectId}/firestore/rules`;
          consoleLabel = 'Open Firestore Rules';
        }
        set({
          authReady: true,
          loadingData: false,
          profileSyncError: syncMessage,
          profileSyncConsoleUrl: consoleUrl,
          profileSyncConsoleLabel: consoleLabel,
        });
        get().pushToast('error', syncMessage);
      } finally {
        if (activeHydrationUid === user.uid) {
          activeHydrationUid = null;
          activeHydrationPromise = null;
        }
      }
    })();

    return activeHydrationPromise;
  },

  refreshUserData: async () => {
    const uid = get().firebaseUser?.uid;
    if (!uid) return;
    set({ loadingData: true });
    try {
      const data = await loadAllUserData(uid, get().profile?.paperCode);
      const projectId = auth.app.options.projectId || 'gatez-ec39b';
      const shortDenied = data.deniedPaths.map((p) => p.split('/').pop() || p);
      const rulesMessage =
        data.deniedPaths.length > 0
          ? `Firestore security rules on ${projectId} are blocking access to your study collections (${shortDenied.join(', ')}). Copy and publish firestore.rules in Firebase Console to restore saving and loading.`
          : null;
      set({
        roadmap: data.roadmap,
        tasks: data.tasks,
        topicProgress: mergeRemoteAndLocalTopicProgress(uid, data.topicProgress),
        testAttempts: data.testAttempts,
        bookmarks: data.bookmarks,
        pyqProgress: data.pyqProgress,
        studySessions: data.studySessions,
        customContent: data.customContent,
        workspaceRulesError: rulesMessage,
        workspaceRulesPaths: shortDenied,
        loadingData: false,
      });
      if (!rulesMessage) {
        get().pushToast('success', 'Workspace synced with Firestore.');
      }
    } catch {
      set({ loadingData: false });
      get().pushToast('error', 'Could not refresh workspace data.');
    }
  },

  saveSelectedPaper: async (paperCode) => {
    const { firebaseUser, profile } = get();
    if (!firebaseUser || !profile) return false;
    const cleanCode = paperCode.trim().toUpperCase().slice(0, 8);
    if (cleanCode.length < 2) {
      get().pushToast('error', 'Please select a valid GATE paper.');
      return false;
    }
    try {
      await updateUserProfileFields(firebaseUser.uid, {
        paperCode: cleanCode,
        selectedBranch: cleanCode,
      });
      set({
        profile: {
          ...profile,
          paperCode: cleanCode,
          selectedBranch: cleanCode,
        },
        activeRoute: 'timeline-setup',
        currentPath: '/timeline-setup',
      });
      if (typeof window !== 'undefined' && window.location.pathname !== '/timeline-setup') {
        window.history.pushState(null, '', '/timeline-setup');
      }
      return true;
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
      const projectId = auth.app.options.projectId || 'gatez-ec39b';
      if (rawMsg.includes('missing or insufficient permissions') || rawMsg.includes('permission-denied')) {
        get().pushToast(
          'error',
          `Firestore rules on ${projectId} blocked saving your paper selection. Publish firestore.rules in Firebase Console.`
        );
      } else {
        get().pushToast('error', 'Could not save your selected paper. Please try again.');
      }
      return false;
    }
  },

  completeOnboarding: async (paperCode, durationMonths, customDays, startDate, targetExamYear) => {
    const { firebaseUser, profile, loadingData } = get();
    if (!firebaseUser || !profile || loadingData) return;
    set({ loadingData: true });
    try {
      const { roadmap, tasks } = await createOrRegenerateRoadmap(
        firebaseUser.uid,
        paperCode,
        durationMonths,
        customDays,
        startDate,
        targetExamYear
      );
      set({
        roadmap,
        tasks,
        profile: {
          ...profile,
          paperCode,
          examYear: roadmap.examYear,
          durationMonths,
          customDays: roadmap.totalDays,
          roadmapStartDate: roadmap.startDate,
          selectedBranch: paperCode,
          targetYear: roadmap.examYear,
          roadmapDuration: durationMonths,
          onboardingComplete: true,
          isPaused: false,
        },
        workspaceRulesError: null,
        workspaceRulesPaths: [],
        activeRoute: 'dashboard',
        currentPath: '/dashboard',
        loadingData: false,
      });
      if (typeof window !== 'undefined' && window.location.pathname !== '/dashboard') {
        window.history.replaceState(null, '', '/dashboard');
      }
      get().pushToast('success', `Personalized GATE ${paperCode} roadmap ready with all ${roadmap.totalTopics} topics.`);
    } catch (err) {
      set({ loadingData: false });
      const rawMsg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
      const projectId = auth.app.options.projectId || 'gatez-ec39b';
      if (rawMsg.includes('missing or insufficient permissions') || rawMsg.includes('permission-denied')) {
        const msg = `Firestore rules on ${projectId} blocked roadmap creation. Paste and publish firestore.rules in Firebase Console → Firestore Database → Rules.`;
        set({ workspaceRulesError: msg });
        get().pushToast('error', msg);
      } else {
        get().pushToast('error', 'Could not generate roadmap. Please retry.');
      }
    }
  },

  regenerateRoadmap: async (paperCode, durationMonths, customDays) => {
    const { firebaseUser, profile, loadingData } = get();
    if (!firebaseUser || !profile || loadingData) return;
    set({ loadingData: true });
    try {
      const { roadmap, tasks } = await createOrRegenerateRoadmap(
        firebaseUser.uid,
        paperCode,
        durationMonths,
        customDays
      );

      // Clear active learning progress & streak immediately while keeping testAttempts, bookmarks & pyqProgress
      set({
        roadmap,
        tasks,
        topicProgress: {},
        studySessions: [],
        selectedSubjectId: null,
        selectedTopicId: null,
        topicReturnContext: null,
        roadmapViewState: { ...DEFAULT_ROADMAP_VIEW_STATE },
        profile: {
          ...profile,
          paperCode,
          examYear: roadmap.examYear,
          durationMonths,
          customDays: roadmap.totalDays,
          roadmapStartDate: roadmap.startDate,
          selectedBranch: paperCode,
          targetYear: roadmap.examYear,
          roadmapDuration: durationMonths,
          onboardingComplete: true,
          isPaused: false,
          streakDays: 0,
          lastStudyDate: '',
          studyHoursTotal: 0,
          lastTopicId: '',
          lastSubjectId: '',
        },
        loadingData: false,
      });
      get().pushToast(
        'success',
        `New ${roadmap.totalDays}-day roadmap generated for GATE ${paperCode}. Progress reset; test history preserved.`
      );
    } catch {
      set({ loadingData: false });
      get().pushToast('error', 'Failed to regenerate roadmap.');
    }
  },

  toggleTaskCompletion: async (taskId) => {
    const { firebaseUser, tasks, roadmap, profile, topicProgress, studySessions } = get();
    if (!firebaseUser || !profile) return;
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;

    const nextCompleted = !task.completed;
    // Optimistic update
    const updatedTasks = tasks.map((t) => (t.id === taskId ? { ...t, completed: nextCompleted } : t));
    set({ tasks: updatedTasks });

    try {
      await toggleRoadmapTaskDoc(firebaseUser.uid, taskId, nextCompleted);

      // If this is a 'study' task, sync topicProgress immediately
      if (task.taskType === 'study') {
        const existingTp = topicProgress[task.topicId];
        const nextTp: TopicProgressRecord = {
          ownerId: firebaseUser.uid,
          paperCode: profile.paperCode || 'CS',
          subjectId: task.subjectId,
          chapterId: task.chapterId,
          topicId: task.topicId,
          completed: nextCompleted,
          timeSpentMins: existingTp?.timeSpentMins ?? (nextCompleted ? Math.min(task.durationMins, 45) : 0),
          lastVisitedAt: new Date().toISOString(),
          notesOpened: existingTp?.notesOpened,
          lecturesWatched: existingTp?.lecturesWatched,
          animationViewed: existingTp?.animationViewed,
          practiceAttempted: existingTp?.practiceAttempted,
        };
        await upsertTopicProgressDoc(firebaseUser.uid, nextTp, Boolean(existingTp));
        const newMap = { ...topicProgress, [task.topicId]: nextTp };
        set({ topicProgress: newMap });

        if (roadmap) {
          const allIds = new Set(getAllTopicsForPaper(roadmap.paperCode).map((t) => t.topic.id));
          const compCount = Object.values(newMap).filter((tp) => tp.completed && allIds.has(tp.topicId)).length;
          await updateRoadmapCompletedCount(firebaseUser.uid, roadmap.id, compCount);
          set({ roadmap: { ...roadmap, completedTopics: compCount } });
        }
      }

      // Log study session + streak on completion
      if (nextCompleted) {
        const today = getTodayDateStr();
        const existingSession = studySessions.find((s) => s.dateStr === today);
        const updatedSession = await recordStudySessionDelta(
          firebaseUser.uid,
          Math.min(task.durationMins, 60),
          1,
          existingSession
        );
        const nextSessions = existingSession
          ? studySessions.map((s) => (s.dateStr === today ? updatedSession : s))
          : [...studySessions, updatedSession];
        const nextStreak =
          profile.lastStudyDate === today ? (profile.streakDays || 1) : (profile.streakDays || 0) + 1;
        const nextHours = (profile.studyHoursTotal || 0) + Math.min(task.durationMins, 60) / 60;
        await updateUserProfileFields(firebaseUser.uid, {
          streakDays: nextStreak,
          lastStudyDate: today,
          studyHoursTotal: nextHours,
        });
        set({
          studySessions: nextSessions,
          profile: { ...profile, streakDays: nextStreak, lastStudyDate: today, studyHoursTotal: nextHours },
        });
      }
    } catch {
      // Revert optimistic toggle
      set({ tasks });
      get().pushToast('error', 'Could not update task status.');
    }
  },

  toggleTopicCompletion: async (subjectId, chapterId, topicId) => {
    const { firebaseUser, profile, topicProgress, tasks, roadmap } = get();
    if (!firebaseUser || !profile) return;
    const existing = topicProgress[topicId];
    const nextCompleted = !(existing?.completed ?? false);

    const nextTp: TopicProgressRecord = {
      ownerId: firebaseUser.uid,
      paperCode: profile.paperCode || 'CS',
      subjectId,
      chapterId,
      topicId,
      completed: nextCompleted,
      timeSpentMins: existing?.timeSpentMins ?? 0,
      notesOpened: existing?.notesOpened,
      lecturesWatched: existing?.lecturesWatched,
      animationViewed: existing?.animationViewed,
      practiceAttempted: existing?.practiceAttempted,
      lastVisitedAt: new Date().toISOString(),
    };
    const nextMap = { ...topicProgress, [topicId]: nextTp };
    set({ topicProgress: nextMap });

    try {
      await upsertTopicProgressDoc(firebaseUser.uid, nextTp, Boolean(existing));

      // Sync corresponding study task in roadmap
      const matchingTasks = tasks.filter((t) => t.topicId === topicId && t.taskType === 'study');
      for (const mt of matchingTasks) {
        if (mt.completed !== nextCompleted) {
          await toggleRoadmapTaskDoc(firebaseUser.uid, mt.id, nextCompleted);
        }
      }
      if (matchingTasks.length > 0) {
        set({
          tasks: tasks.map((t) =>
            t.topicId === topicId && t.taskType === 'study' ? { ...t, completed: nextCompleted } : t
          ),
        });
      }

      if (roadmap) {
        const allIds = new Set(getAllTopicsForPaper(roadmap.paperCode).map((t) => t.topic.id));
        const compCount = Object.values(nextMap).filter((tp) => tp.completed && allIds.has(tp.topicId)).length;
        await updateRoadmapCompletedCount(firebaseUser.uid, roadmap.id, compCount);
        set({ roadmap: { ...roadmap, completedTopics: compCount } });
      }

      get().pushToast('success', nextCompleted ? 'Topic marked as completed.' : 'Topic marked as pending.');
    } catch (err) {
      set({ topicProgress });
      const rawMsg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
      if (rawMsg.includes('missing or insufficient permissions') || rawMsg.includes('permission-denied')) {
        const projectId = auth.app.options.projectId || 'gatez-ec39b';
        set({
          workspaceRulesError: `Firestore security rules on ${projectId} blocked saving topic progress. Copy and publish firestore.rules in Firebase Console → Firestore Database → Rules.`,
        });
        get().pushToast('error', `Permission denied on ${projectId}. Publish firestore.rules to save topic progress.`);
      } else {
        get().pushToast('error', 'Failed to update topic progress.');
      }
    }
  },

  markTopicActivity: async (subjectId, chapterId, topicId, activity, value = true) => {
    const { firebaseUser, profile, topicProgress, workspaceRulesError } = get();
    if (!firebaseUser || !profile) return;
    const existing = topicProgress[topicId];
    const currentFlag = Boolean(existing?.[activity]);
    if (currentFlag === value) return;

    // Persist locally immediately so refresh keeps activity state even before remote rules update
    saveActivityFlagLocally(firebaseUser.uid, topicId, activity, value);

    const nextTp: TopicProgressRecord = {
      ownerId: firebaseUser.uid,
      paperCode: profile.paperCode || 'CS',
      subjectId,
      chapterId,
      topicId,
      completed: existing?.completed ?? false, // STRICTLY never auto-completes a topic!
      timeSpentMins: existing?.timeSpentMins ?? 0,
      notesOpened: existing?.notesOpened ?? false,
      lecturesWatched: existing?.lecturesWatched ?? false,
      animationViewed: existing?.animationViewed ?? false,
      practiceAttempted: existing?.practiceAttempted ?? false,
      [activity]: value,
      lastVisitedAt: new Date().toISOString(),
    };
    set({ topicProgress: { ...topicProgress, [topicId]: nextTp } });

    if (workspaceRulesError) return;
    try {
      await upsertTopicProgressDoc(firebaseUser.uid, nextTp, Boolean(existing));
    } catch {
      // Non-blocking: local state & localStorage remain preserved
    }
  },

  recordTopicTime: async (subjectId, chapterId, topicId, minutes) => {
    const { firebaseUser, profile, topicProgress, studySessions, workspaceRulesError } = get();
    if (!firebaseUser || !profile || minutes <= 0 || workspaceRulesError) return;
    const existing = topicProgress[topicId];
    const nextTp: TopicProgressRecord = {
      ownerId: firebaseUser.uid,
      paperCode: profile.paperCode || 'CS',
      subjectId,
      chapterId,
      topicId,
      completed: existing?.completed ?? false,
      timeSpentMins: (existing?.timeSpentMins ?? 0) + minutes,
      notesOpened: existing?.notesOpened,
      lecturesWatched: existing?.lecturesWatched,
      animationViewed: existing?.animationViewed,
      practiceAttempted: existing?.practiceAttempted,
      lastVisitedAt: new Date().toISOString(),
    };
    try {
      await upsertTopicProgressDoc(firebaseUser.uid, nextTp, Boolean(existing));
      set({ topicProgress: { ...topicProgress, [topicId]: nextTp } });

      const today = getTodayDateStr();
      const existingSession = studySessions.find((s) => s.dateStr === today);
      const updatedSession = await recordStudySessionDelta(firebaseUser.uid, minutes, 0, existingSession);
      const nextSessions = existingSession
        ? studySessions.map((s) => (s.dateStr === today ? updatedSession : s))
        : [...studySessions, updatedSession];
      const nextHours = (profile.studyHoursTotal || 0) + minutes / 60;
      await updateUserProfileFields(firebaseUser.uid, { studyHoursTotal: nextHours, lastStudyDate: today });
      set({ studySessions: nextSessions, profile: { ...profile, studyHoursTotal: nextHours, lastStudyDate: today } });
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
      if (rawMsg.includes('missing or insufficient permissions') || rawMsg.includes('permission-denied')) {
        const projectId = auth.app.options.projectId || 'gatez-ec39b';
        set({
          workspaceRulesError: `Firestore security rules on ${projectId} blocked saving topic progress. Copy and publish firestore.rules in Firebase Console → Firestore Database → Rules.`,
        });
      }
    }
  },

  togglePauseRoadmap: async () => {
    const { firebaseUser, roadmap, profile } = get();
    if (!firebaseUser || !roadmap || !profile) return;
    const nextPaused = !roadmap.isPaused;
    try {
      await setRoadmapPausedDoc(firebaseUser.uid, roadmap.id, nextPaused);
      set({
        roadmap: { ...roadmap, isPaused: nextPaused },
        profile: { ...profile, isPaused: nextPaused },
      });
      get().pushToast('info', nextPaused ? 'Roadmap paused. Take a breather!' : 'Roadmap resumed.');
    } catch {
      get().pushToast('error', 'Could not update roadmap state.');
    }
  },

  submitTestAttempt: async (attempt) => {
    const { firebaseUser, testAttempts, profile, studySessions } = get();
    if (!firebaseUser || !profile) return null;
    try {
      const saved = await saveTestAttemptDoc(firebaseUser.uid, attempt);
      set({ testAttempts: [saved, ...testAttempts] });

      const mins = Math.max(1, Math.round(attempt.timeTakenSecs / 60));
      const today = getTodayDateStr();
      const existingSession = studySessions.find((s) => s.dateStr === today);
      const updatedSession = await recordStudySessionDelta(firebaseUser.uid, mins, 0, existingSession);
      const nextSessions = existingSession
        ? studySessions.map((s) => (s.dateStr === today ? updatedSession : s))
        : [...studySessions, updatedSession];
      const nextHours = (profile.studyHoursTotal || 0) + mins / 60;
      await updateUserProfileFields(firebaseUser.uid, { studyHoursTotal: nextHours, lastStudyDate: today });
      set({ studySessions: nextSessions, profile: { ...profile, studyHoursTotal: nextHours, lastStudyDate: today } });

      get().pushToast('success', 'Test submitted and saved to your history.');
      return saved;
    } catch {
      get().pushToast('error', 'Could not save test attempt.');
      return null;
    }
  },

  toggleBookmark: async (input) => {
    const { firebaseUser, profile, bookmarks } = get();
    if (!firebaseUser || !profile) return;
    const existing = bookmarks.find((b) => b.itemType === input.itemType && b.itemId === input.itemId);
    try {
      if (existing) {
        await removeBookmarkDoc(firebaseUser.uid, existing.id);
        set({ bookmarks: bookmarks.filter((b) => b.id !== existing.id) });
        get().pushToast('info', 'Bookmark removed.');
      } else {
        const added = await addBookmarkDoc(firebaseUser.uid, {
          ...input,
          paperCode: profile.paperCode || 'CS',
        });
        set({ bookmarks: [added, ...bookmarks.filter((b) => b.id !== added.id)] });
        get().pushToast('success', 'Saved to bookmarks.');
      }
    } catch {
      get().pushToast('error', 'Could not update bookmark.');
    }
  },

  recordPyqAnswer: async (pyqId, subjectId, examYear, isCorrect, selectedAnswer) => {
    const { firebaseUser, profile, pyqProgress } = get();
    if (!firebaseUser || !profile) return;
    const existing = pyqProgress[pyqId];
    const nextRec: PyqProgressRecord = {
      ownerId: firebaseUser.uid,
      pyqId,
      paperCode: profile.paperCode || 'CS',
      subjectId,
      examYear,
      isCorrect,
      selectedAnswer,
    };
    try {
      await savePyqProgressDoc(
        firebaseUser.uid,
        pyqId,
        nextRec.paperCode,
        subjectId,
        examYear,
        isCorrect,
        selectedAnswer,
        Boolean(existing)
      );
      set({ pyqProgress: { ...pyqProgress, [pyqId]: nextRec } });
    } catch {
      get().pushToast('error', 'Could not save PYQ attempt.');
    }
  },

  updateProfile: async (fields) => {
    const { firebaseUser, profile } = get();
    if (!firebaseUser || !profile) return;
    try {
      await updateUserProfileFields(firebaseUser.uid, fields);
      set({ profile: { ...profile, ...fields } });
      get().pushToast('success', 'Profile settings updated.');
    } catch {
      get().pushToast('error', 'Could not update profile.');
    }
  },

  resetProgress: async () => {
    const { firebaseUser, tasks, roadmap, profile } = get();
    if (!firebaseUser || !profile) return;
    set({ loadingData: true });
    try {
      await resetLearningProgress(firebaseUser.uid);
      if (roadmap) {
        await updateRoadmapCompletedCount(firebaseUser.uid, roadmap.id, 0);
      }
      writeLocalLearningMeta(firebaseUser.uid, {});
      set({
        topicProgress: {},
        tasks: tasks.map((t) => ({ ...t, completed: false })),
        roadmap: roadmap ? { ...roadmap, completedTopics: 0 } : null,
        profile: { ...profile, studyHoursTotal: 0, streakDays: 0 },
        loadingData: false,
      });
      get().pushToast('info', 'Learning progress reset. Test history was preserved.');
    } catch {
      set({ loadingData: false });
      get().pushToast('error', 'Could not reset progress.');
    }
  },

  addAdminContent: async (input) => {
    const { firebaseUser, customContent } = get();
    if (!firebaseUser) return;
    const saved = await createCustomContentDoc(firebaseUser.uid, input);
    set({ customContent: [saved, ...customContent] });
    get().pushToast('success', 'Content saved to database.');
  },

  deleteAdminContent: async (id) => {
    await deleteCustomContentDoc(id);
    set((s) => ({ customContent: s.customContent.filter((c) => c.id !== id) }));
    get().pushToast('info', 'Content entry deleted.');
  },

  loadPyqDocuments: async (paperCode, loadAllAdmin = false) => {
    if (!get().firebaseUser) {
      set({ pyqDocuments: [], loadingPyqDocs: false });
      return;
    }
    set({ loadingPyqDocs: true });
    try {
      const docs = await fetchPyqDocuments(paperCode, loadAllAdmin);
      set({ pyqDocuments: docs, loadingPyqDocs: false });
    } catch {
      set({ loadingPyqDocs: false });
      get().pushToast('error', 'Could not load PYQ PDF documents.');
    }
  },

  addPyqDocument: async (input) => {
    const { firebaseUser, pyqDocuments } = get();
    if (!firebaseUser) return null;
    const saved = await createPyqDocumentDoc(firebaseUser.uid, input);
    const nextList = [saved, ...pyqDocuments].sort((a, b) => {
      if (b.examinationYear !== a.examinationYear) return b.examinationYear - a.examinationYear;
      if (a.paperCode !== b.paperCode) return a.paperCode.localeCompare(b.paperCode);
      return a.documentType.localeCompare(b.documentType);
    });
    set({ pyqDocuments: nextList });
    get().pushToast('success', `${input.documentType === 'question_paper' ? 'Question paper' : 'Answer key'} PDF saved.`);
    return saved;
  },

  updatePyqDocument: async (paperId, updates) => {
    await updatePyqDocumentDoc(paperId, updates);
    set((s) => ({
      pyqDocuments: s.pyqDocuments
        .map((d) => (d.paperId === paperId ? { ...d, ...updates, updatedAt: new Date().toISOString() } : d))
        .sort((a, b) => {
          if (b.examinationYear !== a.examinationYear) return b.examinationYear - a.examinationYear;
          if (a.paperCode !== b.paperCode) return a.paperCode.localeCompare(b.paperCode);
          return a.documentType.localeCompare(b.documentType);
        }),
    }));
    get().pushToast('success', 'PDF document updated.');
  },

  deletePyqDocument: async (paperId, storagePath) => {
    await deletePyqDocumentDoc(paperId, storagePath);
    set((s) => ({ pyqDocuments: s.pyqDocuments.filter((d) => d.paperId !== paperId) }));
    get().pushToast('info', 'PDF document deleted.');
  },
}));
