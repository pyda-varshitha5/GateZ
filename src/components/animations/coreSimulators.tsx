import React, { useMemo, useState } from 'react';

export interface SimulatorFrameProps {
  step: number;
  setTotalSteps: (n: number) => void;
}

export interface SimulatorDefinition {
  title: string;
  intro: string;
  observations: string[];
  stepTexts: string[];
  render: (step: number) => React.ReactNode;
}

// 1. PROPOSITIONAL LOGIC
export function usePropositionalLogicSim(): SimulatorDefinition {
  const [p, setP] = useState(true);
  const [q, setQ] = useState(false);

  const rows = [
    { P: true, Q: true },
    { P: true, Q: false },
    { P: false, Q: true },
    { P: false, Q: false },
  ];

  const ops = [
    { name: 'AND (P ∧ Q)', symbol: '∧', fn: (a: boolean, b: boolean) => a && b, note: 'True only when BOTH P and Q are true.' },
    { name: 'OR (P ∨ Q)', symbol: '∨', fn: (a: boolean, b: boolean) => a || b, note: 'True when at least ONE of P or Q is true.' },
    { name: 'NOT (¬P)', symbol: '¬', fn: (a: boolean, _b: boolean) => !a, note: 'Inverts the truth value of P.' },
    { name: 'Implication (P → Q)', symbol: '→', fn: (a: boolean, b: boolean) => !a || b, note: 'False ONLY when P is True and Q is False (≡ ¬P ∨ Q).' },
    { name: 'Biconditional (P ↔ Q)', symbol: '↔', fn: (a: boolean, b: boolean) => a === b, note: 'True when P and Q share the same truth value.' },
  ];

  return {
    title: 'Propositional Logic & Truth Table Animator',
    intro: 'Toggle P and Q or step through all logical connectives (AND, OR, NOT, Implication, Biconditional) and watch the truth table highlight dynamically.',
    observations: [
      'P → Q is logically equivalent to ¬P ∨ Q, and its contrapositive is ¬Q → ¬P.',
      'Vacuous truth: Whenever premise P is False, P → Q automatically evaluates to True.',
      'De Morgan Laws: ¬(P ∧ Q) ≡ ¬P ∨ ¬Q and ¬(P ∨ Q) ≡ ¬P ∧ ¬Q.',
      'A proposition is a Tautology if every row is T, and a Contradiction if every row is F.',
    ],
    stepTexts: ops.map((o) => `Evaluating ${o.name}: ${o.note}`),
    render: (step: number) => {
      const safeStep = Math.min(step, ops.length - 1);
      const op = ops[safeStep];
      const result = op.fn(p, q);
      const activeRowIdx = rows.findIndex((r) => r.P === p && r.Q === q);

      return (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-[#FAF8FE] border border-[#E6E1F2]">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setP((v) => !v)}
                className={`px-4 py-2 rounded-xl border text-xs font-mono font-semibold transition-all ${
                  p ? 'bg-[#EAF6F0] border-[#8DD3B2] text-[#1E8259]' : 'bg-[#FDECEC] border-[#F2B8B8] text-[#C03E3E]'
                }`}
              >
                P = {p ? 'TRUE (1)' : 'FALSE (0)'}
              </button>
              <button
                type="button"
                onClick={() => setQ((v) => !v)}
                className={`px-4 py-2 rounded-xl border text-xs font-mono font-semibold transition-all ${
                  q ? 'bg-[#EAF6F0] border-[#8DD3B2] text-[#1E8259]' : 'bg-[#FDECEC] border-[#F2B8B8] text-[#C03E3E]'
                }`}
              >
                Q = {q ? 'TRUE (1)' : 'FALSE (0)'}
              </button>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-mono text-sm font-semibold text-[#6E4FBC]">{op.name}</span>
              <span
                className={`px-3.5 py-1.5 rounded-xl font-mono text-sm font-bold border transition-all ${
                  result ? 'bg-[#EAF6F0] border-[#8DD3B2] text-[#1E8259]' : 'bg-[#FDECEC] border-[#F2B8B8] text-[#C03E3E]'
                }`}
              >
                ⇒ {result ? 'TRUE' : 'FALSE'}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto border border-[#E6E1F2] rounded-xl">
            <table className="w-full text-xs text-center font-mono">
              <thead className="bg-[#F4F0FC] text-[#4C495C]">
                <tr>
                  <th className="px-3 py-2.5 border-b border-[#E6E1F2]">P</th>
                  <th className="px-3 py-2.5 border-b border-[#E6E1F2]">Q</th>
                  {ops.map((o, idx) => (
                    <th
                      key={o.name}
                      className={`px-3 py-2.5 border-b border-[#E6E1F2] transition-colors ${
                        idx === safeStep ? 'bg-[#9275D8] text-white' : ''
                      }`}
                    >
                      {o.symbol === '¬' ? '¬P' : `P ${o.symbol} Q`}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EDF8]">
                {rows.map((r, rIdx) => (
                  <tr
                    key={rIdx}
                    onClick={() => {
                      setP(r.P);
                      setQ(r.Q);
                    }}
                    className={`cursor-pointer transition-colors ${
                      rIdx === activeRowIdx ? 'bg-[#EDE7FA]/70 font-semibold' : 'bg-white hover:bg-[#FAF8FE]'
                    }`}
                  >
                    <td className="px-3 py-2.5">{r.P ? 'T' : 'F'}</td>
                    <td className="px-3 py-2.5">{r.Q ? 'T' : 'F'}</td>
                    {ops.map((o, idx) => {
                      const val = o.fn(r.P, r.Q);
                      return (
                        <td
                          key={o.name}
                          className={`px-3 py-2.5 transition-colors ${
                            idx === safeStep
                              ? val
                                ? 'bg-[#EAF6F0] text-[#1E8259]'
                                : 'bg-[#FDECEC] text-[#C03E3E]'
                              : val
                                ? 'text-[#1E8259]'
                                : 'text-[#C03E3E]'
                          }`}
                        >
                          {val ? 'T' : 'F'}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-[#777486] text-center">Tip: Click any row in the truth table to test those inputs immediately.</p>
        </div>
      );
    },
  };
}

// 2. GRAPH THEORY — BFS & DFS
export function useGraphTraversalSim(): SimulatorDefinition {
  const [algo, setAlgo] = useState<'bfs' | 'dfs'>('bfs');
  const nodes = [
    { id: 'A', x: 240, y: 40 },
    { id: 'B', x: 130, y: 110 },
    { id: 'C', x: 350, y: 110 },
    { id: 'D', x: 70, y: 200 },
    { id: 'E', x: 190, y: 200 },
    { id: 'F', x: 310, y: 200 },
    { id: 'G', x: 410, y: 200 },
  ];
  const edges: [string, string][] = [
    ['A', 'B'], ['A', 'C'],
    ['B', 'D'], ['B', 'E'],
    ['C', 'F'], ['C', 'G'],
    ['E', 'F'],
  ];

  const trace = algo === 'bfs'
    ? [
        { active: 'A', visited: ['A'], ds: ['A'], msg: 'Enqueue starting vertex A into the FIFO queue.' },
        { active: 'B', visited: ['A', 'B'], ds: ['B', 'C'], msg: 'Dequeue A and enqueue its unvisited neighbors B, C.' },
        { active: 'C', visited: ['A', 'B', 'C'], ds: ['C', 'D', 'E'], msg: 'Dequeue B and enqueue D, E (level 2).' },
        { active: 'D', visited: ['A', 'B', 'C', 'D'], ds: ['D', 'E', 'F', 'G'], msg: 'Dequeue C and enqueue F, G.' },
        { active: 'E', visited: ['A', 'B', 'C', 'D', 'E'], ds: ['E', 'F', 'G'], msg: 'Dequeue D (no unvisited neighbors).' },
        { active: 'F', visited: ['A', 'B', 'C', 'D', 'E', 'F'], ds: ['F', 'G'], msg: 'Dequeue E; neighbor F is already enqueued.' },
        { active: 'G', visited: ['A', 'B', 'C', 'D', 'E', 'F', 'G'], ds: [], msg: 'Finish dequeuing F and G. BFS level-order complete!' },
      ]
    : [
        { active: 'A', visited: ['A'], ds: ['A'], msg: 'Push starting vertex A onto the LIFO stack.' },
        { active: 'B', visited: ['A', 'B'], ds: ['A', 'B'], msg: 'Move deeply to first neighbor B.' },
        { active: 'D', visited: ['A', 'B', 'D'], ds: ['A', 'B', 'D'], msg: 'Move from B to leaf vertex D.' },
        { active: 'E', visited: ['A', 'B', 'D', 'E'], ds: ['A', 'B', 'E'], msg: 'Backtrack to B, then explore neighbor E.' },
        { active: 'F', visited: ['A', 'B', 'D', 'E', 'F'], ds: ['A', 'B', 'E', 'F'], msg: 'Follow cross-edge E → F.' },
        { active: 'C', visited: ['A', 'B', 'D', 'E', 'F', 'C'], ds: ['A', 'B', 'E', 'F', 'C'], msg: 'From F explore neighbor C.' },
        { active: 'G', visited: ['A', 'B', 'D', 'E', 'F', 'C', 'G'], ds: ['A', 'B', 'E', 'F', 'C', 'G'], msg: 'Explore G from C. All 7 vertices visited!' },
      ];

  const posMap = Object.fromEntries(nodes.map((n) => [n.id, n]));

  return {
    title: 'Graph Creation & BFS / DFS Traversal Animator',
    intro: 'Compare Breadth-First Search (Queue, level-by-level) with Depth-First Search (Stack, branch-first) on the same connected graph.',
    observations: [
      'Both BFS and DFS run in O(V + E) time with an adjacency list.',
      'BFS guarantees the shortest path (minimum edges) in any unweighted graph.',
      'DFS naturally detects cycles, finds topological orderings, and computes strongly connected components.',
      'For a graph with V vertices and E edges, Handshaking Lemma states ∑deg(v) = 2E.',
    ],
    stepTexts: trace.map((t) => t.msg),
    render: (step: number) => {
      const safe = Math.min(step, trace.length - 1);
      const frame = trace[safe];
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAlgo('bfs')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-medium ${
                algo === 'bfs' ? 'bg-[#9275D8] text-white' : 'bg-[#F8F7FC] text-[#4C495C] border border-[#E6E1F2]'
              }`}
            >
              BFS (Queue)
            </button>
            <button
              type="button"
              onClick={() => setAlgo('dfs')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-medium ${
                algo === 'dfs' ? 'bg-[#9275D8] text-white' : 'bg-[#F8F7FC] text-[#4C495C] border border-[#E6E1F2]'
              }`}
            >
              DFS (Stack)
            </button>
          </div>

          <div className="bg-[#FAF8FE] border border-[#E6E1F2] rounded-xl p-3">
            <svg viewBox="0 0 480 245" className="w-full max-w-xl mx-auto h-auto">
              {edges.map(([u, v]) => {
                const a = posMap[u];
                const b = posMap[v];
                const bothVis = frame.visited.includes(u) && frame.visited.includes(v);
                return (
                  <line
                    key={`${u}-${v}`}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={bothVis ? '#9275D8' : '#D4CEE6'}
                    strokeWidth={bothVis ? 3 : 2}
                    className="transition-all duration-300"
                  />
                );
              })}
              {nodes.map((n) => {
                const isActive = frame.active === n.id;
                const isVis = frame.visited.includes(n.id);
                return (
                  <g key={n.id}>
                    <circle
                      cx={n.x}
                      cy={n.y}
                      r={isActive ? 22 : 18}
                      fill={isActive ? '#6E4FBC' : isVis ? '#EDE7FA' : '#FFFFFF'}
                      stroke={isActive ? '#4C2E99' : isVis ? '#9275D8' : '#BFB5DC'}
                      strokeWidth={2.5}
                      className="transition-all duration-300"
                    />
                    <text
                      x={n.x}
                      y={n.y + 5}
                      textAnchor="middle"
                      fontSize="13"
                      fontWeight="700"
                      fill={isActive ? '#FFFFFF' : '#242234'}
                      fontFamily="monospace"
                    >
                      {n.id}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
            <div className="p-3 rounded-xl bg-white border border-[#E6E1F2]">
              <span className="text-[#777486]">{algo === 'bfs' ? 'Queue (Front → Rear): ' : 'Stack (Bottom → Top): '}</span>
              <span className="font-semibold text-[#6E4FBC]">[{frame.ds.join(', ') || 'empty'}]</span>
            </div>
            <div className="p-3 rounded-xl bg-[#EAF6F0] border border-[#C6E8D8]">
              <span className="text-[#1E8259]">Traversal Order: </span>
              <span className="font-semibold text-[#1D543D]">{frame.visited.join(' → ')}</span>
            </div>
          </div>
        </div>
      );
    },
  };
}

// 3. DIGITAL LOGIC GATES
export function useLogicGatesSim(): SimulatorDefinition {
  const [a, setA] = useState(1);
  const [b, setB] = useState(0);
  const gates = [
    { name: 'AND Gate', expr: 'Y = A · B', out: (x: number, y: number) => (x & y), desc: 'Output is 1 only when both inputs A and B are 1.' },
    { name: 'OR Gate', expr: 'Y = A + B', out: (x: number, y: number) => (x | y), desc: 'Output is 1 when at least one input is 1.' },
    { name: 'NOT Gate', expr: 'Y = A̅', out: (x: number, _y: number) => (x ? 0 : 1), desc: 'Single-input inverter flipping 0→1 and 1→0.' },
    { name: 'NAND Gate', expr: 'Y = (A · B)̅', out: (x: number, y: number) => (x & y ? 0 : 1), desc: 'Universal gate: inverted AND output.' },
    { name: 'NOR Gate', expr: 'Y = (A + B)̅', out: (x: number, y: number) => (x | y ? 0 : 1), desc: 'Universal gate: inverted OR output.' },
    { name: 'XOR Gate', expr: 'Y = A ⊕ B', out: (x: number, y: number) => (x ^ y), desc: 'Output is 1 when inputs A and B differ (odd parity).' },
  ];

  return {
    title: 'Interactive Digital Logic Gates Lab',
    intro: 'Toggle binary inputs A and B and step through AND, OR, NOT, NAND, NOR, and XOR gates with live flowing signal wires.',
    observations: [
      'NAND and NOR are functionally complete (universal) — any Boolean function can be built using only NAND or only NOR.',
      'XOR outputs 1 for odd number of 1s and forms the Sum bit of Half/Full Adders.',
      'Propagation delay adds up along the critical path in multi-level gate circuits.',
    ],
    stepTexts: gates.map((g) => `${g.name} (${g.expr}): ${g.desc}`),
    render: (step: number) => {
      const safe = Math.min(step, gates.length - 1);
      const gate = gates[safe];
      const y = gate.out(a, b);
      const wire = (val: number) => (val ? '#1E8259' : '#BFB5DC');

      return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setA((v) => (v ? 0 : 1))}
              className={`px-4 py-2 rounded-xl border font-mono text-xs font-semibold ${
                a ? 'bg-[#EAF6F0] border-[#8DD3B2] text-[#1E8259]' : 'bg-[#F8F7FC] border-[#E6E1F2] text-[#4C495C]'
              }`}
            >
              Input A = {a}
            </button>
            {gate.name !== 'NOT Gate' && (
              <button
                type="button"
                onClick={() => setB((v) => (v ? 0 : 1))}
                className={`px-4 py-2 rounded-xl border font-mono text-xs font-semibold ${
                  b ? 'bg-[#EAF6F0] border-[#8DD3B2] text-[#1E8259]' : 'bg-[#F8F7FC] border-[#E6E1F2] text-[#4C495C]'
                }`}
              >
                Input B = {b}
              </button>
            )}
            <span className="ml-auto font-mono text-xs font-semibold text-[#6E4FBC] bg-[#EDE7FA] px-3 py-1.5 rounded-lg">
              {gate.name} · {gate.expr}
            </span>
          </div>

          <div className="bg-[#FAF8FE] border border-[#E6E1F2] rounded-xl p-5 flex items-center justify-center">
            <svg viewBox="0 0 420 140" className="w-full max-w-md h-auto">
              {/* Input wires */}
              <line x1="40" y1={gate.name === 'NOT Gate' ? 70 : 48} x2="145" y2={gate.name === 'NOT Gate' ? 70 : 48} stroke={wire(a)} strokeWidth="5" strokeLinecap="round" />
              <text x="18" y={gate.name === 'NOT Gate' ? 75 : 53} fontSize="14" fontWeight="700" fontFamily="monospace" fill={wire(a)}>A={a}</text>
              {gate.name !== 'NOT Gate' && (
                <>
                  <line x1="40" y1="92" x2="145" y2="92" stroke={wire(b)} strokeWidth="5" strokeLinecap="round" />
                  <text x="18" y="97" fontSize="14" fontWeight="700" fontFamily="monospace" fill={wire(b)}>B={b}</text>
                </>
              )}

              {/* Gate Body */}
              <rect x="145" y="28" width="120" height="84" rx="22" fill="#EDE7FA" stroke="#6E4FBC" strokeWidth="3" />
              <text x="205" y="75" textAnchor="middle" fontSize="18" fontWeight="700" fill="#242234" fontFamily="sans-serif">
                {gate.name.replace(' Gate', '')}
              </text>

              {/* Output wire */}
              <line x1="265" y1="70" x2="355" y2="70" stroke={wire(y)} strokeWidth="5" strokeLinecap="round" />
              <circle cx="368" cy="70" r="20" fill={y ? '#EAF6F0' : '#F8F7FC'} stroke={wire(y)} strokeWidth="3" />
              <text x="368" y="76" textAnchor="middle" fontSize="16" fontWeight="700" fontFamily="monospace" fill={y ? '#1E8259' : '#777486'}>
                {y}
              </text>
            </svg>
          </div>

          <div className="grid grid-cols-4 gap-2 text-center font-mono text-xs">
            {[
              [0, 0], [0, 1], [1, 0], [1, 1],
            ].map(([x, w]) => {
              const active = gate.name === 'NOT Gate' ? x === a : x === a && w === b;
              const o = gate.out(x, w);
              return (
                <div
                  key={`${x}${w}`}
                  className={`p-2 rounded-lg border ${
                    active ? 'border-[#9275D8] bg-[#EDE7FA] font-bold' : 'border-[#EFEBF7] bg-white'
                  }`}
                >
                  {gate.name === 'NOT Gate' ? `A=${x} → ${o}` : `${x},${w} → ${o}`}
                </div>
              );
            })}
          </div>
        </div>
      );
    },
  };
}

// 4. FLIP-FLOPS
export function useFlipFlopSim(): SimulatorDefinition {
  const [ffType, setFfType] = useState<'SR' | 'JK' | 'D' | 'T'>('JK');
  const seq = useMemo(() => {
    if (ffType === 'D') {
      return [
        { clk: 1, inA: 0, inB: 0, prevQ: 0, nextQ: 0, desc: 'Rising clock edge with D=0 loads Q=0 (Reset).' },
        { clk: 2, inA: 1, inB: 0, prevQ: 0, nextQ: 1, desc: 'Rising clock edge with D=1 loads Q=1 (Set).' },
        { clk: 3, inA: 1, inB: 0, prevQ: 1, nextQ: 1, desc: 'D stays 1 → Q remains latched at 1.' },
        { clk: 4, inA: 0, inB: 0, prevQ: 1, nextQ: 0, desc: 'D=0 on rising edge resets Q back to 0.' },
      ];
    }
    if (ffType === 'T') {
      return [
        { clk: 1, inA: 0, inB: 0, prevQ: 0, nextQ: 0, desc: 'T=0: Hold state (Q stays 0).' },
        { clk: 2, inA: 1, inB: 0, prevQ: 0, nextQ: 1, desc: 'T=1: Toggle state (0 → 1).' },
        { clk: 3, inA: 1, inB: 0, prevQ: 1, nextQ: 0, desc: 'T=1: Toggle state (1 → 0).' },
        { clk: 4, inA: 0, inB: 0, prevQ: 0, nextQ: 0, desc: 'T=0: Hold state (Q stays 0).' },
      ];
    }
    if (ffType === 'SR') {
      return [
        { clk: 1, inA: 1, inB: 0, prevQ: 0, nextQ: 1, desc: 'S=1, R=0: Set state (Q becomes 1).' },
        { clk: 2, inA: 0, inB: 0, prevQ: 1, nextQ: 1, desc: 'S=0, R=0: Hold state (Q remains 1).' },
        { clk: 3, inA: 0, inB: 1, prevQ: 1, nextQ: 0, desc: 'S=0, R=1: Reset state (Q becomes 0).' },
        { clk: 4, inA: 1, inB: 1, prevQ: 0, nextQ: -1, desc: 'S=1, R=1: Forbidden / Invalid state in SR Flip-Flop!' },
      ];
    }
    return [
      { clk: 1, inA: 0, inB: 0, prevQ: 0, nextQ: 0, desc: 'J=0, K=0: Hold state (Q stays 0).' },
      { clk: 2, inA: 1, inB: 0, prevQ: 0, nextQ: 1, desc: 'J=1, K=0: Set state (Q becomes 1).' },
      { clk: 3, inA: 0, inB: 1, prevQ: 1, nextQ: 0, desc: 'J=0, K=1: Reset state (Q becomes 0).' },
      { clk: 4, inA: 1, inB: 1, prevQ: 0, nextQ: 1, desc: 'J=1, K=1: Toggle state (fixes SR invalid condition!).' },
    ];
  }, [ffType]);

  return {
    title: 'Flip-Flop Clock & State Transition Animator',
    intro: 'Watch rising clock edges drive state transitions in SR, JK, D, and T Flip-Flops step by step.',
    observations: [
      'JK eliminates SR’s invalid (1,1) condition by toggling Q(t+1) = Q̅(t).',
      'Characteristic equations: D → Q+=D, T → Q+=T⊕Q, JK → Q+=JQ̅+K̅Q, SR → Q+=S+R̅Q.',
      'A T flip-flop with T=1 divides clock frequency by 2 (building block of ripple counters).',
    ],
    stepTexts: seq.map((s) => `Clock Edge #${s.clk}: ${s.desc}`),
    render: (step: number) => {
      const safe = Math.min(step, seq.length - 1);
      const f = seq[safe];
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(['SR', 'JK', 'D', 'T'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setFfType(t)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-medium ${
                  ffType === t ? 'bg-[#9275D8] text-white' : 'bg-[#F8F7FC] text-[#4C495C] border border-[#E6E1F2]'
                }`}
              >
                {t} Flip-Flop
              </button>
            ))}
          </div>

          <div className="bg-[#FAF8FE] border border-[#E6E1F2] rounded-xl p-4 space-y-4">
            {/* Clock Waveform SVG */}
            <svg viewBox="0 0 420 95" className="w-full max-w-lg mx-auto h-auto">
              <text x="8" y="25" fontSize="11" fill="#777486" fontFamily="monospace">CLK</text>
              <path
                d="M 45 45 L 45 15 L 95 15 L 95 45 L 145 45 L 145 15 L 195 15 L 195 45 L 245 45 L 245 15 L 295 15 L 295 45 L 345 45 L 345 15 L 395 15"
                fill="none"
                stroke="#9275D8"
                strokeWidth="2.5"
              />
              {/* Active Rising Edge Marker */}
              <circle cx={45 + safe * 100} cy="30" r="6" fill="#6E4FBC" />
              <line x1={45 + safe * 100} y1="8" x2={45 + safe * 100} y2="85" stroke="#6E4FBC" strokeDasharray="3 3" strokeWidth="1.5" />
              <text x="8" y="75" fontSize="11" fill="#1E8259" fontFamily="monospace">Q(t)</text>
              {seq.map((item, idx) => (
                <text
                  key={item.clk}
                  x={70 + idx * 100}
                  y="75"
                  textAnchor="middle"
                  fontSize="13"
                  fontWeight={idx === safe ? '700' : '500'}
                  fontFamily="monospace"
                  fill={item.nextQ === -1 ? '#C03E3E' : idx <= safe ? '#1E8259' : '#BFB5DC'}
                >
                  {item.nextQ === -1 ? 'INV' : `Q=${item.nextQ}`}
                </text>
              ))}
            </svg>

            <div className="grid grid-cols-3 gap-3 text-center font-mono text-xs">
              <div className="p-3 rounded-xl bg-white border border-[#E6E1F2]">
                <div className="text-[#858194]">Inputs</div>
                <div className="font-bold text-[#242234] mt-0.5">
                  {ffType === 'D' ? `D=${f.inA}` : ffType === 'T' ? `T=${f.inA}` : `${ffType[0]}=${f.inA}, ${ffType[1]}=${f.inB}`}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-white border border-[#E6E1F2]">
                <div className="text-[#858194]">Previous Q</div>
                <div className="font-bold text-[#4C495C] mt-0.5">{f.prevQ}</div>
              </div>
              <div className={`p-3 rounded-xl border ${f.nextQ === -1 ? 'bg-[#FDECEC] border-[#F2B8B8] text-[#C03E3E]' : 'bg-[#EAF6F0] border-[#C6E8D8] text-[#1E8259]'}`}>
                <div className="opacity-80">Next Q(t+1)</div>
                <div className="font-bold mt-0.5">{f.nextQ === -1 ? 'INVALID' : f.nextQ}</div>
              </div>
            </div>
          </div>
        </div>
      );
    },
  };
}

// 5. LINKED LISTS (Insert, Delete, Reverse)
export function useLinkedListSim(): SimulatorDefinition {
  const states = [
    { nodes: [10, 20, 30], highlight: -1, reversed: false, msg: 'Initial singly linked list: HEAD → 10 → 20 → 30 → NULL.' },
    { nodes: [5, 10, 20, 30], highlight: 0, reversed: false, msg: 'Insert 5 at Head in O(1): newNode.next = HEAD; HEAD = newNode.' },
    { nodes: [5, 10, 20, 30, 40], highlight: 4, reversed: false, msg: 'Insert 40 at Tail: traverse to last node (30) and point next to 40.' },
    { nodes: [5, 10, 30, 40], highlight: 1, reversed: false, msg: 'Delete node 20: bypass node by setting node(10).next = node(30).' },
    { nodes: [40, 30, 10, 5], highlight: 0, reversed: true, msg: 'Reverse pointers iteratively (prev, curr, next) in O(n) time, O(1) space: HEAD → 40 → 30 → 10 → 5 → NULL.' },
  ];

  return {
    title: 'Linked List Operations & Pointer Movement',
    intro: 'Observe node creation, head/tail insertion, deletion by pointer bypass, and in-place linked list reversal.',
    observations: [
      'Insertion/deletion at HEAD takes O(1) time; random access takes O(n) (no contiguous memory).',
      'Reversing a singly linked list requires 3 pointers (prev, curr, next) in O(n) time and O(1) space.',
      'Detect cycles in O(n) time / O(1) space using Floyd’s slow & fast pointer algorithm.',
    ],
    stepTexts: states.map((s) => s.msg),
    render: (step: number) => {
      const f = states[Math.min(step, states.length - 1)];
      return (
        <div className="bg-[#FAF8FE] border border-[#E6E1F2] rounded-xl p-6 overflow-x-auto">
          <div className="flex items-center gap-2 min-w-max justify-center py-4">
            <span className="px-2.5 py-1 rounded-lg bg-[#6E4FBC] text-white font-mono text-xs font-bold">
              HEAD
            </span>
            <span className="text-[#9275D8] font-bold">→</span>
            {f.nodes.map((val, idx) => (
              <React.Fragment key={`${val}-${idx}`}>
                <div
                  className={`flex border-2 rounded-xl overflow-hidden transition-all duration-300 ${
                    idx === f.highlight
                      ? 'border-[#6E4FBC] shadow-md scale-105'
                      : f.reversed
                        ? 'border-[#1E8259]'
                        : 'border-[#9275D8]'
                  }`}
                >
                  <div className="px-4 py-3 bg-white font-mono text-sm font-bold text-[#242234]">
                    {val}
                  </div>
                  <div className="px-2.5 py-3 bg-[#EDE7FA] font-mono text-[10px] text-[#6E4FBC] flex items-center">
                    next
                  </div>
                </div>
                <span className="text-[#9275D8] font-bold">→</span>
              </React.Fragment>
            ))}
            <span className="px-2.5 py-1 rounded-lg bg-[#EFEBF7] text-[#777486] font-mono text-xs font-semibold">
              NULL
            </span>
          </div>
        </div>
      );
    },
  };
}

// 6. TREES & TRAVERSALS
export function useTreeTraversalSim(): SimulatorDefinition {
  const [order, setOrder] = useState<'inorder' | 'preorder' | 'postorder'>('inorder');
  const treeNodes = [
    { v: 50, x: 240, y: 38 },
    { v: 30, x: 140, y: 108 },
    { v: 70, x: 340, y: 108 },
    { v: 20, x: 85, y: 182 },
    { v: 40, x: 195, y: 182 },
    { v: 60, x: 285, y: 182 },
    { v: 80, x: 395, y: 182 },
  ];
  const edges: [number, number][] = [
    [50, 30], [50, 70], [30, 20], [30, 40], [70, 60], [70, 80],
  ];
  const seq =
    order === 'inorder'
      ? [20, 30, 40, 50, 60, 70, 80]
      : order === 'preorder'
        ? [50, 30, 20, 40, 70, 60, 80]
        : [20, 40, 30, 60, 80, 70, 50];

  const pos = Object.fromEntries(treeNodes.map((n) => [n.v, n]));

  return {
    title: 'Binary Search Tree & Traversals Animator',
    intro: 'Step through Inorder (L-Root-R), Preorder (Root-L-R), and Postorder (L-R-Root) traversals on a balanced BST.',
    observations: [
      'Inorder traversal of ANY Binary Search Tree always produces values in sorted ascending order.',
      'Preorder + Inorder (or Postorder + Inorder) uniquely reconstructs a binary tree.',
      'Search/Insert in a balanced BST takes O(log n); skewed worst case takes O(n).',
    ],
    stepTexts: seq.map((val, i) => `Step ${i + 1}: Visit node ${val} (${order.toUpperCase()} sequence so far: ${seq.slice(0, i + 1).join(', ')}).`),
    render: (step: number) => {
      const safe = Math.min(step, seq.length - 1);
      const visited = seq.slice(0, safe + 1);
      const current = seq[safe];
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {([
              ['inorder', 'Inorder (L-Root-R)'],
              ['preorder', 'Preorder (Root-L-R)'],
              ['postorder', 'Postorder (L-R-Root)'],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setOrder(id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-medium ${
                  order === id ? 'bg-[#9275D8] text-white' : 'bg-[#F8F7FC] text-[#4C495C] border border-[#E6E1F2]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="bg-[#FAF8FE] border border-[#E6E1F2] rounded-xl p-3">
            <svg viewBox="0 0 480 225" className="w-full max-w-xl mx-auto h-auto">
              {edges.map(([u, v]) => (
                <line key={`${u}-${v}`} x1={pos[u].x} y1={pos[u].y} x2={pos[v].x} y2={pos[v].y} stroke="#CFC8E6" strokeWidth="2.5" />
              ))}
              {treeNodes.map((n) => {
                const isCur = n.v === current;
                const isVis = visited.includes(n.v);
                return (
                  <g key={n.v}>
                    <circle
                      cx={n.x}
                      cy={n.y}
                      r={isCur ? 22 : 19}
                      fill={isCur ? '#6E4FBC' : isVis ? '#EAF6F0' : '#FFFFFF'}
                      stroke={isCur ? '#4C2E99' : isVis ? '#1E8259' : '#9275D8'}
                      strokeWidth="2.5"
                    />
                    <text
                      x={n.x}
                      y={n.y + 5}
                      textAnchor="middle"
                      fontFamily="monospace"
                      fontWeight="700"
                      fontSize="13"
                      fill={isCur ? '#FFFFFF' : '#242234'}
                    >
                      {n.v}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="p-3 rounded-xl bg-white border border-[#E6E1F2] text-xs font-mono">
            <span className="text-[#777486]">Output ({order}): </span>
            <span className="font-bold text-[#6E4FBC]">{visited.join(' → ')}</span>
          </div>
        </div>
      );
    },
  };
}

// 7. SORTING ALGORITHMS (Bubble, Selection, Insertion, Merge, Quick)
interface SortSnapshot {
  arr: number[];
  compare: number[];
  swap: number[];
  msg: string;
}

function generateSortTrace(algo: 'bubble' | 'selection' | 'insertion' | 'merge' | 'quick'): SortSnapshot[] {
  const base = [42, 18, 65, 29, 12, 54];
  const snaps: SortSnapshot[] = [{ arr: [...base], compare: [], swap: [], msg: `Initial unsorted array: [${base.join(', ')}].` }];
  const a = [...base];

  if (algo === 'bubble') {
    for (let i = 0; i < a.length - 1; i++) {
      for (let j = 0; j < a.length - i - 1; j++) {
        snaps.push({ arr: [...a], compare: [j, j + 1], swap: [], msg: `Compare a[${j}]=${a[j]} and a[${j + 1}]=${a[j + 1]}.` });
        if (a[j] > a[j + 1]) {
          [a[j], a[j + 1]] = [a[j + 1], a[j]];
          snaps.push({ arr: [...a], compare: [], swap: [j, j + 1], msg: `Swap! Largest element bubbles right → [${a.join(', ')}].` });
        }
      }
    }
  } else if (algo === 'selection') {
    for (let i = 0; i < a.length - 1; i++) {
      let minIdx = i;
      for (let j = i + 1; j < a.length; j++) {
        snaps.push({ arr: [...a], compare: [minIdx, j], swap: [], msg: `Pass ${i + 1}: Check if a[${j}]=${a[j]} < current min ${a[minIdx]}.` });
        if (a[j] < a[minIdx]) minIdx = j;
      }
      if (minIdx !== i) {
        [a[i], a[minIdx]] = [a[minIdx], a[i]];
        snaps.push({ arr: [...a], compare: [], swap: [i, minIdx], msg: `Place minimum ${a[i]} at position ${i}.` });
      }
    }
  } else if (algo === 'insertion') {
    for (let i = 1; i < a.length; i++) {
      const key = a[i];
      let j = i - 1;
      snaps.push({ arr: [...a], compare: [i], swap: [], msg: `Pick key = ${key} to insert into sorted prefix [0..${i - 1}].` });
      while (j >= 0 && a[j] > key) {
        a[j + 1] = a[j];
        snaps.push({ arr: [...a], compare: [j, j + 1], swap: [j + 1], msg: `Shift ${a[j]} one slot right.` });
        j--;
      }
      a[j + 1] = key;
      snaps.push({ arr: [...a], compare: [], swap: [j + 1], msg: `Insert key ${key} at index ${j + 1}.` });
    }
  } else if (algo === 'merge') {
    const mergeSort = (l: number, r: number) => {
      if (l >= r) return;
      const m = Math.floor((l + r) / 2);
      mergeSort(l, m);
      mergeSort(m + 1, r);
      const merged: number[] = [];
      let i = l, j = m + 1;
      while (i <= m && j <= r) {
        if (a[i] <= a[j]) merged.push(a[i++]);
        else merged.push(a[j++]);
      }
      while (i <= m) merged.push(a[i++]);
      while (j <= r) merged.push(a[j++]);
      for (let k = 0; k < merged.length; k++) a[l + k] = merged[k];
      snaps.push({ arr: [...a], compare: [], swap: Array.from({ length: r - l + 1 }, (_, k) => l + k), msg: `Merge sorted halves [${l}..${m}] & [${m + 1}..${r}] → [${merged.join(', ')}].` });
    };
    mergeSort(0, a.length - 1);
  } else {
    const quickSort = (l: number, r: number) => {
      if (l >= r) return;
      const pivot = a[r];
      let i = l;
      for (let j = l; j < r; j++) {
        snaps.push({ arr: [...a], compare: [j, r], swap: [], msg: `Compare a[${j}]=${a[j]} with pivot ${pivot}.` });
        if (a[j] < pivot) {
          [a[i], a[j]] = [a[j], a[i]];
          i++;
        }
      }
      [a[i], a[r]] = [a[r], a[i]];
      snaps.push({ arr: [...a], compare: [], swap: [i], msg: `Pivot ${pivot} locked at final sorted index ${i}.` });
      quickSort(l, i - 1);
      quickSort(i + 1, r);
    };
    quickSort(0, a.length - 1);
  }

  snaps.push({ arr: [...a], compare: [], swap: [], msg: `Array fully sorted: [${a.join(', ')}]!` });
  return snaps;
}

export function useSortingSim(): SimulatorDefinition {
  const [algo, setAlgo] = useState<'bubble' | 'selection' | 'insertion' | 'merge' | 'quick'>('bubble');
  const trace = useMemo(() => generateSortTrace(algo), [algo]);
  const maxVal = 70;

  return {
    title: 'Sorting Algorithms Interactive Visualizer',
    intro: 'Watch individual comparisons, shifts, merges, and pivot partitions across Bubble, Selection, Insertion, Merge, and Quick Sort.',
    observations: [
      'Bubble/Selection/Insertion Sort take O(n²) worst-case time; Insertion Sort is O(n) on nearly sorted inputs.',
      'Merge Sort guarantees O(n log n) time and is stable, using O(n) auxiliary space.',
      'Quick Sort is O(n log n) average with O(1) extra array space (O(n²) worst case on bad pivots).',
      'Comparison-based sorting lower bound is Ω(n log n).',
    ],
    stepTexts: trace.map((s) => s.msg),
    render: (step: number) => {
      const safe = Math.min(step, trace.length - 1);
      const frame = trace[safe];
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {([
              ['bubble', 'Bubble Sort'],
              ['selection', 'Selection Sort'],
              ['insertion', 'Insertion Sort'],
              ['merge', 'Merge Sort'],
              ['quick', 'Quick Sort'],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setAlgo(id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium ${
                  algo === id ? 'bg-[#9275D8] text-white' : 'bg-[#F8F7FC] text-[#4C495C] border border-[#E6E1F2]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="bg-[#FAF8FE] border border-[#E6E1F2] rounded-xl p-6">
            <div className="flex items-end justify-center gap-3 h-48">
              {frame.arr.map((val, idx) => {
                const isCompare = frame.compare.includes(idx);
                const isSwap = frame.swap.includes(idx);
                const barCls = isSwap
                  ? 'bg-[#1E8259]'
                  : isCompare
                    ? 'bg-[#B86B14]'
                    : 'bg-[#9275D8]';
                return (
                  <div key={idx} className="flex flex-col items-center gap-1.5 w-12">
                    <span className="font-mono text-xs font-bold text-[#242234] tabular-nums">{val}</span>
                    <div
                      className={`w-full rounded-t-xl transition-all duration-300 ${barCls}`}
                      style={{ height: `${Math.max(20, (val / maxVal) * 145)}px` }}
                    />
                    <span className="font-mono text-[10px] text-[#858194]">[{idx}]</span>
                  </div>
                );
              })}
            </div>
            <div className="flex flex-wrap justify-center gap-4 mt-4 text-[11px] text-[#777486]">
              <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#9275D8]" /> Normal</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#B86B14]" /> Comparing</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#1E8259]" /> Swapped / Merged</span>
            </div>
          </div>
        </div>
      );
    },
  };
}

// 8. DISJUNCTIVE & CONJUNCTIVE NORMAL FORMS (DNF & CNF) — Discrete Math (cs_em_dml_4)
export function useDnfCnfSim(): SimulatorDefinition {
  const formulas = useMemo(
    () => [
      {
        id: 'impl',
        label: 'P → Q',
        vars: ['P', 'Q'] as const,
        original: 'P → Q',
        noImp: '¬P ∨ Q',
        nnf: '¬P ∨ Q',
        evalFn: (vals: boolean[]) => !vals[0] || vals[1],
        explain: 'Implication P → Q is false only when P = T and Q = F.',
      },
      {
        id: 'bicond',
        label: 'P ↔ Q',
        vars: ['P', 'Q'] as const,
        original: 'P ↔ Q',
        noImp: '(P → Q) ∧ (Q → P)',
        nnf: '(¬P ∨ Q) ∧ (¬Q ∨ P)',
        evalFn: (vals: boolean[]) => vals[0] === vals[1],
        explain: 'Biconditional P ↔ Q holds when P and Q share identical truth values.',
      },
      {
        id: 'three_var',
        label: '(P ∨ Q) ∧ ¬R',
        vars: ['P', 'Q', 'R'] as const,
        original: '(P ∨ Q) ∧ ¬R',
        noImp: '(P ∨ Q) ∧ ¬R  (no → or ↔)',
        nnf: '(P ∨ Q) ∧ ¬R  (already in NNF)',
        evalFn: (vals: boolean[]) => (vals[0] || vals[1]) && !vals[2],
        explain: 'True whenever R = F and at least one of P or Q is T.',
      },
    ],
    []
  );

  const [selectedId, setSelectedId] = useState<'impl' | 'bicond' | 'three_var'>('three_var');
  const [highlightedIdx, setHighlightedIdx] = useState<number | null>(null);

  const active = formulas.find((f) => f.id === selectedId) || formulas[2];
  const n = active.vars.length;

  const truthRows = useMemo(() => {
    const total = 1 << n;
    const rows: { idx: number; vals: boolean[]; out: boolean; minterm: string; maxterm: string }[] = [];
    for (let i = 0; i < total; i++) {
      const vals = Array.from({ length: n }, (_, bit) => Boolean((i >> (n - 1 - bit)) & 1));
      const out = active.evalFn(vals);
      const minterm = active.vars.map((v, bi) => (vals[bi] ? v : `¬${v}`)).join(' ∧ ');
      const maxterm = active.vars.map((v, bi) => (vals[bi] ? `¬${v}` : v)).join(' ∨ ');
      rows.push({ idx: i, vals, out, minterm: `(${minterm})`, maxterm: `(${maxterm})` });
    }
    return rows;
  }, [active, n]);

  const mintermIndices = truthRows.filter((r) => r.out).map((r) => r.idx);
  const maxtermIndices = truthRows.filter((r) => !r.out).map((r) => r.idx);
  const pdnfExpr = truthRows.filter((r) => r.out).map((r) => r.minterm).join(' ∨ ') || '⊥ (Contradiction)';
  const pcnfExpr = truthRows.filter((r) => !r.out).map((r) => r.maxterm).join(' ∧ ') || '⊤ (Tautology)';

  const stepTexts = [
    `Start with the propositional formula: ${active.original}. ${active.explain}`,
    `Eliminate implications (→) and biconditionals (↔): ${active.noImp}.`,
    `Apply De Morgan's Laws to push negations (¬) directly onto atomic variables (NNF): ${active.nnf}.`,
    `Evaluate the complete ${1 << n}-row truth table and identify minterms (rows with output 1) and maxterms (rows with output 0).`,
    `Build Principal DNF (PDNF) as the OR (∨) of all minterms where F = 1: Σm(${mintermIndices.join(', ')}).`,
    `Build Principal CNF (PCNF) as the AND (∧) of all maxterms where F = 0: ΠM(${maxtermIndices.join(', ')}).`,
  ];

  return {
    title: 'DNF & CNF Truth Table & Canonical Conversion Animator',
    intro:
      'Step through converting a propositional logic formula into Principal Disjunctive Normal Form (PDNF / Sum of Minterms) and Principal Conjunctive Normal Form (PCNF / Product of Maxterms).',
    observations: [
      'PDNF (Canonical DNF) is the disjunction (∨) of minterms corresponding to truth table rows where the formula evaluates to 1 (True).',
      'PCNF (Canonical CNF) is the conjunction (∧) of maxterms corresponding to truth table rows where the formula evaluates to 0 (False).',
      'Minterm and maxterm indices partition {0, 1, ..., 2ⁿ−1}: every row index appears in either Σm or ΠM, never both.',
      'Note: In Discrete Mathematics, CNF means Conjunctive Normal Form (AND of OR clauses) — completely different from TOC Chomsky Normal Form and DBMS Normalization (1NF–BCNF).',
    ],
    stepTexts,
    render: (step: number) => {
      const safe = Math.min(step, stepTexts.length - 1);
      const showTruth = safe >= 3;
      const showPdnf = safe >= 4;
      const showPcnf = safe >= 5;

      return (
        <div className="space-y-5">
          {/* Formula Selector */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[#FAF8FE] border border-[#E6E1F2]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-medium text-[#777486] mr-1">Formula:</span>
              {formulas.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(f.id as 'impl' | 'bicond' | 'three_var');
                    setHighlightedIdx(null);
                  }}
                  className={`px-3 py-1.5 rounded-xl font-mono text-xs font-semibold border transition-colors ${
                    selectedId === f.id
                      ? 'bg-[#6E4FBC] border-[#6E4FBC] text-white'
                      : 'bg-white border-[#E6E1F2] text-[#242234] hover:border-[#9275D8]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="font-mono text-xs text-[#6E4FBC] font-semibold">
              Variables: {active.vars.join(', ')} ({1 << n} rows)
            </div>
          </div>

          {/* Algebraic Transformation Stages */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              { idx: 0, label: '1. Original Formula', expr: active.original },
              { idx: 1, label: '2. Eliminate → / ↔', expr: active.noImp },
              { idx: 2, label: '3. Negation Normal Form', expr: active.nnf },
            ].map((stage) => {
              const activeCard = safe === stage.idx;
              const doneCard = safe > stage.idx;
              return (
                <div
                  key={stage.idx}
                  className={`rounded-xl border p-3.5 space-y-1 transition-all ${
                    activeCard
                      ? 'border-[#6E4FBC] bg-[#F4F0FC]'
                      : doneCard
                        ? 'border-[#C6E8D8] bg-[#EAF6F0]/60'
                        : 'border-[#EFEBF7] bg-white opacity-60'
                  }`}
                >
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-[#6E4FBC]">
                    {stage.label}
                  </div>
                  <div className="font-mono text-sm font-bold text-[#242234] break-words">
                    {stage.expr}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Interactive Truth Table */}
          <div className="overflow-x-auto rounded-xl border border-[#E6E1F2]">
            <table className="w-full text-xs font-mono text-center border-collapse">
              <thead className="bg-[#F4F0FC] text-[#4C495C]">
                <tr>
                  <th className="py-2 px-3 border-b border-[#E6E1F2]">Row</th>
                  {active.vars.map((v) => (
                    <th key={v} className="py-2 px-3 border-b border-[#E6E1F2]">
                      {v}
                    </th>
                  ))}
                  <th className="py-2 px-3 border-b border-[#E6E1F2]">F</th>
                  <th className="py-2 px-3 border-b border-[#E6E1F2]">Classification</th>
                  <th className="py-2 px-3 border-b border-[#E6E1F2] text-left">Canonical Term</th>
                </tr>
              </thead>
              <tbody>
                {truthRows.map((row) => {
                  const isMinterm = row.out;
                  const rowHighlight =
                    highlightedIdx === row.idx ||
                    (safe === 4 && isMinterm) ||
                    (safe === 5 && !isMinterm);
                  return (
                    <tr
                      key={row.idx}
                      onClick={() => setHighlightedIdx((prev) => (prev === row.idx ? null : row.idx))}
                      className={`cursor-pointer border-b border-[#F0EDF8] transition-colors ${
                        !showTruth
                          ? 'opacity-45 bg-white'
                          : rowHighlight
                            ? isMinterm
                              ? 'bg-[#EAF6F0]'
                              : 'bg-[#FDECEC]'
                            : 'bg-white hover:bg-[#FAF8FE]'
                      }`}
                    >
                      <td className="py-2 px-3 text-[#777486]">{row.idx}</td>
                      {row.vals.map((val, vi) => (
                        <td key={vi} className="py-2 px-3 text-[#242234]">
                          {val ? '1 (T)' : '0 (F)'}
                        </td>
                      ))}
                      <td
                        className={`py-2 px-3 font-bold ${
                          row.out ? 'text-[#1E8259]' : 'text-[#C03E3E]'
                        }`}
                      >
                        {showTruth ? (row.out ? '1' : '0') : '—'}
                      </td>
                      <td className="py-2 px-3">
                        {showTruth ? (
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                              isMinterm
                                ? 'bg-[#EAF6F0] text-[#1E8259]'
                                : 'bg-[#FDECEC] text-[#C03E3E]'
                            }`}
                          >
                            {isMinterm ? `m${row.idx} (Minterm)` : `M${row.idx} (Maxterm)`}
                          </span>
                        ) : (
                          <span className="text-[#BFB5DC]">pending</span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-left text-[#3F3C4F] whitespace-nowrap">
                        {showTruth ? (isMinterm ? row.minterm : row.maxterm) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Resulting PDNF and PCNF Boxes */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div
              className={`rounded-xl border p-4 space-y-1.5 transition-all ${
                showPdnf ? 'border-[#8DD3B2] bg-[#EAF6F0]/60' : 'border-[#EFEBF7] bg-[#FAF8FE] opacity-50'
              }`}
            >
              <div className="text-[11px] font-semibold text-[#1E8259]">
                Principal DNF (PDNF) = Σm({mintermIndices.join(', ')})
              </div>
              <div className="font-mono text-xs text-[#242234] leading-relaxed break-words">
                {showPdnf ? pdnfExpr : 'Complete truth table to collect all minterms (F = 1).'}
              </div>
            </div>

            <div
              className={`rounded-xl border p-4 space-y-1.5 transition-all ${
                showPcnf ? 'border-[#D8CCF2] bg-[#F4F0FC]' : 'border-[#EFEBF7] bg-[#FAF8FE] opacity-50'
              }`}
            >
              <div className="text-[11px] font-semibold text-[#6E4FBC]">
                Principal CNF (PCNF) = ΠM({maxtermIndices.join(', ')})
              </div>
              <div className="font-mono text-xs text-[#242234] leading-relaxed break-words">
                {showPcnf ? pcnfExpr : 'Complete truth table to collect all maxterms (F = 0).'}
              </div>
            </div>
          </div>
        </div>
      );
    },
  };
}

