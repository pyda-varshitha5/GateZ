import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Circle,
  Clapperboard,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import type { TopicStudyContent } from '../types';
import {
  resolveAnimationByTopicId,
  type AnimationSimulatorKey,
} from '../data/topicResourceLibrary';
import {
  useDnfCnfSim,
  useFlipFlopSim,
  useGraphTraversalSim,
  useLinkedListSim,
  useLogicGatesSim,
  usePropositionalLogicSim,
  useSortingSim,
  useTreeTraversalSim,
  type SimulatorDefinition,
} from './animations/coreSimulators';
import {
  useChomskyNormalFormSim,
  useCompilerPhasesSim,
  useCpuSchedulingSim,
  useDfaSim,
  useNormalizationSim,
  useOsiModelSim,
  usePageReplacementSim,
  useSqlJoinsSim,
  useTcpHandshakeSim,
} from './animations/systemsSimulators';

export type { AnimationSimulatorKey };

interface AnimationStudioViewProps {
  subjectId?: string;
  subjectName: string;
  chapterName: string;
  topicName: string;
  topicId: string;
  subtopics: string[];
  content: TopicStudyContent;
  animationViewed: boolean;
  onMarkAnimationViewed: (viewed: boolean) => void;
}

const SPEED_OPTIONS = [
  { label: '0.5×', ms: 2600 },
  { label: '1×', ms: 1600 },
  { label: '1.5×', ms: 1050 },
  { label: '2×', ms: 700 },
];

export const AnimationStudioView: React.FC<AnimationStudioViewProps> = ({
  subjectId,
  subjectName,
  chapterName,
  topicName,
  topicId,
  animationViewed,
  onMarkAnimationViewed,
}) => {
  const animationEntry = useMemo(
    () => resolveAnimationByTopicId(topicId, subjectId),
    [topicId, subjectId]
  );
  const simKey: AnimationSimulatorKey | null = animationEntry?.simulatorKey ?? null;

  // Instantiate verified simulators cleanly (Rules of Hooks: unconditional top-level calls)
  const dnfCnf = useDnfCnfSim();
  const propLogic = usePropositionalLogicSim();
  const chomskyNf = useChomskyNormalFormSim();
  const graphTrav = useGraphTraversalSim();
  const logicGates = useLogicGatesSim();
  const flipFlops = useFlipFlopSim();
  const linkedList = useLinkedListSim();
  const trees = useTreeTraversalSim();
  const sorting = useSortingSim();
  const cpuSched = useCpuSchedulingSim();
  const pageRep = usePageReplacementSim();
  const norm = useNormalizationSim();
  const sqlJoins = useSqlJoinsSim();
  const osiModel = useOsiModelSim();
  const tcpHs = useTcpHandshakeSim();
  const dfa = useDfaSim();
  const compiler = useCompilerPhasesSim();

  const activeSim: SimulatorDefinition | null = useMemo(() => {
    if (!simKey) return null;
    switch (simKey) {
      case 'dnf_cnf': return dnfCnf;
      case 'propositional_logic': return propLogic;
      case 'chomsky_nf': return chomskyNf;
      case 'graph_traversal': return graphTrav;
      case 'logic_gates': return logicGates;
      case 'flip_flops': return flipFlops;
      case 'linked_list': return linkedList;
      case 'trees': return trees;
      case 'sorting': return sorting;
      case 'cpu_scheduling': return cpuSched;
      case 'page_replacement': return pageRep;
      case 'normalization': return norm;
      case 'sql_joins': return sqlJoins;
      case 'osi_model': return osiModel;
      case 'tcp_handshake': return tcpHs;
      case 'dfa': return dfa;
      case 'compiler_phases': return compiler;
      default: return null;
    }
  }, [
    simKey,
    dnfCnf,
    propLogic,
    chomskyNf,
    graphTrav,
    logicGates,
    flipFlops,
    linkedList,
    trees,
    sorting,
    cpuSched,
    pageRep,
    norm,
    sqlJoins,
    osiModel,
    tcpHs,
    dfa,
    compiler,
  ]);

  const totalSteps = activeSim ? Math.max(1, activeSim.stepTexts.length) : 1;
  const [step, setStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedIdx, setSpeedIdx] = useState(1);

  useEffect(() => {
    setStep(0);
    setIsPlaying(false);
  }, [topicId, simKey]);

  useEffect(() => {
    if (step >= totalSteps) setStep(totalSteps - 1);
  }, [totalSteps, step]);

  useEffect(() => {
    if (!isPlaying || !activeSim) return;
    const interval = window.setInterval(() => {
      setStep((prev) => {
        if (prev + 1 >= totalSteps) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, SPEED_OPTIONS[speedIdx].ms);
    return () => window.clearInterval(interval);
  }, [isPlaying, totalSteps, speedIdx, activeSim]);

  if (!activeSim || !animationEntry) {
    return (
      <div className="bg-white border border-[#E6E1F2] rounded-2xl p-8 sm:p-10 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-[#FDF4E7] border border-[#F0D6B0] flex items-center justify-center mx-auto">
          <AlertCircle className="w-6 h-6 text-[#B86B14]" />
        </div>
        <div className="space-y-1.5 max-w-lg mx-auto">
          <div className="text-xs font-medium text-[#6E4FBC]">
            {subjectName} · {chapterName}
          </div>
          <h2 className="font-display text-lg font-semibold text-[#242234]">
            No verified animation available yet for this topic
          </h2>
          <p className="text-xs sm:text-sm text-[#777486] leading-relaxed">
            GateZ only shows topic-accurate interactive simulations verified for <span className="font-medium text-[#242234]">{topicName}</span>. To prevent misleading visuals from unrelated subjects, no generic fallback is displayed. Please study the AI Textbook Notes and Watch Lecture tabs for this topic.
          </p>
        </div>
      </div>
    );
  }

  const handlePlayPause = () => {
    if (step >= totalSteps - 1 && !isPlaying) {
      setStep(0);
      setIsPlaying(true);
    } else {
      setIsPlaying((p) => !p);
    }
    if (!animationViewed) {
      onMarkAnimationViewed(true);
    }
  };

  const progressPct = Math.round(((step + 1) / totalSteps) * 100);

  return (
    <div className="space-y-5">
      {/* Studio Header */}
      <div className="bg-white border border-[#E6E1F2] rounded-2xl p-5 sm:p-6 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#6E4FBC]">
                <Clapperboard className="w-3.5 h-3.5" />
                Animated Learning Lab
              </span>
              <span className="text-[#CFC9E2]">·</span>
              <span className="px-2 py-0.5 rounded-md bg-[#EDE7FA] text-[#6E4FBC] text-[10px] font-medium">
                Verified Topic Simulator
              </span>
            </div>
            <h2 className="font-display text-xl font-bold text-[#242234] leading-snug">
              {animationEntry.label}
            </h2>
            <p className="text-xs text-[#777486] leading-relaxed max-w-3xl">
              {activeSim.intro}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onMarkAnimationViewed(!animationViewed)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap self-start shrink-0 ${
              animationViewed
                ? 'bg-[#EAF6F0] border-[#C6E8D8] text-[#1E8259]'
                : 'bg-[#F8F7FC] border-[#E6E1F2] text-[#242234] hover:border-[#9275D8]'
            }`}
          >
            {animationViewed ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : (
              <Circle className="w-4 h-4 text-[#9275D8]" />
            )}
            {animationViewed ? 'Animation Viewed' : 'Mark Animation Viewed'}
          </button>
        </div>
      </div>

      {/* Main Stage */}
      <div className="bg-white border border-[#E6E1F2] rounded-2xl p-4 sm:p-6 space-y-5 overflow-hidden">
        <div className="overflow-x-auto -mx-1 px-1">
          {activeSim.render(step)}
        </div>

        {/* Current Step Caption */}
        <div className="p-4 rounded-xl bg-[#F4F0FC] border border-[#D8CCF2] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <p className="text-xs sm:text-sm font-medium text-[#242234] leading-relaxed">
            <span className="font-mono font-bold text-[#6E4FBC] mr-2">
              Step {step + 1}/{totalSteps}:
            </span>
            {activeSim.stepTexts[Math.min(step, totalSteps - 1)]}
          </p>
        </div>

        {/* Playback Controls */}
        <div className="space-y-3 pt-1">
          <div className="h-2 bg-[#EDE7FA] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#9275D8] rounded-full transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3">
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setStep(0);
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3 min-h-[42px] sm:min-h-0 sm:py-2 rounded-xl border border-[#E6E1F2] bg-white hover:bg-[#F8F7FC] text-xs font-medium text-[#4C495C]"
                title="Restart Animation"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                Restart
              </button>

              <button
                type="button"
                disabled={step === 0}
                onClick={() => {
                  setIsPlaying(false);
                  setStep((s) => Math.max(0, s - 1));
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3 min-h-[42px] sm:min-h-0 sm:py-2 rounded-xl border border-[#E6E1F2] bg-white hover:bg-[#F8F7FC] text-xs font-medium text-[#242234] disabled:opacity-40"
              >
                <SkipBack className="w-3.5 h-3.5 shrink-0" />
                Previous
              </button>

              <button
                type="button"
                onClick={handlePlayPause}
                className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[42px] sm:min-h-0 sm:py-2 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] text-white text-xs font-semibold transition-colors"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5 shrink-0" /> : <Play className="w-3.5 h-3.5 shrink-0" />}
                {isPlaying ? 'Pause' : step >= totalSteps - 1 ? 'Replay' : 'Play'}
              </button>

              <button
                type="button"
                disabled={step >= totalSteps - 1}
                onClick={() => {
                  setIsPlaying(false);
                  setStep((s) => Math.min(totalSteps - 1, s + 1));
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3 min-h-[42px] sm:min-h-0 sm:py-2 rounded-xl border border-[#E6E1F2] bg-white hover:bg-[#F8F7FC] text-xs font-medium text-[#242234] disabled:opacity-40"
              >
                Next
                <SkipForward className="w-3.5 h-3.5 shrink-0" />
              </button>
            </div>

            {/* Animation Speed Control */}
            <div className="flex items-center justify-between sm:justify-start gap-1 bg-[#F8F7FC] border border-[#E6E1F2] p-1 rounded-xl">
              <span className="text-[11px] text-[#777486] px-2">Speed</span>
              <div className="flex items-center gap-1">
                {SPEED_OPTIONS.map((opt, idx) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setSpeedIdx(idx)}
                    className={`px-2.5 min-h-[34px] sm:min-h-0 sm:py-1 rounded-lg text-[11px] font-mono font-medium transition-colors ${
                      speedIdx === idx
                        ? 'bg-[#EDE7FA] text-[#6E4FBC] font-semibold'
                        : 'text-[#777486] hover:text-[#242234]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Step-by-Step Breakdown & Important Observations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-[#E6E1F2] rounded-2xl p-5 space-y-3">
          <h3 className="font-display text-sm font-semibold text-[#242234]">
            Step-by-Step Breakdown
          </h3>
          <ol className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {activeSim.stepTexts.map((txt, idx) => (
              <li key={idx}>
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setStep(idx);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-xl border text-xs leading-relaxed transition-colors ${
                    idx === step
                      ? 'border-[#9275D8] bg-[#F4F0FC] text-[#242234] font-medium'
                      : idx < step
                        ? 'border-[#C6E8D8] bg-[#EAF6F0]/60 text-[#3F3C4F]'
                        : 'border-[#F0EDF8] bg-white text-[#777486] hover:bg-[#FAF8FE]'
                  }`}
                >
                  <span className="font-mono font-semibold text-[#6E4FBC] mr-1.5">{idx + 1}.</span>
                  {txt}
                </button>
              </li>
            ))}
          </ol>
        </div>

        <div className="lg:col-span-5 bg-[#FAF8FE] border border-[#D8CCF2] rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-display font-semibold text-[#242234]">
            <Lightbulb className="w-4 h-4 text-[#9275D8]" />
            Important GATE Observations
          </div>
          <ul className="space-y-2 text-xs text-[#3F3C4F] leading-relaxed">
            {activeSim.observations.map((obs, idx) => (
              <li key={idx} className="flex gap-2">
                <span className="text-[#6E4FBC] shrink-0 font-bold">•</span>
                <span>{obs}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
