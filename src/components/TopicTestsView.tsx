import React, { useMemo, useState } from 'react';
import { ClipboardCheck, Play, RotateCcw } from 'lucide-react';
import { getQuestionsForSubject, getQuestionsForTopic } from '../data/questions';
import { getSyllabusForPaper } from '../data/syllabus';
import { customContentToQuestion } from '../services/firestoreService';
import { useAppStore } from '../store/useAppStore';
import type { DifficultyLevel } from '../types';
import { formatDuration } from '../utils/examLogic';

export const TopicTestsView: React.FC = () => {
  const profile = useAppStore((s) => s.profile);
  const testAttempts = useAppStore((s) => s.testAttempts);
  const customContent = useAppStore((s) => s.customContent);
  const setActiveTest = useAppStore((s) => s.setActiveTest);

  const [tab, setTab] = useState<'topic' | 'subject' | 'history'>('subject');
  const [difficulty, setDifficulty] = useState<'Mixed' | DifficultyLevel>('Mixed');
  const [subjectTestLength, setSubjectTestLength] = useState<number>(10);

  const paperCode = profile?.paperCode || 'CS';
  const subjects = useMemo(() => getSyllabusForPaper(paperCode), [paperCode]);
  const customQuestions = useMemo(
    () =>
      customContent
        .filter((c) => c.contentType === 'question' || c.contentType === 'pyq')
        .map(customContentToQuestion),
    [customContent]
  );

  const relevantAttempts = useMemo(
    () => testAttempts.filter((a) => a.testType === 'topic' || a.testType === 'subject'),
    [testAttempts]
  );

  const startSubjectTest = (subjectId: string, subjectName: string) => {
    const qs = getQuestionsForSubject(paperCode, subjectId, subjectTestLength, customQuestions, difficulty);
    setActiveTest({
      testId: `subj_${subjectId}_${subjectTestLength}`,
      testType: 'subject',
      title: `Complete ${subjectName} Test`,
      paperCode,
      subjectId,
      difficulty,
      durationMinutes: Math.max(15, qs.length * 3),
      questions: qs,
    });
  };

  const startTopicTest = (subjectId: string, topicId: string, topicName: string) => {
    const qs = getQuestionsForTopic(paperCode, subjectId, topicId, customQuestions, difficulty);
    setActiveTest({
      testId: `topic_${topicId}`,
      testType: 'topic',
      title: `${topicName} — Topic Test`,
      paperCode,
      subjectId,
      topicId,
      difficulty,
      durationMinutes: Math.max(10, qs.length * 3),
      questions: qs,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#242234]">Topic-wise & Subject Tests</h1>
          <p className="text-sm text-[#777486] mt-1">
            Timed GATE-pattern MCQ, MSQ, and NAT drills with official negative-marking rules and instant solutions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as 'Mixed' | DifficultyLevel)}
            className="px-3 py-2 rounded-xl border border-[#E6E1F2] bg-white text-xs font-medium text-[#242234] focus:outline-none focus:border-[#9275D8]"
          >
            <option value="Mixed">All Difficulties</option>
            <option value="Easy">Easy</option>
            <option value="Medium">Medium</option>
            <option value="Hard">Hard</option>
            <option value="GATE Level">GATE Level</option>
          </select>

          {tab === 'subject' && (
            <select
              value={subjectTestLength}
              onChange={(e) => setSubjectTestLength(Number(e.target.value))}
              className="px-3 py-2 rounded-xl border border-[#E6E1F2] bg-white text-xs font-medium text-[#242234] focus:outline-none focus:border-[#9275D8]"
            >
              <option value={5}>5 Questions</option>
              <option value={10}>10 Questions</option>
              <option value={15}>15 Questions</option>
              <option value={20}>20 Questions</option>
            </select>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex items-center gap-1 p-1 bg-white border border-[#E6E1F2] rounded-xl">
        {([
          ['subject', 'Subject-wise Tests'],
          ['topic', 'Topic-wise Tests'],
          ['history', `Attempt History (${relevantAttempts.length})`],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
              tab === id ? 'bg-[#EDE7FA] text-[#242234]' : 'text-[#777486] hover:text-[#242234]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'subject' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {subjects.map((subj) => {
            const past = testAttempts.filter((a) => a.testType === 'subject' && a.subjectId === subj.id);
            const best = past.length > 0 ? Math.max(...past.map((p) => p.accuracy)) : null;
            return (
              <div key={subj.id} className="bg-white border border-[#E6E1F2] rounded-2xl p-6 flex flex-col justify-between">
                <div>
                  <div className="text-xs text-[#777486] tabular-nums">
                    {subjectTestLength} Qs · ~{subjectTestLength * 3} min · {subj.difficulty}
                  </div>
                  <h2 className="font-display text-base font-semibold text-[#242234] mt-2">
                    Complete {subj.shortName} Test
                  </h2>
                  <p className="text-xs text-[#777486] mt-1.5 leading-relaxed">
                    {best !== null
                      ? `Best accuracy: ${best}% across ${past.length} attempt${past.length > 1 ? 's' : ''}.`
                      : 'Not attempted yet. Covers core concepts and numericals.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => startSubjectTest(subj.id, subj.name)}
                  className="mt-5 w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] text-white text-sm font-medium transition-colors"
                >
                  {past.length > 0 ? <RotateCcw className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
                  {past.length > 0 ? 'Retake Test' : 'Start Subject Test'}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'topic' && (
        <div className="space-y-4">
          {subjects.map((subj) => {
            const topics = subj.chapters.flatMap((c) => c.topics);
            return (
              <section key={subj.id} className="bg-white border border-[#E6E1F2] rounded-2xl overflow-hidden">
                <div className="px-6 py-4 bg-[#F8F7FC] border-b border-[#E6E1F2] flex items-center justify-between">
                  <h2 className="font-display text-sm font-semibold text-[#242234]">{subj.name}</h2>
                  <span className="text-xs text-[#777486] tabular-nums">{topics.length} tests</span>
                </div>
                <div className="divide-y divide-[#F0EDF8]">
                  {topics.map((topic) => {
                    const last = testAttempts.find((a) => a.testType === 'topic' && a.topicId === topic.id);
                    return (
                      <div key={topic.id} className="px-6 py-3.5 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[#242234] truncate">{topic.name}</div>
                          <div className="text-xs text-[#777486] tabular-nums">
                            {topic.difficulty} · {topic.weightage} weightage
                            {last ? ` · Last score: ${last.marksObtained}/${last.totalMarks} (${last.accuracy}%)` : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => startTopicTest(subj.id, topic.id, topic.name)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#EDE7FA] hover:bg-[#9275D8] hover:text-white text-xs font-medium text-[#242234] transition-colors whitespace-nowrap shrink-0"
                        >
                          <ClipboardCheck className="w-3.5 h-3.5" />
                          {last ? 'Retake' : 'Start Test'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {tab === 'history' && (
        <div className="bg-white border border-[#E6E1F2] rounded-2xl overflow-hidden">
          {relevantAttempts.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#777486]">
              No topic or subject test attempts yet. Complete a test to view your score history here.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#F8F7FC] border-b border-[#E6E1F2] text-left text-xs text-[#777486]">
                    <th className="py-3 px-6 font-medium">Test</th>
                    <th className="py-3 px-3 font-medium">Type</th>
                    <th className="py-3 px-3 font-medium text-right">Score</th>
                    <th className="py-3 px-3 font-medium text-right">Accuracy</th>
                    <th className="py-3 px-6 font-medium text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EDF8] tabular-nums">
                  {relevantAttempts.map((att) => (
                    <tr key={att.id}>
                      <td className="py-3.5 px-6 font-medium text-[#242234]">{att.testTitle}</td>
                      <td className="py-3.5 px-3 text-xs text-[#777486] capitalize">{att.testType}</td>
                      <td className="py-3.5 px-3 text-right font-mono">{att.marksObtained}/{att.totalMarks}</td>
                      <td className="py-3.5 px-3 text-right font-mono font-semibold text-[#9275D8]">{att.accuracy}%</td>
                      <td className="py-3.5 px-6 text-right font-mono text-[#777486]">{formatDuration(att.timeTakenSecs)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
