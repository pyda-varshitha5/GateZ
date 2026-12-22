import React, { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarRange,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  FileText,
  ListChecks,
  Menu,
  X,
} from 'lucide-react';
import gatezStudyBanner from '../assets/images/gatez_study_banner_1797752597760.jpg';
import { GATE_PAPERS } from '../data/papers';
import { BrandLogo } from './BrandLogo';

interface LandingPageProps {
  onLogin: () => void;
  onRegister: () => void;
  onForgotPassword: () => void;
}

const FEATURES = [
  {
    icon: CalendarRange,
    title: 'Personalized Study Roadmaps',
    description:
      'Turn your GATE paper and exam timeline into a structured 6+1 weekly schedule with clear daily targets and weekend assessments.',
  },
  {
    icon: ListChecks,
    title: 'Daily Preparation Tracking',
    description:
      'Check off daily topics, monitor syllabus completion percentages, and keep steady study streaks across every week of preparation.',
  },
  {
    icon: BookOpen,
    title: 'GATE Subject-wise Learning',
    description:
      'Work through organized subjects, chapters, formulas, solved numericals, and quick revision notes aligned to your branch syllabus.',
  },
  {
    icon: FileText,
    title: 'Previous Year Questions',
    description:
      'Browse and filter official IIT and IISc previous year question papers and answer keys organized by branch and examination year.',
  },
  {
    icon: ClipboardCheck,
    title: 'Mock Tests and Performance Analysis',
    description:
      'Attempt timed daily, weekly, topic-wise, and full-length mock tests with detailed solutions and question-by-question review.',
  },
  {
    icon: BarChart3,
    title: 'Study Progress Analytics',
    description:
      'Spot accuracy trends, compare subject mastery, and focus revision time on high-weightage topics that need the most work.',
  },
];

const JOURNEY_STEPS = [
  {
    step: '01',
    title: 'Create your account',
    description:
      'Register with email and password or Google Sign-In so your progress stays saved across sessions.',
  },
  {
    step: '02',
    title: 'Select your GATE paper',
    description: `Choose from ${GATE_PAPERS.length} supported engineering and science papers to match your syllabus and PYQ archive.`,
  },
  {
    step: '03',
    title: 'Set your preparation timeline',
    description:
      'Pick your start date and target exam date or study duration to tailor daily workloads to your pace.',
  },
  {
    step: '04',
    title: 'Follow your personalized roadmap',
    description:
      'Study structured topics every day, take daily and weekly tests, and track readiness from your dashboard.',
  },
];

const PREVIEW_SUBJECTS = [
  { name: 'Algorithms', pct: 74 },
  { name: 'Operating Systems', pct: 58 },
  { name: 'DBMS', pct: 46 },
  { name: 'Computer Networks', pct: 32 },
];

const NAV_LINKS = [
  { href: '#home', label: 'Home' },
  { href: '#features', label: 'Features' },
  { href: '#how-it-works', label: 'How It Works' },
  { href: '#about', label: 'About' },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  onLogin,
  onRegister,
  onForgotPassword,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [bannerLoadFailed, setBannerLoadFailed] = useState(false);

  const handleMobileAction = (fn: () => void) => {
    setMobileMenuOpen(false);
    fn();
  };

  return (
    <div id="home" className="min-h-screen w-full bg-white text-[#242234] flex flex-col">
      {/* A. Navigation Bar */}
      <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-sm border-b border-[#E6E1F2]">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-6">
          <a
            href="#home"
            aria-label="GateZ Home"
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9275D8] rounded-lg shrink-0"
          >
            <BrandLogo />
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#646074]"
          >
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="hover:text-[#242234] transition-colors whitespace-nowrap shrink-0"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onLogin}
              className="px-4 py-2 rounded-lg text-sm font-medium text-[#242234] hover:bg-[#F8F7FC] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9275D8]"
            >
              Login
            </button>
            <button
              type="button"
              onClick={onRegister}
              className="px-4 py-2 rounded-lg bg-[#9275D8] hover:bg-[#7F61C9] active:bg-[#6E4FBC] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9275D8] focus-visible:ring-offset-2"
            >
              Get Started
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden p-2 -mr-2 rounded-lg text-[#242234] hover:bg-[#F8F7FC] transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-t border-[#E6E1F2] px-5 py-4 space-y-3">
            <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3 py-2.5 rounded-lg text-sm font-medium text-[#4A4658] hover:bg-[#F8F7FC] hover:text-[#242234]"
                >
                  {link.label}
                </a>
              ))}
            </nav>
            <div className="pt-2 border-t border-[#F0EDF8] flex flex-col gap-2">
              <button
                type="button"
                onClick={() => handleMobileAction(onLogin)}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-[#DDD5F2] bg-white text-sm font-semibold text-[#242234] hover:bg-[#F8F7FC] cursor-pointer"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => handleMobileAction(onRegister)}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] text-sm font-semibold text-white cursor-pointer"
              >
                Get Started
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* B. Hero Section */}
        <section className="bg-[#F8F7FC] border-b border-[#E6E1F2]">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-14 sm:py-20 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-5 space-y-6">
              <p className="text-xs sm:text-[13px] font-medium text-[#6E4FBC] tracking-wide">
                Structured GATE Preparation Platform
              </p>

              <h1
                className="font-display font-bold tracking-tight leading-[1.08] text-[#242234]"
                style={{
                  fontSize: 'clamp(2.35rem, 4.2vw, 3.55rem)',
                  textWrap: 'balance',
                }}
              >
                Your GATE Journey Starts Here.
              </h1>

              <p className="text-[15px] sm:text-base leading-relaxed text-[#5E5A6E] max-w-[46ch]">
                Prepare smarter, track your progress, and achieve your GATE goals with a
                personalized learning experience.
              </p>

              <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <button
                  type="button"
                  onClick={onRegister}
                  className="min-h-[46px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] active:bg-[#6E4FBC] text-white font-display text-sm font-semibold transition-[background-color,transform] duration-150 hover:-translate-y-[1px] whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9275D8] focus-visible:ring-offset-2"
                >
                  Get Started
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onLogin}
                  className="min-h-[46px] inline-flex items-center justify-center px-6 py-3 rounded-xl bg-white hover:bg-[#F3EFFB] border border-[#DCD4F1] hover:border-[#9275D8] text-[#242234] font-display text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9275D8] focus-visible:ring-offset-2"
                >
                  Login
                </button>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#6E6A7D]">
                <span>{GATE_PAPERS.length} GATE papers</span>
                <span aria-hidden="true">·</span>
                <span>6+1 weekly roadmaps</span>
                <span aria-hidden="true">·</span>
                <span>Official PYQ archive</span>
              </div>
            </div>

            {/* Clean, Authentic Dashboard Preview */}
            <div className="lg:col-span-7">
              <div className="bg-white border border-[#E6E1F2] rounded-2xl shadow-[0_24px_60px_-34px_rgba(36,34,52,0.22)] overflow-hidden">
                {/* Preview Top Bar */}
                <div className="px-5 py-3.5 bg-[#FCFBFE] border-b border-[#EFEBF7] flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2 text-xs text-[#6E6A7D] min-w-0 truncate">
                    <span className="font-display font-semibold text-[#242234]">GateZ</span>
                    <span aria-hidden="true">/</span>
                    <span>Dashboard</span>
                  </div>
                  <div className="text-xs font-mono text-[#6E4FBC] tabular-nums whitespace-nowrap">
                    GATE CS · 6-Month Plan
                  </div>
                </div>

                {/* Preview Body */}
                <div className="p-5 sm:p-6 space-y-5">
                  {/* Top Summary Metrics */}
                  <div className="grid grid-cols-3 gap-4 pb-5 border-b border-[#F0EDF8]">
                    <div>
                      <div className="text-[11px] text-[#777486]">Syllabus Complete</div>
                      <div className="font-mono text-xl sm:text-2xl font-bold text-[#242234] tabular-nums mt-0.5">
                        42%
                      </div>
                      <div className="mt-2 h-1.5 rounded-full bg-[#EDE7FA] overflow-hidden">
                        <div className="h-full w-[42%] rounded-full bg-[#9275D8]" />
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#777486]">Study Streak</div>
                      <div className="font-mono text-xl sm:text-2xl font-bold text-[#242234] tabular-nums mt-0.5">
                        14d
                      </div>
                      <div className="text-[11px] text-[#1E8259] mt-1.5">On schedule</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#777486]">Mock Accuracy</div>
                      <div className="font-mono text-xl sm:text-2xl font-bold text-[#6E4FBC] tabular-nums mt-0.5">
                        78%
                      </div>
                      <div className="text-[11px] text-[#777486] mt-1.5 tabular-nums">
                        12 tests taken
                      </div>
                    </div>
                  </div>

                  {/* Two-column preview panels */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-5">
                    <div className="sm:col-span-7 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#242234]">
                          Day 24 · Algorithms
                        </span>
                        <span className="text-[11px] text-[#777486] tabular-nums">
                          Week 4 · 2/3 done
                        </span>
                      </div>

                      <div className="divide-y divide-[#F0EDF8] border border-[#EFEBF7] rounded-xl bg-[#FCFBFE]">
                        <div className="px-3.5 py-2.5 flex items-center gap-2.5">
                          <CheckCircle2 className="w-4 h-4 text-[#1E8259] shrink-0" />
                          <span className="text-xs text-[#5E5A6E] truncate">
                            Shortest Path Algorithms
                          </span>
                        </div>
                        <div className="px-3.5 py-2.5 flex items-center gap-2.5">
                          <CheckCircle2 className="w-4 h-4 text-[#1E8259] shrink-0" />
                          <span className="text-xs text-[#5E5A6E] truncate">
                            Minimum Spanning Trees
                          </span>
                        </div>
                        <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Circle className="w-4 h-4 text-[#9275D8] shrink-0" />
                            <span className="text-xs font-medium text-[#242234] truncate">
                              Daily Mock Test (15 Questions)
                            </span>
                          </div>
                          <span className="text-[11px] font-medium text-[#6E4FBC] shrink-0">
                            Ready
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="sm:col-span-5 space-y-3">
                      <div className="text-xs font-semibold text-[#242234]">Subject Mastery</div>
                      <div className="space-y-2.5">
                        {PREVIEW_SUBJECTS.map((subj) => (
                          <div key={subj.name} className="space-y-1">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-[#4E4A5F] truncate">{subj.name}</span>
                              <span className="font-mono text-[#777486] tabular-nums">
                                {subj.pct}%
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-[#EDE7FA] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#9275D8]"
                                style={{ width: `${subj.pct}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <p className="mt-2.5 text-center lg:text-right text-[11px] text-[#7A7689]">
                Preview of your GateZ study dashboard
              </p>
            </div>
          </div>
        </section>

        {/* C. Features Section */}
        <section id="features" className="max-w-[1200px] mx-auto px-5 sm:px-8 py-16 sm:py-22">
          <div className="max-w-2xl mb-10 sm:mb-12 space-y-2.5">
            <p className="text-xs font-medium text-[#6E4FBC]">Core Features</p>
            <h2
              className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#242234]"
              style={{ textWrap: 'balance' }}
            >
              Everything you need for focused GATE preparation
            </h2>
            <p className="text-sm sm:text-[15px] text-[#646074] leading-relaxed">
              Every module works together inside one workspace—from your first syllabus topic to
              full-length mock analysis.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <article
                  key={feature.title}
                  className="bg-white border border-[#E6E1F2] hover:border-[#CFC3EC] rounded-2xl p-6 transition-[border-color,transform] duration-150 hover:-translate-y-[2px]"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#F0EBFA] text-[#6E4FBC] flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-display text-[17px] font-semibold text-[#242234]">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#646074]">
                    {feature.description}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        {/* D. How It Works Section */}
        <section id="how-it-works" className="bg-[#F8F7FC] border-y border-[#E6E1F2]">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-16 sm:py-22">
            <div className="max-w-2xl mb-10 sm:mb-12 space-y-2.5">
              <p className="text-xs font-medium text-[#6E4FBC]">How It Works</p>
              <h2
                className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#242234]"
                style={{ textWrap: 'balance' }}
              >
                Four steps from sign-up to your daily study plan
              </h2>
              <p className="text-sm sm:text-[15px] text-[#646074] leading-relaxed">
                Your paper choice and timeline shape every subject note, mock test, and roadmap
                milestone you see inside GateZ.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {JOURNEY_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="bg-white border border-[#E6E1F2] rounded-2xl p-6 flex flex-col"
                >
                  <span className="font-mono text-sm font-semibold text-[#6E4FBC] tabular-nums">
                    {item.step}
                  </span>
                  <h3 className="font-display text-base font-semibold text-[#242234] mt-3">
                    {item.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[#646074] mt-2">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* E. About Section */}
        <section id="about" className="max-w-[1200px] mx-auto px-5 sm:px-8 py-16 sm:py-22">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-6 space-y-5">
              <p className="text-xs font-medium text-[#6E4FBC]">About GateZ</p>
              <h2
                className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#242234]"
                style={{ textWrap: 'balance' }}
              >
                Built for calm, consistent exam preparation
              </h2>
              <p className="text-sm sm:text-[15px] leading-relaxed text-[#5E5A6E]">
                Preparing for GATE often means juggling scattered PDFs, spreadsheets, and test
                portals. GateZ brings your entire preparation cycle into one uncluttered workspace
                so you always know what to study today, which topics need revision, and how your
                accuracy is trending.
              </p>
              <p className="text-sm sm:text-[15px] leading-relaxed text-[#5E5A6E]">
                Every roadmap follows a steady 6+1 weekly rhythm—six focused preparation days
                paired with one weekly assessment—with your progress, bookmarks, and test history
                synced to your account.
              </p>

              <div className="pt-4 border-t border-[#EFEBF7] grid grid-cols-3 gap-6">
                <div>
                  <div className="font-mono text-2xl font-bold text-[#242234] tabular-nums">
                    {GATE_PAPERS.length}
                  </div>
                  <div className="text-xs text-[#646074] mt-1">GATE papers</div>
                </div>
                <div>
                  <div className="font-mono text-2xl font-bold text-[#242234] tabular-nums">
                    6+1
                  </div>
                  <div className="text-xs text-[#646074] mt-1">Weekly cycle</div>
                </div>
                <div>
                  <div className="font-mono text-2xl font-bold text-[#242234] tabular-nums">
                    7
                  </div>
                  <div className="text-xs text-[#646074] mt-1">Note sections / topic</div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-2xl border border-[#E6E1F2] bg-[#F8F7FC] overflow-hidden">
                {bannerLoadFailed ? (
                  <div className="aspect-[16/10] w-full flex flex-col items-center justify-center p-8 text-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-[#EDE7FA] text-[#6E4FBC] flex items-center justify-center">
                      <BookOpen className="w-6 h-6" />
                    </div>
                    <p className="font-display text-sm font-semibold text-[#242234]">
                      Structured GATE Engineering Syllabus
                    </p>
                    <p className="text-xs text-[#646074] max-w-xs">
                      Organized chapters, formulas, solved numericals, and timed practice tests.
                    </p>
                  </div>
                ) : (
                  <img
                    src={gatezStudyBanner}
                    alt="Isometric engineering syllabus structure connecting concepts and problem solving modules in GateZ"
                    referrerPolicy="no-referrer"
                    onError={() => setBannerLoadFailed(true)}
                    className="w-full h-auto block object-cover"
                  />
                )}
              </div>
            </div>
          </div>
        </section>

        {/* F. Call to Action */}
        <section className="max-w-[1200px] mx-auto px-5 sm:px-8 pb-16 sm:pb-22">
          <div className="rounded-3xl bg-[#F3EEFC] border border-[#E0D6F6] px-6 py-12 sm:px-12 sm:py-16 text-center space-y-5">
            <h2
              className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#242234]"
              style={{ textWrap: 'balance' }}
            >
              Start Preparing for GATE Today.
            </h2>
            <p className="text-sm sm:text-base text-[#5E5A6E] max-w-xl mx-auto leading-relaxed">
              Create your GateZ account, pick your paper and timeline, and start following a
              structured roadmap designed around your exam goal.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={onRegister}
                className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] active:bg-[#6E4FBC] text-white font-display text-sm font-semibold transition-[background-color,transform] duration-150 hover:-translate-y-[1px] whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9275D8] focus-visible:ring-offset-2"
              >
                Get Started
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onLogin}
                className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center px-7 py-3 rounded-xl bg-white hover:bg-[#FAF8FE] border border-[#D8CEF0] text-[#242234] font-display text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9275D8] focus-visible:ring-offset-2"
              >
                Login
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* G. Footer */}
      <footer className="bg-white border-t border-[#E6E1F2]">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-3">
            <BrandLogo />
            <p className="text-xs leading-relaxed text-[#646074] max-w-[28ch]">
              Your structured preparation workspace for GATE roadmaps, syllabus notes, mock tests,
              and official previous year questions.
            </p>
          </div>

          <div className="space-y-3">
            <h3 className="font-display text-sm font-semibold text-[#242234]">Navigation</h3>
            <ul className="space-y-2 text-xs text-[#646074]">
              {NAV_LINKS.map((link) => (
                <li key={link.href}>
                  <a href={link.href} className="hover:text-[#242234] transition-colors">
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="font-display text-sm font-semibold text-[#242234]">Features</h3>
            <ul className="space-y-2 text-xs text-[#646074]">
              <li>
                <a href="#features" className="hover:text-[#242234] transition-colors">
                  Study Roadmaps
                </a>
              </li>
              <li>
                <a href="#features" className="hover:text-[#242234] transition-colors">
                  Subject-wise Learning
                </a>
              </li>
              <li>
                <a href="#features" className="hover:text-[#242234] transition-colors">
                  Previous Year Questions
                </a>
              </li>
              <li>
                <a href="#features" className="hover:text-[#242234] transition-colors">
                  Mock Tests & Analytics
                </a>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="font-display text-sm font-semibold text-[#242234]">
              Account & Access
            </h3>
            <ul className="space-y-2 text-xs text-[#646074]">
              <li>
                <button
                  type="button"
                  onClick={onLogin}
                  className="hover:text-[#242234] transition-colors cursor-pointer"
                >
                  Login to GateZ
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onRegister}
                  className="hover:text-[#242234] transition-colors cursor-pointer"
                >
                  Create an Account
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onForgotPassword}
                  className="hover:text-[#242234] transition-colors cursor-pointer"
                >
                  Reset Password
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-[#F0EDF8]">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#777486]">
            <span>© {new Date().getFullYear()} GateZ. All rights reserved.</span>
            <span>Built for focused GATE preparation</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
