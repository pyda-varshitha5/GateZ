import React, { useState } from 'react';
import { sendPasswordResetEmail, signOut } from 'firebase/auth';
import { AlertTriangle, KeyRound, LogOut, RefreshCw, Save, Trash2 } from 'lucide-react';
import { auth } from '../firebase';
import { GATE_PAPERS, getPaperByCode } from '../data/papers';
import { useAppStore } from '../store/useAppStore';
import {
  DURATION_MONTH_OPTIONS,
  getDaysForDurationMonths,
  getRoadmapTargetDate,
  MAX_DURATION_MONTHS,
  MIN_DURATION_MONTHS,
} from '../utils/roadmapGenerator';

export const ProfileView: React.FC = () => {
  const profile = useAppStore((s) => s.profile);
  const roadmap = useAppStore((s) => s.roadmap);
  const testAttempts = useAppStore((s) => s.testAttempts);
  const bookmarks = useAppStore((s) => s.bookmarks);
  const setRoute = useAppStore((s) => s.setRoute);

  const paper = getPaperByCode(profile?.paperCode);

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#242234]">Student Profile</h1>
        <p className="text-sm text-[#777486] mt-1">Your GATE preparation account summary and target examination details.</p>
      </div>

      <div className="bg-white border border-[#E6E1F2] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-[#EDE7FA] text-[#6E4FBC] font-display text-2xl font-bold flex items-center justify-center shrink-0">
            {(profile?.fullName || 'G').trim().charAt(0).toUpperCase()}
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-[#242234]">{profile?.fullName || 'Aspirant'}</h2>
            <p className="text-sm text-[#777486]">{profile?.email}</p>
            <p className="text-xs text-[#9275D8] font-medium mt-1">
              GATE {paper.code} · {paper.name}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setRoute('settings')}
          className="px-4 py-2 rounded-xl border border-[#E6E1F2] hover:bg-[#F8F7FC] text-sm font-medium text-[#242234] self-start sm:self-auto"
        >
          Edit in Settings
        </button>
      </div>

      <div className="bg-white border border-[#E6E1F2] rounded-2xl p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        <div>
          <div className="text-xs text-[#777486]">Selected GATE Paper</div>
          <div className="text-sm font-semibold text-[#242234] mt-1">GATE {paper.code}</div>
        </div>
        <div>
          <div className="text-xs text-[#777486]">Preparation Duration</div>
          <div className="text-sm font-semibold text-[#242234] mt-1 tabular-nums">
            {roadmap?.durationMonths || profile?.durationMonths || 6} Months ({roadmap?.totalDays || getDaysForDurationMonths(profile?.durationMonths || 6)} days)
          </div>
        </div>
        <div>
          <div className="text-xs text-[#777486]">Roadmap Timeline</div>
          <div className="text-sm font-semibold text-[#242234] mt-1 font-mono tabular-nums">
            {roadmap?.startDate || profile?.roadmapStartDate
              ? `${roadmap?.startDate || profile?.roadmapStartDate} → ${getRoadmapTargetDate(
                  roadmap?.startDate || profile?.roadmapStartDate || '',
                  roadmap?.totalDays || getDaysForDurationMonths(profile?.durationMonths || 6)
                )}`
              : '—'}
          </div>
        </div>
        <div>
          <div className="text-xs text-[#777486]">Expected Examination Year</div>
          <div className="text-sm font-semibold text-[#242234] mt-1 font-mono tabular-nums">
            {profile?.examYear || new Date().getFullYear() + 1}
          </div>
        </div>
        <div>
          <div className="text-xs text-[#777486]">Tests Attempted</div>
          <div className="text-sm font-semibold text-[#242234] mt-1 font-mono tabular-nums">{testAttempts.length}</div>
        </div>
        <div>
          <div className="text-xs text-[#777486]">Saved Bookmarks</div>
          <div className="text-sm font-semibold text-[#242234] mt-1 font-mono tabular-nums">{bookmarks.length}</div>
        </div>
      </div>
    </div>
  );
};

export const SettingsView: React.FC = () => {
  const profile = useAppStore((s) => s.profile);
  const roadmap = useAppStore((s) => s.roadmap);
  const updateProfile = useAppStore((s) => s.updateProfile);
  const regenerateRoadmap = useAppStore((s) => s.regenerateRoadmap);
  const resetProgress = useAppStore((s) => s.resetProgress);
  const pushToast = useAppStore((s) => s.pushToast);
  const loadingData = useAppStore((s) => s.loadingData);

  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [selectedPaper, setSelectedPaper] = useState(profile?.paperCode || 'CS');
  const initialMonths = roadmap?.durationMonths || profile?.durationMonths || 6;
  const initialIsPreset = (DURATION_MONTH_OPTIONS as readonly number[]).includes(initialMonths);
  const [durationMonths, setDurationMonths] = useState(initialMonths);
  const [useCustomMonths, setUseCustomMonths] = useState(!initialIsPreset);
  const [customMonths, setCustomMonths] = useState(!initialIsPreset ? String(initialMonths) : '14');
  const [dailyReminders, setDailyReminders] = useState(profile?.dailyReminders ?? true);
  const [mockReminders, setMockReminders] = useState(profile?.mockReminders ?? true);
  const [weeklyDigest, setWeeklyDigest] = useState(profile?.weeklyDigest ?? false);
  const [showDurationConfirm, setShowDurationConfirm] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [resetText, setResetText] = useState('');

  const currentDays =
    roadmap?.totalDays || profile?.customDays || getDaysForDurationMonths(profile?.durationMonths || 6);
  const currentMonths =
    roadmap?.durationMonths || profile?.durationMonths || Math.max(1, Math.round(currentDays / 30));
  const selectedNewMonths = useCustomMonths
    ? Math.max(MIN_DURATION_MONTHS, Math.min(MAX_DURATION_MONTHS, Math.round(Number(customMonths) || 12)))
    : durationMonths;
  const selectedNewDays = getDaysForDurationMonths(selectedNewMonths);
  const paperChanged = selectedPaper !== (profile?.paperCode || 'CS');
  const durationChanged = selectedNewMonths !== currentMonths || selectedNewDays !== currentDays;
  const currentDurationLabel = `${currentMonths} ${currentMonths === 1 ? 'Month' : 'Months'} (${currentDays} days)`;
  const newDurationLabel = `${selectedNewMonths} ${selectedNewMonths === 1 ? 'Month' : 'Months'} (${selectedNewDays} days)`;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      pushToast('error', 'Name must be at least 2 characters.');
      return;
    }
    await updateProfile({
      fullName: fullName.trim(),
      dailyReminders,
      mockReminders,
      weeklyDigest,
    });
  };

  const handleConfirmRegenerate = async () => {
    await regenerateRoadmap(selectedPaper, selectedNewMonths, selectedNewDays);
    setShowDurationConfirm(false);
  };

  const handlePasswordReset = async () => {
    if (!profile?.email) return;
    try {
      await sendPasswordResetEmail(auth, profile.email);
      pushToast('success', 'Password reset email sent to ' + profile.email);
    } catch {
      pushToast('info', 'Password reset applies to Email/Password accounts. Google sign-in accounts manage passwords via Google.');
    }
  };

  const handleResetProgress = async () => {
    if (resetText.trim().toUpperCase() !== 'RESET') return;
    await resetProgress();
    setShowResetConfirm(false);
    setResetText('');
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#242234]">Settings</h1>
        <p className="text-sm text-[#777486] mt-1">Manage your account preferences, GATE paper, and roadmap configuration.</p>
      </div>

      {/* Name & Notification Preferences */}
      <form onSubmit={handleSaveProfile} className="bg-white border border-[#E6E1F2] rounded-2xl p-6 space-y-5">
        <h2 className="font-display text-base font-semibold text-[#242234]">Account & Notifications</h2>

        <div>
          <label className="block text-xs font-medium text-[#242234] mb-1.5">Full Name</label>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full max-w-md px-3.5 py-2.5 rounded-xl border border-[#E6E1F2] text-sm text-[#242234] focus:outline-none focus:border-[#9275D8]"
          />
        </div>

        <div className="space-y-2.5 pt-2 border-t border-[#F0EDF8]">
          {[
            ['Daily study task reminders', dailyReminders, setDailyReminders] as const,
            ['Full-length mock exam reminders', mockReminders, setMockReminders] as const,
            ['Weekly progress summary digest', weeklyDigest, setWeeklyDigest] as const,
          ].map(([label, checked, setter]) => (
            <label key={label} className="flex items-center gap-3 text-sm text-[#242234] cursor-pointer">
              <input
                type="checkbox"
                checked={checked}
                onChange={(e) => setter(e.target.checked)}
                className="w-4 h-4 accent-[#9275D8] rounded"
              />
              {label}
            </label>
          ))}
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] text-white text-sm font-medium"
        >
          <Save className="w-4 h-4" /> Save Changes
        </button>
      </form>

      {/* Change GATE Paper & Regenerate Roadmap */}
      <section className="bg-white border border-[#E6E1F2] rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-[#242234]">GATE Paper & Roadmap</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#242234] mb-1.5">Selected GATE Paper</label>
            <select
              value={selectedPaper}
              onChange={(e) => setSelectedPaper(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6E1F2] bg-white text-sm text-[#242234] focus:outline-none focus:border-[#9275D8]"
            >
              {GATE_PAPERS.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.code} — {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#242234] mb-1.5">Preparation Duration (Months)</label>
            <select
              value={useCustomMonths ? 'custom' : String(durationMonths)}
              onChange={(e) => {
                if (e.target.value === 'custom') {
                  setUseCustomMonths(true);
                } else {
                  setUseCustomMonths(false);
                  setDurationMonths(Number(e.target.value));
                }
              }}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6E1F2] bg-white text-sm text-[#242234] focus:outline-none focus:border-[#9275D8]"
            >
              {DURATION_MONTH_OPTIONS.map((m) => (
                <option key={m} value={m}>
                  {m} Months ({getDaysForDurationMonths(m)} days)
                </option>
              ))}
              <option value="custom">Custom Months</option>
            </select>
          </div>
        </div>

        {useCustomMonths && (
          <div className="flex flex-wrap items-center gap-3 p-3.5 rounded-xl bg-[#F8F7FC] border border-[#E6E1F2]">
            <label htmlFor="settings-custom-months" className="text-xs font-medium text-[#242234]">
              Enter your preparation duration in months.
            </label>
            <input
              id="settings-custom-months"
              type="number"
              min={MIN_DURATION_MONTHS}
              max={MAX_DURATION_MONTHS}
              step={1}
              value={customMonths}
              onChange={(e) => setCustomMonths(e.target.value)}
              placeholder="e.g. 14"
              className="w-24 px-3 py-1.5 rounded-xl border border-[#E6E1F2] bg-white font-mono text-sm tabular-nums focus:outline-none focus:border-[#9275D8]"
            />
            <span className="text-xs text-[#6E4FBC] font-medium tabular-nums">
              ≈ {selectedNewDays} days
            </span>
          </div>
        )}

        {(paperChanged || durationChanged) && (
          <div className="flex items-start gap-2 p-3.5 rounded-xl bg-[#FDF4E7] border border-[#F0D3A8] text-xs text-[#B86B14]">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              {paperChanged && durationChanged
                ? `Changing your GATE paper to ${selectedPaper} and duration to ${newDurationLabel} will create a completely new roadmap and reset active learning progress.`
                : paperChanged
                  ? `Changing your GATE paper to ${selectedPaper} will create a completely new roadmap and reset active learning progress.`
                  : `Changing your roadmap duration from ${currentDurationLabel} to ${newDurationLabel} will create a completely new roadmap and reset active learning progress.`}{' '}
              Historical test attempts remain safely stored.
            </span>
          </div>
        )}

        <button
          type="button"
          disabled={loadingData}
          onClick={() => setShowDurationConfirm(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EDE7FA] hover:bg-[#9275D8] hover:text-white text-sm font-medium text-[#242234] transition-colors disabled:opacity-60"
        >
          <RefreshCw className="w-4 h-4" />
          {loadingData ? 'Updating Roadmap...' : 'Apply & Regenerate Roadmap'}
        </button>
      </section>

      {/* Security & Danger Zone */}
      <section className="bg-white border border-[#E6E1F2] rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-[#242234]">Security & Session</h2>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handlePasswordReset}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#E6E1F2] hover:bg-[#F8F7FC] text-sm font-medium text-[#242234]"
          >
            <KeyRound className="w-4 h-4" /> Send Password Reset Email
          </button>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#E6E1F2] hover:bg-[#FDECEC] hover:text-[#C03E3E] text-sm font-medium text-[#777486]"
          >
            <LogOut className="w-4 h-4" /> Logout
          </button>
        </div>

        <div className="pt-4 border-t border-[#F0EDF8]">
          <p className="text-xs text-[#777486] mb-3">
            Resetting learning progress clears completed topic checkboxes and daily streak counters. Previous test attempts are preserved.
          </p>
          <button
            type="button"
            onClick={() => setShowResetConfirm(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FDECEC] text-[#C03E3E] hover:bg-[#FACCCC] text-xs font-medium transition-colors"
          >
            <Trash2 className="w-4 h-4" /> Reset Learning Progress
          </button>
        </div>
      </section>

      {showDurationConfirm && (
        <div className="fixed inset-0 z-50 bg-[#242234]/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white border border-[#E6E1F2] rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#FDF4E7] border border-[#F0D6B0] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-[#B86B14]" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-[#242234]">
                  Change Your Preparation Plan?
                </h2>
                <p className="text-xs text-[#777486] mt-1 leading-relaxed">
                  Changing your roadmap duration will create a completely new study plan. Your existing roadmap progress will be reset.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#F8F7FC] border border-[#E6E1F2] text-xs">
              <div>
                <div className="text-[#858194]">Current duration</div>
                <div className="font-semibold text-[#242234] mt-0.5 tabular-nums">{currentDurationLabel}</div>
              </div>
              <div>
                <div className="text-[#858194]">New duration</div>
                <div className="font-semibold text-[#6E4FBC] mt-0.5 tabular-nums">{newDurationLabel}</div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#FDF4E7] border border-[#F0D6B0] text-xs text-[#B86B14] leading-relaxed">
              {paperChanged ? `Paper will also switch to GATE ${selectedPaper}. ` : ''}Completed topics, chapters, roadmap checkmarks, daily/weekly schedules, and your current study streak will reset to 0. Previous test attempts and account details remain safely stored in history.
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={loadingData}
                onClick={() => setShowDurationConfirm(false)}
                className="px-4 py-2 rounded-xl border border-[#E6E1F2] text-sm font-medium text-[#777486] hover:bg-[#F8F7FC] disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={loadingData}
                onClick={handleConfirmRegenerate}
                className="px-4 py-2 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] text-white text-sm font-medium disabled:opacity-60"
              >
                {loadingData ? 'Generating...' : 'Generate New Roadmap'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showResetConfirm && (
        <div className="fixed inset-0 z-50 bg-[#242234]/35 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white border border-[#E6E1F2] rounded-2xl max-w-md w-full p-6 shadow-lg space-y-4">
            <h2 className="font-display text-lg font-bold text-[#242234]">Confirm Progress Reset</h2>
            <p className="text-xs text-[#777486] leading-relaxed">
              Type <span className="font-mono font-semibold text-[#C03E3E]">RESET</span> below to confirm clearing all completed topics and roadmap checkmarks. Historical test attempts will remain intact.
            </p>
            <input
              type="text"
              value={resetText}
              onChange={(e) => setResetText(e.target.value)}
              placeholder="Type RESET"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6E1F2] font-mono text-sm focus:outline-none focus:border-[#C03E3E]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowResetConfirm(false);
                  setResetText('');
                }}
                className="px-4 py-2 rounded-xl border border-[#E6E1F2] text-sm font-medium text-[#777486]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={resetText.trim().toUpperCase() !== 'RESET'}
                onClick={handleResetProgress}
                className="px-4 py-2 rounded-xl bg-[#C03E3E] text-white text-sm font-medium disabled:opacity-40"
              >
                Reset Progress
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
