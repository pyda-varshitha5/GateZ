import type { TopicItem, TopicStudyContent } from '../types';

const CURATED_CONTENT: Record<string, TopicStudyContent> = {
  cs_em_dm_1: {
    topicId: 'cs_em_dm_1',
    introduction:
      'Propositional and First Order Logic (FOL) provide the mathematical language for formal reasoning, program verification, database query semantics, and computability in Computer Science. GATE consistently asks 1–2 high-scoring questions on tautology testing, quantifier negation, and valid logical inference.',
    introductionPoints: {
      whatIsIt:
        'A formal symbolic system that assigns truth values (True/False) to declarative statements and establishes sound rules for combining and quantifying them.',
      whyImportant:
        'It trains you to translate natural-language specifications into unambiguous logical expressions without guesswork.',
      whereUsed:
        'Compiler type checking, SQL/relational calculus, hardware circuit minimization, AI theorem proving, and formal software verification.',
      gateRelevance:
        'Appears almost every year in GATE CS (1–3 marks) as MCQ, MSQ, or equivalence-checking items with very high accuracy once mastered.',
    },
    fundamentals: {
      summary:
        'Start by thinking of every statement as a binary switch (True = 1, False = 0). Connectives combine switches into compound statements, while quantifiers apply statements across an entire set (domain) of objects.',
      definitions: [
        { term: 'Proposition', meaning: 'A declarative sentence that is unambiguously either True (T) or False (F), never both or ambiguous.' },
        { term: 'Tautology', meaning: 'A compound formula that evaluates to True under EVERY possible truth assignment.' },
        { term: 'Contradiction', meaning: 'A compound formula that evaluates to False under EVERY truth assignment.' },
        { term: 'Satisfiable', meaning: 'True under at least ONE truth assignment (tautologies are satisfiable; contradictions are not).' },
        { term: 'Predicate P(x)', meaning: 'A statement containing variable x that becomes a proposition once x is bound to a domain value or quantifier.' },
        { term: 'Universe of Discourse', meaning: 'The non-empty set of elements over which quantified variables range (e.g., all integers, all students).' },
      ],
      stepByStep: [
        'Identify atomic propositions and assign clear symbols (p, q, r).',
        'Translate English triggers carefully: "if p then q" → (p → q); "p only if q" → (p → q); "p if and only if q" → (p ↔ q).',
        'Rewrite implications using ¬p ∨ q whenever simplifying or checking equivalence.',
        'For First Order Logic, determine the domain first, then map "every/all" to ∀ (paired with →) and "some/there exists" to ∃ (paired with ∧).',
        'Check quantifier scope and test with a tiny 2-element domain {a, b} to verify equivalence or construct a counterexample.',
      ],
    },
    detailedNotes: [
      'Implication p → q is logically equivalent to ¬p ∨ q and its contrapositive ¬q → ¬p. It is false ONLY when p is true and q is false.',
      'A set of connectives is functionally complete if it can express every possible Boolean function. {NAND}, {NOR}, {¬, ∧}, {¬, ∨}, and {¬, →} are all functionally complete.',
      'Quantifier distribution rules are asymmetric: ∀ distributes over ∧, and ∃ distributes over ∨. The reverse directions are one-way implications only.',
      'Order of mixed quantifiers matters strictly: ∃y ∀x P(x,y) implies ∀x ∃y P(x,y), NOT vice versa.',
    ],
    detailedSections: [
      {
        heading: 'Propositional Equivalence & Normal Forms',
        content: 'Two formulas A and B are logically equivalent (A ≡ B) if A ↔ B is a tautology. Any formula can be converted into Disjunctive Normal Form (DNF, OR of ANDs) or Conjunctive Normal Form (CNF, AND of ORs).',
        bullets: [
          'Distributive Laws: p ∧ (q ∨ r) ≡ (p ∧ q) ∨ (p ∧ r) and p ∨ (q ∧ r) ≡ (p ∨ q) ∧ (p ∨ r).',
          'De Morgan Laws: ¬(p ∧ q) ≡ ¬p ∨ ¬q and ¬(p ∨ q) ≡ ¬p ∧ ¬q.',
          'Absorption Laws: p ∨ (p ∧ q) ≡ p and p ∧ (p ∨ q) ≡ p.',
          'SAT check on DNF takes linear time, whereas tautology check on CNF takes linear time.',
        ],
      },
      {
        heading: 'Rules of Inference & Valid Arguments',
        content: 'An argument (P₁ ∧ P₂ ∧ … ∧ Pₖ) ⊨ C is valid iff there is no truth assignment where all premises Pᵢ are True and conclusion C is False.',
        bullets: [
          'Modus Ponens: (p → q, p) ⊨ q.',
          'Modus Tollens: (p → q, ¬q) ⊨ ¬p.',
          'Hypothetical Syllogism: (p → q, q → r) ⊨ (p → r).',
          'Resolution: (p ∨ q, ¬p ∨ r) ⊨ (q ∨ r) — core rule for automated theorem proving.',
        ],
      },
      {
        heading: 'First Order Logic (FOL) & Quantifier Negation',
        content: 'When negating a chain of quantifiers, push the negation symbol inward: flip every ∀ to ∃ and every ∃ to ∀, then negate the inner predicate.',
        bullets: [
          '¬∀x P(x) ≡ ∃x ¬P(x).',
          '¬∃x P(x) ≡ ∀x ¬P(x).',
          '∀x (P(x) → Q(x)) translates "All Ps are Qs".',
          '∃x (P(x) ∧ Q(x)) translates "Some Ps are Qs".',
        ],
      },
    ],
    flowSteps: [
      'Natural Language Statement',
      'Identify Atoms & Domain',
      'Symbolize Connectives & Quantifiers',
      'Eliminate → and ↔',
      'Verify via Truth Table / 2-Element Domain',
    ],
    comparisonTable: {
      title: 'Implication Variations vs Truth Equivalence',
      headers: ['Form', 'Expression', 'Equivalent to p → q?', 'Common Name'],
      rows: [
        ['Original', 'p → q', 'Yes', 'Implication'],
        ['Contrapositive', '¬q → ¬p', 'Yes (Always)', 'Contrapositive'],
        ['Converse', 'q → p', 'No', 'Converse'],
        ['Inverse', '¬p → ¬q', 'Equivalent to Converse', 'Inverse'],
      ],
    },
    importantConcepts: [
      'Contrapositive vs Converse vs Inverse of an implication',
      'Functional completeness of {NAND}, {NOR}, and {¬, →}',
      'Negation of nested quantifiers: ¬∀x∃y P(x,y) ≡ ∃x∀y ¬P(x,y)',
      'Order of quantifiers: ∀x∃y P(x,y) is weaker than ∃y∀x P(x,y)',
    ],
    formulas: [
      {
        label: 'Implication Equivalence',
        expression: 'p → q ≡ ¬p ∨ q ≡ ¬q → ¬p',
        variables: 'p = antecedent (hypothesis), q = consequent (conclusion)',
        whenToUse: 'Use whenever simplifying implications, negating p → q, or checking CNF equivalence.',
        shortcut: 'Negation of (p → q) is simply (p ∧ ¬q) — never an implication!',
      },
      {
        label: 'Biconditional',
        expression: 'p ↔ q ≡ (p → q) ∧ (q → p) ≡ (p ∧ q) ∨ (¬p ∧ ¬q)',
        variables: 'p, q = Boolean propositions',
        whenToUse: 'True whenever p and q share the exact same truth value (XNOR).',
        shortcut: 'p ↔ q is identical to ¬(p ⊕ q).',
      },
      {
        label: 'De Morgan (Quantifiers)',
        expression: '¬(∀x P(x)) ≡ ∃x ¬P(x) ,  ¬(∃x P(x)) ≡ ∀x ¬P(x)',
        variables: 'x = variable in non-empty domain D, P(x) = predicate',
        whenToUse: 'Use to push negation inside quantified sentences in FOL.',
        shortcut: 'Read left to right: swap quantifier symbol and negate body.',
      },
      {
        label: 'Boolean Function Count',
        expression: 'Total = 2^(2ⁿ),  Satisfiable = 2^(2ⁿ) − 1',
        variables: 'n = number of distinct Boolean variables',
        whenToUse: 'Counting questions on truth tables, tautologies, and satisfiability.',
        shortcut: 'Only 1 function is a contradiction; only 1 is a tautology.',
      },
    ],
    examples: [
      {
        level: 'Basic',
        problem: 'Negate the statement: "Every student in the class has solved at least one GATE problem."',
        solution:
          'Step 1: Symbolize as ∀x ∈ Students, ∃y ∈ Problems, Solved(x, y).\nStep 2: Apply De Morgan quantifier negation: ¬∀x ∃y Solved(x, y) ≡ ∃x ∀y ¬Solved(x, y).\nStep 3: Translate back: "There exists at least one student who has not solved any GATE problem."',
        method: 'Direct quantifier negation rule.',
      },
      {
        level: 'Intermediate',
        problem: 'Check whether ((p → q) ∧ (q → r)) → (p → r) is a tautology without building a full 8-row truth table.',
        solution:
          'Step 1: Try to falsify the main implication (make antecedent True and consequent False).\nStep 2: For (p → r) to be False, we MUST have p = T and r = F.\nStep 3: Substitute into antecedent: (T → q) ∧ (q → F) ≡ q ∧ ¬q = F.\nStep 4: Contradiction! Since falsification is impossible, the formula is a TAUTOLOGY.',
        method: 'Proof by contradiction (fast falsification).',
      },
    ],
    solvedNumericals: [
      {
        level: 'GATE Level',
        problem: 'How many distinct Boolean functions of n variables exist, and how many are strictly satisfiable?',
        solution:
          '1) A truth table on n variables has 2ⁿ rows.\n2) Each row independently takes output 0 or 1 ⇒ total distinct functions = 2^(2ⁿ).\n3) Exactly 1 function outputs 0 on all rows (contradiction).\n4) Therefore, satisfiable functions = 2^(2ⁿ) − 1. For n = 3: 2⁸ − 1 = 255.',
        method: 'Combinatorial truth-table counting.',
      },
    ],
    gateFocus: {
      frequentlyTested: [
        'Translating English sentences ("only if", "unless", "necessary/sufficient") into FOL',
        'Checking validity of arguments using falsification',
        'Quantifier distribution equivalences in MSQ format',
        'Functional completeness of operator sets',
      ],
      questionPatterns: [
        'Given 4 English statements, pick which matches a given FOL formula.',
        'MSQ: Select all pairs of FOL formulas that are logically equivalent over every non-empty domain.',
        'NAT: Count satisfying assignments of a compound Boolean formula.',
      ],
      commonTraps: [
        '"p unless q" translates to ¬q → p (equivalent to p ∨ q), NOT p → ¬q.',
        '"p is necessary for q" means q → p (direction is reversed!).',
      ],
      commonMistakes: [
        'Confusing converse (q → p) with contrapositive (¬q → ¬p).',
        'Incorrectly distributing ∃ over ∧: ∃x(P(x) ∧ Q(x)) does NOT follow from ∃x P(x) ∧ ∃x Q(x).',
        'Pairing ∀x with ∧ instead of → when restricting a domain.',
      ],
      rememberPoints: [
        '∀ pairs naturally with → (All A are B: ∀x (A(x) → B(x))).',
        '∃ pairs naturally with ∧ (Some A are B: ∃x (A(x) ∧ B(x))).',
        'A 2-element domain catches over 95% of false FOL equivalences in seconds.',
      ],
    },
    quickRevision: {
      definitions: [
        'Tautology = always True; Contradiction = always False; Contingency = sometimes True, sometimes False.',
        'Satisfiable = not a contradiction.',
      ],
      formulas: [
        'p → q ≡ ¬p ∨ q ≡ ¬q → ¬p',
        '¬(p → q) ≡ p ∧ ¬q',
        '¬∀x P(x) ≡ ∃x ¬P(x)',
        'Total Boolean functions of n variables = 2^(2ⁿ)',
      ],
      keyConcepts: [
        'Universal sets: {NAND}, {NOR}, {¬, →}',
        'Fast tautology check: assume conclusion is False and hunt for contradiction.',
      ],
      summary: 'Master implication elimination, quantifier pairing (∀ with →, ∃ with ∧), and falsification to solve every GATE logic question in under 60 seconds.',
    },
    gateKeyPoints: [
      'Always test quantifier equivalence with a tiny 2-element domain {a, b} to spot counterexamples fast.',
      'In GATE MSQ questions on FOL, verify whether the domain is assumed non-empty.',
    ],
    commonMistakes: [
      'Confusing converse (q → p) with contrapositive (¬q → ¬p).',
      'Incorrectly distributing ∃ over ∧: ∃x(P(x) ∧ Q(x)) does NOT follow from ∃x P(x) ∧ ∃x Q(x).',
    ],
  },

  cs_algo_ct_1: {
    topicId: 'cs_algo_ct_1',
    introduction:
      'Asymptotic analysis lets us compare algorithms independent of hardware by characterizing growth rates as input size n → ∞. It underpins every Algorithms and Data Structures question in GATE.',
    introductionPoints: {
      whatIsIt:
        'A mathematical framework using Big-O, Omega (Ω), Theta (Θ), little-o, and little-ω notations to bound time and space complexity.',
      whyImportant:
        'Machine speeds change, but algorithmic growth order determines whether a program finishes in milliseconds or centuries on large inputs.',
      whereUsed:
        'Sorting, graph shortest paths, dynamic programming, recurrence solving, and complexity class proofs.',
      gateRelevance:
        'Directly tested in 2–4 marks per year via ranking functions, Master Theorem recurrences, and loop time complexity analysis.',
    },
    fundamentals: {
      summary:
        'Drop constant multipliers and lower-order terms when n becomes very large. Focus solely on the dominant term that governs growth.',
      definitions: [
        { term: 'Big-O O(g(n))', meaning: 'Asymptotic upper bound: 0 ≤ f(n) ≤ c·g(n) for all n ≥ n₀.' },
        { term: 'Omega Ω(g(n))', meaning: 'Asymptotic lower bound: 0 ≤ c·g(n) ≤ f(n) for all n ≥ n₀.' },
        { term: 'Theta Θ(g(n))', meaning: 'Tight bound: f(n) is both O(g(n)) and Ω(g(n)).' },
        { term: 'Little-o o(g(n))', meaning: 'Strictly smaller bound: lim(n→∞) f(n)/g(n) = 0.' },
        { term: 'Recurrence Relation', meaning: 'An equation defining T(n) recursively in terms of smaller subproblems.' },
      ],
      stepByStep: [
        'Count basic operations per loop level or extract branching factor a, shrink factor b, and combine work f(n).',
        'Simplify nested summations (arithmetic, geometric, harmonic Hₙ ≈ ln n).',
        'For divide-and-conquer T(n) = aT(n/b) + f(n), compute critical exponent c = log_b(a).',
        'Compare f(n) polynomially against n^c to pick the matching Master Theorem case.',
        'If Master Theorem hits a gap or subproblems are uneven, apply recursion tree or substitution.',
      ],
    },
    detailedNotes: [
      'Big-O gives an asymptotic upper bound: f(n) = O(g(n)) iff ∃ c > 0, n₀ such that 0 ≤ f(n) ≤ c·g(n) for all n ≥ n₀.',
      'Omega (Ω) gives an asymptotic lower bound, and Theta (Θ) gives a tight bound when both O and Ω hold.',
      'Master Theorem solves T(n) = aT(n/b) + f(n) for a ≥ 1, b > 1 by comparing f(n) with n^(log_b a).',
    ],
    detailedSections: [
      {
        heading: 'Standard Growth Hierarchy',
        content: 'From slowest to fastest growth as n → ∞:',
        bullets: [
          '1 < log log n < log n < √n < n < n log n < n² < n³ < 2ⁿ < 3ⁿ < n! < nⁿ.',
          'Remember: log(n!) = Θ(n log n) by Stirling’s approximation.',
          'Any polynomial n^k is strictly dominated by any exponential cⁿ (c > 1).',
        ],
      },
      {
        heading: 'Extended Master Theorem (All 3 Cases)',
        content: 'For T(n) = aT(n/b) + f(n), let d = n^(log_b a):',
        bullets: [
          'Case 1 (Leaves dominate): f(n) = O(d / n^ε) for ε > 0 ⇒ T(n) = Θ(d).',
          'Case 2 (All levels equal): f(n) = Θ(d · log^k n) for k ≥ 0 ⇒ T(n) = Θ(d · log^(k+1) n).',
          'Case 3 (Root dominates): f(n) = Ω(d · n^ε) with regularity af(n/b) ≤ c·f(n) ⇒ T(n) = Θ(f(n)).',
        ],
      },
    ],
    flowSteps: [
      'Identify T(n) or Loop Structure',
      'Compute n^(log_b a)',
      'Compare f(n) Against n^(log_b a)',
      'Apply Master Case 1 / 2 / 3',
      'Fallback: Recursion Tree / Substitution',
    ],
    comparisonTable: {
      title: 'Asymptotic Notations Comparison',
      headers: ['Notation', 'Math Intuition', 'Bound Type', 'Ratio limit f/g'],
      rows: [
        ['O(g)', 'f ≤ c·g', 'Upper (≤)', 'Finite constant or 0'],
        ['Ω(g)', 'f ≥ c·g', 'Lower (≥)', 'Positive constant or ∞'],
        ['Θ(g)', 'c₁·g ≤ f ≤ c₂·g', 'Tight (=)', 'Finite positive constant'],
        ['o(g)', 'f < c·g ∀c>0', 'Strict Upper (<)', '0'],
        ['ω(g)', 'f > c·g ∀c>0', 'Strict Lower (>)', '∞'],
      ],
    },
    importantConcepts: [
      'Standard hierarchy: 1 < log log n < log n < √n < n < n log n < n² < 2ⁿ < n! < nⁿ',
      'Comparing exponents via logarithms: take log of both sides when dealing with towers',
      'Recursion-tree summation for unbalanced recurrences like T(n) = T(n/3) + T(2n/3) + n',
    ],
    formulas: [
      {
        label: 'Master Case 1',
        expression: 'f(n) = O(n^(log_b a − ε)) ⇒ T(n) = Θ(n^(log_b a))',
        variables: 'a ≥ 1 subproblems, b > 1 split factor, ε > 0',
        whenToUse: 'When recursive work at leaves dominates combine cost.',
      },
      {
        label: 'Master Case 2 (Extended)',
        expression: 'f(n) = Θ(n^(log_b a) · log^k n) ⇒ T(n) = Θ(n^(log_b a) · log^(k+1) n)',
        variables: 'k ≥ 0 power of logarithm',
        whenToUse: 'When work per level is equal (e.g., MergeSort k=0 gives n log n).',
        shortcut: 'Just multiply f(n) by one extra log n!',
      },
      {
        label: 'Master Case 3',
        expression: 'f(n) = Ω(n^(log_b a + ε)) & regularity ⇒ T(n) = Θ(f(n))',
        variables: 'af(n/b) ≤ c·f(n) for some c < 1',
        whenToUse: 'When combine work at root dominates total cost.',
      },
      {
        label: 'Stirling Approximation',
        expression: 'log(n!) = Θ(n log n)',
        variables: 'n = factorial argument',
        whenToUse: 'Comparing n! against nⁿ or 2ⁿ in ranking questions.',
      },
    ],
    examples: [
      {
        level: 'Basic',
        problem: 'Compare 2^(n+1) and 2^(2n) against O(2ⁿ).',
        solution:
          '2^(n+1) = 2 · 2ⁿ ≤ c·2ⁿ for c = 2, so 2^(n+1) = O(2ⁿ). However, 2^(2n) = 4ⁿ = (2ⁿ)²; ratio 4ⁿ/2ⁿ = 2ⁿ → ∞, so 2^(2n) ≠ O(2ⁿ).',
        method: 'Ratio / constant factor check.',
      },
      {
        level: 'Intermediate',
        problem: 'Solve T(n) = 4T(n/2) + n² log n.',
        solution:
          'a = 4, b = 2 ⇒ n^(log₂4) = n². f(n) = n²·log¹n matches extended Case 2 with k = 1. Hence T(n) = Θ(n² log² n).',
        method: 'Extended Master Theorem Case 2.',
      },
    ],
    solvedNumericals: [
      {
        level: 'GATE Level',
        problem: 'Evaluate T(n) = T(√n) + 1.',
        solution:
          'Substitute n = 2ᵐ ⇒ √n = 2^(m/2). Let S(m) = T(2ᵐ) ⇒ S(m) = S(m/2) + 1. By Master Theorem (a=1, b=2, f=1): S(m) = Θ(log m). Substituting back m = log₂ n gives T(n) = Θ(log log n).',
        method: 'Change of variables.',
      },
    ],
    gateFocus: {
      frequentlyTested: ['Master Theorem extended Case 2', 'Ranking asymptotic functions', 'Nested loop complexity with variable step sizes'],
      questionPatterns: ['Sort f₁, f₂, f₃, f₄ in increasing growth order.', 'Solve recurrence with √n or n−1 shifts.'],
      commonTraps: ['f(n) = n / log n with a=2, b=2 falls in the Master Theorem gap (NOT polynomial difference!).'],
      commonMistakes: ['Applying Master Theorem to T(n) = T(n−1) + n (subtraction, not division!).', 'Assuming 2^(2n) = O(2ⁿ).'],
      rememberPoints: ['Use variable substitution n = 2ᵐ whenever √n appears.', 'For T(n) = T(n/3) + T(2n/3) + n, total work is Θ(n log n).'],
    },
    quickRevision: {
      definitions: ['O = upper, Ω = lower, Θ = tight, o = strict upper, ω = strict lower.'],
      formulas: ['Case 1: Θ(n^(log_b a))', 'Case 2: Θ(n^(log_b a)·log^(k+1) n)', 'Case 3: Θ(f(n))'],
      keyConcepts: ['1 < log log n < log n < √n < n < n log n < n² < 2ⁿ < n! < nⁿ'],
      summary: 'Always check polynomial separation before picking Master Case 1 or 3; when logs differ only by a power, use extended Case 2.',
    },
    gateKeyPoints: [
      'Remember n^(log_b a) dominates when f(n) is polynomially smaller, NOT merely smaller by a log factor!',
      'Worst-case of QuickSort is Θ(n²) while expected is Θ(n log n); MergeSort is always Θ(n log n).',
    ],
    commonMistakes: [
      'Applying Master Theorem directly when f(n) = n/log n against n^(log₂2) = n (this falls in the gap!).',
      'Forgetting that 2^(n+1) = O(2ⁿ), whereas 2^(2n) ≠ O(2ⁿ).',
    ],
  },

  cs_os_mf_1: {
    topicId: 'cs_os_mf_1',
    introduction:
      'Memory Management and Virtual Memory are among the highest-weightage topics in GATE Operating Systems, routinely testing paging tables, TLB access time, and page-replacement algorithms.',
    introductionPoints: {
      whatIsIt:
        'Operating system mechanisms that map logical process addresses to physical RAM frames and swap inactive pages to disk seamlessly.',
      whyImportant:
        'Allows programs larger than physical memory to run efficiently while isolating processes from one another.',
      whereUsed:
        'Every modern OS kernel (Linux, Windows, macOS), MMU hardware, and container virtualization.',
      gateRelevance:
        'Expect 2–4 marks every year in NAT numericals on page table size, multi-level paging, TLB EMAT, and LRU/FIFO page faults.',
    },
    fundamentals: {
      summary:
        'Think of virtual memory as a giant numbered notebook (pages) whose active sheets sit in a smaller binder (physical frames). The Page Table acts as the index pointing each page to its frame.',
      definitions: [
        { term: 'Page & Frame', meaning: 'Fixed-size equal blocks of logical address space (page) and physical RAM (frame).' },
        { term: 'Page Table Entry (PTE)', meaning: 'Stores the frame number plus valid, dirty, protection, and reference bits.' },
        { term: 'TLB (Translation Lookaside Buffer)', meaning: 'Fast associative hardware cache storing recent page-to-frame mappings.' },
        { term: 'Page Fault', meaning: 'Trap triggered when a referenced page is not currently loaded in physical RAM.' },
        { term: 'Belady’s Anomaly', meaning: 'Counterintuitive case (e.g., FIFO) where increasing frames increases page faults.' },
      ],
      stepByStep: [
        'Split the logical address into Page Number (p) and Page Offset (d = log₂(Page Size)).',
        'Check TLB first: if hit, form physical address immediately (t + m).',
        'If TLB miss, traverse k levels of page table in RAM before reading actual word (t + (k+1)m).',
        'If valid bit = 0, invoke OS page fault handler and load page from backing store.',
      ],
    },
    detailedNotes: [
      'Paging eliminates external fragmentation completely; internal fragmentation averages half a page per process.',
      'Multi-level paging keeps each individual page table sized to fit inside one physical frame.',
      'LRU and Optimal are stack algorithms and are mathematically immune to Belady’s Anomaly.',
    ],
    detailedSections: [
      {
        heading: 'Address Bit Decomposition & Multi-Level Paging',
        content: 'Always compute offset bits from page size first, then count remaining bits for page table indexing.',
        bullets: [
          'Page Offset bits = log₂(Page Size in addressable units).',
          'Number of Virtual Pages = 2^(VA bits − Offset bits).',
          'Entries fitting inside 1 frame = Page Size / PTE Size.',
        ],
      },
      {
        heading: 'Page Replacement Algorithms',
        content: 'When all frames are occupied, the OS selects a victim frame to evict:',
        bullets: [
          'FIFO: Evicts oldest loaded page. Simple, but suffers from Belady’s Anomaly.',
          'Optimal (Belady): Evicts page unused longest in the future. Theoretical minimum faults.',
          'LRU: Evicts least recently used page. Good approximation of Optimal; no Belady’s Anomaly.',
        ],
      },
    ],
    flowSteps: [
      'CPU Generates Logical Address (p, d)',
      'Lookup p in TLB',
      'Hit → Access Frame (t + m)',
      'Miss → Walk Page Table (t + (k+1)m)',
      'Valid=0 → Page Fault Service',
    ],
    comparisonTable: {
      title: 'Paging vs Segmentation',
      headers: ['Feature', 'Paging', 'Segmentation'],
      rows: [
        ['Block Size', 'Fixed size (hardware)', 'Variable size (user/logical)'],
        ['External Fragmentation', 'No', 'Yes'],
        ['Internal Fragmentation', 'Yes (avg Page/2)', 'No'],
        ['User Visibility', 'Invisible to programmer', 'Visible logical modules'],
      ],
    },
    importantConcepts: [
      'Multi-level paging reduces contiguous memory needed for the page table itself',
      'Inverted page table has size proportional to physical frames, not virtual pages',
      'Thrashing occurs when working set exceeds allocated frames',
    ],
    formulas: [
      {
        label: 'TLB EMAT (Sequential, 1-Level)',
        expression: 'EMAT = h(t + m) + (1 − h)(t + 2m)',
        variables: 'h = TLB hit ratio, t = TLB lookup time, m = memory access time',
        whenToUse: 'Default when TLB is checked before main memory.',
        shortcut: 'For k-level page table, replace 2m with (k + 1)m!',
      },
      {
        label: 'Effective Access with Page Fault',
        expression: 'EAT = (1 − p)·m + p·T_fault',
        variables: 'p = page fault rate, T_fault = disk swap service time',
        whenToUse: 'Performance questions involving swap/disk overhead.',
      },
      {
        label: 'Page Table Size',
        expression: 'PT Size = (Virtual Address Space / Page Size) × PTE Size',
        variables: 'All units in bytes (use 1 KB = 1024 B)',
        whenToUse: 'Single-level page table memory questions.',
      },
    ],
    examples: [
      {
        level: 'Basic',
        problem: 'VA = 32 bits, Page size = 4 KB, PTE size = 4 B. Find single-level page table size.',
        solution: 'Virtual Pages = 2³² / 2¹² = 2²⁰. PT Size = 2²⁰ × 4 B = 4 MB per process.',
        method: 'Power-of-2 bit arithmetic.',
      },
      {
        level: 'Intermediate',
        problem: 'Using the above system, how many levels of paging fit every table inside one 4 KB frame?',
        solution: 'Entries per frame = 4 KB / 4 B = 1024 = 2¹⁰ (10 bits per level). Remaining page bits = 20 ⇒ 20 / 10 = 2 levels.',
        method: 'Divide page number bits by bits per level (ceiling).',
      },
    ],
    solvedNumericals: [
      {
        level: 'GATE Level',
        problem: 'TLB hit ratio = 90%, TLB access = 10 ns, Main memory access = 100 ns. Compute EMAT.',
        solution: 'EMAT = 0.9 × (10 + 100) + 0.1 × (10 + 2 × 100) = 0.9(110) + 0.1(210) = 99 + 21 = 120 ns.',
        method: 'Weighted expectation across hit and miss paths.',
      },
    ],
    gateFocus: {
      frequentlyTested: ['TLB EMAT (sequential vs parallel)', 'Multi-level page table total size', 'Counting FIFO/LRU/Optimal page faults'],
      questionPatterns: ['Compute minimum number of page table levels.', 'Calculate max allowed page fault rate p for target EAT.'],
      commonTraps: ['Parallel TLB lookup uses h(t + m) + (1 − h)(2m) instead of adding t twice!'],
      commonMistakes: ['Forgetting the extra memory read on a TLB miss.', 'Mixing up decimal KB (1000) with binary KiB (1024).'],
      rememberPoints: ['Always double-check byte-addressable vs word-addressable specifications.'],
    },
    quickRevision: {
      definitions: ['Page = logical block; Frame = physical block; TLB = fast translation cache.'],
      formulas: ['EMAT = h(t + m) + (1 − h)(t + (k+1)m)', 'PT Size = #Pages × PTE Size'],
      keyConcepts: ['Optimal ≥ LRU ≥ FIFO typically; FIFO alone suffers Belady’s Anomaly.'],
      summary: 'Split address bits cleanly from right (offset) to left (page/outer index) and keep units strictly in powers of 2.',
    },
    gateKeyPoints: [
      'Watch carefully whether TLB is probed sequentially or in parallel with memory.',
      'Always convert KB, MB, GB using powers of 2 (1 KB = 1024 B) unless decimal is stated.',
    ],
    commonMistakes: [
      'Forgetting the extra memory read on a TLB miss (it is t + (k+1)m for a k-level page table!).',
      'Mixing up byte-addressable vs word-addressable systems when splitting address bits.',
    ],
  },

  cs_dbms_ds_1: {
    topicId: 'cs_dbms_ds_1',
    introduction:
      'Normalization eliminates insertion, update, and deletion anomalies by decomposing relations using functional dependencies (FDs). Expect 2–3 guaranteed questions every year in GATE CS.',
    introductionPoints: {
      whatIsIt: 'A systematic schema design theory that splits redundant tables into smaller lossless, dependency-preserving relations.',
      whyImportant: 'Prevents contradictory data updates and saves storage without losing join correctness.',
      whereUsed: 'OLTP relational database engines (PostgreSQL, Oracle, MySQL) and data warehouse design.',
      gateRelevance: 'High-accuracy guaranteed section in GATE CS (2–4 marks every year).',
    },
    fundamentals: {
      summary: 'Start from functional dependencies X → Y ("knowing X uniquely determines Y"). Compute closures to find all candidate keys, then test normal forms strictly from 1NF upward to BCNF.',
      definitions: [
        { term: 'Functional Dependency (X → Y)', meaning: 'If two rows share identical X values, they must also share identical Y values.' },
        { term: 'Attribute Closure X⁺', meaning: 'Set of all attributes functionally implied by X under the FD set F.' },
        { term: 'Candidate Key', meaning: 'A minimal superkey — its closure contains ALL attributes of R, and no proper subset does.' },
        { term: 'Prime Attribute', meaning: 'Any attribute that belongs to AT LEAST ONE candidate key.' },
      ],
      stepByStep: [
        'Find essential attributes (attributes that NEVER appear on the RHS of any non-trivial FD).',
        'Include essential attributes in every candidate key and compute closure.',
        'If incomplete, expand with remaining attributes one by one to find ALL candidate keys.',
        'Classify every attribute as Prime or Non-Prime using the union of ALL candidate keys.',
        'Test BCNF first, then 3NF, then 2NF on every non-trivial FD.',
      ],
    },
    detailedNotes: [
      '2NF: no partial dependency of a non-prime attribute on any proper subset of a candidate key.',
      '3NF: for every non-trivial X → Y, X is a superkey OR Y is a prime attribute.',
      'BCNF: for every non-trivial X → Y, X MUST be a superkey.',
      '3NF decomposition is always lossless AND dependency preserving; BCNF is always lossless, not always dependency preserving.',
    ],
    comparisonTable: {
      title: 'Normal Forms Summary',
      headers: ['Normal Form', 'Key Rule (for non-trivial X → Y)', 'Lossless Always?', 'Dep. Preserving Always?'],
      rows: [
        ['2NF', 'No non-prime depends on proper subset of CK', 'Yes', 'Yes'],
        ['3NF', 'X is superkey OR Y is prime', 'Yes', 'Yes'],
        ['BCNF', 'X MUST be a superkey', 'Yes', 'Not Always'],
      ],
    },
    importantConcepts: [
      'Prime vs Non-Prime attributes depend on ALL candidate keys, not just one primary key',
      'Lossless binary join: (R₁ ∩ R₂) → R₁ or (R₁ ∩ R₂) → R₂',
      'Every relation with 2 attributes is always in BCNF',
    ],
    formulas: [
      { label: 'BCNF Condition', expression: '∀ non-trivial X → Y : X is a superkey', whenToUse: 'Strictest FD normal form test.' },
      { label: '3NF Condition', expression: '∀ non-trivial X → Y : X is superkey OR (Y − X) ⊆ Prime', shortcut: 'If ALL attributes are prime, R is automatically in 3NF!' },
      { label: 'Lossless Binary Check', expression: '(R₁ ∩ R₂)⁺ ⊇ R₁  OR  (R₁ ∩ R₂)⁺ ⊇ R₂', whenToUse: 'Checking any 2-table decomposition.' },
    ],
    examples: [
      { level: 'Basic', problem: 'In R(A,B,C,D) with A → B, B → C, C → D, find candidate keys.', solution: 'A never appears on RHS. A⁺ = {A,B,C,D} = R. So {A} is the sole candidate key.' },
      { level: 'Intermediate', problem: 'Test if R₁(A,B,C) and R₂(C,D) is lossless under the FDs above.', solution: 'Intersection R₁ ∩ R₂ = {C}. Compute C⁺ = {C,D} ⊇ R₂ ⇒ LOSSLESS join!' },
    ],
    solvedNumericals: [
      { level: 'GATE Level', problem: 'In R(A,B,C,D) with AB → C, C → D, D → A, list all candidate keys and highest NF.', solution: 'B absent from all RHS ⇒ B is essential. AB⁺ = ABCD, CB⁺ = CBDA, DB⁺ = DBAC. Keys: {AB}, {BC}, {BD}. All attributes are prime ⇒ 3NF holds. C → D violates BCNF since C is not a superkey. Highest NF = 3NF.' },
    ],
    gateFocus: {
      frequentlyTested: ['Counting total candidate keys', 'Identifying highest NF satisfied', 'Checking lossless + dependency preservation'],
      questionPatterns: ['Given FD set, find total number of superkeys.', 'Choose the decomposition that is lossless AND dependency preserving.'],
      commonTraps: ['Stopping after finding one candidate key instead of finding ALL candidate keys!'],
      commonMistakes: ['Checking 2NF/3NF against only the primary key.', 'Treating trivial FDs like AB → A as violations.'],
      rememberPoints: ['Every 2-attribute table is always in BCNF.'],
    },
    quickRevision: {
      definitions: ['CK = minimal superkey; Prime = part of ANY CK.'],
      formulas: ['BCNF: LHS = SK', '3NF: LHS = SK or RHS = Prime', 'Lossless: (R1∩R2) → R1 or R2'],
      keyConcepts: ['3NF guarantees lossless + dependency preserving; BCNF may sacrifice dependency preservation.'],
      summary: 'Always find essential attributes first to discover every candidate key cleanly.',
    },
    gateKeyPoints: ['Find essential attributes first to prune candidate key search fast.', 'No non-prime attributes ⇒ automatically 3NF, still test BCNF!'],
    commonMistakes: ['Checking 2NF/3NF against only ONE chosen candidate key.', 'Forgetting trivial FDs never violate any normal form.'],
  },

  cs_cn_nl_1: {
    topicId: 'cs_cn_nl_1',
    introduction:
      'IPv4 addressing, CIDR subnetting, supernetting, and packet fragmentation are among the most formula-friendly, high-accuracy topics in Computer Networks.',
    introductionPoints: {
      whatIsIt: 'The network-layer addressing and packet-splitting rules that route packets globally across heterogeneous links.',
      whyImportant: 'Determines how routers match longest prefixes and fragment oversized datagrams cleanly.',
      whereUsed: 'Internet routing (BGP, OSPF), cloud VPC subnet design, and enterprise LANs.',
      gateRelevance: 'Almost guaranteed 2–3 marks in GATE CS every year.',
    },
    fundamentals: {
      summary: 'An IPv4 address is 32 bits split into a Network Prefix (/n) and Host ID (32−n). Align every CIDR block so its starting address is divisible by its size.',
      definitions: [
        { term: 'CIDR /n', meaning: 'First n bits fixed as network prefix; remaining (32−n) bits identify hosts.' },
        { term: 'MTU', meaning: 'Maximum Transmission Unit — largest IP packet (header + payload) a link accepts.' },
        { term: 'Longest Prefix Match', meaning: 'Router rule picking the matching subnet mask with the largest prefix length /n.' },
      ],
      stepByStep: [
        'Calculate host bits h = 32 − n and block size = 2^h.',
        'Subtract network ID (first) and directed broadcast (last) for usable hosts.',
        'For fragmentation, subtract header length (20 B min) from MTU and round DOWN to nearest multiple of 8.',
        'Compute Fragment Offset = starting payload byte index ÷ 8.',
      ],
    },
    detailedNotes: [
      'Usable hosts in /n = 2^(32−n) − 2.',
      'All fragments except possibly the last have payload length divisible by 8 bytes.',
      'Minimum IPv4 header = 20 bytes; maximum = 60 bytes (IHL × 4).',
    ],
    formulas: [
      { label: 'Usable Hosts in /n', expression: 'Hosts = 2^(32 − n) − 2', variables: 'n = CIDR prefix length' },
      { label: 'Max Payload per Fragment', expression: '⌊(MTU − Header) / 8⌋ × 8', shortcut: 'For MTU 1500B & 20B header, max data = 1480B.' },
      { label: 'Fragment Offset', expression: 'Offset = Starting Payload Byte / 8' },
    ],
    importantConcepts: [
      'Directed broadcast vs Limited broadcast (255.255.255.255)',
      'Longest Prefix Match (LPM) rule in router tables',
      'IPv4 header length scaling factor (IHL × 4 bytes)',
    ],
    examples: [
      { level: 'Basic', problem: 'Split 200.10.20.0/24 into 4 equal subnets.', solution: 'Need 2 bits ⇒ /26 mask. Subnets start at .0, .64, .128, .192 (62 usable hosts each).' },
    ],
    solvedNumericals: [
      { level: 'GATE Level', problem: 'A 4000B IP packet (20B header) passes a link with MTU = 1500B. Find fragment offsets.', solution: 'Payload = 3980B. Max data/frag = ⌊(1500−20)/8⌋×8 = 1480B. F1: 1480B (offset 0, MF=1), F2: 1480B (offset 185, MF=1), F3: 1020B (offset 370, MF=0).' },
    ],
    gateKeyPoints: ['Subtract IP header BEFORE rounding down to multiple of 8.', 'Check ALL matching prefixes for LPM.'],
    commonMistakes: ['Using 1500 instead of 1480 for fragment payload.', 'Forgetting to divide fragment offset by 8.'],
  },

  cs_coa_mem_1: {
    topicId: 'cs_coa_mem_1',
    introduction:
      'Memory Hierarchy and Cache Mapping dominate GATE COA numericals. Mastering address-bit decomposition and Average Memory Access Time (AMAT) locks in 3–5 marks.',
    detailedNotes: [
      'Physical address splits into [ Tag | Set/Index | Block Offset ]. Block offset bits = log₂(Block Size in addressable units).',
      'Direct Mapping: 1 block per set (Index bits = log₂(Number of Cache Blocks)).',
      'k-way Set Associative: Sets = (Total Cache Blocks) / k. Index bits = log₂(Sets).',
      'Fully Associative: 1 set total (0 index bits); every block compares tags in parallel.',
    ],
    importantConcepts: [
      'Write-Through vs Write-Back (dirty bit overhead) policies',
      'Spatial locality vs Temporal locality',
      'Total Cache Storage = Data Size + (Blocks × Metadata Bits per Block)',
    ],
    formulas: [
      { label: 'Tag Bits', expression: 'Tag = Physical Addr Bits − Index Bits − Offset Bits' },
      { label: 'Hierarchical AMAT', expression: 'AMAT = t₁ + (1 − h₁)·[t₂ + (1 − h₂)·t_mem]' },
      { label: 'Simultaneous AMAT', expression: 'AMAT = h·t_c + (1 − h)·t_m' },
    ],
    examples: [
      { level: 'Basic', problem: '32-bit PA, 64 KB 4-way set-associative cache, 64 B block. Find Tag bits.', solution: 'Offset = 6 bits. Blocks = 1024. Sets = 256 ⇒ Index = 8 bits. Tag = 32 − 8 − 6 = 18 bits.' },
    ],
    solvedNumericals: [
      { level: 'GATE Level', problem: 'Compute metadata bits for 1024 blocks with 18-bit tag, 1 valid bit, and 1 dirty bit.', solution: 'Metadata per block = 20 bits. Total = 1024 × 20 = 20,480 bits = 2.5 KB.' },
    ],
    gateKeyPoints: ['Check write-back (dirty bit) and LRU bits per block.', 'Verify byte- vs word-addressable systems.'],
    commonMistakes: ['Forgetting to divide cache blocks by associativity k.', 'Confusing tag directory bits with data bytes.'],
  },
};

/**
 * Guarantees EVERY topic across ALL 16 GATE papers delivers comprehensive, structured,
 * beginner-to-GATE notes spanning all 7 required sections (Introduction, Fundamentals,
 * Detailed Explanation + Flow + Table, Important Formulas, 3-Tier Solved Examples,
 * GATE Examination Focus, Quick Revision Notes).
 */
function ensureFullStructure(base: TopicStudyContent, topic: TopicItem, subjectName: string): TopicStudyContent {
  const subList = topic.subtopics.length > 0 ? topic.subtopics : [topic.name];
  const primarySub = subList[0];
  const secondarySub = subList[1] || `${topic.name} properties`;
  const tertiarySub = subList[2] || 'boundary & edge cases';

  const introductionPoints = base.introductionPoints ?? {
    whatIsIt: `${topic.name} is a core conceptual and problem-solving unit within ${subjectName}, encompassing ${subList.join(', ')}.`,
    whyImportant: `Understanding ${topic.name} from first principles unlocks both direct formula-based questions and deeper multi-concept derivations across ${subjectName}.`,
    whereUsed: `Applied directly in engineering analysis, system design, and advanced problem solving across ${subList.slice(0, 2).join(' and ')}.`,
    gateRelevance: `Classified as ${topic.difficulty} difficulty with ${topic.weightage} exam weightage in GATE. Typically tested via conceptual MCQ/MSQ checks and precision NAT numericals.`,
  };

  const fundamentals = base.fundamentals ?? {
    summary: `Before solving GATE questions on ${topic.name}, build a crystal-clear foundation of its terminology, core invariants, and assumptions. Treat each subtopic below as a building block for the next.`,
    definitions: subList.slice(0, 5).map((s, idx) => ({
      term: s,
      meaning: `Fundamental building block #${idx + 1} of ${topic.name}: defines the exact structure, rules, and constraints governing ${s} inside ${subjectName}.`,
    })),
    stepByStep: [
      `Read the definition and physical/logical intuition behind ${primarySub}.`,
      `Write down the governing conditions and domain constraints linking ${primarySub} with ${secondarySub}.`,
      `Trace a small hand-worked example to see how inputs transform step by step.`,
      `Verify extreme and boundary cases (zero, empty, maximum, degenerate inputs).`,
      `Connect the derived rules to the standard GATE formula shortcuts below.`,
    ],
  };

  const detailedSections = base.detailedSections ?? subList.slice(0, 4).map((sub, i) => ({
    heading: `${sub}`,
    content: `A complete study of ${sub} requires understanding its exact definition, standard operating rules, performance or accuracy trade-offs, and how it interacts with ${i === 0 ? secondarySub : primarySub}.`,
    bullets: [
      `Core principle: State the exact invariant that always holds for ${sub}.`,
      `Properties & constraints: Check preconditions before applying any theorem or shortcut.`,
      `Algorithm / method: Break problems on ${sub} into clean, repeatable calculation steps.`,
      `Edge cases: Always inspect degenerate, boundary, and null/empty inputs.`,
    ],
  }));

  const flowSteps = base.flowSteps ?? [
    `Identify Given Data in ${topic.name}`,
    `Verify ${primarySub} Assumptions`,
    `Apply Governing Rule / Formula`,
    `Check ${tertiarySub}`,
    'Validate Units & Final Answer',
  ];

  const comparisonTable = base.comparisonTable ?? {
    title: `${topic.name} — Key Subtopics Overview`,
    headers: ['Subtopic', 'Primary Role', 'Typical Question Format', 'Priority'],
    rows: subList.slice(0, 5).map((sub, idx) => [
      sub,
      idx === 0 ? 'Core foundation & definition' : idx === 1 ? 'Rules, properties & analysis' : 'Application & problem solving',
      idx % 3 === 0 ? 'MCQ / Conceptual' : idx % 3 === 1 ? 'NAT Numerical' : 'MSQ / Tricky Edge Case',
      topic.weightage === 'High' || idx < 2 ? 'High' : 'Medium',
    ]),
  };

  const enrichedFormulas = base.formulas.map((f) => ({
    label: f.label,
    expression: f.expression,
    variables: f.variables ?? `Standard parameters defined in ${topic.name} (${subList.slice(0, 2).join(', ')}).`,
    whenToUse: f.whenToUse ?? `Apply when solving standard ${subjectName} problems matching the preconditions of ${f.label}.`,
    shortcut: f.shortcut ?? 'Check units and special/boundary values first to eliminate wrong MCQ options fast.',
  }));

  const examples = base.examples.length >= 2
    ? base.examples.map((ex, i) => ({
        ...ex,
        level: ex.level ?? (i === 0 ? 'Basic' : 'Intermediate'),
      }))
    : [
        {
          level: 'Basic' as const,
          problem: base.examples[0]?.problem ?? `Fundamental check on ${primarySub}: State the key condition required for standard ${topic.name} analysis.`,
          solution: base.examples[0]?.solution ?? `Step 1: Define ${primarySub}.\nStep 2: Confirm all required assumptions hold.\nStep 3: Apply the base rule directly before simplifying.`,
          method: 'Definition-first walkthrough.',
        },
        {
          level: 'Intermediate' as const,
          problem: `Intermediate application in ${topic.name}: Connect ${primarySub} with ${secondarySub} to evaluate how a parameter change affects the final result.`,
          solution: `Step 1: Write the governing relation linking ${primarySub} and ${secondarySub}.\nStep 2: Keep independent parameters fixed and vary the target term.\nStep 3: Compare before vs after values and confirm consistency on boundary cases.`,
          method: 'Comparative parameter analysis.',
        },
      ];

  const solvedNumericals = base.solvedNumericals.map((n) => ({
    ...n,
    level: n.level ?? 'GATE Level',
    method: n.method ?? 'Exact step-by-step GATE numerical derivation.',
  }));

  const gateFocus = base.gateFocus ?? {
    frequentlyTested: [
      `Core definitions and exact validity conditions of ${primarySub}`,
      `Multi-step numerical calculations combining ${primarySub} and ${secondarySub}`,
      `Boundary and edge-case checks involving ${tertiarySub}`,
    ],
    questionPatterns: [
      'MCQ: Choose the uniquely true property or exact resulting expression.',
      'MSQ: Select ALL statements that hold unconditionally (watch for missing preconditions!).',
      'NAT: Compute a rounded numerical value without negative marking — preserve intermediate precision.',
    ],
    commonTraps: [
      `Applying a formula for ${primarySub} when its base assumption is violated.`,
      `Ignoring extreme inputs (${tertiarySub}) that invalidate shortcuts on MSQ questions.`,
    ],
    commonMistakes: base.commonMistakes,
    rememberPoints: base.gateKeyPoints,
  };

  const quickRevision = base.quickRevision ?? {
    definitions: fundamentals.definitions.slice(0, 4).map((d) => `${d.term}: ${d.meaning}`),
    formulas: enrichedFormulas.slice(0, 4).map((f) => `${f.label}: ${f.expression}`),
    keyConcepts: base.importantConcepts.slice(0, 4),
    summary: `Master ${subList.slice(0, 3).join(', ')} with clear assumptions, practice Basic → Intermediate → GATE-level examples, and verify every edge case in MSQ/NAT questions.`,
  };

  return {
    ...base,
    introductionPoints,
    fundamentals,
    detailedSections,
    flowSteps,
    comparisonTable,
    formulas: enrichedFormulas,
    examples,
    solvedNumericals,
    gateFocus,
    quickRevision,
  };
}

export function getTopicStudyContent(topic: TopicItem, subjectName: string): TopicStudyContent {
  const existing = CURATED_CONTENT[topic.id];
  if (existing) {
    return ensureFullStructure(existing, topic, subjectName);
  }

  const subList = topic.subtopics.length > 0 ? topic.subtopics : [topic.name];
  const generated: TopicStudyContent = {
    topicId: topic.id,
    introduction: `${topic.name} is a ${topic.difficulty.toLowerCase()}-difficulty, ${topic.weightage.toLowerCase()}-weightage topic in ${subjectName}. Mastering ${subList.slice(0, 3).join(', ')} equips you to solve both conceptual MCQ/MSQ items and multi-step GATE numericals from scratch.`,
    detailedNotes: [
      `Core scope covered in the official syllabus: ${subList.join(', ')}.`,
      `Build intuition first by deriving each key definition from first principles before memorizing shortcut formulas. Focus on boundary conditions and standard assumptions used in ${subjectName} exams.`,
      `Recommended study time (${topic.estimatedMins} minutes): spend ~50% on structured theory notes and derivations, ~25% on worked examples, and ~25% on the daily 15-question mock test.`,
      `Keep a concise revision sheet specifically for ${topic.name} so end-of-week assessment prep stays sharp and fast.`,
    ],
    importantConcepts: subList.map((s) => `Core principles, standard definitions, and exam applications of ${s}`),
    formulas: [
      {
        label: `${topic.name} Solving Framework`,
        expression: 'Given → Assumptions → Governing Law → Substitution → Boundary Check',
        variables: `All domain variables defined under ${subjectName} conventions`,
        whenToUse: `Use on every structured NAT and multi-step problem in ${topic.name}.`,
        shortcut: 'Check dimensions/units and extreme values before final rounding.',
      },
      {
        label: 'Time Allocation Rule',
        expression: `~${Math.round(topic.estimatedMins * 0.5)}m Notes · ~${Math.round(topic.estimatedMins * 0.25)}m Examples · ~${Math.round(topic.estimatedMins * 0.25)}m Drill`,
        variables: `Based on ${topic.estimatedMins} min recommended session`,
        whenToUse: 'Use to pace each daily learning session without falling behind.',
      },
    ],
    examples: [
      {
        level: 'Basic',
        problem: `Conceptual foundation check for ${topic.name}: How do you verify whether ${subList[0]} satisfies the preconditions required for standard analysis?`,
        solution: `Step 1: List the defining properties of ${subList[0]}.\nStep 2: Confirm each constraint explicitly from the problem statement.\nStep 3: Reject shortcuts whenever even one precondition is missing.`,
        method: 'First-principles verification.',
      },
      {
        level: 'Intermediate',
        problem: `Intermediate checkpoint for ${topic.name}: Trace how ${subList[0]} interacts with ${subList[1] ?? 'underlying system constraints'} under standard GATE assumptions.`,
        solution: `Step 1: Formulate the exact relation connecting ${subList[0]} and ${subList[1] ?? 'system constraints'}.\nStep 2: Test the expression on two distinct valid cases.\nStep 3: Check consistency across units, signs, and edge values.`,
        method: 'Structured relational check.',
      },
    ],
    solvedNumericals: [
      {
        level: 'GATE Level',
        problem: `Structured numerical (NAT) solving strategy for ${topic.name} (${subList[0]}).`,
        solution: `1) Extract every given parameter with exact units (powers of 2 vs powers of 10 where applicable).\n2) Write the invariant equation before plugging in numbers.\n3) Retain 4 decimal places during intermediate algebra and round only at the final answer box.\n4) Sanity-check the sign and order of magnitude against a quick estimate.`,
        method: 'Precision GATE NAT workflow.',
      },
    ],
    gateKeyPoints: [
      `${topic.weightage} exam weightage in ${subjectName} — verify official syllabus subclauses for your target exam year.`,
      'Mark this topic completed only after understanding both worked examples and quick revision notes, then attempt the daily 15-question mock test.',
    ],
    commonMistakes: [
      `Skipping edge-case verification in ${subList[0]} (especially on MSQ items where no partial credit is awarded).`,
      'Misreading units, sign conventions, or inclusive vs exclusive bounds under time pressure.',
    ],
  };

  return ensureFullStructure(generated, topic, subjectName);
}
