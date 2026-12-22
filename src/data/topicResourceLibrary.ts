/**
 * Centralized Topic Resource Library for GateZ.
 *
 * Single source of truth shared by both backend (`server.ts`) and frontend
 * (`LecturePlayerView.tsx`, `AnimationStudioView.tsx`).
 *
 * Design principles:
 * - Keyed strictly by unique `topicId` + `subjectId`, never loose substring guesses.
 * - Cross-subject negative rules reject videos from unrelated subjects that share
 *   overlapping words (e.g., "Normal Forms" in Discrete Math DNF/CNF vs. TOC CNF/GNF
 *   vs. DBMS 1NF/2NF/3NF/BCNF vs. Probability Normal Distribution).
 * - Never fabricates YouTube video IDs or forces unrelated fallback animations.
 */

export type AnimationSimulatorKey =
  | 'dnf_cnf'
  | 'propositional_logic'
  | 'chomsky_nf'
  | 'graph_traversal'
  | 'logic_gates'
  | 'flip_flops'
  | 'linked_list'
  | 'trees'
  | 'sorting'
  | 'cpu_scheduling'
  | 'page_replacement'
  | 'normalization'
  | 'sql_joins'
  | 'osi_model'
  | 'tcp_handshake'
  | 'dfa'
  | 'compiler_phases';

export interface TopicAnimationEntry {
  subjectId: string;
  simulatorKey: AnimationSimulatorKey;
  label: string;
}

/**
 * Verified topicId -> dedicated interactive animation mapping.
 * Topics NOT listed here honestly display an "unavailable" message rather
 * than an unrelated or generic animation.
 */
export const TOPIC_ANIMATION_LIBRARY: Record<string, TopicAnimationEntry> = {
  // --- Engineering & Discrete Mathematics (cs_em) ---
  cs_em_dm_1: {
    subjectId: 'cs_em',
    simulatorKey: 'propositional_logic',
    label: 'Propositional Logic & Truth Table Animator',
  },
  cs_em_dml_1: {
    subjectId: 'cs_em',
    simulatorKey: 'propositional_logic',
    label: 'Truth Tables & Formula Classification Animator',
  },
  cs_em_dml_2: {
    subjectId: 'cs_em',
    simulatorKey: 'propositional_logic',
    label: 'Logical Equivalence & Truth Table Animator',
  },
  cs_em_dml_4: {
    subjectId: 'cs_em',
    simulatorKey: 'dnf_cnf',
    label: 'DNF & CNF Truth Table & Canonical Conversion Animator',
  },

  // --- Digital Logic (cs_dl) ---
  cs_dl_ba_1: {
    subjectId: 'cs_dl',
    simulatorKey: 'logic_gates',
    label: 'Interactive Logic Gates Simulator',
  },
  cs_dl_ba_3: {
    subjectId: 'cs_dl',
    simulatorKey: 'logic_gates',
    label: 'Universal Gates (NAND & NOR) Simulator',
  },
  cs_dl_ba_4: {
    subjectId: 'cs_dl',
    simulatorKey: 'logic_gates',
    label: 'Boolean Algebra Gate Equivalence Simulator',
  },
  cs_dl_seq_1: {
    subjectId: 'cs_dl',
    simulatorKey: 'flip_flops',
    label: 'Latches & Sequential State Animator',
  },
  cs_dl_seq_2: {
    subjectId: 'cs_dl',
    simulatorKey: 'flip_flops',
    label: 'SR, JK, D & T Flip-Flop Animator',
  },
  cs_dl_seq_3: {
    subjectId: 'cs_dl',
    simulatorKey: 'flip_flops',
    label: 'Flip-Flop Excitation & State Animator',
  },

  // --- Programming & Data Structures (cs_pds) ---
  cs_pds_lin_2: {
    subjectId: 'cs_pds',
    simulatorKey: 'linked_list',
    label: 'Singly Linked List Pointer Animator',
  },
  cs_pds_lin_3: {
    subjectId: 'cs_pds',
    simulatorKey: 'linked_list',
    label: 'Linked List Node & Pointer Animator',
  },
  cs_pds_lin_4: {
    subjectId: 'cs_pds',
    simulatorKey: 'linked_list',
    label: 'Linked List Traversal Animator',
  },
  cs_pds_non_2: {
    subjectId: 'cs_pds',
    simulatorKey: 'trees',
    label: 'Binary Tree Structure & Traversal Animator',
  },
  cs_pds_non_4: {
    subjectId: 'cs_pds',
    simulatorKey: 'trees',
    label: 'Tree Traversals (Inorder, Preorder, Postorder)',
  },
  cs_pds_non_5: {
    subjectId: 'cs_pds',
    simulatorKey: 'trees',
    label: 'Binary Tree Construction & Traversal Animator',
  },
  cs_pds_non_7: {
    subjectId: 'cs_pds',
    simulatorKey: 'trees',
    label: 'Binary Search Tree Traversal Animator',
  },
  cs_pds_hg_4: {
    subjectId: 'cs_pds',
    simulatorKey: 'graph_traversal',
    label: 'Graph Representation & BFS/DFS Traversal',
  },
  cs_pds_hg_5: {
    subjectId: 'cs_pds',
    simulatorKey: 'graph_traversal',
    label: 'Breadth-First Search (BFS) Animator',
  },
  cs_pds_hg_6: {
    subjectId: 'cs_pds',
    simulatorKey: 'graph_traversal',
    label: 'Depth-First Search (DFS) Animator',
  },
  cs_pds_hg_8: {
    subjectId: 'cs_pds',
    simulatorKey: 'sorting',
    label: 'Elementary Sorting Visualizer',
  },
  cs_pds_hg_9: {
    subjectId: 'cs_pds',
    simulatorKey: 'sorting',
    label: 'Merge Sort Visualizer',
  },
  cs_pds_hg_10: {
    subjectId: 'cs_pds',
    simulatorKey: 'sorting',
    label: 'Quick Sort Partitioning Visualizer',
  },

  // --- Algorithms (cs_algo) ---
  cs_algo_dc_3: {
    subjectId: 'cs_algo',
    simulatorKey: 'sorting',
    label: 'Merge Sort & Divide-and-Conquer Visualizer',
  },
  cs_algo_dc_4: {
    subjectId: 'cs_algo',
    simulatorKey: 'sorting',
    label: 'Quick Sort Partitioning & Analysis Visualizer',
  },

  // --- Theory of Computation (cs_toc) ---
  cs_toc_reg_1: {
    subjectId: 'cs_toc',
    simulatorKey: 'dfa',
    label: 'Deterministic Finite Automaton (DFA) Simulator',
  },
  cs_toc_reg_5: {
    subjectId: 'cs_toc',
    simulatorKey: 'dfa',
    label: 'Finite Automaton State Transition Simulator',
  },
  cs_toc_reg_8: {
    subjectId: 'cs_toc',
    simulatorKey: 'dfa',
    label: 'DFA Acceptance & Transition Trace',
  },
  cs_toc_cfg_4: {
    subjectId: 'cs_toc',
    simulatorKey: 'chomsky_nf',
    label: 'Chomsky Normal Form (CNF) CFG Conversion Animator',
  },

  // --- Compiler Design (cs_cd) ---
  cs_cd_lex_1: {
    subjectId: 'cs_cd',
    simulatorKey: 'compiler_phases',
    label: 'Compiler Pipeline & Translation Phases',
  },
  cs_cd_lex_2: {
    subjectId: 'cs_cd',
    simulatorKey: 'compiler_phases',
    label: 'Phases of a Compiler Animator',
  },

  // --- Operating Systems (cs_os) ---
  cs_os_sch_1: {
    subjectId: 'cs_os',
    simulatorKey: 'cpu_scheduling',
    label: 'CPU Scheduling Criteria & Gantt Chart Animator',
  },
  cs_os_sch_2: {
    subjectId: 'cs_os',
    simulatorKey: 'cpu_scheduling',
    label: 'FCFS CPU Scheduling Gantt Chart',
  },
  cs_os_sch_3: {
    subjectId: 'cs_os',
    simulatorKey: 'cpu_scheduling',
    label: 'SJF CPU Scheduling Gantt Chart',
  },
  cs_os_sch_5: {
    subjectId: 'cs_os',
    simulatorKey: 'cpu_scheduling',
    label: 'Round Robin CPU Scheduling Gantt Chart',
  },
  cs_os_mf_8: {
    subjectId: 'cs_os',
    simulatorKey: 'page_replacement',
    label: 'FIFO Page Replacement Animator',
  },
  cs_os_mf_9: {
    subjectId: 'cs_os',
    simulatorKey: 'page_replacement',
    label: 'LRU Page Replacement Animator',
  },
  cs_os_mf_10: {
    subjectId: 'cs_os',
    simulatorKey: 'page_replacement',
    label: 'Optimal Page Replacement Animator',
  },

  // --- Database Management Systems (cs_dbms) ---
  cs_dbms_sql_4: {
    subjectId: 'cs_dbms',
    simulatorKey: 'sql_joins',
    label: 'SQL Joins Interactive Animator',
  },
  cs_dbms_ds_5: {
    subjectId: 'cs_dbms',
    simulatorKey: 'normalization',
    label: 'DBMS Normalization (1NF to BCNF) Stepper',
  },
  cs_dbms_ds_6: {
    subjectId: 'cs_dbms',
    simulatorKey: 'normalization',
    label: 'Second Normal Form (2NF) Decomposition Animator',
  },
  cs_dbms_ds_7: {
    subjectId: 'cs_dbms',
    simulatorKey: 'normalization',
    label: 'Third Normal Form (3NF) Decomposition Animator',
  },
  cs_dbms_ds_8: {
    subjectId: 'cs_dbms',
    simulatorKey: 'normalization',
    label: 'Boyce-Codd Normal Form (BCNF) Animator',
  },

  // --- Computer Networks (cs_cn) ---
  cs_cn_phy_3: {
    subjectId: 'cs_cn',
    simulatorKey: 'osi_model',
    label: 'OSI 7-Layer Encapsulation Animator',
  },
  cs_cn_phy_4: {
    subjectId: 'cs_cn',
    simulatorKey: 'osi_model',
    label: 'TCP/IP & OSI Layer Mapping Animator',
  },
  cs_cn_ta_4: {
    subjectId: 'cs_cn',
    simulatorKey: 'tcp_handshake',
    label: 'TCP 3-Way Handshake Animator',
  },
};

export function resolveAnimationByTopicId(
  topicId: string | undefined,
  subjectId: string | undefined
): TopicAnimationEntry | null {
  if (!topicId) return null;
  const entry = TOPIC_ANIMATION_LIBRARY[topicId];
  if (!entry) return null;
  // Double-check subjectId matches so a mismatched topicId can never display another subject's simulator
  if (subjectId && entry.subjectId !== subjectId) return null;
  return entry;
}

export interface TopicLectureSpec {
  topicId: string;
  subjectId: string;
  canonicalQuery: string;
  /**
   * Each inner array is a synonym group; a candidate video MUST match at least
   * one term from EVERY required group (word-boundary matched across title + description).
   */
  requiredGroups: string[][];
  /**
   * Extra topic/subject signals that boost relevance score when matched.
   */
  preferredTerms: string[];
  /**
   * Hard rejection patterns — if ANY matches title or description, the video is rejected
   * regardless of channel popularity or other keyword overlap.
   */
  forbiddenTerms: string[];
  /**
   * Domain-identifying words for this subject.
   */
  subjectKeywords: string[];
  /**
   * Minimum score threshold required after hard filters pass.
   */
  minScore: number;
  /**
   * Optional cross-topic dedupe bucket. Different buckets must not share the same videoId.
   */
  dedupeGroup: string;
}

interface LectureOverrideDef {
  subjectId: string;
  canonicalQuery: string;
  requiredGroups: string[][];
  preferredTerms?: string[];
  forbiddenTerms?: string[];
  minScore?: number;
}

const DBMS_NORMALIZATION_BLACKLIST = [
  '1nf', '2nf', '3nf', '4nf', '5nf', 'bcnf', 'boyce', 'codd',
  'dbms', 'database', 'rdbms', 'sql', 'normalization', 'normalisation',
  'functional dependency', 'functional dependencies', 'partial dependency',
  'transitive dependency', 'lossless join', 'candidate key', 'primary key',
  'foreign key', 'table decomposition', 'er diagram', 'relational schema',
];

const DISCRETE_DNF_CNF_BLACKLIST = [
  'dnf', 'pdnf', 'pcnf', 'disjunctive normal', 'conjunctive normal',
  'principal disjunctive', 'principal conjunctive', 'propositional logic',
  'tautology', 'contingency', 'minterm', 'maxterm', 'predicate logic',
  'truth table', 'modus ponens',
];

const TOC_GRAMMAR_NF_BLACKLIST = [
  'chomsky normal', 'greibach normal', 'gnf', 'cfg', 'context free grammar',
  'context-free grammar', 'cyk', 'pda', 'pushdown automata', 'turing machine',
  'theory of computation', 'toc', 'automata',
];

const PROB_NORMAL_BLACKLIST = [
  'normal distribution', 'gaussian', 'z-score', 'z score', 'standard normal',
  'bell curve', 'probability density', 'standard deviation', 'random variable',
];

/**
 * Explicit disambiguation specs for high-collision GATE CSE topics.
 */
const TOPIC_LECTURE_OVERRIDES: Record<string, LectureOverrideDef> = {
  // Discrete Math: Normal Forms (DNF & CNF) — strictly reject DBMS & TOC & Probability!
  cs_em_dml_4: {
    subjectId: 'cs_em',
    canonicalQuery: 'Disjunctive Normal Form Conjunctive Normal Form DNF CNF Propositional Logic Discrete Mathematics GATE',
    requiredGroups: [
      ['dnf', 'cnf', 'pdnf', 'pcnf', 'disjunctive normal', 'conjunctive normal', 'principal disjunctive', 'principal conjunctive'],
      ['propositional', 'discrete math', 'discrete mathematics', 'logic', 'minterm', 'maxterm', 'boolean', 'tautology', 'disjunctive', 'conjunctive', 'pdnf', 'pcnf', 'dnf'],
    ],
    preferredTerms: ['pdnf', 'pcnf', 'minterm', 'maxterm', 'truth table', 'propositional logic', 'discrete mathematics', 'gate', 'conversion'],
    forbiddenTerms: [...DBMS_NORMALIZATION_BLACKLIST, ...TOC_GRAMMAR_NF_BLACKLIST, ...PROB_NORMAL_BLACKLIST],
    minScore: 55,
  },
  cs_em_dm_1: {
    subjectId: 'cs_em',
    canonicalQuery: 'Propositional Logic Connectives Implication Discrete Mathematics GATE',
    requiredGroups: [
      ['propositional', 'proposition'],
      ['logic', 'connective', 'implication', 'truth table', 'discrete'],
    ],
    preferredTerms: ['discrete math', 'discrete mathematics', 'gate', 'biconditional', 'negation'],
    forbiddenTerms: [...DBMS_NORMALIZATION_BLACKLIST, 'cpu', 'verilog', 'flip flop', 'k-map', 'karnaugh', 'mux'],
    minScore: 50,
  },
  cs_em_dml_1: {
    subjectId: 'cs_em',
    canonicalQuery: 'Truth Tables Tautology Contradiction Contingency Propositional Logic Discrete Mathematics GATE',
    requiredGroups: [
      ['truth table', 'tautology', 'contradiction', 'contingency', 'satisfiability'],
    ],
    preferredTerms: ['propositional', 'discrete mathematics', 'logic', 'gate'],
    forbiddenTerms: [...DBMS_NORMALIZATION_BLACKLIST, 'flip flop', 'mux', 'adder', 'k-map', 'verilog'],
    minScore: 50,
  },
  cs_em_dml_2: {
    subjectId: 'cs_em',
    canonicalQuery: 'Logical Equivalence Boolean Laws De Morgan Discrete Mathematics GATE',
    requiredGroups: [
      ['logical equivalence', 'equivalence', 'de morgan', 'boolean law', 'propositional'],
    ],
    preferredTerms: ['discrete math', 'logic', 'gate', 'contrapositive'],
    forbiddenTerms: [...DBMS_NORMALIZATION_BLACKLIST, 'operating system', 'compiler', 'computer network'],
    minScore: 48,
  },
  cs_em_pr_12: {
    subjectId: 'cs_em',
    canonicalQuery: 'Normal Distribution Gaussian Z-Score Engineering Mathematics Probability GATE',
    requiredGroups: [
      ['normal distribution', 'gaussian', 'z-score', 'z score', 'standard normal'],
    ],
    preferredTerms: ['probability', 'statistics', 'engineering mathematics', 'bell curve', 'gate'],
    forbiddenTerms: [...DBMS_NORMALIZATION_BLACKLIST, ...DISCRETE_DNF_CNF_BLACKLIST, ...TOC_GRAMMAR_NF_BLACKLIST],
    minScore: 55,
  },

  // Theory of Computation: Chomsky Normal Form (CNF) & Greibach Normal Form (GNF)
  cs_toc_cfg_4: {
    subjectId: 'cs_toc',
    canonicalQuery: 'Chomsky Normal Form CNF Context Free Grammar CFG Theory of Computation TOC GATE',
    requiredGroups: [
      ['chomsky normal', 'chomsky', 'cnf'],
      ['cfg', 'grammar', 'context free', 'context-free', 'toc', 'automata', 'theory of computation', 'chomsky'],
    ],
    preferredTerms: ['conversion', 'gate', 'toc', 'cfg', 'cyk', 'normal form'],
    forbiddenTerms: [...DBMS_NORMALIZATION_BLACKLIST, 'dnf', 'pdnf', 'pcnf', 'disjunctive', 'conjunctive', 'propositional', ...PROB_NORMAL_BLACKLIST],
    minScore: 55,
  },
  cs_toc_cfg_5: {
    subjectId: 'cs_toc',
    canonicalQuery: 'Greibach Normal Form GNF Context Free Grammar CFG Theory of Computation TOC GATE',
    requiredGroups: [
      ['greibach normal', 'greibach', 'gnf'],
    ],
    preferredTerms: ['cfg', 'grammar', 'toc', 'automata', 'left recursion', 'gate'],
    forbiddenTerms: [...DBMS_NORMALIZATION_BLACKLIST, ...DISCRETE_DNF_CNF_BLACKLIST, ...PROB_NORMAL_BLACKLIST],
    minScore: 55,
  },
  cs_toc_cfg_1: {
    subjectId: 'cs_toc',
    canonicalQuery: 'Context Free Grammar CFG Theory of Computation TOC GATE',
    requiredGroups: [
      ['context free grammar', 'context-free grammar', 'cfg'],
    ],
    preferredTerms: ['toc', 'automata', 'theory of computation', 'gate', 'derivation'],
    forbiddenTerms: [...DBMS_NORMALIZATION_BLACKLIST, ...DISCRETE_DNF_CNF_BLACKLIST, 'control flow graph'],
    minScore: 50,
  },

  // DBMS: Normalization (1NF, 2NF, 3NF, BCNF, 4NF) — strictly reject DNF/CNF & TOC CNF/GNF!
  cs_dbms_ds_5: {
    subjectId: 'cs_dbms',
    canonicalQuery: 'First Normal Form 1NF Normalization Anomalies DBMS GATE',
    requiredGroups: [
      ['1nf', 'first normal form', 'normalization', 'normalisation'],
      ['dbms', 'database', 'sql', 'table', 'anomal', '1nf', 'relation'],
    ],
    forbiddenTerms: [...DISCRETE_DNF_CNF_BLACKLIST, ...TOC_GRAMMAR_NF_BLACKLIST, ...PROB_NORMAL_BLACKLIST],
    minScore: 52,
  },
  cs_dbms_ds_6: {
    subjectId: 'cs_dbms',
    canonicalQuery: 'Second Normal Form 2NF Partial Dependency DBMS GATE',
    requiredGroups: [
      ['2nf', 'second normal form'],
      ['dbms', 'database', 'normalization', 'partial dependency', '2nf'],
    ],
    forbiddenTerms: [...DISCRETE_DNF_CNF_BLACKLIST, ...TOC_GRAMMAR_NF_BLACKLIST, ...PROB_NORMAL_BLACKLIST],
    minScore: 52,
  },
  cs_dbms_ds_7: {
    subjectId: 'cs_dbms',
    canonicalQuery: 'Third Normal Form 3NF Transitive Dependency DBMS GATE',
    requiredGroups: [
      ['3nf', 'third normal form'],
      ['dbms', 'database', 'normalization', 'transitive', '3nf'],
    ],
    forbiddenTerms: [...DISCRETE_DNF_CNF_BLACKLIST, ...TOC_GRAMMAR_NF_BLACKLIST, ...PROB_NORMAL_BLACKLIST],
    minScore: 52,
  },
  cs_dbms_ds_8: {
    subjectId: 'cs_dbms',
    canonicalQuery: 'BCNF Boyce Codd Normal Form DBMS GATE',
    requiredGroups: [
      ['bcnf', 'boyce codd', 'boyce-codd'],
    ],
    preferredTerms: ['dbms', 'database', 'normalization', '3nf', 'superkey', 'gate'],
    forbiddenTerms: [...DISCRETE_DNF_CNF_BLACKLIST, ...TOC_GRAMMAR_NF_BLACKLIST, ...PROB_NORMAL_BLACKLIST],
    minScore: 55,
  },
  cs_dbms_ds_11: {
    subjectId: 'cs_dbms',
    canonicalQuery: 'Fourth Normal Form 4NF Multivalued Dependency MVD DBMS GATE',
    requiredGroups: [
      ['4nf', 'fourth normal form', 'multivalued dependency', 'mvd'],
    ],
    preferredTerms: ['dbms', 'database', 'normalization', '5nf', 'gate'],
    forbiddenTerms: [...DISCRETE_DNF_CNF_BLACKLIST, ...TOC_GRAMMAR_NF_BLACKLIST, ...PROB_NORMAL_BLACKLIST],
    minScore: 52,
  },
  cs_dbms_ds_2: {
    subjectId: 'cs_dbms',
    canonicalQuery: 'Functional Dependencies Armstrong Axioms DBMS GATE',
    requiredGroups: [
      ['functional dependency', 'functional dependencies', 'armstrong'],
    ],
    preferredTerms: ['dbms', 'database', 'closure', 'axioms', 'gate'],
    forbiddenTerms: [...DISCRETE_DNF_CNF_BLACKLIST, ...TOC_GRAMMAR_NF_BLACKLIST, 'kruskal', 'prim', 'mst', 'minimum spanning tree'],
    minScore: 52,
  },
  cs_dbms_sql_6: {
    subjectId: 'cs_dbms',
    canonicalQuery: 'SQL NULL Values Three Valued Logic DBMS GATE',
    requiredGroups: [
      ['null'],
      ['sql', 'dbms', 'three valued', '3vl', 'database'],
    ],
    preferredTerms: ['is null', 'unknown', 'gate'],
    forbiddenTerms: [...DISCRETE_DNF_CNF_BLACKLIST, 'null pointer', 'segfault', 'javascript', 'java null'],
    minScore: 48,
  },

  // Digital Logic: Logic Gates (avoid Discrete Math propositional logic confusion)
  cs_dl_ba_1: {
    subjectId: 'cs_dl',
    canonicalQuery: 'Logic Gates AND OR NOT XOR NAND NOR Digital Logic Electronics GATE',
    requiredGroups: [
      ['logic gate', 'logic gates', 'and gate', 'xor', 'nand', 'nor'],
    ],
    preferredTerms: ['digital logic', 'digital electronics', 'truth table', 'gate'],
    forbiddenTerms: [...DBMS_NORMALIZATION_BLACKLIST, 'tautology', 'modus ponens', 'predicate logic', 'quantifier', 'sql'],
    minScore: 50,
  },

  // Algorithms / Compiler: Selection disambiguation (avoid Selection Sort!)
  cs_algo_gr_2: {
    subjectId: 'cs_algo',
    canonicalQuery: 'Activity Selection Problem Greedy Algorithm GATE',
    requiredGroups: [
      ['activity selection'],
    ],
    preferredTerms: ['greedy', 'algorithm', 'interval scheduling', 'gate'],
    forbiddenTerms: ['selection sort', 'bubble sort', 'natural selection', 'instruction selection'],
    minScore: 52,
  },
  cs_cd_opt_10: {
    subjectId: 'cs_cd',
    canonicalQuery: 'Instruction Selection Target Code Generation Compiler Design GATE',
    requiredGroups: [
      ['instruction selection', 'target code', 'code generator', 'code generation'],
    ],
    preferredTerms: ['instruction selection', 'compiler', 'compiler design', 'register', 'dag', 'gate'],
    forbiddenTerms: ['selection sort', 'activity selection', 'intermediate code', 'three address code', 'dbms', 'operating system'],
    minScore: 52,
  },

  // OS: Disk Scheduling vs CPU Scheduling & Logical Address vs Page Replacement
  cs_os_fs_4: {
    subjectId: 'cs_os',
    canonicalQuery: 'Disk Scheduling Algorithms SSTF SCAN C-SCAN Operating System GATE',
    requiredGroups: [
      ['disk scheduling', 'sstf', 'c-scan', 'c-look', 'look algorithm'],
    ],
    preferredTerms: ['operating system', 'seek time', 'fcfs', 'scan', 'gate'],
    forbiddenTerms: ['round robin', 'sjf', 'srtf', 'cpu scheduling', 'gantt chart', 'dbms'],
    minScore: 52,
  },
  cs_os_mf_1: {
    subjectId: 'cs_os',
    canonicalQuery: 'Logical Address Physical Address Contiguous Memory Allocation Operating System GATE',
    requiredGroups: [
      ['logical', 'virtual'],
      ['physical address', 'address space', 'contiguous', 'memory allocation'],
    ],
    preferredTerms: ['operating system', 'mmu', 'paging', 'fragmentation', 'gate'],
    forbiddenTerms: ['dbms', 'ip address', 'mac address', 'tcp', 'osi'],
    minScore: 48,
  },

  // Computer Networks: Stop-and-Wait (avoid TCP handshake mismatch)
  cs_cn_dl_6: {
    subjectId: 'cs_cn',
    canonicalQuery: 'Stop and Wait Protocol Flow Control Data Link Layer Computer Networks GATE',
    requiredGroups: [
      ['stop and wait', 'stop-and-wait'],
    ],
    preferredTerms: ['flow control', 'arq', 'efficiency', 'computer networks', 'data link', 'gate'],
    forbiddenTerms: ['3-way handshake', 'three way handshake', 'dbms', 'operating system'],
    minScore: 52,
  },
};

/**
 * Domain isolation rules for all 12 GATE CSE subjects (+ General Aptitude).
 */
const SUBJECT_RULES: Record<string, { keywords: string[]; forbiddenTerms: string[] }> = {
  cs_em: {
    keywords: ['engineering mathematics', 'discrete mathematics', 'discrete math', 'linear algebra', 'calculus', 'probability', 'statistics', 'graph theory', 'combinatorics', 'logic'],
    forbiddenTerms: ['1nf', '2nf', '3nf', 'bcnf', 'rdbms', 'sql join', 'deadlock', 'cpu scheduling', 'osi layer', 'tcp handshake', 'lexical analysis', 'sdlc', 'cocomo'],
  },
  cs_dl: {
    keywords: ['digital logic', 'digital electronics', 'boolean algebra', 'k-map', 'karnaugh', 'flip flop', 'combinational', 'sequential', 'logic gate', 'adder', 'mux'],
    forbiddenTerms: ['1nf', '2nf', '3nf', 'bcnf', 'sql join', 'operating system', 'tcp', 'osi model', 'compiler phase', 'sdlc', 'predicate logic', 'quantifier'],
  },
  cs_coa: {
    keywords: ['computer organization', 'computer architecture', 'coa', 'cache', 'pipeline', 'pipelining', 'alu', 'addressing mode', 'microoperation', 'instruction cycle', 'dma', 'interrupt'],
    forbiddenTerms: ['1nf', '2nf', '3nf', 'bcnf', 'sql', 'normalization', 'sdlc', 'tcp handshake', 'osi layer', 'propositional logic', 'dnf', 'cnf'],
  },
  cs_pds: {
    keywords: ['data structure', 'data structures', 'programming', 'c programming', 'pointer', 'linked list', 'stack', 'queue', 'binary tree', 'bst', 'avl', 'heap', 'hashing', 'sorting'],
    forbiddenTerms: ['1nf', '2nf', '3nf', 'bcnf', 'normalization', 'osi layer', 'tcp handshake', 'cpu scheduling', 'chomsky', 'greibach', 'sdlc', 'cocomo'],
  },
  cs_algo: {
    keywords: ['algorithm', 'algorithms', 'daa', 'asymptotic', 'divide and conquer', 'greedy', 'dynamic programming', 'mst', 'shortest path', 'dijkstra', 'bellman', 'np-complete', 'complexity'],
    forbiddenTerms: ['1nf', '2nf', '3nf', 'bcnf', 'sql', 'normalization', 'osi layer', 'tcp handshake', 'flip flop', 'sdlc', 'cocomo'],
  },
  cs_toc: {
    keywords: ['theory of computation', 'toc', 'automata', 'dfa', 'nfa', 'regular expression', 'cfg', 'context free', 'pda', 'turing machine', 'decidable', 'undecidable', 'pumping lemma'],
    forbiddenTerms: ['1nf', '2nf', '3nf', 'bcnf', 'dbms', 'database', 'sql', 'rdbms', 'normalization', 'dnf', 'pdnf', 'pcnf', 'disjunctive normal', 'conjunctive normal', 'normal distribution', 'gaussian'],
  },
  cs_cd: {
    keywords: ['compiler', 'compiler design', 'lexical', 'syntax analysis', 'parser', 'parsing', 'll(1)', 'lr(0)', 'slr', 'lalr', 'clr', 'sdt', 'three address code', 'code optimization'],
    forbiddenTerms: ['1nf', '2nf', '3nf', 'bcnf', 'dbms', 'sql', 'osi layer', 'tcp handshake', 'flip flop', 'sdlc', 'cocomo'],
  },
  cs_os: {
    keywords: ['operating system', 'operating systems', 'os', 'process', 'thread', 'scheduling', 'deadlock', 'semaphore', 'mutex', 'paging', 'virtual memory', 'page replacement', 'file system', 'disk scheduling'],
    forbiddenTerms: ['1nf', '2nf', '3nf', 'bcnf', 'sql join', 'osi layer', 'tcp handshake', 'chomsky', 'greibach', 'compiler phase', 'sdlc', 'cocomo'],
  },
  cs_dbms: {
    keywords: ['dbms', 'database', 'rdbms', 'sql', 'er model', 'relational algebra', 'normalization', 'functional dependency', 'transaction', 'serializability', 'b+ tree', 'indexing', 'acid'],
    forbiddenTerms: ['dnf', 'pdnf', 'pcnf', 'disjunctive normal', 'conjunctive normal', 'chomsky normal', 'greibach normal', 'gnf', 'normal distribution', 'gaussian', 'z-score', 'flip flop', 'osi layer', 'tcp handshake'],
  },
  cs_cn: {
    keywords: ['computer network', 'computer networks', 'cn', 'osi', 'tcp', 'udp', 'ip', 'ipv4', 'subnetting', 'routing', 'data link', 'crc', 'hamming', 'aloha', 'csma', 'dns', 'http', 'congestion'],
    forbiddenTerms: ['1nf', '2nf', '3nf', 'bcnf', 'sql', 'normalization', 'chomsky', 'greibach', 'flip flop', 'cpu scheduling', 'sdlc', 'cocomo'],
  },
  cs_se: {
    keywords: ['software engineering', 'sdlc', 'waterfall', 'agile', 'scrum', 'spiral', 'uml', 'testing', 'cohesion', 'coupling', 'cocomo', 'function point', 'cyclomatic', 'requirements'],
    forbiddenTerms: ['1nf', '2nf', '3nf', 'bcnf', 'chomsky', 'greibach', 'flip flop', 'k-map', 'dijkstra', 'osi layer', 'tcp handshake'],
  },
  cs_ga: {
    keywords: ['general aptitude', 'aptitude', 'quantitative', 'verbal', 'reasoning', 'syllogism', 'percentage', 'probability', 'data interpretation', 'gate'],
    forbiddenTerms: ['1nf', '2nf', '3nf', 'bcnf', 'dbms', 'compiler', 'turing machine', 'flip flop', 'osi layer', 'tcp handshake'],
  },
};

const TOPIC_STOP_WORDS = new Set([
  'and', 'the', 'for', 'with', 'into', 'from', 'of', 'in', 'to', 'on', 'a', 'an',
  'vs', 'versus', 'overview', 'basics', 'fundamentals', 'introduction', 'types',
  'properties', 'principles', 'analysis', 'special', 'simple', 'method', 'models',
  'model', 'problems', 'problem', 'part', 'normal', 'form', 'forms',
]);

function extractMeaningfulTerms(text: string): string[] {
  return Array.from(
    new Set(
      text
        .toLowerCase()
        .replace(/[^a-z0-9+#\-/\s]/g, ' ')
        .split(/[\s/]+/)
        .map((w) => w.replace(/^[-]+|[-]+$/g, '').trim())
        .filter((w) => w.length >= 2 && !TOPIC_STOP_WORDS.has(w))
    )
  );
}

/**
 * Builds a strict, domain-aware lecture verification spec for ANY topic across
 * all 12 GATE CSE subjects (and other papers).
 */
export function buildTopicLectureSpec(input: {
  topicId?: string;
  subjectId?: string;
  subjectName: string;
  chapterName?: string;
  topicName: string;
  subtopicName?: string;
  subtopics?: string[];
  focus?: string;
}): TopicLectureSpec {
  const topicId = (input.topicId || '').trim();
  const subjectId = (input.subjectId || '').trim() || inferSubjectIdFromName(input.subjectName);
  const focus = (input.focus || 'complete').toLowerCase();
  const focusSuffix =
    focus === 'problems'
      ? 'solved problems PYQ'
      : focus === 'revision'
        ? 'quick revision'
        : 'lecture explained';

  const override = topicId ? TOPIC_LECTURE_OVERRIDES[topicId] : undefined;
  const subjectRule = SUBJECT_RULES[subjectId] || { keywords: [], forbiddenTerms: [] };

  if (override && (!subjectId || override.subjectId === subjectId)) {
    const query = `${override.canonicalQuery} ${focusSuffix}`.replace(/\s+/g, ' ').trim();
    const combinedForbidden = Array.from(
      new Set([...(override.forbiddenTerms || []), ...subjectRule.forbiddenTerms])
    );
    return {
      topicId: topicId || `${subjectId}:${input.topicName.toLowerCase()}`,
      subjectId: override.subjectId,
      canonicalQuery: query,
      requiredGroups: override.requiredGroups,
      preferredTerms: Array.from(
        new Set([...(override.preferredTerms || []), ...extractMeaningfulTerms(input.subtopicName || '')])
      ),
      forbiddenTerms: combinedForbidden,
      subjectKeywords: subjectRule.keywords,
      minScore: override.minScore ?? 50,
      dedupeGroup: `${override.subjectId}::${topicId}`,
    };
  }

  // General strict spec built from exact topic name + chapter + subtopics + subject isolation
  const cleanTopic = input.topicName.replace(/[()—–]/g, ' ').replace(/\s+/g, ' ').trim();
  const subHint = (input.subtopicName || input.subtopics?.slice(0, 2).join(' ') || '')
    .replace(/[()—–]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const coreTopicTerms = extractMeaningfulTerms(cleanTopic);
  const subTerms = extractMeaningfulTerms(subHint);
  const chapterTerms = extractMeaningfulTerms(input.chapterName || '');
  const fullPhrase = cleanTopic.toLowerCase();

  // Require either the full topic name OR at least one distinctive topic keyword
  const requiredGroups: string[][] = [];
  if (coreTopicTerms.length >= 2) {
    // Include meaningful terms (length >= 3 preferred so tiny acronyms don't falsely pass alone)
    const strongTerms = coreTopicTerms.filter((t) => t.length >= 3 || /^(os|cn|ip|lr|ll|dp|fd|ra|er|ga|io|c)$/.test(t));
    requiredGroups.push(
      Array.from(new Set([fullPhrase, ...(strongTerms.length > 0 ? strongTerms : coreTopicTerms)]))
    );
    // For multi-word topics with generic headwords, add a second anchor from chapter/subject/second term
    if (subjectRule.keywords.length > 0 && /normal|form|tree|graph|logic|key|state|code|layer|table|query|model|lock|set|function|matrix|space|time|flow|error|order|sort|search|map|list|block|frame|memory|address|register|phase|rule|test|design|check|count|path|cycle|rate|load|size|cost|bit|byte|word|bus|port|link|node|edge|hash|heap|line|page|disk|file|unit|type|mode|case/.test(fullPhrase)) {
      requiredGroups.push(Array.from(new Set([...subjectRule.keywords, ...chapterTerms.slice(0, 3)])));
    }
  } else if (coreTopicTerms.length === 1) {
    requiredGroups.push([fullPhrase, ...coreTopicTerms]);
    if (subjectRule.keywords.length > 0) {
      requiredGroups.push(subjectRule.keywords);
    }
  } else {
    requiredGroups.push([input.topicName.toLowerCase()]);
  }

  // Filter out any forbidden terms that actually belong to THIS topic's own name/subtopics!
  const ownText = `${input.topicName} ${input.chapterName || ''} ${subHint}`.toLowerCase();
  const safeForbidden = subjectRule.forbiddenTerms.filter((term) => !ownText.includes(term.toLowerCase()));

  // Build crisp, subject-anchored search query
  const shortSubject = input.subjectName
    .replace(/Database Management Systems/i, 'DBMS')
    .replace(/Computer Organization and Architecture/i, 'COA')
    .replace(/Theory of Computation/i, 'TOC')
    .replace(/Programming and Data Structures/i, 'Data Structures')
    .replace(/Engineering Mathematics/i, input.chapterName?.includes('Discrete') ? 'Discrete Mathematics' : 'Engineering Mathematics');

  const queryParts = [cleanTopic, shortSubject, 'GATE', focusSuffix];
  const canonicalQuery = queryParts.join(' ').replace(/\s+/g, ' ').trim();

  return {
    topicId: topicId || `${subjectId}:${input.topicName.toLowerCase()}`,
    subjectId,
    canonicalQuery,
    requiredGroups,
    preferredTerms: Array.from(new Set([...coreTopicTerms, ...subTerms.slice(0, 4), ...chapterTerms.slice(0, 3)])),
    forbiddenTerms: safeForbidden,
    subjectKeywords: subjectRule.keywords,
    minScore: 45,
    dedupeGroup: `${subjectId}::${topicId || cleanTopic.toLowerCase()}`,
  };
}

export function inferSubjectIdFromName(subjectName: string): string {
  const n = subjectName.toLowerCase();
  if (n.includes('discrete') || n.includes('engineering math') || n.includes('mathematics')) return 'cs_em';
  if (n.includes('digital logic')) return 'cs_dl';
  if (n.includes('organization') || n.includes('architecture') || n.includes('coa')) return 'cs_coa';
  if (n.includes('programming') || n.includes('data structure')) return 'cs_pds';
  if (n.includes('algorithm')) return 'cs_algo';
  if (n.includes('theory of computation') || n.includes('automata') || n.includes('toc')) return 'cs_toc';
  if (n.includes('compiler')) return 'cs_cd';
  if (n.includes('operating system')) return 'cs_os';
  if (n.includes('database') || n.includes('dbms')) return 'cs_dbms';
  if (n.includes('network')) return 'cs_cn';
  if (n.includes('software engineering')) return 'cs_se';
  if (n.includes('aptitude')) return 'cs_ga';
  return 'general';
}
