import React, { useMemo } from 'react';
import { Clock, GraduationCap, Play, ShieldAlert } from 'lucide-react';
import { getPaperByCode } from '../data/papers';
import { buildFullLengthMock } from '../data/questions';
import { getAllTopicsForPaper } from '../data/syllabus';
import { customContentToQuestion } from '../services/firestoreService';
import { useAppStore } from '../store/useAppStore';
import { formatDuration } from '../utils/examLogic';

const MOCK_SERIES = [
  { id: 'full_mock_1', title: 'Full-Length Mock Test 1', subtitle: 'Balanced syllabus coverage · GATE standard pattern' },
  { id: 'full_mock_2', title: 'Full-Length Mock Test 2', subtitle: 'Emphasis on core numericals (NAT) and MSQs' },
  { id: 'full_mock_3', title: 'Full-Length Mock Test 3', subtitle: 'High-weightage revision simulator · 100 marks' },
  { id: 'full_mock_final', title: 'Final Readiness Examination', subtitle: 'Complete 65-question, 3-hour dress rehearsal' },
];

export const MockExamsView: React.FC = () => {
  const profile = useAppStore((s) => s.profile);
  const topicProgress = useAppStore((s) => s.topicProgress);
  const testAttempts = useAppStore((s) => s.testAttempts);
  const customContent = useAppStore((s) => s.customContent);
  const setActiveTest = useAppStore((s) => s.setActiveTest);

  const paperCode = profile?.paperCode || 'CS';
  const paper = getPaperByCode(paperCode);
  const allTopics = useMemo(() => getAllTopicsForPaper(paperCode), [paperCode]);

  const completedTopics = useMemo(() => {
    const ids = new Set(allTopics.map((t) => t.topic.id));
    return Object.values(topicProgress).filter((tp) => tp.completed && ids.has(tp.topicId)).length;
  }, [allTopics, topicProgress]);

  const roadmapPct = allTopics.length > 0 ? Math.round((completedTopics / allTopics.length) * 100) : 0;

  const customQuestions = useMemo(
    () =>
      customContent
        .filter((c) => c.contentType === 'question' || c.contentType === 'pyq')
        .map(customContentToQuestion),
    [customContent]
  );

  const mockAttempts = useMemo(
    () => testAttempts.filter((a) => a.testType === 'full_mock'),
    [testAttempts]
  );

  const launchMock = (mockId: string, title: string) => {
    const qs = buildFullLengthMock(paperCode, customQuestions);
    setActiveTest({
      testId: `${mockId}_${paperCode}`,
      testType: 'full_mock',
      title: `GATE ${paperCode} — ${title}`,
      paperCode,
      difficulty: 'GATE Level',
      durationMinutes: paper.durationMinutes,
      questions: qs,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#242234]">Full-Length GATE Mock Exams</h1>
        <p className="text-sm text-[#777486] mt-1">
          Official 65-question, 100-mark, 180-minute exam pattern for GATE {paper.code} ({paper.generalAptitudeMarks}M General Aptitude + {paper.engineeringMathMarks + paper.coreMarks}M Core).
        </p>
      </div>

      {/* Exam Pattern & Roadmap Readiness Summary */}
      <div className="bg-white border border-[#E6E1F2] rounded-2xl p-6 grid grid-cols-2 lg:grid-cols-4 gap-5">
        <div>
          <div className="text-xs text-[#777486]">Questions</div>
          <div className="font-mono text-xl font-semibold text-[#242234] mt-1 tabular-nums">{paper.totalQuestions}</div>
          <div className="text-[11px] text-[#777486] mt-0.5">10 GA + 55 Core</div>
        </div>
        <div>
          <div className="text-xs text-[#777486]">Total Marks</div>
          <div className="font-mono text-xl font-semibold text-[#242234] mt-1 tabular-nums">{paper.totalMarks}</div>
          <div className="text-[11px] text-[#777486] mt-0.5">MCQ, MSQ & NAT</div>
        </div>
        <div>
          <div className="text-xs text-[#777486]">Duration</div>
          <div className="font-mono text-xl font-semibold text-[#242234] mt-1 tabular-nums">{paper.durationMinutes} min</div>
          <div className="text-[11px] text-[#777486] mt-0.5">Auto-submit on timeout</div>
        </div>
        <div>
          <div className="text-xs text-[#777486]">Roadmap Progress</div>
          <div className="font-mono text-xl font-semibold text-[#9275D8] mt-1 tabular-nums">{roadmapPct}%</div>
          <div className="text-[11px] text-[#777486] mt-0.5">
            {roadmapPct >= 80 ? 'Ready for Final Mock' : 'Practice mocks unlocked anytime'}
          </div>
        </div>
      </div>

      <div className="flex items-start gap-2.5 p-4 rounded-xl bg-[#FDF4E7] border border-[#F0D3A8] text-xs text-[#B86B14]">
        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
        <span className="leading-relaxed">
          Mock exam scores reflect performance on GateZ practice questions and any admin-uploaded official questions. They are practice indicators only — not official GATE scores or All-India ranks.
        </span>
      </div>

      {/* Mock Test Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {MOCK_SERIES.map((mock) => {
          const past = mockAttempts.filter((a) => a.testId === `${mock.id}_${paperCode}`);
          const best = past.length > 0 ? Math.max(...past.map((p) => p.marksObtained)) : null;
          return (
            <div key={mock.id} className="bg-white border border-[#E6E1F2] rounded-2xl p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-xs text-[#777486] tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <GraduationCap className="w-4 h-4 text-[#9275D8]" /> GATE {paperCode}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> {paper.durationMinutes} min · {paper.totalMarks} M
                  </span>
                </div>
                <h2 className="font-display text-lg font-semibold text-[#242234] mt-3">{mock.title}</h2>
                <p className="text-xs text-[#777486] mt-1.5">{mock.subtitle}</p>
                {best !== null && (
                  <p className="text-xs text-[#1E8259] font-medium mt-3 tabular-nums">
                    Best score: {best}/100 ({past.length} attempt{past.length > 1 ? 's' : ''})
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => launchMock(mock.id, mock.title)}
                className="mt-5 w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] text-white text-sm font-medium transition-colors"
              >
                <Play className="w-4 h-4 fill-current" />
                {best !== null ? 'Retake Mock Exam' : 'Start Mock Examination'}
              </button>
            </div>
          );
        })}
      </div>

      {/* Mock Attempt History */}
      <section className="bg-white border border-[#E6E1F2] rounded-2xl overflow-hidden">
        <div className="px-6 py-4 bg-[#F8F7FC] border-b border-[#E6E1F2]">
          <h2 className="font-display text-sm font-semibold text-[#242234]">
            Full-Length Mock History ({mockAttempts.length})
          </h2>
        </div>
        {mockAttempts.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#777486]">
            You haven't attempted a full-length mock examination yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E6E1F2] text-left text-xs text-[#777486]">
                  <th className="py-3 px-6 font-medium">Exam</th>
                  <th className="py-3 px-3 font-medium text-right">Score</th>
                  <th className="py-3 px-3 font-medium text-right">Correct / Wrong</th>
                  <th className="py-3 px-3 font-medium text-right">Accuracy</th>
                  <th className="py-3 px-6 font-medium text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EDF8] tabular-nums">
                {mockAttempts.map((att) => (
                  <tr key={att.id}>
                    <td className="py-3.5 px-6 font-medium text-[#242234]">{att.testTitle}</td>
                    <td className="py-3.5 px-3 text-right font-mono font-semibold text-[#9275D8]">
                      {att.marksObtained}/{att.totalMarks}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-[#777486]">
                      <span className="text-[#1E8259]">{att.correctCount}</span> / <span className="text-[#C03E3E]">{att.incorrectCount}</span>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono">{att.accuracy}%</td>
                    <td className="py-3.5 px-6 text-right font-mono text-[#777486]">{formatDuration(att.timeTakenSecs)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
