import React, { useEffect, useMemo, useState } from 'react';
import { signOut } from 'firebase/auth';
import { ArrowLeft, ArrowRight, Calendar, Check, Clock, LogOut, Search } from 'lucide-react';
import { auth } from '../firebase';
import { GATE_PAPERS, getPaperByCode } from '../data/papers';
import { getAllTopicsForPaper } from '../data/syllabus';
import { getOnboardingStage, getSavedPaperCode, useAppStore } from '../store/useAppStore';
import { getTodayDateStr } from '../utils/examLogic';
import {
  DURATION_MONTH_OPTIONS,
  getDaysForDurationMonths,
  getRoadmapTargetDate,
  MAX_DURATION_MONTHS,
  MIN_DURATION_MONTHS,
} from '../utils/roadmapGenerator';
import { BrandLogo } from './BrandLogo';

const DURATION_LABELS: Record<number, string> = {
  3: 'Fast-track intensive',
  4: 'Accelerated prep',
  5: 'Focused semester plan',
  6: 'Balanced study & mocks',
  7: 'Steady pace + PYQs',
  8: 'Extended concept mastery',
  9: 'Deep mastery + revisions',
  10: 'Comprehensive prep plan',
  11: 'Full-cycle mastery',
  12: 'Complete long-term prep',
};

const DURATION_OPTIONS = DURATION_MONTH_OPTIONS.map((months) => ({
  months,
  days: getDaysForDurationMonths(months),
  label: `${months} Months`,
  subtitle: `${DURATION_LABELS[months] || 'Structured plan'} (~${getDaysForDurationMonths(months)} days)`,
}));

export const OnboardingScreen: React.FC<{ initialStep?: 1 | 2 }> = ({ initialStep = 1 }) => {
  const firebaseUser = useAppStore((s) => s.firebaseUser);
  const profile = useAppStore((s) => s.profile);
  const roadmap = useAppStore((s) => s.roadmap);
  const saveSelectedPaper = useAppStore((s) => s.saveSelectedPaper);
  const completeOnboarding = useAppStore((s) => s.completeOnboarding);
  const setRoute = useAppStore((s) => s.setRoute);
  const navigateToPath = useAppStore((s) => s.navigateToPath);
  const loadingData = useAppStore((s) => s.loadingData);
  const pushToast = useAppStore((s) => s.pushToast);

  const stage = getOnboardingStage(firebaseUser, profile, roadmap);
  const hasCompletedOnboarding = stage === 'onboarding_completed';
  const savedPaper = getSavedPaperCode(profile);

  const [step, setStep] = useState<1 | 2>(initialStep);
  const [savingPaper, setSavingPaper] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | 'Engineering' | 'Other GATE Papers'>('All');
  const [selectedPaper, setSelectedPaper] = useState<string>(savedPaper || 'CS');

  const initialDurationMonths = profile?.durationMonths || profile?.roadmapDuration || 6;
  const isPresetMonth = (DURATION_MONTH_OPTIONS as readonly number[]).includes(initialDurationMonths);

  const [durationMonths, setDurationMonths] = useState<number>(
    Math.max(MIN_DURATION_MONTHS, Math.min(MAX_DURATION_MONTHS, initialDurationMonths))
  );
  const [isCustom, setIsCustom] = useState<boolean>(!isPresetMonth);
  const [customMonths, setCustomMonths] = useState<string>(
    !isPresetMonth ? String(initialDurationMonths) : '14'
  );
  const [startDate, setStartDate] = useState<string>(
    profile?.roadmapStartDate && /^\d{4}-\d{2}-\d{2}$/.test(profile.roadmapStartDate)
      ? profile.roadmapStartDate
      : getTodayDateStr()
  );

  useEffect(() => {
    setStep(initialStep);
  }, [initialStep]);

  useEffect(() => {
    if (savedPaper) {
      setSelectedPaper(savedPaper);
    }
  }, [savedPaper]);

  const filteredPapers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return GATE_PAPERS.filter((p) => {
      const matchesCat = categoryFilter === 'All' || p.category === categoryFilter;
      const matchesQ =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q);
      return matchesCat && matchesQ;
    });
  }, [searchQuery, categoryFilter]);

  const activePaper = getPaperByCode(selectedPaper);
  const totalPaperTopics = useMemo(() => getAllTopicsForPaper(selectedPaper).length, [selectedPaper]);

  const parsedCustomMonths = Math.max(
    MIN_DURATION_MONTHS,
    Math.min(MAX_DURATION_MONTHS, Math.round(Number(customMonths) || 12))
  );
  const effectiveMonths = isCustom ? parsedCustomMonths : durationMonths;
  const effectiveDays = getDaysForDurationMonths(effectiveMonths);
  const targetDate = getRoadmapTargetDate(startDate, effectiveDays);
  const targetExamYear = Number(targetDate.slice(0, 4)) || new Date().getFullYear() + 1;

  const handleContinueFromPaper = async () => {
    if (!selectedPaper) {
      pushToast('error', 'Please select a GATE paper to continue.');
      return;
    }
    setSavingPaper(true);
    const saved = await saveSelectedPaper(selectedPaper);
    setSavingPaper(false);
    if (saved) {
      setStep(2);
    }
  };

  const handleFinish = async () => {
    if (!startDate || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
      pushToast('error', 'Please select a valid preparation start date.');
      return;
    }
    if (isCustom) {
      const n = Number(customMonths);
      if (!Number.isFinite(n) || n < MIN_DURATION_MONTHS || n > MAX_DURATION_MONTHS) {
        pushToast('error', `Please enter a preparation duration between ${MIN_DURATION_MONTHS} and ${MAX_DURATION_MONTHS} months.`);
        return;
      }
    }
    await completeOnboarding(selectedPaper, effectiveMonths, effectiveDays, startDate, targetExamYear);
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      navigateToPath('/', true);
    } catch {
      pushToast('error', 'Could not sign out. Please try again.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F7FC] flex flex-col">
      <header className="bg-white border-b border-[#E6E1F2] px-6 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <BrandLogo />
          {hasCompletedOnboarding ? (
            <button
              type="button"
              onClick={() => setRoute('dashboard')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#777486] hover:text-[#242234] px-2.5 py-1.5 rounded-lg hover:bg-[#F8F7FC] transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Dashboard
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#777486] hover:text-[#C03E3E] px-2.5 py-1.5 rounded-lg hover:bg-[#FDECEC] transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          )}
        </div>
        <div className="flex items-center gap-3 text-xs text-[#777486]">
          <button
            type="button"
            onClick={() => setRoute('paper-selection')}
            className={`cursor-pointer ${step === 1 ? 'text-[#9275D8] font-medium' : 'text-[#242234] hover:text-[#9275D8]'}`}
          >
            1. Select Paper
          </button>
          <span aria-hidden="true">·</span>
          <span className={step === 2 ? 'text-[#9275D8] font-medium' : ''}>
            2. Timeline & Roadmap
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-10">
        {step === 1 ? (
          <div>
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-[#9275D8] mb-2">
                Welcome, {profile?.fullName || 'Aspirant'}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#242234]">
                Which GATE paper are you preparing for?
              </h1>
              <p className="text-sm text-[#777486] mt-2 leading-relaxed">
                Your selected paper configures your official syllabus, personalized roadmap, topic notes, mock exams, PYQs, and analytics. You can change it later in Settings.
              </p>
            </div>

            <div className="mt-6 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-[#777486] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search paper by name or code (e.g. CS, EC, ME)..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#E6E1F2] text-sm text-[#242234] placeholder:text-[#A09CAE] focus:outline-none focus:border-[#9275D8] focus:ring-2 focus:ring-[#EDE7FA]"
                />
              </div>

              <div className="flex items-center gap-1 p-1 bg-white border border-[#E6E1F2] rounded-xl self-start">
                {(['All', 'Engineering', 'Other GATE Papers'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      categoryFilter === cat
                        ? 'bg-[#EDE7FA] text-[#242234]'
                        : 'text-[#777486] hover:text-[#242234]'
                    }`}
                  >
                    {cat === 'Other GATE Papers' ? 'Other Papers' : cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredPapers.map((paper) => {
                const isSelected = paper.code === selectedPaper;
                return (
                  <button
                    key={paper.code}
                    type="button"
                    onClick={() => setSelectedPaper(paper.code)}
                    className={`text-left p-5 rounded-2xl border transition-all bg-white flex flex-col justify-between cursor-pointer ${
                      isSelected
                        ? 'border-[#9275D8] ring-2 ring-[#EDE7FA]'
                        : 'border-[#E6E1F2] hover:border-[#BEB2DF]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2.5">
                        <span className="font-mono text-xs font-semibold text-[#9275D8] tabular-nums">
                          GATE {paper.code}
                        </span>
                        <span className="text-[11px] text-[#777486]">
                          {isSelected ? (
                            <span className="inline-flex items-center gap-1 text-[#9275D8] font-medium">
                              <Check className="w-3.5 h-3.5" /> Selected
                            </span>
                          ) : paper.category === 'Engineering' ? (
                            'Engineering'
                          ) : (
                            'Other'
                          )}
                        </span>
                      </div>
                      <h3 className="font-display text-[15px] font-semibold text-[#242234] leading-snug">
                        {paper.name}
                      </h3>
                      <p className="text-xs text-[#777486] mt-2 line-clamp-2 leading-relaxed">
                        {paper.description}
                      </p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-[#F0EDF8] flex items-center gap-2 text-[11px] text-[#777486] tabular-nums">
                      <span>{paper.totalQuestions} Qs</span>
                      <span aria-hidden="true">·</span>
                      <span>{paper.totalMarks} Marks</span>
                      <span aria-hidden="true">·</span>
                      <span>{paper.durationMinutes} min</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {filteredPapers.length === 0 && (
              <div className="mt-8 bg-white border border-[#E6E1F2] rounded-2xl p-10 text-center">
                <p className="text-sm text-[#777486]">No GATE paper matched "{searchQuery}".</p>
              </div>
            )}

            <div className="mt-8 flex justify-end">
              <button
                type="button"
                disabled={savingPaper}
                onClick={() => void handleContinueFromPaper()}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] text-white text-sm font-medium transition-colors disabled:opacity-60 cursor-pointer"
              >
                {savingPaper ? 'Saving paper...' : 'Continue to Timeline'}
                {!savingPaper && <ArrowRight className="w-4 h-4" />}
              </button>
            </div>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto">
            <button
              type="button"
              onClick={() => setRoute('paper-selection')}
              className="inline-flex items-center gap-1.5 text-sm text-[#777486] hover:text-[#242234] mb-6 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Change paper
            </button>

            <div className="bg-white border border-[#E6E1F2] rounded-2xl p-6 sm:p-8">
              <p className="text-xs font-medium text-[#9275D8] mb-2">
                GATE {activePaper.code} · {totalPaperTopics} Syllabus Topics
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#242234]">
                How many months do you want to prepare for GATE?
              </h1>
              <p className="text-sm text-[#777486] mt-2 leading-relaxed">
                Select a preparation duration in months. GateZ automatically computes your exact calendar end date, organizes your plan into {effectiveMonths} monthly section{effectiveMonths === 1 ? '' : 's'}, and distributes all {totalPaperTopics} topics with zero omissions — including daily drills, weekly assessments, revisions, and mock tests.
              </p>

              {/* Start Date & Calculated End Date */}
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-[#F8F7FC] border border-[#E6E1F2]">
                <div>
                  <label
                    htmlFor="prep-start-date"
                    className="flex items-center gap-1.5 text-xs font-medium text-[#242234] mb-1.5"
                  >
                    <Calendar className="w-3.5 h-3.5 text-[#9275D8]" />
                    Preparation Start Date
                  </label>
                  <input
                    id="prep-start-date"
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      if (e.target.value) setStartDate(e.target.value);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6E1F2] bg-white text-sm text-[#242234] focus:outline-none focus:border-[#9275D8] focus:ring-2 focus:ring-[#EDE7FA]"
                  />
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-medium text-[#242234] mb-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#9275D8]" />
                    Calculated End Date
                  </div>
                  <div className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6E1F2] bg-white/80 font-mono text-sm text-[#6E4FBC] tabular-nums">
                    {targetDate}
                  </div>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {DURATION_OPTIONS.map((opt) => {
                  const active = !isCustom && durationMonths === opt.months;
                  return (
                    <button
                      key={opt.months}
                      type="button"
                      onClick={() => {
                        setIsCustom(false);
                        setDurationMonths(opt.months);
                      }}
                      className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                        active
                          ? 'border-[#9275D8] bg-[#F8F7FC] ring-2 ring-[#EDE7FA]'
                          : 'border-[#E6E1F2] bg-white hover:border-[#BEB2DF]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-display text-sm font-semibold text-[#242234] whitespace-nowrap">
                          {opt.label}
                        </span>
                        {active && <Check className="w-3.5 h-3.5 text-[#9275D8] shrink-0" />}
                      </div>
                      <p className="font-mono text-xs text-[#6E4FBC] mt-1 tabular-nums">
                        {opt.days} days
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => setIsCustom(true)}
                  className={`w-full text-left p-5 rounded-xl border transition-all cursor-pointer ${
                    isCustom
                      ? 'border-[#9275D8] bg-[#F8F7FC] ring-2 ring-[#EDE7FA]'
                      : 'border-[#E6E1F2] bg-white hover:border-[#BEB2DF]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-base font-semibold text-[#242234]">
                      Custom Months
                    </span>
                    <Clock className="w-4 h-4 text-[#9275D8]" />
                  </div>
                  <p className="text-xs text-[#777486] mt-1">
                    Enter any duration from {MIN_DURATION_MONTHS} to {MAX_DURATION_MONTHS} months (e.g. 13, 14, 15, 16, 18, 20, or 24 months).
                  </p>
                </button>

                {isCustom && (
                  <div className="mt-3 p-4 rounded-xl bg-[#F8F7FC] border border-[#E6E1F2] space-y-2">
                    <label
                      htmlFor="custom-months-input"
                      className="block text-sm font-medium text-[#242234]"
                    >
                      Enter your preparation duration in months.
                    </label>
                    <div className="flex flex-wrap items-center gap-3">
                      <input
                        id="custom-months-input"
                        type="number"
                        min={MIN_DURATION_MONTHS}
                        max={MAX_DURATION_MONTHS}
                        step={1}
                        value={customMonths}
                        onChange={(e) => setCustomMonths(e.target.value)}
                        placeholder="e.g. 14"
                        className="w-28 px-3 py-2 rounded-lg border border-[#E6E1F2] bg-white font-mono text-sm text-[#242234] tabular-nums focus:outline-none focus:border-[#9275D8]"
                      />
                      <span className="text-xs text-[#6E4FBC] font-medium tabular-nums">
                        {effectiveMonths} {effectiveMonths === 1 ? 'Month' : 'Months'} ≈ {effectiveDays} days ({startDate} → {targetDate})
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-6 pt-6 border-t border-[#E6E1F2] space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 p-3.5 rounded-xl bg-[#F8F7FC] border border-[#E6E1F2] text-xs tabular-nums">
                  <div>
                    <div className="text-[#777486]">Duration</div>
                    <div className="font-semibold text-[#242234] mt-0.5">
                      {effectiveMonths} {effectiveMonths === 1 ? 'Month' : 'Months'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#777486]">Total Days</div>
                    <div className="font-mono font-semibold text-[#6E4FBC] mt-0.5">
                      {effectiveDays}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#777486]">Monthly Sections</div>
                    <div className="font-mono font-semibold text-[#242234] mt-0.5">
                      {effectiveMonths}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#777486]">Daily Tasks</div>
                    <div className="font-mono font-semibold text-[#242234] mt-0.5">
                      Day 1–{effectiveDays}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#777486]">Start Date</div>
                    <div className="font-mono font-semibold text-[#242234] mt-0.5">
                      {startDate}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#777486]">End Date</div>
                    <div className="font-mono font-semibold text-[#242234] mt-0.5">
                      {targetDate}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs text-[#777486]">
                    Includes concept learning, practice problems, PYQs, weekly assessments, subject revision, and final full-length mocks.
                  </p>
                  <button
                    type="button"
                    disabled={loadingData}
                    onClick={() => void handleFinish()}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] text-white text-sm font-medium transition-colors disabled:opacity-60 whitespace-nowrap cursor-pointer"
                  >
                    {loadingData ? 'Generating roadmap...' : 'Generate My Roadmap'}
                    {!loadingData && <ArrowRight className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
