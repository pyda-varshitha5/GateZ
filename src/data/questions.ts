import type { QuestionItem, SubjectItem } from '../types';
import { getRollingPyqYears } from '../utils/examLogic';
import { getSyllabusForPaper } from './syllabus';

const PRACTICE_SOURCE = 'GateZ Curated Practice Bank (Practice Item — Not an Official Past Paper)';

export const CURATED_CS_QUESTIONS: QuestionItem[] = [
  // Engineering Mathematics
  {
    id: 'q_cs_em_1',
    paperCode: 'CS',
    subjectId: 'cs_em',
    subjectName: 'Engineering Mathematics',
    topicId: 'cs_em_dm_1',
    topicName: 'Propositional and First Order Logic',
    section: 'CORE',
    questionType: 'MCQ',
    difficulty: 'Medium',
    marks: 1,
    negativeMarks: 0.33,
    questionText: 'Which of the following logical expressions is strictly equivalent to the implication (p → q) ∧ (q → r)?',
    options: [
      'p → r',
      '(¬p ∨ q) ∧ (¬q ∨ r)',
      '¬(p ∧ ¬r)',
      '(p ∨ r) → q',
    ],
    correctAnswer: '1',
    solution: 'By definition of implication, p → q ≡ ¬p ∨ q and q → r ≡ ¬q ∨ r. Their conjunction is strictly equivalent to (¬p ∨ q) ∧ (¬q ∨ r). Note that p → r is logically implied by it, not equivalent to it.',
    isVerifiedOfficial: false,
    source: PRACTICE_SOURCE,
  },
  {
    id: 'q_cs_em_2',
    paperCode: 'CS',
    subjectId: 'cs_em',
    subjectName: 'Engineering Mathematics',
    topicId: 'cs_em_dm_1',
    topicName: 'Propositional and First Order Logic',
    section: 'CORE',
    questionType: 'MSQ',
    difficulty: 'Hard',
    marks: 2,
    negativeMarks: 0,
    questionText: 'Which of the following sets of logical connectives are functionally complete? (Select ALL that apply)',
    options: ['{NAND}', '{NOR}', '{¬, →}', '{∧, ∨}'],
    correctAnswer: '0,1,2',
    solution: 'Both {NAND} and {NOR} are single universal gates. {¬, →} is complete because p ∨ q ≡ ¬p → q and De Morgan yields ∧. {∧, ∨} lacks negation so it cannot express ¬p.',
    isVerifiedOfficial: false,
    source: PRACTICE_SOURCE,
  },
  {
    id: 'q_cs_em_3',
    paperCode: 'CS',
    subjectId: 'cs_em',
    subjectName: 'Engineering Mathematics',
    topicId: 'cs_em_dm_5',
    topicName: 'Graph Theory',
    section: 'CORE',
    questionType: 'NAT',
    difficulty: 'Medium',
    marks: 2,
    negativeMarks: 0,
    questionText: 'A connected simple planar graph has 12 vertices and 20 edges. How many faces (including the unbounded outer region) does its planar embedding have?',
    correctAnswer: '10',
    natTolerance: 0,
    solution: 'By Euler’s formula for connected planar graphs: V − E + F = 2 ⇒ 12 − 20 + F = 2 ⇒ F = 10.',
    isVerifiedOfficial: false,
    source: PRACTICE_SOURCE,
  },
  {
    id: 'q_cs_em_4',
    paperCode: 'CS',
    subjectId: 'cs_em',
    subjectName: 'Engineering Mathematics',
    topicId: 'cs_em_la_2',
    topicName: 'Eigenvalues and Eigenvectors',
    section: 'CORE',
    questionType: 'NAT',
    difficulty: 'Easy',
    marks: 1,
    negativeMarks: 0,
    questionText: 'The eigenvalues of a 3 × 3 matrix A are 2, 5, and −1. What is the determinant of A²?',
    correctAnswer: '100',
    natTolerance: 0,
    solution: 'det(A) = product of eigenvalues = 2 × 5 × (−1) = −10. Therefore det(A²) = (det(A))² = (−10)² = 100.',
    isVerifiedOfficial: false,
    source: PRACTICE_SOURCE,
  },
  {
    id: 'q_cs_em_5',
    paperCode: 'CS',
    subjectId: 'cs_em',
    subjectName: 'Engineering Mathematics',
    topicId: 'cs_em_pr_1',
    topicName: 'Random Variables and Distributions',
    section: 'CORE',
    questionType: 'NAT',
    difficulty: 'Medium',
    marks: 2,
    negativeMarks: 0,
    questionText: 'Two fair six-sided dice are rolled simultaneously. What is the probability that the sum is divisible by 4? (Give answer rounded to 2 decimal places)',
    correctAnswer: '0.25',
    natTolerance: 0.01,
    solution: 'Sums divisible by 4 are 4 (3 ways), 8 (5 ways), and 12 (1 way). Total favorable = 3 + 5 + 1 = 9 out of 36 ⇒ 9/36 = 0.25.',
    isVerifiedOfficial: false,
    source: PRACTICE_SOURCE,
  },

  // Digital Logic
  {
    id: 'q_cs_dl_1',
    paperCode: 'CS',
    subjectId: 'cs_dl',
    subjectName: 'Digital Logic',
    topicId: 'cs_dl_ba_2',
    topicName: 'Boolean Functions and Minimization',
    section: 'CORE',
    questionType: 'NAT',
    difficulty: 'Medium',
    marks: 1,
    negativeMarks: 0,
    questionText: 'What is the minimum number of 2-input NAND gates required to implement a 2-input XOR gate?',
    correctAnswer: '4',
    natTolerance: 0,
    solution: 'A 2-input XOR gate requires exactly 4 two-input NAND gates: t1 = NAND(A,B), t2 = NAND(A,t1), t3 = NAND(B,t1), Y = NAND(t2,t3).',
    isVerifiedOfficial: false,
    source: PRACTICE_SOURCE,
  },
  {
    id: 'q_cs_dl_2',
    paperCode: 'CS',
    subjectId: 'cs_dl',
    subjectName: 'Digital Logic',
    topicId: 'cs_dl_nr_1',
    topicName: 'Number Representation and Computer Arithmetic',
    section: 'CORE',
    questionType: 'MCQ',
    difficulty: 'Easy',
    marks: 1,
    negativeMarks: 0.33,
    questionText: 'What is the range of integers representable in 8-bit signed 2’s complement representation?',
    options: ['−127 to +127', '−128 to +127', '−128 to +128', '0 to 255'],
    correctAnswer: '1',
    solution: 'For n-bit 2’s complement representation, the range is −2^(n−1) to +(2^(n−1) − 1). For n = 8, this is −128 to +127.',
    isVerifiedOfficial: false,
    source: PRACTICE_SOURCE,
  },

  // COA
  {
    id: 'q_cs_coa_1',
    paperCode: 'CS',
    subjectId: 'cs_coa',
    subjectName: 'Computer Organization and Architecture',
    topicId: 'cs_coa_mem_1',
    topicName: 'Memory Hierarchy and Cache Memory',
    section: 'CORE',
    questionType: 'NAT',
    difficulty: 'GATE Level',
    marks: 2,
    negativeMarks: 0,
    questionText: 'A byte-addressable system has a 32-bit physical address space and a 64 KB 4-way set-associative cache with 64-byte blocks. How many bits are required for the Tag field?',
    correctAnswer: '18',
    natTolerance: 0,
    solution: 'Block offset = log₂(64) = 6 bits. Total blocks = 64 KB / 64 B = 1024. Number of sets = 1024 / 4 = 256 ⇒ Index = log₂(256) = 8 bits. Tag = 32 − 8 − 6 = 18 bits.',
    isVerifiedOfficial: false,
    source: PRACTICE_SOURCE,
  },
  {
    id: 'q_cs_coa_2',
    paperCode: 'CS',
    subjectId: 'cs_coa',
    subjectName: 'Computer Organization and Architecture',
    topicId: 'cs_coa_pp_1',
    topicName: 'Pipelining and Pipeline Hazards',
    section: 'CORE',
    questionType: 'NAT',
    difficulty: 'Hard',
    marks: 2,
    negativeMarks: 0,
    questionText: 'A 5-stage pipeline has stage delays 150, 120, 160, 140, and 130 ns. The inter-stage latch delay is 10 ns. What is the maximum clock frequency in MHz? (Round to 2 decimal places)',
    correctAnswer: '5.88',
    natTolerance: 0.05,
    solution: 'Cycle time τ = max(stage delays) + latch delay = 160 + 10 = 170 ns. Frequency f = 1 / (170 × 10⁻⁹) ≈ 5.88 MHz.',
    isVerifiedOfficial: false,
    source: PRACTICE_SOURCE,
  },

  // Programming & DS
  {
    id: 'q_cs_pds_1',
    paperCode: 'CS',
    subjectId: 'cs_pds',
    subjectName: 'Programming and Data Structures',
    topicId: 'cs_pds_non_3',
    topicName: 'Binary Heaps',
    section: 'CORE',
    questionType: 'MCQ',
    difficulty: 'Medium',
    marks: 1,
    negativeMarks: 0.33,
    questionText: 'What is the tight worst-case time complexity of building a binary max-heap from an unsorted array of n elements using bottom-up heapify?',
    options: ['Θ(n)', 'Θ(n log n)', 'Θ(log n)', 'Θ(n²)'],
    correctAnswer: '0',
    solution: 'Using Floyd’s bottom-up Build-Heap, the sum of work Σ (n/2^(h+1)) · O(h) converges tightly to Θ(n).',
    isVerifiedOfficial: false,
    source: PRACTICE_SOURCE,
  },
  {
    id: 'q_cs_pds_2',
    paperCode: 'CS',
    subjectId: 'cs_pds',
    subjectName: 'Programming and Data Structures',
    topicId: 'cs_pds_non_1',
    topicName: 'Trees and Binary Trees',
    section: 'CORE',
    questionType: 'MSQ',
    difficulty: 'Medium',
    marks: 2,
    negativeMarks: 0,
    questionText: 'Which pairs of traversals uniquely determine a general binary tree with distinct node keys? (Select ALL that apply)',
    options: [
      'Inorder and Preorder',
      'Inorder and Postorder',
      'Preorder and Postorder',
      'Inorder and Level-order',
    ],
    correctAnswer: '0,1,3',
    solution: 'Inorder is required alongside Preorder, Postorder, or Level-order to uniquely partition left and right subtrees. Preorder + Postorder uniquely defines a binary tree only if it is full.',
    isVerifiedOfficial: false,
    source: PRACTICE_SOURCE,
  },

  // Algorithms
  {
    id: 'q_cs_algo_1',
    paperCode: 'CS',
    subjectId: 'cs_algo',
    subjectName: 'Algorithms',
    topicId: 'cs_algo_ct_1',
    topicName: 'Asymptotic Time and Space Complexity',
    section: 'CORE',
    questionType: 'MCQ',
    difficulty: 'GATE Level',
    marks: 2,
    negativeMarks: 0.67,
    questionText: 'Consider the recurrence T(n) = 4T(n/2) + n² log n. Which of the following tightly describes T(n)?',
    options: ['Θ(n²)', 'Θ(n² log n)', 'Θ(n² log² n)', 'Θ(n³)'],
    correctAnswer: '2',
    solution: 'Here a = 4, b = 2 ⇒ n^(log₂4) = n². Since f(n) = n² log¹n, extended Master Theorem Case 2 applies (k = 1), giving T(n) = Θ(n² log² n).',
    isVerifiedOfficial: false,
    source: PRACTICE_SOURCE,
  },
  {
    id: 'q_cs_algo_2',
    paperCode: 'CS',
    subjectId: 'cs_algo',
    subjectName: 'Algorithms',
    topicId: 'cs_algo_ga_3',
    topicName: 'Shortest Paths',
    section: 'CORE',
    questionType: 'MCQ',
    difficulty: 'Medium',
    marks: 1,
    negativeMarks: 0.33,
    questionText: 'What is the time complexity of Bellman-Ford algorithm on a graph with V vertices and E edges represented as an edge list?',
    options: ['O(V + E)', 'O(E log V)', 'O(V · E)', 'O(V³)'],
    correctAnswer: '2',
    solution: 'Bellman-Ford relaxes all E edges (V − 1) times, resulting in O(V · E) worst-case time complexity.',
    isVerifiedOfficial: false,
    source: PRACTICE_SOURCE,
  },

  // TOC
  {
    id: 'q_cs_toc_1',
    paperCode: 'CS',
    subjectId: 'cs_toc',
    subjectName: 'Theory of Computation',
    topicId: 'cs_toc_tm_2',
    topicName: 'Decidability and Undecidability',
    section: 'CORE',
    questionType: 'MSQ',
    difficulty: 'Hard',
    marks: 2,
    negativeMarks: 0,
    questionText: 'Which of the following decision problems are DECIDABLE? (Select ALL that apply)',
    options: [
      'Emptiness problem for a given DFA',
      'Equivalence problem for two given DFAs',
      'Equivalence problem for two given CFGs',
      'Emptiness problem for a given CFG',
    ],
    correctAnswer: '0,1,3',
    solution: 'DFA emptiness, DFA equivalence, and CFG emptiness are all decidable. Checking equivalence of two arbitrary CFGs is undecidable.',
    isVerifiedOfficial: false,
    source: PRACTICE_SOURCE,
  },
  {
    id: 'q_cs_toc_2',
    paperCode: 'CS',
    subjectId: 'cs_toc',
    subjectName: 'Theory of Computation',
    topicId: 'cs_toc_reg_1',
    topicName: 'Regular Expressions and Finite Automata',
    section: 'CORE',
    questionType: 'NAT',
    difficulty: 'Medium',
    marks: 1,
    negativeMarks: 0,
    questionText: 'What is the minimum number of states in a DFA accepting all binary strings whose decimal value is divisible by 5 (leading zeros allowed)?',
    correctAnswer: '5',
    natTolerance: 0,
    solution: 'The DFA tracks the remainder modulo 5, requiring exactly 5 states: {0, 1, 2, 3, 4} with state 0 as both start and accept state.',
    isVerifiedOfficial: false,
    source: PRACTICE_SOURCE,
  },

  // Compiler Design
  {
    id: 'q_cs_cd_1',
    paperCode: 'CS',
    subjectId: 'cs_cd',
    subjectName: 'Compiler Design',
    topicId: 'cs_cd_fe_2',
    topicName: 'Parsing (LL, LR, SLR, CLR, LALR)',
    section: 'CORE',
    questionType: 'MCQ',
    difficulty: 'Medium',
    marks: 1,
    negativeMarks: 0.33,
    questionText: 'Which of the following correctly orders bottom-up parsers from LEAST powerful to MOST powerful?',
    options: [
      'LR(0) < SLR(1) < LALR(1) < CLR(1)',
      'SLR(1) < LR(0) < CLR(1) < LALR(1)',
      'LR(0) < LALR(1) < SLR(1) < CLR(1)',
      'LALR(1) < SLR(1) < LR(0) < CLR(1)',
    ],
    correctAnswer: '0',
    solution: 'Language class inclusion follows LR(0) ⊂ SLR(1) ⊂ LALR(1) ⊂ CLR(1).',
    isVerifiedOfficial: false,
    source: PRACTICE_SOURCE,
  },

  // OS
  {
    id: 'q_cs_os_1',
    paperCode: 'CS',
    subjectId: 'cs_os',
    subjectName: 'Operating Systems',
    topicId: 'cs_os_mf_1',
    topicName: 'Memory Management and Virtual Memory',
    section: 'CORE',
    questionType: 'NAT',
    difficulty: 'GATE Level',
    marks: 2,
    negativeMarks: 0,
    questionText: 'A paging system uses a TLB with 90% hit ratio, TLB lookup time of 10 ns, and main memory access time of 100 ns. Assuming sequential TLB lookup and a single-level page table, what is the Effective Memory Access Time in nanoseconds?',
    correctAnswer: '120',
    natTolerance: 0,
    solution: 'EMAT = 0.9 × (10 + 100) + 0.1 × (10 + 2 × 100) = 99 + 21 = 120 ns.',
    isVerifiedOfficial: false,
    source: PRACTICE_SOURCE,
  },
  {
    id: 'q_cs_os_2',
    paperCode: 'CS',
    subjectId: 'cs_os',
    subjectName: 'Operating Systems',
    topicId: 'cs_os_ps_1',
    topicName: 'Processes, Threads and System Calls',
    section: 'CORE',
    questionType: 'NAT',
    difficulty: 'Easy',
    marks: 1,
    negativeMarks: 0,
    questionText: 'If a single process executes 4 consecutive fork() system calls with no conditionals, how many total processes (including the original parent) exist afterward?',
    correctAnswer: '16',
    natTolerance: 0,
    solution: 'Each fork() doubles the number of processes: 2⁴ = 16 total processes (15 newly created child processes).',
    isVerifiedOfficial: false,
    source: PRACTICE_SOURCE,
  },
  {
    id: 'q_cs_os_3',
    paperCode: 'CS',
    subjectId: 'cs_os',
    subjectName: 'Operating Systems',
    topicId: 'cs_os_sd_2',
    topicName: 'Deadlocks',
    section: 'CORE',
    questionType: 'NAT',
    difficulty: 'Medium',
    marks: 2,
    negativeMarks: 0,
    questionText: 'A system has 3 processes sharing identical resources. Each process needs at most 4 units to finish. What is the minimum number of resource units required to guarantee a deadlock-free system?',
    correctAnswer: '10',
    natTolerance: 0,
    solution: 'Worst-case deadlock holds when every process has (4 − 1) = 3 units. Adding 1 guarantees completion: 3 × 3 + 1 = 10 units.',
    isVerifiedOfficial: false,
    source: PRACTICE_SOURCE,
  },

  // DBMS
  {
    id: 'q_cs_dbms_1',
    paperCode: 'CS',
    subjectId: 'cs_dbms',
    subjectName: 'Databases',
    topicId: 'cs_dbms_ds_1',
    topicName: 'Normalization and Functional Dependencies',
    section: 'CORE',
    questionType: 'MCQ',
    difficulty: 'GATE Level',
    marks: 2,
    negativeMarks: 0.67,
    questionText: 'Consider R(A, B, C, D) with functional dependencies {AB → C, C → D, D → A}. What is the highest normal form satisfied by R?',
    options: ['1NF only', '2NF only', '3NF (not BCNF)', 'BCNF'],
    correctAnswer: '2',
    solution: 'Candidate keys are {AB}, {BC}, and {BD}. Every attribute A, B, C, D is prime, so R satisfies 3NF. However, C → D violates BCNF because C is not a superkey.',
    isVerifiedOfficial: false,
    source: PRACTICE_SOURCE,
  },
  {
    id: 'q_cs_dbms_2',
    paperCode: 'CS',
    subjectId: 'cs_dbms',
    subjectName: 'Databases',
    topicId: 'cs_dbms_tx_1',
    topicName: 'Transactions and Concurrency Control',
    section: 'CORE',
    questionType: 'MSQ',
    difficulty: 'Hard',
    marks: 2,
    negativeMarks: 0,
    questionText: 'Which of the following statements about database schedules are TRUE? (Select ALL that apply)',
    options: [
      'Every conflict-serializable schedule is view-serializable.',
      'Strict 2PL guarantees both conflict serializability and cascadeless schedules.',
      'Basic 2PL completely prevents deadlocks.',
      'A schedule with no cycle in its precedence graph is conflict-serializable.',
    ],
    correctAnswer: '0,1,3',
    solution: 'Basic 2PL ensures conflict serializability but does NOT prevent deadlocks. All other three statements are foundational theorems of concurrency control.',
    isVerifiedOfficial: false,
    source: PRACTICE_SOURCE,
  },

  // Computer Networks
  {
    id: 'q_cs_cn_1',
    paperCode: 'CS',
    subjectId: 'cs_cn',
    subjectName: 'Computer Networks',
    topicId: 'cs_cn_nl_1',
    topicName: 'IP Addressing (IPv4 and IPv6)',
    section: 'CORE',
    questionType: 'NAT',
    difficulty: 'Medium',
    marks: 1,
    negativeMarks: 0,
    questionText: 'How many usable host IPv4 addresses are available inside a /26 subnet?',
    correctAnswer: '62',
    natTolerance: 0,
    solution: 'Host bits = 32 − 26 = 6. Total addresses = 2⁶ = 64. Subtract network and broadcast addresses: 64 − 2 = 62 usable hosts.',
    isVerifiedOfficial: false,
    source: PRACTICE_SOURCE,
  },
  {
    id: 'q_cs_cn_2',
    paperCode: 'CS',
    subjectId: 'cs_cn',
    subjectName: 'Computer Networks',
    topicId: 'cs_cn_dl_2',
    topicName: 'Data Link Layer, MAC and Switching',
    section: 'CORE',
    questionType: 'NAT',
    difficulty: 'GATE Level',
    marks: 2,
    negativeMarks: 0,
    questionText: 'A Go-Back-N protocol uses 4-bit sequence numbers. What is the maximum sender window size?',
    correctAnswer: '15',
    natTolerance: 0,
    solution: 'For k-bit sequence numbers in Go-Back-N, max sender window size = 2^k − 1 = 2⁴ − 1 = 15.',
    isVerifiedOfficial: false,
    source: PRACTICE_SOURCE,
  },

  // General Aptitude
  {
    id: 'q_cs_ga_1',
    paperCode: 'CS',
    subjectId: 'cs_ga',
    subjectName: 'General Aptitude',
    topicId: 'cs_ga_q_1',
    topicName: 'Numerical Computation & Estimation',
    section: 'GA',
    questionType: 'MCQ',
    difficulty: 'Easy',
    marks: 1,
    negativeMarks: 0.33,
    questionText: 'If the price of a study kit is increased by 25% and then reduced by 20%, the net percentage change in price is:',
    options: ['0% (no change)', '+5%', '−5%', '+2.5%'],
    correctAnswer: '0',
    solution: 'Net factor = 1.25 × 0.80 = 1.00, meaning 0% net change.',
    isVerifiedOfficial: false,
    source: PRACTICE_SOURCE,
  },
  {
    id: 'q_cs_ga_2',
    paperCode: 'CS',
    subjectId: 'cs_ga',
    subjectName: 'General Aptitude',
    topicId: 'cs_ga_a_1',
    topicName: 'Logical & Analytical Reasoning',
    section: 'GA',
    questionType: 'MCQ',
    difficulty: 'Easy',
    marks: 2,
    negativeMarks: 0.67,
    questionText: 'In a class of 50 students, 30 study Algorithms, 25 study DBMS, and 10 study both. How many students study neither subject?',
    options: ['5', '10', '15', '20'],
    correctAnswer: '0',
    solution: 'By inclusion-exclusion: |A ∪ D| = 30 + 25 − 10 = 45. Neither = 50 − 45 = 5.',
    isVerifiedOfficial: false,
    source: PRACTICE_SOURCE,
  },
];

function buildGenericAptitudeQuestions(paperCode: string, gaSubjectId: string): QuestionItem[] {
  return [
    {
      id: `q_${paperCode.toLowerCase()}_ga_1`,
      paperCode,
      subjectId: gaSubjectId,
      subjectName: 'General Aptitude',
      topicId: `${gaSubjectId}_q_1`,
      topicName: 'Numerical Computation & Estimation',
      section: 'GA',
      questionType: 'MCQ',
      difficulty: 'Easy',
      marks: 1,
      negativeMarks: 0.33,
      questionText: 'A number increased by 20% equals 180. What is the original number?',
      options: ['140', '144', '150', '160'],
      correctAnswer: '2',
      solution: '1.2x = 180 ⇒ x = 180 / 1.2 = 150.',
      isVerifiedOfficial: false,
      source: PRACTICE_SOURCE,
    },
    {
      id: `q_${paperCode.toLowerCase()}_ga_2`,
      paperCode,
      subjectId: gaSubjectId,
      subjectName: 'General Aptitude',
      topicId: `${gaSubjectId}_a_1`,
      topicName: 'Logical & Analytical Reasoning',
      section: 'GA',
      questionType: 'NAT',
      difficulty: 'Easy',
      marks: 2,
      negativeMarks: 0,
      questionText: 'How many distinct 4-letter arrangements can be formed from the letters of the word GATE without repetition?',
      correctAnswer: '24',
      natTolerance: 0,
      solution: 'All 4 letters are distinct, so the number of permutations is 4! = 24.',
      isVerifiedOfficial: false,
      source: PRACTICE_SOURCE,
    },
    {
      id: `q_${paperCode.toLowerCase()}_ga_3`,
      paperCode,
      subjectId: gaSubjectId,
      subjectName: 'General Aptitude',
      topicId: `${gaSubjectId}_v_1`,
      topicName: 'English Grammar & Tenses',
      section: 'GA',
      questionType: 'MCQ',
      difficulty: 'Easy',
      marks: 1,
      negativeMarks: 0.33,
      questionText: 'Choose the grammatically correct sentence: "Neither the professor nor the students ___ present at the seminar."',
      options: ['was', 'were', 'is', 'has been'],
      correctAnswer: '1',
      solution: 'With "neither...nor", the verb agrees with the nearest subject ("the students", plural), so "were" is correct.',
      isVerifiedOfficial: false,
      source: PRACTICE_SOURCE,
    },
    {
      id: `q_${paperCode.toLowerCase()}_ga_4`,
      paperCode,
      subjectId: gaSubjectId,
      subjectName: 'General Aptitude',
      topicId: `${gaSubjectId}_q_2`,
      topicName: 'Data Interpretation & Graphs',
      section: 'GA',
      questionType: 'NAT',
      difficulty: 'Medium',
      marks: 2,
      negativeMarks: 0,
      questionText: 'If log₁₀(2) ≈ 0.301, what is the value of log₁₀(80)? (Round to 2 decimal places)',
      correctAnswer: '1.90',
      natTolerance: 0.02,
      solution: 'log₁₀(80) = log₁₀(8 × 10) = 3·log₁₀(2) + 1 = 3(0.301) + 1 = 1.903 ≈ 1.90.',
      isVerifiedOfficial: false,
      source: PRACTICE_SOURCE,
    },
  ];
}

function buildPaperPracticeQuestions(paperCode: string, subjects: SubjectItem[]): QuestionItem[] {
  const gaSubject = subjects.find((s) => s.shortName.includes('Aptitude')) ?? subjects[subjects.length - 1];
  const base: QuestionItem[] =
    paperCode === 'CS'
      ? [...CURATED_CS_QUESTIONS]
      : [...buildGenericAptitudeQuestions(paperCode, gaSubject.id)];

  // Add mathematically verified quantitative / math / reasoning drills for non-CS papers
  if (paperCode !== 'CS') {
    subjects.forEach((subj, sIdx) => {
      if (subj.id === gaSubject.id) return;
      const firstTopic = subj.chapters[0]?.topics[0];
      if (!firstTopic) return;
      base.push({
        id: `q_${paperCode.toLowerCase()}_${sIdx}_1`,
        paperCode,
        subjectId: subj.id,
        subjectName: subj.name,
        topicId: firstTopic.id,
        topicName: firstTopic.name,
        section: 'CORE',
        questionType: 'NAT',
        difficulty: 'Medium',
        marks: 2,
        negativeMarks: 0,
        questionText: `[${subj.shortName} Concept Check] For a linear time-invariant / quadratic relation f(x) = x² − 6x + 11 used in ${firstTopic.name} optimization, what is the minimum value of f(x)?`,
        correctAnswer: '2',
        natTolerance: 0,
        solution: 'f′(x) = 2x − 6 = 0 ⇒ x = 3. f″(3) = 2 > 0 (minimum). f(3) = 9 − 18 + 11 = 2.',
        isVerifiedOfficial: false,
        source: PRACTICE_SOURCE,
      });
      base.push({
        id: `q_${paperCode.toLowerCase()}_${sIdx}_2`,
        paperCode,
        subjectId: subj.id,
        subjectName: subj.name,
        topicId: firstTopic.id,
        topicName: firstTopic.name,
        section: 'CORE',
        questionType: 'MCQ',
        difficulty: 'Easy',
        marks: 1,
        negativeMarks: 0.33,
        questionText: `[${subj.shortName}] Which of the following statements about dimensional and boundary checks in ${firstTopic.name} is universally valid?`,
        options: [
          'Every physically meaningful equation must be dimensionally homogeneous.',
          'Steady-state limits always vanish identically at t = 0.',
          'Negative eigenvalues indicate an unstable linear mode.',
          'Boundary conditions can be omitted for second-order ODEs.',
        ],
        correctAnswer: '0',
        solution: 'Dimensional homogeneity (Buckingham π principle) holds universally across every engineering and scientific model.',
        isVerifiedOfficial: false,
        source: PRACTICE_SOURCE,
      });
    });
  }

  return base;
}

export function getQuestionsForPaper(paperCode: string, customQuestions: QuestionItem[] = []): QuestionItem[] {
  const subjects = getSyllabusForPaper(paperCode);
  const builtIn = buildPaperPracticeQuestions(paperCode, subjects);
  const extra = customQuestions.filter((q) => q.paperCode === paperCode);
  return [...extra, ...builtIn];
}

export function getQuestionsForTopic(
  paperCode: string,
  subjectId: string,
  topicId: string,
  customQuestions: QuestionItem[] = [],
  difficulty?: string
): QuestionItem[] {
  const all = getQuestionsForPaper(paperCode, customQuestions);
  let exact = all.filter((q) => q.topicId === topicId);
  if (exact.length < 3) {
    const sameSubject = all.filter((q) => q.subjectId === subjectId && q.topicId !== topicId);
    exact = [...exact, ...sameSubject.slice(0, Math.max(0, 4 - exact.length))];
  }
  if (exact.length < 3) {
    const others = all.filter((q) => q.subjectId !== subjectId);
    exact = [...exact, ...others.slice(0, Math.max(0, 4 - exact.length))];
  }
  if (difficulty && difficulty !== 'All' && difficulty !== 'Mixed') {
    const filtered = exact.filter((q) => q.difficulty === difficulty);
    if (filtered.length > 0) return filtered;
  }
  return exact;
}

export function getQuestionsForSubject(
  paperCode: string,
  subjectId: string,
  count: number,
  customQuestions: QuestionItem[] = [],
  difficulty?: string
): QuestionItem[] {
  const all = getQuestionsForPaper(paperCode, customQuestions);
  let pool = all.filter((q) => q.subjectId === subjectId);
  if (difficulty && difficulty !== 'All' && difficulty !== 'Mixed') {
    const dFiltered = pool.filter((q) => q.difficulty === difficulty);
    if (dFiltered.length > 0) pool = dFiltered;
  }
  if (pool.length < count) {
    const extra = all.filter((q) => q.subjectId !== subjectId);
    pool = [...pool, ...extra];
  }
  return pool.slice(0, Math.min(count, pool.length));
}

/**
 * Builds a complete official-pattern 65-question / 100-mark / 180-minute GATE simulation paper
 * using available curated + admin-verified questions (10 GA = 15 marks, 55 Core = 85 marks).
 * Clearly labels every item with its source/authenticity status.
 */
export function buildFullLengthMock(paperCode: string, customQuestions: QuestionItem[] = []): QuestionItem[] {
  const all = getQuestionsForPaper(paperCode, customQuestions);
  const gaPool = all.filter((q) => q.section === 'GA');
  const corePool = all.filter((q) => q.section === 'CORE');

  const result: QuestionItem[] = [];

  // 10 General Aptitude questions: 5 × 1-mark + 5 × 2-mark = 15 marks
  for (let i = 0; i < 10; i++) {
    const base = gaPool[i % Math.max(1, gaPool.length)] ?? all[0];
    const marks = i < 5 ? 1 : 2;
    result.push({
      ...base,
      id: `mock_${paperCode}_ga_${i + 1}`,
      section: 'GA',
      marks,
      negativeMarks: base.questionType === 'MCQ' ? (marks === 1 ? 0.33 : 0.67) : 0,
      questionNumber: i + 1,
    });
  }

  // 55 Core questions: 25 × 1-mark + 30 × 2-mark = 85 marks
  for (let i = 0; i < 55; i++) {
    const base = corePool[i % Math.max(1, corePool.length)] ?? all[0];
    const marks = i < 25 ? 1 : 2;
    result.push({
      ...base,
      id: `mock_${paperCode}_core_${i + 1}`,
      section: 'CORE',
      marks,
      negativeMarks: base.questionType === 'MCQ' ? (marks === 1 ? 0.33 : 0.67) : 0,
      questionNumber: i + 11,
    });
  }

  return result;
}

/**
 * Generates PYQ-filterable practice items mapped inside the dynamic rolling 15-year window
 * while strictly keeping `isVerifiedOfficial: false` unless uploaded & verified by an admin.
 */
export function getRollingPyqCatalog(paperCode: string, customPyqs: QuestionItem[] = []): QuestionItem[] {
  const { years } = getRollingPyqYears();
  const baseQuestions = getQuestionsForPaper(paperCode, []).map((q, idx) => ({
    ...q,
    id: `prac_yr_${q.id}`,
    examYear: years[idx % years.length],
    questionNumber: (idx % 65) + 1,
    isVerifiedOfficial: false,
    source: 'Curated Topic-Matched Practice (Upload Official Papers via Admin Console)',
  }));
  const official = customPyqs.filter(
    (q) => q.paperCode === paperCode && (!q.examYear || years.includes(q.examYear))
  );
  return [...official, ...baseQuestions];
}
