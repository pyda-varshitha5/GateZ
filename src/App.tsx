import { lazy, Suspense, useEffect } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from './firebase';
import { getAllTopicsForPaper } from './data/syllabus';
import {
  getOnboardingDestinationRoute,
  getOnboardingStage,
  normalizeAppPath,
  resolveProtectedRouteFromPath,
  useAppStore,
} from './store/useAppStore';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthScreen } from './components/AuthScreen';
import { OnboardingScreen } from './components/OnboardingScreen';
import { SidebarLayout } from './components/SidebarLayout';
import { BrandLogo } from './components/BrandLogo';

const DashboardView = lazy(() =>
  import('./components/DashboardView').then((m) => ({ default: m.DashboardView }))
);
const RoadmapView = lazy(() =>
  import('./components/RoadmapView').then((m) => ({ default: m.RoadmapView }))
);
const SubjectsView = lazy(() =>
  import('./components/SubjectsView').then((m) => ({ default: m.SubjectsView }))
);
const TopicTestsView = lazy(() =>
  import('./components/TopicTestsView').then((m) => ({ default: m.TopicTestsView }))
);
const MockExamsView = lazy(() =>
  import('./components/MockExamsView').then((m) => ({ default: m.MockExamsView }))
);
const PyqView = lazy(() =>
  import('./components/PyqView').then((m) => ({ default: m.PyqView }))
);
const AnalyticsView = lazy(() =>
  import('./components/AnalyticsView').then((m) => ({ default: m.AnalyticsView }))
);
const BookmarksView = lazy(() =>
  import('./components/BookmarksView').then((m) => ({ default: m.BookmarksView }))
);
const ProfileView = lazy(() =>
  import('./components/ProfileSettingsView').then((m) => ({ default: m.ProfileView }))
);
const SettingsView = lazy(() =>
  import('./components/ProfileSettingsView').then((m) => ({ default: m.SettingsView }))
);
const AdminView = lazy(() =>
  import('./components/AdminView').then((m) => ({ default: m.AdminView }))
);
const TestEngine = lazy(() =>
  import('./components/TestEngine').then((m) => ({ default: m.TestEngine }))
);

function ViewFallback() {
  return (
    <div className="bg-white border border-[#E6E1F2] rounded-2xl p-8 flex flex-col items-center justify-center gap-3 min-h-[240px]">
      <div className="w-6 h-6 border-2 border-[#EDE7FA] border-t-[#6E4FBC] rounded-full animate-spin" />
      <p className="text-xs text-[#777486]">Loading view...</p>
    </div>
  );
}

const PUBLIC_AUTH_PATHS = new Set(['/', '/login', '/register', '/forgot-password']);

function GateZRouter() {
  const authReady = useAppStore((s) => s.authReady);
  const firebaseUser = useAppStore((s) => s.firebaseUser);
  const profile = useAppStore((s) => s.profile);
  const roadmap = useAppStore((s) => s.roadmap);
  const isAdmin = useAppStore((s) => s.isAdmin);
  const profileSyncError = useAppStore((s) => s.profileSyncError);
  const profileSyncConsoleUrl = useAppStore((s) => s.profileSyncConsoleUrl);
  const profileSyncConsoleLabel = useAppStore((s) => s.profileSyncConsoleLabel);
  const loadingData = useAppStore((s) => s.loadingData);
  const currentPath = useAppStore((s) => s.currentPath);
  const activeRoute = useAppStore((s) => s.activeRoute);
  const selectedTopicId = useAppStore((s) => s.selectedTopicId);
  const topicReturnContext = useAppStore((s) => s.topicReturnContext);
  const activeTest = useAppStore((s) => s.activeTest);
  const navigateToPath = useAppStore((s) => s.navigateToPath);
  const setActiveTest = useAppStore((s) => s.setActiveTest);
  const hydrateAuthUser = useAppStore((s) => s.hydrateAuthUser);

  const normalizedPath = normalizeAppPath(currentPath);
  const isPublicPath = PUBLIC_AUTH_PATHS.has(normalizedPath);
  const onboardingStage = getOnboardingStage(firebaseUser, profile, roadmap);

  // Single central Firebase Auth listener (preserves persisted session without auto-redirecting from /)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      void hydrateAuthUser(user);
    });
    return () => unsub();
  }, [hydrateAuthUser]);

  // Keep route state synced with browser Back/Forward across public, onboarding, and workspace URLs
  useEffect(() => {
    const handlePopState = () => {
      const nextPath = normalizeAppPath(window.location.pathname);
      if (PUBLIC_AUTH_PATHS.has(nextPath)) {
        useAppStore.setState({ currentPath: nextPath, selectedTopicId: null, topicReturnContext: null });
        return;
      }
      const matched = resolveProtectedRouteFromPath(nextPath);
      if (matched) {
        if (matched === 'admin' && !useAppStore.getState().isAdmin) {
          useAppStore.setState({
            currentPath: '/dashboard',
            activeRoute: 'dashboard',
            selectedTopicId: null,
            topicReturnContext: null,
          });
          window.history.replaceState(null, '', '/dashboard');
        } else if (matched === 'roadmap') {
          const params = new URLSearchParams(window.location.search);
          const topicParam = params.get('topic');
          const dayParamRaw = params.get('day');
          const dayNumber = dayParamRaw ? Number.parseInt(dayParamRaw, 10) : NaN;
          if (topicParam) {
            const state = useAppStore.getState();
            const paperCode = state.profile?.paperCode || 'CS';
            const found = getAllTopicsForPaper(paperCode).find((t) => t.topic.id === topicParam);
            const modeParam = params.get('mode');
            const parsedMode =
              modeParam === 'lecture' || modeParam === 'animation' ? modeParam : 'notes';
            useAppStore.setState({
              currentPath: '/roadmap',
              activeRoute: 'roadmap',
              selectedSubjectId: found?.subject.id ?? state.selectedSubjectId,
              selectedTopicId: topicParam,
              selectedTopicMode: parsedMode,
              topicReturnContext: {
                route: 'roadmap',
                dayNumber: Number.isFinite(dayNumber) ? dayNumber : undefined,
                scrollY: state.roadmapViewState.scrollY,
              },
            });
          } else {
            useAppStore.setState({
              currentPath: '/roadmap',
              activeRoute: 'roadmap',
              selectedTopicId: null,
              topicReturnContext: null,
            });
          }
        } else {
          useAppStore.setState({
            currentPath: nextPath,
            activeRoute: matched,
            selectedTopicId: null,
            topicReturnContext: null,
          });
        }
      } else {
        useAppStore.setState({ currentPath: '/', selectedTopicId: null, topicReturnContext: null });
        window.history.replaceState(null, '', '/');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Protect workspace routes & enforce 4-step onboarding order using saved Firestore data
  // (never touches /, /login, /register, or /forgot-password)
  useEffect(() => {
    if (!authReady || isPublicPath) return;
    if (!firebaseUser) {
      navigateToPath('/', true);
      return;
    }
    if (!profile) return;

    const routeFromUrl = resolveProtectedRouteFromPath(normalizedPath);
    if (!routeFromUrl) {
      navigateToPath(`/${getOnboardingDestinationRoute(firebaseUser, profile, roadmap)}`, true);
      return;
    }

    // Step 2: Authenticated without saved paper -> must complete paper selection first
    if (onboardingStage === 'authenticated_without_paper' && routeFromUrl !== 'paper-selection') {
      navigateToPath('/paper-selection', true);
      return;
    }

    // Step 3: Paper saved but timeline incomplete -> allow paper-selection (to edit) or timeline-setup, never skip to dashboard
    if (
      onboardingStage === 'paper_selected_without_timeline' &&
      routeFromUrl !== 'timeline-setup' &&
      routeFromUrl !== 'paper-selection'
    ) {
      navigateToPath('/timeline-setup', true);
      return;
    }

    // Guard Admin route
    if (routeFromUrl === 'admin' && !isAdmin) {
      navigateToPath('/dashboard', true);
      return;
    }

    if (routeFromUrl !== activeRoute) {
      useAppStore.setState({ activeRoute: routeFromUrl });
    }

    // Hydrate deep-linked Roadmap day topic on page refresh (/roadmap?day=N&topic=ID)
    if (routeFromUrl === 'roadmap' && !selectedTopicId && typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const topicParam = params.get('topic');
      if (topicParam) {
        const dayParamRaw = params.get('day');
        const dayNumber = dayParamRaw ? Number.parseInt(dayParamRaw, 10) : NaN;
        const found = getAllTopicsForPaper(profile.paperCode || 'CS').find(
          (t) => t.topic.id === topicParam
        );
        if (found) {
          const modeParam = params.get('mode');
          const parsedMode =
            modeParam === 'lecture' || modeParam === 'animation' ? modeParam : 'notes';
          useAppStore.setState({
            selectedSubjectId: found.subject.id,
            selectedTopicId: found.topic.id,
            selectedTopicMode: parsedMode,
            topicReturnContext: {
              route: 'roadmap',
              dayNumber: Number.isFinite(dayNumber) ? dayNumber : undefined,
              scrollY: useAppStore.getState().roadmapViewState.scrollY,
            },
          });
        } else {
          window.history.replaceState(null, '', '/roadmap');
        }
      }
    }
  }, [
    authReady,
    isPublicPath,
    firebaseUser,
    profile,
    roadmap,
    onboardingStage,
    isAdmin,
    normalizedPath,
    activeRoute,
    selectedTopicId,
    navigateToPath,
  ]);

  // Step 1: Public landing, login, register, and forgot-password routes ALWAYS render AuthScreen immediately
  if (isPublicPath) {
    return <AuthScreen />;
  }

  // Protected routes wait for Firebase Auth resolution & profile hydration
  if (!authReady || (firebaseUser && loadingData && !profile)) {
    return (
      <div className="min-h-screen bg-[#F8F7FC] flex flex-col items-center justify-center gap-4">
        <BrandLogo />
        <div className="w-6 h-6 border-2 border-[#EDE7FA] border-t-[#9275D8] rounded-full animate-spin" />
        <p className="text-xs text-[#777486]">Loading your GateZ workspace...</p>
      </div>
    );
  }

  // If signed in with Firebase Auth on a protected route but Firestore profile cannot load, show recovery options
  if (firebaseUser && !profile && profileSyncError) {
    return (
      <div className="min-h-screen bg-[#F8F7FC] flex flex-col items-center justify-center px-6">
        <div className="w-full max-w-md bg-white border border-[#E7E3F2] rounded-2xl p-6 shadow-sm text-center space-y-4">
          <div className="flex justify-center">
            <BrandLogo />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-semibold text-[#1F1B2E]">Unable to load your profile</h1>
            <p className="text-xs text-[#6B677B]">
              Signed in as <span className="font-medium text-[#1F1B2E]">{firebaseUser.email}</span>
            </p>
            <p className="text-sm text-[#B42318] bg-[#FEF3F2] border border-[#FECDCA] rounded-lg px-3 py-2 text-left leading-relaxed">
              {profileSyncError}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => void hydrateAuthUser(firebaseUser)}
              className="px-4 py-2 text-sm font-medium text-white bg-[#7B5EC4] hover:bg-[#6A4EB3] rounded-lg transition-colors cursor-pointer"
            >
              Retry Connection
            </button>
            {profileSyncConsoleUrl && (
              <a
                href={profileSyncConsoleUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 text-sm font-medium text-[#5B419E] bg-[#EDE7FA] hover:bg-[#E1D8F6] rounded-lg transition-colors"
              >
                {profileSyncConsoleLabel || 'Open Firebase Console'}
              </a>
            )}
            <button
              type="button"
              onClick={() => {
                void signOut(auth).finally(() => navigateToPath('/', true));
              }}
              className="px-4 py-2 text-sm font-medium text-[#4A4658] bg-[#F4F2FA] hover:bg-[#EAE6F6] rounded-lg transition-colors cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Protected route gate: unauthenticated users always return to landing screen
  if (!firebaseUser || !profile) {
    return <AuthScreen />;
  }

  const routeFromUrl = resolveProtectedRouteFromPath(normalizedPath) || activeRoute || 'dashboard';

  // Step 2: Paper Selection (always shown if no paper saved, or when explicitly navigated to /paper-selection)
  if (
    onboardingStage === 'authenticated_without_paper' ||
    routeFromUrl === 'paper-selection'
  ) {
    return <OnboardingScreen initialStep={1} />;
  }

  // Step 3: Preparation Timeline Setup (always shown if paper saved but timeline incomplete, or when on /timeline-setup)
  if (
    onboardingStage === 'paper_selected_without_timeline' ||
    routeFromUrl === 'timeline-setup'
  ) {
    return <OnboardingScreen initialStep={2} />;
  }

  // Step 4: Completed onboarding -> Dashboard & Workspace routes
  const safeRoute = routeFromUrl === 'admin' && !isAdmin ? 'dashboard' : routeFromUrl;

  if (activeTest) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#F8F7FC] flex items-center justify-center p-6"><ViewFallback /></div>}>
        <TestEngine
          key={`${activeTest.testId}_${activeTest.attemptNumber ?? 1}`}
          config={activeTest}
          onExit={() => setActiveTest(null)}
        />
      </Suspense>
    );
  }

  return (
    <SidebarLayout>
      <Suspense fallback={<ViewFallback />}>
        {safeRoute === 'dashboard' && <DashboardView />}
        {safeRoute === 'roadmap' &&
          (selectedTopicId && topicReturnContext?.route === 'roadmap' ? (
            <SubjectsView />
          ) : (
            <RoadmapView />
          ))}
        {safeRoute === 'subjects' && <SubjectsView />}
        {safeRoute === 'topic-tests' && <TopicTestsView />}
        {safeRoute === 'mock-exams' && <MockExamsView />}
        {safeRoute === 'pyqs' && <PyqView />}
        {safeRoute === 'analytics' && <AnalyticsView />}
        {safeRoute === 'bookmarks' && <BookmarksView />}
        {safeRoute === 'profile' && <ProfileView />}
        {safeRoute === 'settings' && <SettingsView />}
        {safeRoute === 'admin' && isAdmin && <AdminView />}
        {safeRoute === 'admin' && !isAdmin && <DashboardView />}
      </Suspense>
    </SidebarLayout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <GateZRouter />
    </ErrorBoundary>
  );
}
