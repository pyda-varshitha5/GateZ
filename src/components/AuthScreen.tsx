import React, { useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Mail,
} from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import { getOnboardingDestinationRoute, setPendingRegistrationName, useAppStore } from '../store/useAppStore';
import { LandingPage } from './LandingPage';

type AuthMode = 'landing' | 'login' | 'register' | 'forgot';

function getAuthModeFromPath(pathname?: string): AuthMode {
  if (typeof window === 'undefined' && !pathname) return 'landing';
  const path = (pathname ?? window.location.pathname).replace(/\/+$/, '').toLowerCase();
  if (path === '/login') return 'login';
  if (path === '/register') return 'register';
  if (path === '/forgot-password') return 'forgot';
  return 'landing';
}

function getPathForAuthMode(mode: AuthMode): string {
  if (mode === 'login') return '/login';
  if (mode === 'register') return '/register';
  if (mode === 'forgot') return '/forgot-password';
  return '/';
}

function mapFirebaseAuthError(code: string, context: 'login' | 'register' | 'forgot' | 'google'): string {
  const activeProject = auth.app.options.projectId || 'current Firebase project';
  const currentHost = typeof window !== 'undefined' ? window.location.hostname : 'this domain';

  switch (code) {
    case 'auth/unauthorized-domain':
      return `This domain ("${currentHost}") is not authorized in Firebase project "${activeProject}". Add it under Firebase Console → Authentication → Settings → Authorized domains, then retry Google Sign-In.`;
    case 'auth/user-not-found':
      return 'Email does not exist. Please create an account first.';
    case 'auth/wrong-password':
      return 'Incorrect password. Please try again.';
    case 'auth/invalid-credential':
      return 'Incorrect email or password. If you are new, please create an account first.';
    case 'auth/invalid-email':
      return 'Invalid email format. Please enter a valid email address.';
    case 'auth/email-already-in-use':
      return 'This email is already registered. Please log in instead.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in method (such as Email/Password). Please sign in using that method instead.';
    case 'auth/weak-password':
      return 'Password does not meet security requirements. Use at least 8 characters with an uppercase letter and a number.';
    case 'auth/too-many-requests':
      return 'Too many login attempts. Please wait a few minutes or reset your password.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your internet connection and try again.';
    case 'auth/operation-not-allowed':
    case 'auth/password-login-disabled':
      if (context === 'google') {
        return `Google Sign-In is disabled in Firebase project "${activeProject}". Enable Authentication → Sign-in method → Google in Firebase Console.`;
      }
      return `Email/Password sign-in is disabled in Firebase project "${activeProject}". Enable Authentication → Sign-in method → Email/Password in Firebase Console, or use Continue with Google.`;
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact support.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before completing. Please try again.';
    case 'auth/cancelled-popup-request':
      return 'A sign-in popup is already open. Please close it and try again.';
    case 'auth/popup-blocked':
      return 'Popup was blocked by your browser. Please allow popups for this site and click Continue with Google again.';
    default: {
      const codeHint = code ? ` (${code})` : '';
      if (context === 'register') return `Account creation failed${codeHint}. Please check your details and try again.`;
      if (context === 'forgot') return `Could not send password reset email${codeHint}. Please verify your email and try again.`;
      if (context === 'google') return `Google Sign-In failed${codeHint}. Please try again.`;
      return `Unable to sign in${codeHint}. Please check your email and password.`;
    }
  }
}

export const AuthScreen: React.FC = () => {
  const currentPath = useAppStore((s) => s.currentPath);
  const firebaseUser = useAppStore((s) => s.firebaseUser);
  const navigateToPath = useAppStore((s) => s.navigateToPath);
  const setRoute = useAppStore((s) => s.setRoute);
  const hydrateAuthUser = useAppStore((s) => s.hydrateAuthUser);
  const pushToast = useAppStore((s) => s.pushToast);

  const [mode, setMode] = useState<AuthMode>(() => getAuthModeFromPath(currentPath));
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [unauthorizedDomain, setUnauthorizedDomain] = useState(false);
  const [domainCopied, setDomainCopied] = useState(false);

  const resetMessages = () => {
    setErrorMsg('');
    setSuccessMsg('');
    setUnauthorizedDomain(false);
    setDomainCopied(false);
  };

  const clearFormFields = () => {
    setFullName('');
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  // Sync mode whenever currentPath changes (including Back/Forward and Logout -> /)
  useEffect(() => {
    resetMessages();
    clearFormFields();
    setMode(getAuthModeFromPath(currentPath));
  }, [currentPath]);

  const switchMode = (next: AuthMode) => {
    resetMessages();
    clearFormFields();
    setMode(next);
    navigateToPath(getPathForAuthMode(next), false);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  const navigateAfterAuth = () => {
    const state = useAppStore.getState();
    const target = getOnboardingDestinationRoute(state.firebaseUser, state.profile, state.roadmap);
    setRoute(target);
  };

  const handleLandingLoginClick = () => {
    // Always open the actual login form so users can enter credentials or manage their session
    switchMode('login');
  };

  useEffect(() => {
    if (mode === 'landing') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        switchMode('landing');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, submitting]);

  const isValidEmail = (val: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());

  const handleGoogleSignIn = async () => {
    resetMessages();
    setSubmitting(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await hydrateAuthUser(cred.user);
      navigateAfterAuth();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        const projectId = auth.app.options.projectId || 'gatez-ec39b';
        console.warn(`Google Sign-In blocked by Firebase Authorized Domains for "${host}" on project "${projectId}".`);
        setUnauthorizedDomain(true);
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        console.warn('Google Sign-In cancelled:', code);
      } else {
        console.error('Google Sign-In error:', code, err);
      }
      setErrorMsg(mapFirebaseAuthError(code, 'google'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    const cleanName = fullName.trim();
    const cleanEmail = email.trim();

    if (!cleanName || !cleanEmail || !password || !confirmPassword) {
      setErrorMsg('All fields are required.');
      return;
    }
    if (cleanName.length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      setErrorMsg('Invalid email format. Please enter a valid email address.');
      return;
    }
    if (password.length < 8 || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
      setErrorMsg(
        'Password must be at least 8 characters and include an uppercase letter and a number.'
      );
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Password and confirm password do not match.');
      return;
    }

    setSubmitting(true);
    setPendingRegistrationName(cleanName);
    try {
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      try {
        await updateProfile(cred.user, { displayName: cleanName });
      } catch {
        // Non-blocking; fullName is persisted directly in Firestore users/{uid}
      }
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // Non-blocking
      }
      setSuccessMsg('Account created successfully. Continuing setup...');
      pushToast('success', 'Account created successfully! Welcome to GateZ.');
      await hydrateAuthUser(cred.user, cleanName);
      navigateAfterAuth();
    } catch (err: unknown) {
      setPendingRegistrationName(null);
      const code = (err as { code?: string })?.code ?? '';
      setErrorMsg(mapFirebaseAuthError(code, 'register'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setErrorMsg('Please enter both your registered email and password.');
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      setErrorMsg('Invalid email format. Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      setSuccessMsg('Login successful. Opening your workspace...');
      pushToast('success', 'Signed in successfully.');
      await hydrateAuthUser(cred.user);
      navigateAfterAuth();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      setErrorMsg(mapFirebaseAuthError(code, 'login'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorMsg('Please enter your registered email address.');
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      setErrorMsg('Invalid email format. Please enter a valid email address.');
      return;
    }
    setSubmitting(true);
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      setSuccessMsg('Password reset link sent to your email. Please check your inbox and spam folder.');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      setErrorMsg(mapFirebaseAuthError(code, 'forgot'));
    } finally {
      setSubmitting(false);
    }
  };

  if (mode === 'landing') {
    return (
      <LandingPage
        onLogin={handleLandingLoginClick}
        onRegister={() => switchMode('register')}
        onForgotPassword={() => switchMode('forgot')}
      />
    );
  }

  return (
    <div className="relative min-h-[100dvh] w-full overflow-x-hidden bg-white text-[#242234] flex items-center justify-center py-6">
      {/* Subtle Light-Mode Lavender Atmospheric Gradients */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="absolute -top-40 left-1/2 -translate-x-1/2 w-[900px] h-[560px] rounded-full opacity-80"
          style={{
            background:
              'radial-gradient(ellipse at center, #EFE9FC 0%, #F7F4FD 42%, rgba(255,255,255,0) 75%)',
          }}
        />
        <div
          className="absolute -bottom-48 -left-24 w-[520px] h-[520px] rounded-full opacity-70"
          style={{
            background:
              'radial-gradient(circle, #EDE7FA 0%, rgba(255,255,255,0) 70%)',
          }}
        />
        <div
          className="absolute -bottom-36 -right-24 w-[520px] h-[520px] rounded-full opacity-65"
          style={{
            background:
              'radial-gradient(circle, #F2EDFC 0%, rgba(255,255,255,0) 70%)',
          }}
        />

        {/* Delicate Architectural Hairline Arcs */}
        <svg
          className="absolute inset-0 w-full h-full opacity-[0.45]"
          viewBox="0 0 1440 900"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
        >
          <circle cx="720" cy="450" r="320" stroke="#E8E1F6" strokeWidth="1" />
          <circle cx="720" cy="450" r="460" stroke="#EFEAF9" strokeWidth="1" />
          <circle cx="720" cy="450" r="610" stroke="#F4F1FC" strokeWidth="1" />
          <path
            d="M120 760 C 360 660, 560 720, 720 690 C 920 652, 1140 730, 1340 620"
            stroke="#EAE3F7"
            strokeWidth="1"
          />
          <circle cx="240" cy="210" r="3" fill="#CFC1EE" />
          <circle cx="1190" cy="240" r="4" fill="#DCD1F4" />
          <circle cx="1140" cy="690" r="3" fill="#CFC1EE" />
          <circle cx="290" cy="675" r="2.5" fill="#DCD1F4" />
        </svg>
      </div>

      {/* Focused Auth Card View (Login / Register / Forgot Password) */}
      <main className="relative z-10 w-full max-w-[440px] mx-4 sm:mx-6">
          <div className="bg-white/95 backdrop-blur-sm border border-[#E6E1F2] rounded-2xl shadow-[0_20px_50px_-24px_rgba(36,34,52,0.18)] p-6 sm:p-7">
            {/* Top Row: Back to Landing + Compact Brand */}
            <div className="flex items-center justify-between mb-5">
              <button
                type="button"
                onClick={() => switchMode('landing')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#777486] hover:text-[#242234] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9275D8] rounded-md px-1 py-1 -ml-1 whitespace-nowrap cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>

              <div className="inline-flex items-center gap-2 select-none">
                <div className="w-6 h-6 rounded-md bg-[#9275D8] flex items-center justify-center">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M4 6.5H19L8.5 17.5H20"
                      stroke="#FFFFFF"
                      strokeWidth="2.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <circle cx="19" cy="6.5" r="1.8" fill="#EDE7FA" />
                  </svg>
                </div>
                <span className="font-display text-[15px] font-bold tracking-tight text-[#242234]">
                  Gate<span className="text-[#9275D8]">Z</span>
                </span>
              </div>
            </div>

            {/* Heading */}
            <div className="mb-4">
              <h1 className="font-display text-[22px] font-bold tracking-tight text-[#242234]">
                {mode === 'login' && 'Welcome back'}
                {mode === 'register' && 'Create your account'}
                {mode === 'forgot' && 'Reset your password'}
              </h1>
              <p className="text-[13px] text-[#777486] mt-1">
                {mode === 'login' && 'Sign in to continue your personalized GATE roadmap.'}
                {mode === 'register' && 'Start preparing with structured notes and daily mock tests.'}
                {mode === 'forgot' && 'Enter your registered email to receive a password reset link.'}
              </p>
            </div>

            {/* Alerts */}
            {errorMsg && (
              <div
                role="alert"
                className="mb-4 p-3 rounded-xl bg-[#FDECEC] border border-[#F5D0D0] text-[#C03E3E] text-[13px] space-y-2.5"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="leading-snug break-words">{errorMsg}</span>
                </div>
                {unauthorizedDomain && typeof window !== 'undefined' && (
                  <div className="flex flex-wrap items-center gap-2 pl-6">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(window.location.hostname).then(() => {
                          setDomainCopied(true);
                          setTimeout(() => setDomainCopied(false), 2000);
                        });
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-[#F0BDBD] text-[#9E2F2F] hover:bg-[#FFF6F6] text-xs font-medium cursor-pointer"
                    >
                      {domainCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {domainCopied ? 'Domain copied' : 'Copy domain'}
                    </button>
                    <a
                      href={`https://console.firebase.google.com/project/${auth.app.options.projectId || 'gatez-ec39b'}/authentication/settings`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#C03E3E] hover:bg-[#A63333] text-white text-xs font-medium"
                    >
                      Open Authorized Domains
                    </a>
                  </div>
                )}
              </div>
            )}

            {successMsg && (
              <div className="mb-4 flex items-start gap-2.5 p-3 rounded-xl bg-[#EAF6F0] border border-[#C6E8D8] text-[#1E8259] text-[13px]">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="leading-snug">{successMsg}</span>
              </div>
            )}

            {/* Optional fast resume when an existing session is already active on /login */}
            {mode === 'login' && firebaseUser && (
              <div className="mb-4 p-3 rounded-xl bg-[#F8F7FC] border border-[#E6E1F2] flex items-center justify-between gap-3">
                <p className="text-xs text-[#4A4658] truncate">
                  Signed in as <span className="font-medium text-[#242234]">{firebaseUser.email || 'your account'}</span>
                </p>
                <button
                  type="button"
                  onClick={navigateAfterAuth}
                  className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#9275D8] hover:bg-[#7F61C9] text-white text-xs font-medium transition-colors cursor-pointer"
                >
                  Continue
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            )}

            {/* LOGIN FORM */}
            {mode === 'login' && (
              <form onSubmit={handleLogin} className="space-y-3.5" noValidate autoComplete="off">
                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-xs font-medium text-[#242234] mb-1.5"
                  >
                    Registered Email
                  </label>
                  <input
                    id="login-email"
                    name="gatez-login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your email"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6E1F2] bg-white text-sm text-[#242234] placeholder:text-[#A09CAE] focus:outline-none focus:border-[#9275D8] focus:ring-2 focus:ring-[#EDE7FA]"
                    autoComplete="off"
                    autoFocus
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="login-password"
                      className="text-xs font-medium text-[#242234]"
                    >
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-xs font-medium text-[#9275D8] hover:text-[#6E4FBC] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      id="login-password"
                      name="gatez-login-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-[#E6E1F2] bg-white text-sm text-[#242234] placeholder:text-[#A09CAE] focus:outline-none focus:border-[#9275D8] focus:ring-2 focus:ring-[#EDE7FA]"
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#777486] hover:text-[#242234] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] active:bg-[#6E4FBC] text-white text-sm font-semibold transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9275D8] focus-visible:ring-offset-2 cursor-pointer"
                >
                  {submitting ? 'Signing in...' : 'Login'}
                  {!submitting && <ArrowRight className="w-4 h-4" />}
                </button>
              </form>
            )}

            {/* REGISTER FORM */}
            {mode === 'register' && (
              <form onSubmit={handleRegister} className="space-y-3" noValidate autoComplete="off">
                <div>
                  <label
                    htmlFor="reg-name"
                    className="block text-xs font-medium text-[#242234] mb-1"
                  >
                    Full Name
                  </label>
                  <input
                    id="reg-name"
                    name="gatez-reg-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E6E1F2] bg-white text-sm text-[#242234] placeholder:text-[#A09CAE] focus:outline-none focus:border-[#9275D8] focus:ring-2 focus:ring-[#EDE7FA]"
                    autoComplete="off"
                    autoFocus
                  />
                </div>

                <div>
                  <label
                    htmlFor="reg-email"
                    className="block text-xs font-medium text-[#242234] mb-1"
                  >
                    Email Address
                  </label>
                  <input
                    id="reg-email"
                    name="gatez-reg-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your email"
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E6E1F2] bg-white text-sm text-[#242234] placeholder:text-[#A09CAE] focus:outline-none focus:border-[#9275D8] focus:ring-2 focus:ring-[#EDE7FA]"
                    autoComplete="off"
                  />
                </div>

                <div>
                  <label
                    htmlFor="reg-password"
                    className="block text-xs font-medium text-[#242234] mb-1"
                  >
                    Set Password
                  </label>
                  <div className="relative">
                    <input
                      id="reg-password"
                      name="gatez-reg-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create a password (8+ chars, A-Z, 0-9)"
                      className="w-full px-3.5 py-2 pr-10 rounded-xl border border-[#E6E1F2] bg-white text-sm text-[#242234] placeholder:text-[#A09CAE] focus:outline-none focus:border-[#9275D8] focus:ring-2 focus:ring-[#EDE7FA]"
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#777486] hover:text-[#242234] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-confirm"
                    className="block text-xs font-medium text-[#242234] mb-1"
                  >
                    Confirm Password
                  </label>
                  <div className="relative">
                    <input
                      id="reg-confirm"
                      name="gatez-reg-confirm"
                      type={showConfirmPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your password"
                      className="w-full px-3.5 py-2 pr-10 rounded-xl border border-[#E6E1F2] bg-white text-sm text-[#242234] placeholder:text-[#A09CAE] focus:outline-none focus:border-[#9275D8] focus:ring-2 focus:ring-[#EDE7FA]"
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                      onClick={() => setShowConfirmPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#777486] hover:text-[#242234] cursor-pointer"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] active:bg-[#6E4FBC] text-white text-sm font-semibold transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9275D8] focus-visible:ring-offset-2 cursor-pointer"
                >
                  {submitting ? 'Registering...' : 'Register'}
                  {!submitting && <ArrowRight className="w-4 h-4" />}
                </button>
              </form>
            )}

            {/* FORGOT PASSWORD FORM */}
            {mode === 'forgot' && (
              <form onSubmit={handleForgotPassword} className="space-y-3.5" noValidate autoComplete="off">
                <div>
                  <label
                    htmlFor="forgot-email"
                    className="block text-xs font-medium text-[#242234] mb-1.5"
                  >
                    Registered Email
                  </label>
                  <input
                    id="forgot-email"
                    name="gatez-forgot-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your email"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6E1F2] bg-white text-sm text-[#242234] placeholder:text-[#A09CAE] focus:outline-none focus:border-[#9275D8] focus:ring-2 focus:ring-[#EDE7FA]"
                    autoComplete="off"
                    autoFocus
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] active:bg-[#6E4FBC] text-white text-sm font-semibold transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9275D8] focus-visible:ring-offset-2 cursor-pointer"
                >
                  <Mail className="w-4 h-4" />
                  {submitting ? 'Sending link...' : 'Send Reset Link'}
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="w-full py-2 text-xs font-medium text-[#777486] hover:text-[#242234] transition-colors cursor-pointer"
                >
                  Back to Login
                </button>
              </form>
            )}

            {/* Google Sign-In & Mode Switch Link */}
            {mode !== 'forgot' && (
              <>
                <div className="my-4 flex items-center gap-3">
                  <div className="flex-1 h-px bg-[#E6E1F2]" />
                  <span className="text-xs text-[#858194]">or</span>
                  <div className="flex-1 h-px bg-[#E6E1F2]" />
                </div>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleGoogleSignIn}
                  className="w-full min-h-[42px] flex items-center justify-center gap-2.5 py-2 px-4 rounded-xl border border-[#E6E1F2] bg-white hover:bg-[#F8F7FC] text-sm font-medium text-[#242234] transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9275D8] focus-visible:ring-offset-2 cursor-pointer"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                  Continue with Google
                </button>

                <p className="mt-4 text-center text-xs text-[#777486]">
                  {mode === 'login' ? (
                    <>
                      New to GateZ?{' '}
                      <button
                        type="button"
                        onClick={() => switchMode('register')}
                        className="font-semibold text-[#9275D8] hover:text-[#6E4FBC] transition-colors cursor-pointer"
                      >
                        Register
                      </button>
                    </>
                  ) : (
                    <>
                      Already have an account?{' '}
                      <button
                        type="button"
                        onClick={() => switchMode('login')}
                        className="font-semibold text-[#9275D8] hover:text-[#6E4FBC] transition-colors cursor-pointer"
                      >
                        Login
                      </button>
                    </>
                  )}
                </p>
              </>
            )}
          </div>
        </main>
    </div>
  );
};
