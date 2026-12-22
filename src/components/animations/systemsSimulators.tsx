import React, { useMemo, useState } from 'react';
import type { TopicStudyContent } from '../../types';
import type { SimulatorDefinition } from './coreSimulators';

// 8. CPU SCHEDULING (FCFS, SJF, Round Robin)
export function useCpuSchedulingSim(): SimulatorDefinition {
  const [algo, setAlgo] = useState<'FCFS' | 'SJF' | 'RR'>('FCFS');
  const processes = [
    { id: 'P1', arrival: 0, burst: 5, color: '#9275D8' },
    { id: 'P2', arrival: 1, burst: 3, color: '#1E8259' },
    { id: 'P3', arrival: 2, burst: 4, color: '#B86B14' },
  ];

  const schedule = useMemo(() => {
    if (algo === 'FCFS') {
      return [
        { id: 'P1', start: 0, end: 5, color: '#9275D8', msg: 'P1 arrives first (t=0) and runs burst 5 → completes at t=5.' },
        { id: 'P2', start: 5, end: 8, color: '#1E8259', msg: 'P2 executes next (t=5..8). Waiting time = 5−1 = 4.' },
        { id: 'P3', start: 8, end: 12, color: '#B86B14', msg: 'P3 executes last (t=8..12). Waiting time = 8−2 = 6.' },
      ];
    }
    if (algo === 'SJF') {
      return [
        { id: 'P1', start: 0, end: 5, color: '#9275D8', msg: 'At t=0 only P1 is available → executes non-preemptively (0..5).' },
        { id: 'P2', start: 5, end: 8, color: '#1E8259', msg: 'At t=5, P2 (burst 3) < P3 (burst 4) → SJF picks P2 (5..8).' },
        { id: 'P3', start: 8, end: 12, color: '#B86B14', msg: 'P3 executes last (8..12). Optimal average waiting among non-preemptive policies!' },
      ];
    }
    // Round Robin Quantum = 2
    return [
      { id: 'P1', start: 0, end: 2, color: '#9275D8', msg: 'Quantum=2: P1 runs 0..2 (remaining 3).' },
      { id: 'P2', start: 2, end: 4, color: '#1E8259', msg: 'P2 runs 2..4 (remaining 1).' },
      { id: 'P3', start: 4, end: 6, color: '#B86B14', msg: 'P3 runs 4..6 (remaining 2).' },
      { id: 'P1', start: 6, end: 8, color: '#9275D8', msg: 'P1 runs 6..8 (remaining 1).' },
      { id: 'P2', start: 8, end: 9, color: '#1E8259', msg: 'P2 finishes 8..9!' },
      { id: 'P3', start: 9, end: 11, color: '#B86B14', msg: 'P3 finishes 9..11!' },
      { id: 'P1', start: 11, end: 12, color: '#9275D8', msg: 'P1 finishes 11..12. Full Gantt chart complete!' },
    ];
  }, [algo]);

  const totalTime = 12;

  return {
    title: 'CPU Scheduling & Gantt Chart Animator',
    intro: 'Observe process execution order and live Gantt chart generation for FCFS, Non-Preemptive SJF, and Round Robin (Quantum = 2).',
    observations: [
      'Turnaround Time (TAT) = Completion Time − Arrival Time.',
      'Waiting Time (WT) = Turnaround Time − Burst Time.',
      'SJF/SRTF minimizes average waiting time, though long jobs risk starvation.',
      'Round Robin ensures fair response time; tiny quantum causes excessive context-switch overhead.',
    ],
    stepTexts: schedule.map((s) => s.msg),
    render: (step: number) => {
      const safe = Math.min(step, schedule.length - 1);
      const visible = schedule.slice(0, safe + 1);
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(['FCFS', 'SJF', 'RR'] as const).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setAlgo(id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-medium ${
                  algo === id ? 'bg-[#9275D8] text-white' : 'bg-[#F8F7FC] text-[#4C495C] border border-[#E6E1F2]'
                }`}
              >
                {id === 'RR' ? 'Round Robin (Q=2)' : id}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs font-mono">
            {processes.map((p) => (
              <div key={p.id} className="p-2.5 rounded-xl bg-white border border-[#E6E1F2] flex items-center justify-between">
                <span className="font-bold" style={{ color: p.color }}>{p.id}</span>
                <span className="text-[#777486]">AT:{p.arrival} BT:{p.burst}</span>
              </div>
            ))}
          </div>

          <div className="p-4 rounded-xl bg-[#FAF8FE] border border-[#E6E1F2] space-y-2">
            <div className="text-xs font-semibold text-[#242234]">Live Gantt Chart</div>
            <div className="flex w-full h-12 rounded-xl overflow-hidden border border-[#E6E1F2] bg-white">
              {visible.map((seg, i) => (
                <div
                  key={i}
                  style={{
                    width: `${((seg.end - seg.start) / totalTime) * 100}%`,
                    backgroundColor: seg.color,
                  }}
                  className="h-full flex items-center justify-center text-white font-mono text-xs font-bold border-r border-white/40 transition-all duration-300"
                >
                  {seg.id}
                </div>
              ))}
            </div>
            <div className="flex justify-between font-mono text-[10px] text-[#777486] tabular-nums">
              <span>0</span>
              <span>3</span>
              <span>6</span>
              <span>9</span>
              <span>12</span>
            </div>
          </div>
        </div>
      );
    },
  };
}

// 9. PAGE REPLACEMENT (FIFO, LRU, Optimal)
export function usePageReplacementSim(): SimulatorDefinition {
  const [algo, setAlgo] = useState<'FIFO' | 'LRU' | 'OPT'>('FIFO');
  const refs = [7, 0, 1, 2, 0, 3, 0, 4];
  const capacity = 3;

  const history = useMemo(() => {
    const frames: (number | null)[] = [null, null, null];
    const order: number[] = [];
    const lastUsed = new Map<number, number>();
    let faults = 0;

    return refs.map((page, idx) => {
      const hit = frames.includes(page);
      if (!hit) {
        faults++;
        const emptyIdx = frames.indexOf(null);
        if (emptyIdx !== -1) {
          frames[emptyIdx] = page;
          order.push(page);
        } else {
          let victim = frames[0]!;
          if (algo === 'FIFO') {
            victim = order.shift()!;
            order.push(page);
          } else if (algo === 'LRU') {
            victim = [...frames].sort((a, b) => (lastUsed.get(a!) ?? -1) - (lastUsed.get(b!) ?? -1))[0]!;
          } else {
            let farthest = -1;
            for (const f of frames) {
              const nextUse = refs.indexOf(f!, idx + 1);
              if (nextUse === -1) {
                victim = f!;
                break;
              }
              if (nextUse > farthest) {
                farthest = nextUse;
                victim = f!;
              }
            }
          }
          frames[frames.indexOf(victim)] = page;
        }
      }
      lastUsed.set(page, idx);
      return {
        page,
        hit,
        frames: [...frames],
        faults,
        msg: hit
          ? `Page ${page}: HIT! Already loaded in memory.`
          : `Page ${page}: PAGE FAULT #${faults} (loaded using ${algo}).`,
      };
    });
  }, [algo]);

  return {
    title: 'Page Replacement Algorithms (FIFO, LRU, Optimal)',
    intro: 'Step through reference string 7, 0, 1, 2, 0, 3, 0, 4 with 3 memory frames to compare hits, faults, and Belady’s anomaly.',
    observations: [
      'FIFO can exhibit Belady’s Anomaly (more frames causing more faults).',
      'LRU and Optimal are stack algorithms and are immune to Belady’s Anomaly.',
      'Optimal achieves the theoretical minimum page faults by replacing the page unused farthest in the future.',
    ],
    stepTexts: history.map((h) => h.msg),
    render: (step: number) => {
      const safe = Math.min(step, history.length - 1);
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-2">
              {(['FIFO', 'LRU', 'OPT'] as const).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setAlgo(id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-medium ${
                    algo === id ? 'bg-[#9275D8] text-white' : 'bg-[#F8F7FC] text-[#4C495C] border border-[#E6E1F2]'
                  }`}
                >
                  {id === 'OPT' ? 'Optimal' : id}
                </button>
              ))}
            </div>
            <span className="font-mono text-xs font-semibold text-[#C03E3E] bg-[#FDECEC] px-3 py-1 rounded-lg tabular-nums">
              Faults so far: {history[safe].faults} / {safe + 1}
            </span>
          </div>

          <div className="overflow-x-auto border border-[#E6E1F2] rounded-xl bg-white p-3">
            <div className="grid grid-cols-8 gap-2 min-w-[460px] text-center font-mono text-xs">
              {history.map((col, idx) => {
                const isActive = idx === safe;
                const isDone = idx <= safe;
                return (
                  <div
                    key={idx}
                    className={`rounded-xl border p-2 space-y-1.5 transition-all ${
                      isActive ? 'border-[#6E4FBC] bg-[#F4F0FC]' : 'border-[#EFEBF7] bg-white'
                    }`}
                  >
                    <div className="font-bold text-[#242234] border-b border-[#EFEBF7] pb-1">
                      {col.page}
                    </div>
                    {Array.from({ length: capacity }).map((_, fIdx) => (
                      <div key={fIdx} className="py-1 rounded bg-[#FAF8FE] text-[#4C495C]">
                        {isDone && col.frames[fIdx] !== null ? col.frames[fIdx] : '—'}
                      </div>
                    ))}
                    <div
                      className={`text-[10px] font-bold rounded py-0.5 ${
                        !isDone
                          ? 'text-[#CFC9E2]'
                          : col.hit
                            ? 'bg-[#EAF6F0] text-[#1E8259]'
                            : 'bg-[#FDECEC] text-[#C03E3E]'
                      }`}
                    >
                      {!isDone ? '...' : col.hit ? 'HIT' : 'MISS'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      );
    },
  };
}

// 10. DBMS NORMALIZATION (1NF -> 2NF -> 3NF -> BCNF)
export function useNormalizationSim(): SimulatorDefinition {
  const stages = [
    {
      label: 'Unnormalized (UNF)',
      anomaly: 'Multi-valued attributes & repeating groups present.',
      tables: [{ name: 'StudentRaw', cols: ['SID', 'Name', 'Courses (CSV)', 'Dept', 'DeptHead'], sample: '1 | Asha | OS, DBMS | CSE | Dr. Rao' }],
    },
    {
      label: 'First Normal Form (1NF)',
      anomaly: 'Atomic values achieved! Still has partial dependency: SID → Name.',
      tables: [{ name: 'Enrollment', cols: ['SID*', 'Course*', 'Name', 'Dept', 'DeptHead'], sample: '1 | OS | Asha | CSE | Dr. Rao' }],
    },
    {
      label: 'Second Normal Form (2NF)',
      anomaly: 'Partial dependencies removed! Transitive dependency remains: Dept → DeptHead.',
      tables: [
        { name: 'Students', cols: ['SID*', 'Name', 'Dept', 'DeptHead'], sample: '1 | Asha | CSE | Dr. Rao' },
        { name: 'Enrollment', cols: ['SID*', 'Course*'], sample: '1 | OS' },
      ],
    },
    {
      label: 'Third Normal Form (3NF)',
      anomaly: 'Transitive dependencies eliminated! Every non-key attribute depends only on a key.',
      tables: [
        { name: 'Students', cols: ['SID*', 'Name', 'Dept'], sample: '1 | Asha | CSE' },
        { name: 'Department', cols: ['Dept*', 'DeptHead'], sample: 'CSE | Dr. Rao' },
        { name: 'Enrollment', cols: ['SID*', 'Course*'], sample: '1 | OS' },
      ],
    },
    {
      label: 'BCNF',
      anomaly: 'Strictest standard FD normal form: For every non-trivial FD X→Y, X is a superkey.',
      tables: [
        { name: 'Students', cols: ['SID*', 'Name', 'Dept'], sample: '1 | Asha | CSE' },
        { name: 'Department', cols: ['Dept*', 'DeptHead'], sample: 'CSE | Dr. Rao' },
        { name: 'Enrollment', cols: ['SID*', 'Course*'], sample: '1 | OS' },
      ],
    },
  ];

  return {
    title: 'Database Normalization Decomposition (1NF → BCNF)',
    intro: 'Watch how a single redundant table decomposes cleanly into lossless relations to eliminate insert, update, and delete anomalies.',
    observations: [
      'Every BCNF relation is in 3NF, every 3NF in 2NF, every 2NF in 1NF.',
      '3NF always guarantees both lossless-join AND dependency-preserving decomposition.',
      'BCNF guarantees lossless-join, though dependency preservation is not always possible.',
    ],
    stepTexts: stages.map((s) => `${s.label}: ${s.anomaly}`),
    render: (step: number) => {
      const f = stages[Math.min(step, stages.length - 1)];
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {stages.map((s, idx) => (
              <span
                key={s.label}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium ${
                  idx === step ? 'bg-[#6E4FBC] text-white' : idx < step ? 'bg-[#EAF6F0] text-[#1E8259]' : 'bg-[#F8F7FC] text-[#858194]'
                }`}
              >
                {s.label}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {f.tables.map((tbl) => (
              <div key={tbl.name} className="rounded-xl border border-[#D8CCF2] bg-white overflow-hidden">
                <div className="px-3 py-2 bg-[#EDE7FA] text-xs font-bold text-[#6E4FBC] font-mono">
                  {tbl.name}
                </div>
                <div className="p-3 space-y-2 text-[11px] font-mono">
                  <div className="text-[#242234] font-semibold">{tbl.cols.join(' | ')}</div>
                  <div className="text-[#777486] pt-1 border-t border-[#F0EDF8]">{tbl.sample}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    },
  };
}

// 11. SQL & JOINS
export function useSqlJoinsSim(): SimulatorDefinition {
  const [joinType, setJoinType] = useState<'INNER' | 'LEFT' | 'RIGHT' | 'FULL'>('INNER');
  const left = [
    { id: 1, name: 'Asha' },
    { id: 2, name: 'Ravi' },
    { id: 3, name: 'Maya' },
  ];
  const right = [
    { id: 2, dept: 'CSE' },
    { id: 3, dept: 'ECE' },
    { id: 4, dept: 'ME' },
  ];

  const rows = useMemo(() => {
    const out: { id: number; name: string; dept: string; matched: boolean }[] = [];
    for (const l of left) {
      const r = right.find((x) => x.id === l.id);
      if (r) out.push({ id: l.id, name: l.name, dept: r.dept, matched: true });
      else if (joinType === 'LEFT' || joinType === 'FULL') out.push({ id: l.id, name: l.name, dept: 'NULL', matched: false });
    }
    if (joinType === 'RIGHT' || joinType === 'FULL') {
      for (const r of right) {
        if (!left.some((l) => l.id === r.id)) {
          out.push({ id: r.id, name: 'NULL', dept: r.dept, matched: false });
        }
      }
    }
    return out;
  }, [joinType]);

  return {
    title: 'SQL Join Query Execution Visualizer',
    intro: 'Switch between INNER, LEFT, RIGHT, and FULL OUTER JOIN to see exactly which rows match and where NULL padding occurs.',
    observations: [
      'SQL logical execution order: FROM/JOIN → WHERE → GROUP BY → HAVING → SELECT → ORDER BY.',
      'INNER JOIN keeps only matching IDs; unmatched rows receive NULL in OUTER JOINs.',
      'WHERE filters rows before grouping; HAVING filters groups after aggregation.',
    ],
    stepTexts: [
      `Read Table A (Students): 3 rows with IDs [1, 2, 3].`,
      `Read Table B (Departments): 3 rows with IDs [2, 3, 4].`,
      `Execute ${joinType} JOIN ON A.id = B.id → produces ${rows.length} output rows.`,
    ],
    render: (step: number) => (
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {(['INNER', 'LEFT', 'RIGHT', 'FULL'] as const).map((j) => (
            <button
              key={j}
              type="button"
              onClick={() => setJoinType(j)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-medium ${
                joinType === j ? 'bg-[#9275D8] text-white' : 'bg-[#F8F7FC] text-[#4C495C] border border-[#E6E1F2]'
              }`}
            >
              {j} JOIN
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 font-mono text-xs">
          <div className={`rounded-xl border p-3 bg-white ${step >= 0 ? 'border-[#9275D8]' : 'border-[#EFEBF7]'}`}>
            <div className="font-bold text-[#6E4FBC] mb-2">Table A (Students)</div>
            {left.map((r) => (
              <div key={r.id} className="py-1 border-t border-[#F0EDF8]">{r.id} | {r.name}</div>
            ))}
          </div>
          <div className={`rounded-xl border p-3 bg-white ${step >= 1 ? 'border-[#9275D8]' : 'border-[#EFEBF7]'}`}>
            <div className="font-bold text-[#6E4FBC] mb-2">Table B (Dept)</div>
            {right.map((r) => (
              <div key={r.id} className="py-1 border-t border-[#F0EDF8]">{r.id} | {r.dept}</div>
            ))}
          </div>
          <div className={`rounded-xl border p-3 ${step >= 2 ? 'border-[#1E8259] bg-[#EAF6F0]' : 'border-[#EFEBF7] bg-[#FAF8FE]'}`}>
            <div className="font-bold text-[#1E8259] mb-2">Result ({joinType})</div>
            {step >= 2 ? (
              rows.map((r, i) => (
                <div key={i} className="py-1 border-t border-[#C6E8D8] flex justify-between">
                  <span>{r.id} | {r.name}</span>
                  <span className={r.matched ? 'text-[#1E8259] font-semibold' : 'text-[#B86B14]'}>{r.dept}</span>
                </div>
              ))
            ) : (
              <div className="text-[#858194] py-4 text-center">Advance to Step 3 to execute join</div>
            )}
          </div>
        </div>
      </div>
    ),
  };
}

// 12. OSI 7-LAYER MODEL
export function useOsiModelSim(): SimulatorDefinition {
  const layers = [
    { num: 7, name: 'Application', pdu: 'Data', note: 'HTTP, DNS, SMTP interact directly with user apps.' },
    { num: 6, name: 'Presentation', pdu: 'Data', note: 'Encryption (TLS), compression, and character encoding.' },
    { num: 5, name: 'Session', pdu: 'Data', note: 'Creates, manages, and terminates communication dialogs.' },
    { num: 4, name: 'Transport', pdu: 'Segment', note: 'TCP/UDP adds port numbers for end-to-end delivery.' },
    { num: 3, name: 'Network', pdu: 'Packet', note: 'IP adds logical addresses & routers choose best path.' },
    { num: 2, name: 'Data Link', pdu: 'Frame', note: 'Ethernet adds MAC header + CRC trailer for hop delivery.' },
    { num: 1, name: 'Physical', pdu: 'Bits', note: 'Transmits raw 0s and 1s across copper, fiber, or Wi-Fi.' },
  ];

  return {
    title: 'OSI 7-Layer Encapsulation & Transmission',
    intro: 'Watch application data descend from Layer 7 to Layer 1 on the Sender (adding headers) and ascend at the Receiver.',
    observations: [
      'Sender adds headers downward (encapsulation); Receiver strips them upward (decapsulation).',
      'PDU names: Segment (L4), Packet (L3), Frame (L2), Bits (L1).',
      'Switches operate at Layer 2 (MAC); Routers operate at Layer 3 (IP).',
    ],
    stepTexts: layers.map((l) => `Layer ${l.num} (${l.name} — ${l.pdu}): ${l.note}`),
    render: (step: number) => {
      const safe = Math.min(step, layers.length - 1);
      return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-[#6E4FBC] text-center mb-1">Sender (Encapsulation ↓)</div>
            {layers.map((l, idx) => {
              const isActive = idx === safe;
              return (
                <div
                  key={l.num}
                  className={`px-3.5 py-2 rounded-xl border flex items-center justify-between text-xs transition-all ${
                    isActive
                      ? 'bg-[#6E4FBC] text-white border-[#5A3BA6] scale-[1.02]'
                      : idx < safe
                        ? 'bg-[#EDE7FA] text-[#242234] border-[#D8CCF2]'
                        : 'bg-white text-[#777486] border-[#EFEBF7]'
                  }`}
                >
                  <span className="font-semibold">L{l.num} · {l.name}</span>
                  <span className="font-mono text-[11px]">{l.pdu}</span>
                </div>
              );
            })}
          </div>
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-[#1E8259] text-center mb-1">Receiver (Decapsulation ↑)</div>
            {layers.map((l, idx) => {
              const isActive = idx === safe;
              return (
                <div
                  key={l.num}
                  className={`px-3.5 py-2 rounded-xl border flex items-center justify-between text-xs transition-all ${
                    isActive
                      ? 'bg-[#1E8259] text-white border-[#166645] scale-[1.02]'
                      : idx > safe
                        ? 'bg-[#EAF6F0] text-[#1D543D] border-[#C6E8D8]'
                        : 'bg-white text-[#777486] border-[#EFEBF7]'
                  }`}
                >
                  <span className="font-semibold">L{l.num} · {l.name}</span>
                  <span className="font-mono text-[11px]">{idx === safe ? 'Active' : l.pdu}</span>
                </div>
              );
            })}
          </div>
        </div>
      );
    },
  };
}

// 13. TCP THREE-WAY HANDSHAKE
export function useTcpHandshakeSim(): SimulatorDefinition {
  const steps = [
    { label: '1. SYN', dir: 'right', client: 'SYN_SENT', server: 'LISTEN', pkt: 'SYN=1, seq=100', msg: 'Client initiates connection by sending SYN with initial sequence number 100.' },
    { label: '2. SYN-ACK', dir: 'left', client: 'SYN_SENT', server: 'SYN_RCVD', pkt: 'SYN=1, ACK=1, seq=300, ack=101', msg: 'Server replies with SYN-ACK acknowledging client seq+1 (101) and sending its own seq=300.' },
    { label: '3. ACK', dir: 'right', client: 'ESTABLISHED', server: 'ESTABLISHED', pkt: 'ACK=1, seq=101, ack=301', msg: 'Client sends final ACK (ack=301). Both endpoints enter ESTABLISHED!' },
    { label: '4. DATA', dir: 'right', client: 'ESTABLISHED', server: 'ESTABLISHED', pkt: 'Payload (HTTP GET)', msg: 'Full-duplex reliable data stream now flows with sliding-window flow control.' },
  ];

  return {
    title: 'TCP Three-Way Handshake Sequence Diagram',
    intro: 'Animate connection establishment (SYN → SYN-ACK → ACK) between Client and Server showing state transitions and sequence numbers.',
    observations: [
      'SYN and FIN flags each consume 1 virtual sequence number (hence ack = seq + 1).',
      'Full connection close uses a 4-way handshake (FIN, ACK, FIN, ACK) + TIME_WAIT (2×MSL).',
      'TCP provides reliable, ordered, byte-stream delivery with congestion & flow control.',
    ],
    stepTexts: steps.map((s) => s.msg),
    render: (step: number) => {
      const safe = Math.min(step, steps.length - 1);
      const cur = steps[safe];
      return (
        <div className="bg-[#FAF8FE] border border-[#E6E1F2] rounded-xl p-5">
          <div className="flex justify-between items-center mb-4 font-mono text-xs">
            <div className="px-3 py-1.5 rounded-xl bg-white border border-[#9275D8] font-bold text-[#242234]">
              Client ({cur.client})
            </div>
            <div className="px-3 py-1.5 rounded-xl bg-white border border-[#1E8259] font-bold text-[#242234]">
              Server ({cur.server})
            </div>
          </div>

          <div className="space-y-4 border-x-2 border-[#D8CCF2] px-4 py-3 max-w-lg mx-auto">
            {steps.map((s, idx) => {
              const show = idx <= safe;
              return (
                <div
                  key={s.label}
                  className={`flex items-center gap-2 transition-opacity duration-300 ${
                    show ? 'opacity-100' : 'opacity-20'
                  } ${s.dir === 'left' ? 'flex-row-reverse' : ''}`}
                >
                  <div className="flex-1 h-0.5 bg-[#6E4FBC] relative">
                    <span
                      className={`absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                        idx === safe ? 'bg-[#6E4FBC] text-white' : 'bg-[#EDE7FA] text-[#6E4FBC]'
                      }`}
                    >
                      {s.pkt}
                    </span>
                  </div>
                  <span className="text-[#6E4FBC] font-bold text-lg">
                    {s.dir === 'right' ? '→' : '←'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      );
    },
  };
}

// 14. DFA / NFA INTERACTIVE STRING SIMULATOR
export function useDfaSim(): SimulatorDefinition {
  const [input, setInput] = useState('10010');
  const clean = input.replace(/[^01]/g, '').slice(0, 12);
  // DFA accepting binary strings ending with "10"
  const transition = (state: number, ch: string) => {
    if (state === 0) return ch === '1' ? 1 : 0;
    if (state === 1) return ch === '0' ? 2 : 1;
    return ch === '1' ? 1 : 0;
  };

  const trace = useMemo(() => {
    let st = 0;
    const list: { pos: number; ch: string; from: number; to: number; msg: string }[] = [
      { pos: 0, ch: 'Start', from: 0, to: 0, msg: 'Start in initial state q0. This DFA accepts binary strings ending in "10".' },
    ];
    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      const next = transition(st, ch);
      list.push({
        pos: i + 1,
        ch,
        from: st,
        to: next,
        msg: `Read '${ch}' at index ${i}: δ(q${st}, ${ch}) = q${next}.`,
      });
      st = next;
    }
    return list;
  }, [clean]);

  const finalState = trace[trace.length - 1].to;
  const accepted = finalState === 2;

  return {
    title: 'Interactive DFA Simulator (Ends with "10")',
    intro: 'Enter any binary string of 0s and 1s and step through each state transition to observe Acceptance or Rejection.',
    observations: [
      'A DFA has exactly one transition per (state, symbol) pair — zero ε-moves.',
      'By Subset Construction, every NFA with n states has an equivalent DFA with at most 2ⁿ states.',
      'Regular languages are exactly those accepted by DFAs, NFAs, and Regular Expressions.',
    ],
    stepTexts: trace.map((t) => t.msg),
    render: (step: number) => {
      const safe = Math.min(step, trace.length - 1);
      const curState = trace[safe].to;
      const done = safe === trace.length - 1;
      const states = [
        { id: 0, label: 'q0', x: 90, role: 'Start' },
        { id: 1, label: 'q1', x: 240, role: 'Seen 1' },
        { id: 2, label: 'q2', x: 390, role: 'Accept' },
      ];
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs font-medium text-[#242234]">Test String (0/1):</label>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value.replace(/[^01]/g, '').slice(0, 12))}
              placeholder="e.g. 10010"
              className="px-3 py-1.5 rounded-xl border border-[#E6E1F2] bg-white font-mono text-sm tracking-widest focus:outline-none focus:border-[#9275D8]"
            />
            {done && (
              <span className={`px-3 py-1 rounded-lg text-xs font-bold font-mono ${accepted ? 'bg-[#EAF6F0] text-[#1E8259]' : 'bg-[#FDECEC] text-[#C03E3E]'}`}>
                {accepted ? 'ACCEPTED ✓' : 'REJECTED ✕'}
              </span>
            )}
          </div>

          <div className="bg-[#FAF8FE] border border-[#E6E1F2] rounded-xl p-4">
            <svg viewBox="0 0 480 140" className="w-full max-w-xl mx-auto h-auto">
              <line x1="30" y1="70" x2="62" y2="70" stroke="#6E4FBC" strokeWidth="2.5" />
              <line x1="118" y1="70" x2="212" y2="70" stroke="#9275D8" strokeWidth="2" />
              <text x="165" y="60" textAnchor="middle" fontSize="12" fontFamily="monospace" fill="#6E4FBC">1</text>
              <line x1="268" y1="70" x2="362" y2="70" stroke="#9275D8" strokeWidth="2" />
              <text x="315" y="60" textAnchor="middle" fontSize="12" fontFamily="monospace" fill="#6E4FBC">0</text>
              {states.map((s) => {
                const active = s.id === curState;
                return (
                  <g key={s.id}>
                    <circle cx={s.x} cy="70" r="26" fill={active ? '#6E4FBC' : '#FFFFFF'} stroke={s.id === 2 ? '#1E8259' : '#9275D8'} strokeWidth="3" />
                    {s.id === 2 && <circle cx={s.x} cy="70" r="21" fill="none" stroke={active ? '#FFFFFF' : '#1E8259'} strokeWidth="1.5" />}
                    <text x={s.x} y="75" textAnchor="middle" fontSize="14" fontWeight="700" fontFamily="monospace" fill={active ? '#FFFFFF' : '#242234'}>{s.label}</text>
                    <text x={s.x} y="116" textAnchor="middle" fontSize="10" fill="#777486">{s.role}</text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      );
    },
  };
}

// 15. COMPILER PHASES
export function useCompilerPhasesSim(): SimulatorDefinition {
  const phases = [
    { name: 'Source Code', output: 'int x = a + b * 2;', msg: 'Raw high-level source statement enters the compiler front-end.' },
    { name: '1. Lexical Analysis', output: '[id:x] [=] [id:a] [+] [id:b] [*] [num:2] [;]', msg: 'Scanner groups characters into tokens and strips whitespace/comments.' },
    { name: '2. Syntax Analysis', output: 'Assign(x, Add(a, Mul(b, 2)))', msg: 'Parser checks grammar and builds an Abstract Syntax Tree (operator precedence respected).' },
    { name: '3. Semantic Analysis', output: 'TypeCheck OK: int = int + (int * int)', msg: 'Verifies types, declarations, and scopes using the Symbol Table.' },
    { name: '4. Intermediate Code (TAC)', output: 't1 = b * 2;  t2 = a + t1;  x = t2;', msg: 'Generates machine-independent Three-Address Code.' },
    { name: '5. Code Optimization', output: 't1 = b << 1;  x = a + t1;', msg: 'Applies strength reduction (×2 → shift left) & removes temp copy.' },
    { name: '6. Target Machine Code', output: 'MOV R1, b;  SHL R1, 1;  ADD R1, a;  ST x, R1', msg: 'Emits optimized assembly/machine instructions with register allocation.' },
  ];

  return {
    title: 'Compiler Phases Transformation Pipeline',
    intro: 'Follow a single line of C code step-by-step from raw source text through all 6 phases to final machine instructions.',
    observations: [
      'Front-end (Lexical → Syntax → Semantic → ICG) is machine-independent; Back-end is target-specific.',
      'Symbol Table and Error Handler interact with every compiler phase.',
      'Strength reduction (b * 2 → b << 1) speeds up execution without changing semantics.',
    ],
    stepTexts: phases.map((p) => `${p.name}: ${p.msg}`),
    render: (step: number) => {
      const safe = Math.min(step, phases.length - 1);
      return (
        <div className="space-y-2.5">
          {phases.map((p, idx) => (
            <div
              key={p.name}
              className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-all ${
                idx === safe
                  ? 'border-[#6E4FBC] bg-[#F4F0FC] shadow-sm'
                  : idx < safe
                    ? 'border-[#C6E8D8] bg-[#EAF6F0]'
                    : 'border-[#EFEBF7] bg-white opacity-55'
              }`}
            >
              <span className={`text-xs font-semibold ${idx === safe ? 'text-[#6E4FBC]' : 'text-[#242234]'}`}>
                {p.name}
              </span>
              <code className="text-xs font-mono bg-white px-2.5 py-1 rounded-lg border border-[#E6E1F2] text-[#242234]">
                {p.output}
              </code>
            </div>
          ))}
        </div>
      );
    },
  };
}

// 16. TOPIC-AWARE INTERACTIVE CONCEPT FLOW (for all other GATE CSE topics)
export function useConceptFlowSim(
  topicName: string,
  subjectName: string,
  subtopics: string[],
  content: TopicStudyContent
): SimulatorDefinition {
  const stages = useMemo(() => {
    const baseSteps =
      content.flowSteps && content.flowSteps.length >= 3
        ? content.flowSteps.map((s, idx) => ({
            label: `Stage ${idx + 1}`,
            title: s,
            detail: content.detailedNotes[idx] || content.introduction,
          }))
        : content.fundamentals?.stepByStep && content.fundamentals.stepByStep.length >= 3
          ? content.fundamentals.stepByStep.map((s, idx) => ({
              label: `Step ${idx + 1}`,
              title: subtopics[idx] || `Concept Phase ${idx + 1}`,
              detail: s,
            }))
          : (subtopics.length > 0 ? subtopics : [topicName]).slice(0, 6).map((st, idx) => ({
              label: `Concept ${idx + 1}`,
              title: st,
              detail: content.detailedNotes[idx % Math.max(1, content.detailedNotes.length)] || content.introduction,
            }));
    return baseSteps.slice(0, 6);
  }, [topicName, subtopics, content]);

  const observations = useMemo(() => {
    const pts = content.gateFocus?.rememberPoints || content.gateKeyPoints || [];
    return pts.length > 0
      ? pts.slice(0, 4)
      : [
          `Focus on mastering core definitions and standard numerical patterns in ${topicName}.`,
          `Combine these visual stages with the embedded YouTube lecture and 15-question daily mock test.`,
        ];
  }, [topicName, content]);

  return {
    title: `${topicName} — Visual Concept Walkthrough`,
    intro: `Interactive step-by-step visual map for ${topicName} (${subjectName}), connecting every subtopic, formula, and GATE exam insight.`,
    observations,
    stepTexts: stages.map((s) => `${s.label} — ${s.title}: ${s.detail}`),
    render: (step: number) => {
      const safe = Math.min(step, stages.length - 1);
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {stages.map((st, idx) => {
              const active = idx === safe;
              const passed = idx < safe;
              return (
                <div
                  key={idx}
                  className={`rounded-xl border p-4 space-y-1.5 transition-all duration-300 ${
                    active
                      ? 'border-[#6E4FBC] bg-[#F4F0FC] shadow-sm scale-[1.01]'
                      : passed
                        ? 'border-[#C6E8D8] bg-[#EAF6F0]'
                        : 'border-[#EFEBF7] bg-white opacity-60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-[10px] font-mono font-bold uppercase ${active ? 'text-[#6E4FBC]' : passed ? 'text-[#1E8259]' : 'text-[#858194]'}`}>
                      {st.label}
                    </span>
                    {passed && <span className="text-[10px] text-[#1E8259] font-semibold">Done</span>}
                    {active && <span className="text-[10px] text-[#6E4FBC] font-semibold">Active</span>}
                  </div>
                  <div className="text-xs font-semibold text-[#242234] leading-snug">{st.title}</div>
                </div>
              );
            })}
          </div>

          <div className="p-4 rounded-xl bg-white border border-[#D8CCF2] space-y-2">
            <div className="text-xs font-semibold text-[#6E4FBC]">
              {stages[safe].label}: {stages[safe].title}
            </div>
            <p className="text-xs text-[#3F3C4F] leading-relaxed">{stages[safe].detail}</p>
            {content.formulas[safe % Math.max(1, content.formulas.length)] && (
              <div className="mt-2 p-2.5 rounded-lg bg-[#FAF8FE] border border-[#EFEBF7] font-mono text-xs text-[#242234]">
                Key Relation: {content.formulas[safe % content.formulas.length].expression}
              </div>
            )}
          </div>
        </div>
      );
    },
  };
}

// 17. CHOMSKY NORMAL FORM (CNF) CONVERSION — Theory of Computation (cs_toc_cfg_4)
export function useChomskyNormalFormSim(): SimulatorDefinition {
  const stages = useMemo(
    () => [
      {
        title: 'Original Context-Free Grammar (CFG)',
        ruleBadge: 'Input CFG',
        summary: 'Start with a grammar containing ε-productions, unit rules, mixed terminals/variables, and long RHS productions.',
        productions: [
          { lhs: 'S', rhs: 'A S A | a B', status: 'normal' as const },
          { lhs: 'A', rhs: 'B | S', status: 'unit' as const },
          { lhs: 'B', rhs: 'b | ε', status: 'epsilon' as const },
          { lhs: 'C', rhs: 'c', status: 'useless' as const },
        ],
        highlightNote: 'Notice B → ε (nullable), A → B | S (unit rules), and unreachable symbol C.',
      },
      {
        title: 'Step 1: Add New Start Symbol S₀',
        ruleBadge: 'S₀ → S',
        summary: 'Introduce S₀ so the start symbol never appears on the right-hand side of any production.',
        productions: [
          { lhs: 'S₀', rhs: 'S', status: 'added' as const },
          { lhs: 'S', rhs: 'A S A | a B', status: 'normal' as const },
          { lhs: 'A', rhs: 'B | S', status: 'normal' as const },
          { lhs: 'B', rhs: 'b | ε', status: 'epsilon' as const },
          { lhs: 'C', rhs: 'c', status: 'useless' as const },
        ],
        highlightNote: 'S₀ is only on the LHS, ensuring safe ε-handling when ε ∈ L(G).',
      },
      {
        title: 'Step 2: Eliminate ε-Productions',
        ruleBadge: 'Remove ε',
        summary: 'Nullable symbols = {B, A, S}. Add combinations omitting nullable symbols and delete B → ε.',
        productions: [
          { lhs: 'S₀', rhs: 'S', status: 'normal' as const },
          { lhs: 'S', rhs: 'A S A | A S | S A | S | A A | a B | a', status: 'added' as const },
          { lhs: 'A', rhs: 'B | S', status: 'unit' as const },
          { lhs: 'B', rhs: 'b', status: 'normal' as const },
          { lhs: 'C', rhs: 'c', status: 'useless' as const },
        ],
        highlightNote: 'Since ε ∉ original L(S) without A S A → ε, we drop B → ε cleanly (S → a covers the minimal string).',
      },
      {
        title: 'Step 3: Eliminate Unit & Useless Rules',
        ruleBadge: 'Remove A → B & C',
        summary: 'Remove unit productions (S₀ → S, S → S, A → B, A → S) and drop unreachable C → c.',
        productions: [
          { lhs: 'S₀', rhs: 'A S A | A S | S A | A A | a B | a', status: 'added' as const },
          { lhs: 'S', rhs: 'A S A | A S | S A | A A | a B | a', status: 'normal' as const },
          { lhs: 'A', rhs: 'b | A S A | A S | S A | A A | a B | a', status: 'added' as const },
          { lhs: 'B', rhs: 'b', status: 'normal' as const },
        ],
        highlightNote: 'Every rule is now free of ε, unit transitions, and unreachable non-terminals.',
      },
      {
        title: 'Step 4: Isolate Terminals in Long RHS',
        ruleBadge: 'T_a → a',
        summary: 'Replace terminal "a" inside length ≥ 2 rule "a B" with a fresh variable Tₐ → a.',
        productions: [
          { lhs: 'S₀', rhs: 'A S A | A S | S A | A A | Tₐ B | a', status: 'added' as const },
          { lhs: 'S', rhs: 'A S A | A S | S A | A A | Tₐ B | a', status: 'normal' as const },
          { lhs: 'A', rhs: 'b | A S A | A S | S A | A A | Tₐ B | a', status: 'normal' as const },
          { lhs: 'B', rhs: 'b', status: 'normal' as const },
          { lhs: 'Tₐ', rhs: 'a', status: 'added' as const },
        ],
        highlightNote: 'Terminals now appear only alone (X → a), never mixed with non-terminals.',
      },
      {
        title: 'Step 5: Binarize Length ≥ 3 RHS → Final CNF!',
        ruleBadge: 'A → BC | a',
        summary: 'Replace "A S A" (length 3) with "A X₁" and add "X₁ → S A". Every rule now strictly obeys CNF!',
        productions: [
          { lhs: 'S₀', rhs: 'A X₁ | A S | S A | A A | Tₐ B | a', status: 'cnf' as const },
          { lhs: 'S', rhs: 'A X₁ | A S | S A | A A | Tₐ B | a', status: 'cnf' as const },
          { lhs: 'A', rhs: 'b | A X₁ | A S | S A | A A | Tₐ B | a', status: 'cnf' as const },
          { lhs: 'B', rhs: 'b', status: 'cnf' as const },
          { lhs: 'Tₐ', rhs: 'a', status: 'cnf' as const },
          { lhs: 'X₁', rhs: 'S A', status: 'cnf' as const },
        ],
        highlightNote: 'Valid CNF: Every production is either A → BC (2 non-terminals) or A → a (1 terminal).',
      },
    ],
    []
  );

  const badgeStyles: Record<string, string> = {
    normal: 'border-[#E6E1F2] bg-white text-[#242234]',
    epsilon: 'border-[#F0C8C8] bg-[#FDECEC] text-[#C03E3E]',
    unit: 'border-[#F0D6B0] bg-[#FDF4E7] text-[#B86B14]',
    useless: 'border-[#E6E1F2] bg-[#F4F3F8] text-[#858194] line-through',
    added: 'border-[#D8CCF2] bg-[#F4F0FC] text-[#5D3FA8]',
    cnf: 'border-[#8DD3B2] bg-[#EAF6F0] text-[#1E8259]',
  };

  return {
    title: 'Chomsky Normal Form (CNF) CFG Conversion Animator',
    intro:
      'Watch a Context-Free Grammar (CFG) convert step by step into strict Chomsky Normal Form (A → BC or A → a) using the exact GATE TOC procedure.',
    observations: [
      'A CFG is in Chomsky Normal Form if every production is A → BC (two variables) or A → a (one terminal), plus S₀ → ε only if ε ∈ L(G).',
      'Mandatory conversion order: (1) New start symbol → (2) Remove ε-rules → (3) Remove unit rules → (4) Remove useless symbols → (5) Isolate terminals & binarize.',
      'GATE numerical rule: Deriving a string of length n ≥ 1 in CNF always takes EXACTLY 2n − 1 steps (n − 1 binary splits + n terminal replacements).',
      'Note: In Theory of Computation, CNF means Chomsky Normal Form — completely distinct from Discrete Math Conjunctive Normal Form and DBMS Normalization.',
    ],
    stepTexts: stages.map((s) => `${s.title} — ${s.summary}`),
    render: (step: number) => {
      const safe = Math.min(step, stages.length - 1);
      const current = stages[safe];

      return (
        <div className="space-y-4">
          {/* Progress Pipeline */}
          <div className="flex flex-wrap items-center gap-2">
            {stages.map((st, idx) => (
              <div
                key={idx}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors ${
                  idx === safe
                    ? 'bg-[#6E4FBC] border-[#6E4FBC] text-white'
                    : idx < safe
                      ? 'bg-[#EAF6F0] border-[#C6E8D8] text-[#1E8259]'
                      : 'bg-[#FAF8FE] border-[#EFEBF7] text-[#858194]'
                }`}
              >
                {idx === 0 ? 'Start' : `Step ${idx}`}: {st.ruleBadge}
              </div>
            ))}
          </div>

          {/* Active Grammar Rules Card */}
          <div className="rounded-xl border border-[#D8CCF2] bg-[#FAF8FE] p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-display text-sm font-semibold text-[#242234]">
                {current.title}
              </div>
              <span className="px-2.5 py-0.5 rounded-md bg-[#EDE7FA] text-[#6E4FBC] text-[11px] font-mono font-semibold">
                {current.ruleBadge}
              </span>
            </div>

            <div className="space-y-2">
              {current.productions.map((p) => (
                <div
                  key={p.lhs}
                  className={`flex flex-wrap items-center gap-3 px-4 py-2.5 rounded-xl border font-mono text-xs sm:text-sm transition-all ${
                    badgeStyles[p.status]
                  }`}
                >
                  <span className="font-bold min-w-[2.2rem]">{p.lhs}</span>
                  <span className="text-[#858194]">→</span>
                  <span className="font-medium break-words">{p.rhs}</span>
                </div>
              ))}
            </div>

            <div className="p-3 rounded-lg bg-white border border-[#E6E1F2] text-xs text-[#3F3C4F] leading-relaxed">
              <span className="font-semibold text-[#6E4FBC]">Why this step matters: </span>
              {current.highlightNote}
            </div>
          </div>

          {/* Derivation Length Formula Verification */}
          {safe === stages.length - 1 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
              <div className="rounded-xl border border-[#C6E8D8] bg-[#EAF6F0]/70 p-3">
                <div className="text-[10px] uppercase text-[#1E8259] font-semibold">String Length</div>
                <div className="font-mono text-base font-bold text-[#242234]">n = 4 (e.g. a b b b)</div>
              </div>
              <div className="rounded-xl border border-[#D8CCF2] bg-[#F4F0FC] p-3">
                <div className="text-[10px] uppercase text-[#6E4FBC] font-semibold">CNF Formula</div>
                <div className="font-mono text-base font-bold text-[#242234]">2n − 1 steps</div>
              </div>
              <div className="rounded-xl border border-[#C6E8D8] bg-[#EAF6F0]/70 p-3">
                <div className="text-[10px] uppercase text-[#1E8259] font-semibold">Exact Steps</div>
                <div className="font-mono text-base font-bold text-[#1E8259]">2(4) − 1 = 7 steps</div>
              </div>
            </div>
          )}
        </div>
      );
    },
  };
}

