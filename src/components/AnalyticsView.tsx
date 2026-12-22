import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getAllTopicsForPaper, getSyllabusForPaper } from '../data/syllabus';
import { useAppStore } from '../store/useAppStore';

export const AnalyticsView: React.FC = () => {
  const profile = useAppStore((s) => s.profile);
  const topicProgress = useAppStore((s) => s.topicProgress);
  const testAttempts = useAppStore((s) => s.testAttempts);
  const studySessions = useAppStore((s) => s.studySessions);
  const pyqProgress = useAppStore((s) => s.pyqProgress);
  const setRoute = useAppStore((s) => s.setRoute);

  const paperCode = profile?.paperCode || 'CS';
  const subjects = useMemo(() => getSyllabusForPaper(paperCode), [paperCode]);
  const allTopics = useMemo(() => getAllTopicsForPaper(paperCode), [paperCode]);

  const completedCount = useMemo(() => {
    const ids = new Set(allTopics.map((t) => t.topic.id));
    return Object.values(topicProgress).filter((tp) => tp.completed && ids.has(tp.topicId)).length;
  }, [allTopics, topicProgress]);

  const overallPct = allTopics.length > 0 ? Math.round((completedCount / allTopics.length) * 100) : 0;

  const subjectStats = useMemo(() => {
    return subjects.map((subj) => {
      const sTopics = subj.chapters.flatMap((c) => c.topics);
      const done = sTopics.filter((t) => topicProgress[t.id]?.completed).length;
      const completion = sTopics.length > 0 ? Math.round((done / sTopics.length) * 100) : 0;
      const sAttempts = testAttempts.filter((a) => a.subjectId === subj.id);
      const accuracy =
        sAttempts.length > 0
          ? Math.round(sAttempts.reduce((acc, a) => acc + a.accuracy, 0) / sAttempts.length)
          : 0;
      return {
        id: subj.id,
        name: subj.shortName,
        fullName: subj.name,
        completion,
        accuracy,
        attempts: sAttempts.length,
        done,
        total: sTopics.length,
      };
    });
  }, [subjects, topicProgress, testAttempts]);

  const scoreTrend = useMemo(() => {
    return [...testAttempts]
      .reverse()
      .slice(-12)
      .map((a, idx) => ({
        attempt: `#${idx + 1}`,
        title: a.testTitle,
        percent: a.totalMarks > 0 ? Math.round((Math.max(0, a.marksObtained) / a.totalMarks) * 100) : 0,
        accuracy: Math.round(a.accuracy),
      }));
  }, [testAttempts]);

  const activityData = useMemo(() => {
    return studySessions.slice(-10).map((s) => ({
      date: s.dateStr.slice(5),
      hours: Math.round((s.minutes / 60) * 10) / 10,
      tasks: s.tasksCompleted,
    }));
  }, [studySessions]);

  const strongest = useMemo(
    () => [...subjectStats].filter((s) => s.attempts > 0 || s.completion > 0).sort((a, b) => b.accuracy - a.accuracy || b.completion - a.completion).slice(0, 3),
    [subjectStats]
  );

  const weakest = useMemo(
    () => [...subjectStats].filter((s) => s.attempts > 0 && s.accuracy < 75).sort((a, b) => a.accuracy - b.accuracy).slice(0, 3),
    [subjectStats]
  );

  const recommendations = useMemo(() => {
    const recs: string[] = [];
    for (const w of weakest) {
      recs.push(`Your ${w.fullName} accuracy is ${w.accuracy}%. Revise its core formulas and attempt another topic test.`);
    }
    const untouched = subjectStats.filter((s) => s.completion === 0).slice(0, 2);
    if (untouched.length > 0) {
      recs.push(`You haven't started ${untouched.map((u) => u.name).join(' and ')} yet. Begin their first chapter to stay balanced across weightage.`);
    }
    if (Object.keys(pyqProgress).length < 10) {
      recs.push('Solve at least 10 questions inside the rolling 15-year PYQ library to calibrate your pacing.');
    }
    if (recs.length === 0) {
      recs.push('Solid momentum! Keep alternating full-length mocks with targeted weak-area revisions.');
    }
    return recs;
  }, [weakest, subjectStats, pyqProgress]);

  const pyqCorrect = Object.values(pyqProgress).filter((p) => p.isCorrect).length;
  const pyqTotal = Object.keys(pyqProgress).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#242234]">Performance Analytics</h1>
        <p className="text-sm text-[#777486] mt-1">
          All metrics and recommendations are derived strictly from your recorded GATE {paperCode} activity.
        </p>
      </div>

      {/* Top Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E6E1F2] rounded-2xl p-5">
          <div className="text-xs text-[#777486]">Overall Progress</div>
          <div className="font-mono text-2xl font-bold text-[#9275D8] mt-1 tabular-nums">{overallPct}%</div>
          <div className="text-[11px] text-[#777486] mt-1 tabular-nums">{completedCount}/{allTopics.length} topics</div>
        </div>
        <div className="bg-white border border-[#E6E1F2] rounded-2xl p-5">
          <div className="text-xs text-[#777486]">Tests Completed</div>
          <div className="font-mono text-2xl font-bold text-[#242234] mt-1 tabular-nums">{testAttempts.length}</div>
          <div className="text-[11px] text-[#777486] mt-1 tabular-nums">
            {testAttempts.filter((a) => a.testType === 'full_mock').length} full mocks
          </div>
        </div>
        <div className="bg-white border border-[#E6E1F2] rounded-2xl p-5">
          <div className="text-xs text-[#777486]">PYQ Accuracy</div>
          <div className="font-mono text-2xl font-bold text-[#242234] mt-1 tabular-nums">
            {pyqTotal > 0 ? `${Math.round((pyqCorrect / pyqTotal) * 100)}%` : '—'}
          </div>
          <div className="text-[11px] text-[#777486] mt-1 tabular-nums">{pyqCorrect}/{pyqTotal} solved correctly</div>
        </div>
        <div className="bg-white border border-[#E6E1F2] rounded-2xl p-5">
          <div className="text-xs text-[#777486]">Total Study Hours</div>
          <div className="font-mono text-2xl font-bold text-[#242234] mt-1 tabular-nums">
            {(profile?.studyHoursTotal || 0).toFixed(1)}h
          </div>
          <div className="text-[11px] text-[#777486] mt-1 tabular-nums">{profile?.streakDays || 0}-day streak</div>
        </div>
      </div>

      {/* Actionable Recommendations */}
      <section className="bg-white border border-[#E6E1F2] rounded-2xl p-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-base font-semibold text-[#242234]">Actionable Recommendations</h2>
          <button
            type="button"
            onClick={() => setRoute('topic-tests')}
            className="text-xs font-medium text-[#9275D8] hover:text-[#6E4FBC]"
          >
            Open Tests
          </button>
        </div>
        <ul className="space-y-2.5 text-sm text-[#3F3C4F]">
          {recommendations.map((rec, i) => (
            <li key={i} className="p-3.5 rounded-xl bg-[#F8F7FC] border border-[#E6E1F2] leading-snug">
              {rec}
            </li>
          ))}
        </ul>
      </section>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-[#E6E1F2] rounded-2xl p-6">
          <h2 className="font-display text-base font-semibold text-[#242234] mb-4">
            Subject-Wise Syllabus Completion (%)
          </h2>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={subjectStats} margin={{ top: 8, right: 8, left: -18, bottom: 26 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F0EDF8" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#777486' }} angle={-25} textAnchor="end" interval={0} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#777486' }} />
              <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E6E1F2', fontSize: 12 }} />
              <Bar dataKey="completion" name="Completion %" fill="#9275D8" radius={[6, 6, 0, 0]} maxBarSize={30} />
            </BarChart>
          </ResponsiveContainer>
        </section>

        <section className="bg-white border border-[#E6E1F2] rounded-2xl p-6">
          <h2 className="font-display text-base font-semibold text-[#242234] mb-4">
            Score % Trend Across Attempts
          </h2>
          {scoreTrend.length === 0 ? (
            <div className="h-[260px] flex items-center justify-center text-sm text-[#777486]">
              Complete a topic or mock test to plot your score trajectory.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={scoreTrend} margin={{ top: 8, right: 12, left: -18, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F0EDF8" vertical={false} />
                <XAxis dataKey="attempt" tick={{ fontSize: 11, fill: '#777486' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#777486' }} />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E6E1F2', fontSize: 12 }} />
                <Line type="monotone" dataKey="percent" name="Score %" stroke="#9275D8" strokeWidth={2.5} dot={{ r: 4 }} />
                <Line type="monotone" dataKey="accuracy" name="Accuracy %" stroke="#1E8259" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </section>

        <section className="bg-white border border-[#E6E1F2] rounded-2xl p-6">
          <h2 className="font-display text-base font-semibold text-[#242234] mb-4">
            Recent Daily Study Hours
          </h2>
          {activityData.length === 0 ? (
            <div className="h-[240px] flex items-center justify-center text-sm text-[#777486]">
              Check off roadmap tasks or read topics to log study sessions.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={activityData} margin={{ top: 8, right: 12, left: -18, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F0EDF8" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#777486' }} />
                <YAxis tick={{ fontSize: 11, fill: '#777486' }} />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E6E1F2', fontSize: 12 }} />
                <Area type="monotone" dataKey="hours" name="Hours" stroke="#9275D8" fill="#EDE7FA" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </section>

        <section className="bg-white border border-[#E6E1F2] rounded-2xl p-6 space-y-5">
          <div>
            <h2 className="font-display text-base font-semibold text-[#242234] mb-2">Strongest Subjects</h2>
            {strongest.length === 0 ? (
              <p className="text-xs text-[#777486]">No data yet — start studying and taking tests.</p>
            ) : (
              <div className="space-y-2">
                {strongest.map((s) => (
                  <div key={s.id} className="flex items-center justify-between text-sm py-2 border-b border-[#F0EDF8] last:border-0">
                    <span className="text-[#242234] font-medium">{s.name}</span>
                    <span className="font-mono text-xs text-[#1E8259] tabular-nums">
                      {s.attempts > 0 ? `${s.accuracy}% acc` : `${s.completion}% done`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div>
            <h2 className="font-display text-base font-semibold text-[#242234] mb-2">Needs Attention</h2>
            {weakest.length === 0 ? (
              <p className="text-xs text-[#777486]">No weak subject detected from test attempts yet.</p>
            ) : (
              <div className="space-y-2">
                {weakest.map((s) => (
                  <div key={s.id} className="flex items-center justify-between text-sm py-2 border-b border-[#F0EDF8] last:border-0">
                    <span className="text-[#242234] font-medium">{s.name}</span>
                    <span className="font-mono text-xs text-[#C03E3E] tabular-nums">{s.accuracy}% acc</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
