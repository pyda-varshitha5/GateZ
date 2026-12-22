import type { SubjectItem, TopicItem } from '../types';
import { CS_SYLLABUS_EXPANDED } from './csSyllabusExpanded';

function makeTopics(
  subjectId: string,
  prefix: string,
  items: [string, 'Easy' | 'Medium' | 'Hard', number, 'High' | 'Medium' | 'Low', string[]][]
): TopicItem[] {
  return items.map(([name, difficulty, estimatedMins, weightage, subtopics], i) => ({
    id: `${subjectId}_${prefix}_${i + 1}`,
    name,
    difficulty,
    estimatedMins,
    weightage,
    subtopics,
  }));
}

const GENERAL_APTITUDE_FOR = (paperCode: string): SubjectItem => {
  const sid = `${paperCode.toLowerCase()}_ga`;
  return {
    id: sid,
    paperCode,
    name: 'General Aptitude',
    shortName: 'General Aptitude',
    weightagePercent: 15,
    difficulty: 'Easy',
    description: 'Verbal, quantitative, analytical, and spatial aptitude carrying 15 marks across every GATE paper.',
    chapters: [
      {
        id: `${sid}_ch1`,
        name: 'Verbal Aptitude',
        topics: makeTopics(sid, 'v', [
          ['English Grammar & Tenses', 'Easy', 60, 'Medium', ['Tenses', 'Articles', 'Adjectives', 'Prepositions', 'Conjunctions', 'Verb-Noun Agreement']],
          ['Vocabulary & Idioms', 'Easy', 60, 'Medium', ['Words', 'Idioms', 'Phrases in Context', 'Synonyms & Antonyms']],
          ['Reading & Narrative Comprehension', 'Easy', 75, 'High', ['Reading Comprehension', 'Narrative Sequencing', 'Inference & Tone']],
        ]),
      },
      {
        id: `${sid}_ch2`,
        name: 'Quantitative Aptitude',
        topics: makeTopics(sid, 'q', [
          ['Numerical Computation & Estimation', 'Easy', 75, 'High', ['Ratios', 'Percentages', 'Powers', 'Exponents', 'Logarithms', 'Permutations & Combinations']],
          ['Data Interpretation & Graphs', 'Easy', 75, 'High', ['Bar Graphs', 'Pie Charts', 'Line Graphs', '2D & 3D Plots', 'Tables & Trends']],
          ['Mensuration, Geometry & Elementary Statistics', 'Medium', 75, 'Medium', ['Series', 'Mensuration', 'Geometry', 'Mean, Median & Mode', 'Basic Probability']],
        ]),
      },
      {
        id: `${sid}_ch3`,
        name: 'Analytical & Spatial Aptitude',
        topics: makeTopics(sid, 'a', [
          ['Logical & Analytical Reasoning', 'Medium', 75, 'High', ['Deduction', 'Induction', 'Analogy', 'Numerical Relations', 'Syllogisms']],
          ['Spatial Aptitude & Transformations', 'Medium', 60, 'Medium', ['Translation', 'Rotation', 'Scaling', 'Mirroring', 'Paper Folding & Cutting', 'Grouping']],
        ]),
      },
    ],
  };
};

const ENG_MATH_FOR = (paperCode: string, weightage = 13): SubjectItem => {
  const sid = `${paperCode.toLowerCase()}_em`;
  return {
    id: sid,
    paperCode,
    name: 'Engineering Mathematics',
    shortName: 'Engg. Mathematics',
    weightagePercent: weightage,
    difficulty: 'Medium',
    description: 'Core mathematical foundations covering Linear Algebra, Calculus, Differential Equations, and Probability.',
    chapters: [
      {
        id: `${sid}_ch1`,
        name: 'Linear Algebra',
        topics: makeTopics(sid, 'la', [
          ['Matrices & Determinants', 'Easy', 75, 'High', ['Matrix Algebra', 'Rank', 'Determinants', 'System of Linear Equations']],
          ['Eigenvalues & Eigenvectors', 'Medium', 90, 'High', ['Characteristic Equation', 'Diagonalization', 'Cayley-Hamilton Theorem', 'LU Decomposition']],
        ]),
      },
      {
        id: `${sid}_ch2`,
        name: 'Calculus & Differential Equations',
        topics: makeTopics(sid, 'calc', [
          ['Limits, Continuity & Differentiability', 'Easy', 75, 'Medium', ['Limits', 'Continuity', 'Mean Value Theorems', 'Taylor Series']],
          ['Maxima, Minima & Integration', 'Medium', 90, 'High', ['Maxima & Minima', 'Definite & Indefinite Integrals', 'Multiple Integrals', 'Vector Calculus']],
          ['Ordinary & Partial Differential Equations', 'Medium', 90, 'High', ['First Order ODE', 'Higher Order Linear ODE', 'Laplace Transforms', 'Numerical Methods']],
        ]),
      },
      {
        id: `${sid}_ch3`,
        name: 'Probability and Statistics',
        topics: makeTopics(sid, 'prob', [
          ['Conditional Probability & Random Variables', 'Medium', 90, 'High', ['Bayes Theorem', 'Random Variables', 'PMF & PDF', 'Expectation & Variance']],
          ['Probability Distributions & Descriptive Stats', 'Medium', 75, 'High', ['Uniform, Normal, Exponential, Poisson & Binomial', 'Mean, Median, Mode', 'Standard Deviation']],
        ]),
      },
    ],
  };
};

// Complete Official-Aligned GATE CSE Syllabus (all 12 subjects, 512 unique learning units)
export const CS_SYLLABUS: SubjectItem[] = CS_SYLLABUS_EXPANDED;

// Compact yet complete official-aligned syllabus builder for all other 15 GATE papers
function buildPaperSyllabus(
  paperCode: string,
  subjects: {
    code: string;
    name: string;
    shortName: string;
    weightage: number;
    difficulty: 'Easy' | 'Medium' | 'Hard';
    desc: string;
    chapters: { name: string; topics: [string, 'Easy' | 'Medium' | 'Hard', number, 'High' | 'Medium' | 'Low', string[]][] }[];
  }[],
  includeEngMath = true
): SubjectItem[] {
  const list: SubjectItem[] = [];
  if (includeEngMath) {
    list.push(ENG_MATH_FOR(paperCode, paperCode === 'XE' ? 15 : 13));
  }
  for (const s of subjects) {
    const sid = `${paperCode.toLowerCase()}_${s.code}`;
    list.push({
      id: sid,
      paperCode,
      name: s.name,
      shortName: s.shortName,
      weightagePercent: s.weightage,
      difficulty: s.difficulty,
      description: s.desc,
      chapters: s.chapters.map((ch, idx) => ({
        id: `${sid}_ch${idx + 1}`,
        name: ch.name,
        topics: makeTopics(sid, `t${idx + 1}`, ch.topics),
      })),
    });
  }
  list.push(GENERAL_APTITUDE_FOR(paperCode));
  return list;
}

const OTHER_SYLLABI: Record<string, SubjectItem[]> = {
  EC: buildPaperSyllabus('EC', [
    {
      code: 'net', name: 'Networks, Signals and Systems', shortName: 'Networks & Signals', weightage: 18, difficulty: 'Medium',
      desc: 'Circuit analysis, network theorems, Laplace/Fourier/Z-transforms, and LTI systems.',
      chapters: [
        { name: 'Network Theory', topics: [['Node & Mesh Analysis and Theorems', 'Easy', 90, 'High', ['KCL/KVL', 'Thevenin', 'Norton', 'Maximum Power Transfer']], ['Two-Port Networks & Sinusoidal Steady State', 'Medium', 90, 'High', ['Z/Y/ABCD Parameters', 'Resonance', 'Transients']]] },
        { name: 'Signals & Systems', topics: [['Continuous & Discrete LTI Systems', 'Medium', 90, 'High', ['Convolution', 'Stability', 'Causality']], ['Fourier, Laplace & Z-Transforms', 'Hard', 105, 'High', ['CTFT', 'DTFT', 'ROC', 'Sampling Theorem']]] },
      ],
    },
    {
      code: 'edc', name: 'Electronic Devices', shortName: 'EDC', weightage: 11, difficulty: 'Hard',
      desc: 'Semiconductor physics, carrier transport, PN junctions, BJTs, and MOSFETs.',
      chapters: [
        { name: 'Semiconductor Physics & Devices', topics: [['Energy Bands & Carrier Transport', 'Medium', 90, 'High', ['Fermi Level', 'Drift & Diffusion', 'Hall Effect']], ['PN Junction, BJT & MOSFET Physics', 'Hard', 105, 'High', ['Depletion Width', 'Threshold Voltage', 'Early Effect']]] },
      ],
    },
    {
      code: 'analog', name: 'Analog & Digital Circuits', shortName: 'Analog & Digital', weightage: 19, difficulty: 'Medium',
      desc: 'Diode circuits, op-amps, amplifiers, combinational & sequential logic, ADC/DAC, and 8085.',
      chapters: [
        { name: 'Analog Circuits', topics: [['Op-Amps, Feedback & Oscillators', 'Medium', 90, 'High', ['Inverting/Non-inverting', 'CMRR', 'Barkhausen Criterion']], ['BJT/MOS Amplifiers & Diode Circuits', 'Hard', 105, 'High', ['Small Signal Model', 'Clippers/Clampers', 'Frequency Response']]] },
        { name: 'Digital Circuits', topics: [['Boolean Logic, Combinational & Sequential Circuits', 'Easy', 90, 'High', ['K-Maps', 'MUX', 'Flip-Flops', 'Counters']], ['Data Converters & Microprocessors', 'Medium', 75, 'Medium', ['R-2R DAC', 'SAR ADC', '8085 Architecture']]] },
      ],
    },
    {
      code: 'ctrl', name: 'Control Systems', shortName: 'Control', weightage: 9, difficulty: 'Medium',
      desc: 'Block diagrams, stability, Routh-Hurwitz, root locus, Bode/Nyquist, and state space.',
      chapters: [
        { name: 'Time & Frequency Domain Control', topics: [['Time Response & Routh-Hurwitz Stability', 'Medium', 90, 'High', ['Steady-State Error', 'Damping Ratio', 'RH Criterion']], ['Root Locus, Bode, Nyquist & State Space', 'Hard', 105, 'High', ['Gain/Phase Margin', 'Controllability', 'Observability']]] },
      ],
    },
    {
      code: 'comm', name: 'Communications & Electromagnetics', shortName: 'Comm. & EM', weightage: 15, difficulty: 'Hard',
      desc: 'AM/FM/PCM, digital modulation, information theory, Maxwell equations, waveguides, and antennas.',
      chapters: [
        { name: 'Analog & Digital Communications', topics: [['Random Processes, AM/FM & Superheterodyne', 'Medium', 90, 'High', ['PSD', 'Bandwidth', 'SNR']], ['PCM, Digital Modulation & Information Theory', 'Hard', 105, 'High', ['BPSK/QPSK', 'Matched Filter', 'Shannon Capacity']]] },
        { name: 'Electromagnetics', topics: [['Maxwell Equations, Transmission Lines & Waveguides', 'Hard', 105, 'High', ['Smith Chart', 'VSWR', 'TE/TM Modes', 'Antennas']]] },
      ],
    },
  ]),
  EE: buildPaperSyllabus('EE', [
    {
      code: 'ckt', name: 'Electric Circuits & EM Fields', shortName: 'Circuits & EM', weightage: 16, difficulty: 'Medium',
      desc: 'KCL/KVL, AC analysis, 3-phase systems, electrostatics, magnetostatics, and Faraday law.',
      chapters: [
        { name: 'Circuits & Fields', topics: [['Network Theorems & Three-Phase Circuits', 'Easy', 90, 'High', ['Thevenin', 'Balanced/Unbalanced 3-Phase', 'Resonance']], ['Electrostatics, Magnetostatics & Maxwell Equations', 'Medium', 90, 'Medium', ['Gauss Law', 'Ampere Law', 'Inductance']]] },
      ],
    },
    {
      code: 'mach', name: 'Electrical Machines', shortName: 'Machines', weightage: 14, difficulty: 'Hard',
      desc: 'Transformers, DC machines, induction motors, and synchronous machines.',
      chapters: [
        { name: 'Transformers & Rotating Machines', topics: [['Single & Three-Phase Transformers', 'Medium', 90, 'High', ['Equivalent Circuit', 'Efficiency', 'Vector Groups']], ['DC, Induction & Synchronous Machines', 'Hard', 120, 'High', ['Slip-Torque', 'Armature Reaction', 'V-Curves']]] },
      ],
    },
    {
      code: 'ps', name: 'Power Systems', shortName: 'Power Systems', weightage: 14, difficulty: 'Hard',
      desc: 'Transmission lines, per-unit analysis, load flow, fault analysis, stability, and protection.',
      chapters: [
        { name: 'Power Analysis & Protection', topics: [['Per-Unit, Transmission Lines & Load Flow', 'Medium', 90, 'High', ['ABCD Constants', 'Gauss-Seidel', 'Newton-Raphson']], ['Symmetrical/Unsymmetrical Faults & Stability', 'Hard', 105, 'High', ['Equal Area Criterion', 'Relays', 'Circuit Breakers']]] },
      ],
    },
    {
      code: 'cp', name: 'Control, Measurements & Signals', shortName: 'Control & Meas.', weightage: 16, difficulty: 'Medium',
      desc: 'Stability, frequency response, compensators, bridges, wattmeters, and transforms.',
      chapters: [
        { name: 'Control & Instrumentation', topics: [['Control Stability, Root Locus & Bode Plots', 'Medium', 90, 'High', ['Routh-Hurwitz', 'PID', 'State Space']], ['Signals, Bridges & Electrical Measurements', 'Easy', 75, 'Medium', ['Fourier/Laplace', 'Error Analysis', 'CRO & Energy Meters']]] },
      ],
    },
    {
      code: 'pe', name: 'Power, Analog & Digital Electronics', shortName: 'Electronics & PE', weightage: 12, difficulty: 'Hard',
      desc: 'Rectifiers, DC-DC converters, inverters, op-amps, and digital logic.',
      chapters: [
        { name: 'Electronics & Drives', topics: [['Rectifiers, Choppers & Inverters', 'Hard', 105, 'High', ['SCR', 'Buck/Boost', 'PWM Inverters']], ['Analog Op-Amps & Digital Logic', 'Medium', 75, 'High', ['Amplifiers', 'Flip-Flops', 'Counters']]] },
      ],
    },
  ]),
  ME: buildPaperSyllabus('ME', [
    {
      code: 'am', name: 'Applied Mechanics & Design', shortName: 'Mechanics & Design', weightage: 26, difficulty: 'Hard',
      desc: 'Engineering mechanics, strength of materials, theory of machines, vibrations, and machine design.',
      chapters: [
        { name: 'Statics, Dynamics & SOM', topics: [['Engineering Mechanics & Free Body Diagrams', 'Easy', 75, 'High', ['Friction', 'Trusses', 'Kinematics']], ['Stress-Strain, Bending & Torsion', 'Medium', 105, 'High', ['Mohr Circle', 'SFD/BMD', 'Euler Buckling']]] },
        { name: 'TOM, Vibrations & Design', topics: [['Gears, Flywheels & Mechanical Vibrations', 'Hard', 105, 'High', ['Mechanisms', 'Natural Frequency', 'Damping']], ['Fatigue, Bearings & Joints Design', 'Medium', 90, 'Medium', ['Soderberg/Goodman', 'Bolted/Welded Joints']]] },
      ],
    },
    {
      code: 'ft', name: 'Fluid Mechanics & Thermal Sciences', shortName: 'Fluid & Thermal', weightage: 26, difficulty: 'Medium',
      desc: 'Fluid statics/dynamics, heat transfer, thermodynamics, and power engineering.',
      chapters: [
        { name: 'Fluid & Heat Transfer', topics: [['Fluid Properties, Bernoulli & Boundary Layer', 'Medium', 90, 'High', ['Navier-Stokes', 'Pipe Flow', 'Dimensional Analysis']], ['Conduction, Convection & Radiation Heat Transfer', 'Medium', 90, 'High', ['Fins', 'LMTD/NTU', 'Shape Factor']]] },
        { name: 'Thermodynamics & Applications', topics: [['Laws of Thermodynamics, Entropy & Exergy', 'Medium', 90, 'High', ['Carnot/Rankine', 'Otto/Diesel/Brayton']], ['Refrigeration, Air-Conditioning & Turbomachinery', 'Medium', 90, 'High', ['COP', 'Psychrometry', 'Velocity Triangles']]] },
      ],
    },
    {
      code: 'mfg', name: 'Materials, Manufacturing & Industrial', shortName: 'Manufacturing', weightage: 20, difficulty: 'Easy',
      desc: 'Engineering materials, casting, forming, machining, metrology, CIM, and operations research.',
      chapters: [
        { name: 'Manufacturing & Industrial Engg.', topics: [['Casting, Welding, Forming & Metal Cutting', 'Easy', 90, 'High', ['Merchant Circle', 'Taylor Tool Life', 'Riser Design']], ['Metrology, Production Planning & OR', 'Easy', 90, 'High', ['Simplex', 'PERT/CPM', 'EOQ Inventory', 'Queuing']]] },
      ],
    },
  ]),
  CE: buildPaperSyllabus('CE', [
    {
      code: 'str', name: 'Structural Engineering', shortName: 'Structures', weightage: 22, difficulty: 'Hard',
      desc: 'Engineering mechanics, solid mechanics, structural analysis, concrete, and steel structures.',
      chapters: [
        { name: 'Structural Mechanics', topics: [['Solid Mechanics & Structural Analysis', 'Hard', 105, 'High', ['Indeterminacy', 'Moment Distribution', 'ILD']], ['RCC & Steel Design', 'Medium', 90, 'High', ['Limit State Method', 'Shear & Torsion', 'Plate Girders']]] },
      ],
    },
    {
      code: 'geo', name: 'Geotechnical Engineering', shortName: 'Geotech', weightage: 15, difficulty: 'Medium',
      desc: 'Soil mechanics, permeability, consolidation, shear strength, and foundation engineering.',
      chapters: [
        { name: 'Soil & Foundations', topics: [['Soil Properties, Seepage & Consolidation', 'Medium', 90, 'High', ['Phase Relations', 'Effective Stress', 'Terzaghi 1D']], ['Shear Strength, Retaining Walls & Foundations', 'Hard', 105, 'High', ['Mohr-Coulomb', 'Bearing Capacity', 'Pile Foundations']]] },
      ],
    },
    {
      code: 'wr', name: 'Water Resources & Environmental', shortName: 'Water & Env.', weightage: 22, difficulty: 'Medium',
      desc: 'Fluid mechanics, open channel flow, hydrology, irrigation, water/wastewater treatment, and air quality.',
      chapters: [
        { name: 'Hydraulics & Hydrology', topics: [['Open Channel Flow, Hydrology & Irrigation', 'Medium', 90, 'High', ['Hydraulic Jump', 'Unit Hydrograph', 'Duty & Delta']], ['Water & Wastewater Treatment', 'Medium', 90, 'High', ['BOD/COD', 'Activated Sludge', 'Air Pollution & MSW']]] },
      ],
    },
    {
      code: 'tr', name: 'Transportation & Geomatics', shortName: 'Transport & Survey', weightage: 13, difficulty: 'Easy',
      desc: 'Geometric design, traffic engineering, pavements, surveying, and photogrammetry.',
      chapters: [
        { name: 'Highways & Surveying', topics: [['Highway Geometric Design, Traffic & Pavements', 'Easy', 90, 'High', ['Sight Distance', 'Greenshields Model', 'CBR']], ['Surveying, Levelling & GPS', 'Easy', 75, 'Medium', ['Compass/Theodolite', 'Errors', 'Photogrammetry']]] },
      ],
    },
  ]),
  IN: buildPaperSyllabus('IN', [
    { code: 'core1', name: 'Circuits, Signals & Systems', shortName: 'Circuits & Signals', weightage: 24, difficulty: 'Medium', desc: 'KCL/KVL, network theorems, Laplace/Fourier/Z-transforms, and LTI systems.', chapters: [{ name: 'Foundations', topics: [['Circuit Analysis & Two-Port Networks', 'Medium', 90, 'High', ['Thevenin', 'Resonance', 'Phasors']], ['Signals, Systems & Transforms', 'Medium', 90, 'High', ['Convolution', 'DFT', 'Sampling']]] }] },
    { code: 'core2', name: 'Control Systems & Electronics', shortName: 'Control & Elec.', weightage: 26, difficulty: 'Hard', desc: 'Stability, PID, op-amps, digital circuits, and microcontrollers.', chapters: [{ name: 'Control & Circuits', topics: [['Control Systems & State Space', 'Hard', 105, 'High', ['Routh-Hurwitz', 'Root Locus', 'Bode']], ['Analog & Digital Electronics', 'Medium', 90, 'High', ['Op-Amps', 'ADC/DAC', 'Sequential Logic']]] }] },
    { code: 'core3', name: 'Measurements, Sensors & Optics', shortName: 'Sensors & Optics', weightage: 22, difficulty: 'Medium', desc: 'Error analysis, bridges, transducers, industrial instrumentation, and optical measurements.', chapters: [{ name: 'Measurement Systems', topics: [['Bridges, Transducers & Flow/Temp Sensors', 'Medium', 90, 'High', ['RTD', 'Thermocouple', 'LVDT', 'Orifice']], ['Optical Instrumentation & Signal Conditioning', 'Medium', 75, 'Medium', ['Interferometry', 'Fibers', 'Instrumentation Amplifier']]] }] },
  ]),
  CH: buildPaperSyllabus('CH', [
    { code: 'proc', name: 'Process Calculations & Thermodynamics', shortName: 'Process & Thermo', weightage: 20, difficulty: 'Medium', desc: 'Material/energy balances, laws of thermodynamics, phase & reaction equilibria.', chapters: [{ name: 'Balances & Thermo', topics: [['Material & Energy Balances', 'Easy', 75, 'High', ['Recycle/Bypass', 'Combustion', 'Degrees of Freedom']], ['Solution & Phase Equilibria', 'Hard', 105, 'High', ['Fugacity', 'VLE', 'Raoult Law', 'Chemical Equilibrium']]] }] },
    { code: 'fm', name: 'Fluid Mechanics, Heat & Mass Transfer', shortName: 'Transport Phenomena', weightage: 28, difficulty: 'Hard', desc: 'Flow in pipes, packed beds, heat exchangers, distillation, absorption, and drying.', chapters: [{ name: 'Momentum, Heat & Mass', topics: [['Fluid Mechanics & Mechanical Operations', 'Medium', 90, 'High', ['Bernoulli', 'Ergun Eq.', 'Filtration', 'Crushing']], ['Heat Exchangers, Distillation & Absorption', 'Hard', 120, 'High', ['LMTD/NTU', 'McCabe-Thiele', 'NTU/HTU', 'Drying']]] }] },
    { code: 'cre', name: 'Reaction Engg., Control & Economics', shortName: 'CRE & Control', weightage: 24, difficulty: 'Hard', desc: 'CSTR/PFR kinetics, non-ideal reactors, process control, and plant economics.', chapters: [{ name: 'CRE & Dynamics', topics: [['Ideal & Non-Ideal Reactors (CSTR/PFR)', 'Hard', 105, 'High', ['RTD', 'Catalysis', 'Thiele Modulus']], ['Process Control & Plant Design Economics', 'Medium', 90, 'High', ['Transfer Functions', 'Stability', 'NPV/Depreciation']]] }] },
  ]),
  AE: buildPaperSyllabus('AE', [
    { code: 'fm', name: 'Flight Mechanics & Space Dynamics', shortName: 'Flight & Space', weightage: 24, difficulty: 'Medium', desc: 'Performance, static/dynamic stability, and orbital mechanics.', chapters: [{ name: 'Flight & Orbits', topics: [['Aircraft Performance & Static Stability', 'Medium', 90, 'High', ['Drag Polar', 'Range/Endurance', 'Neutral Point']], ['Keplerian Orbits & Space Dynamics', 'Medium', 90, 'High', ['Hohmann Transfer', 'Escape Velocity', 'Vis-Viva']]] }] },
    { code: 'aero', name: 'Aerodynamics', shortName: 'Aerodynamics', weightage: 24, difficulty: 'Hard', desc: 'Potential flow, airfoil/wing theory, shocks, and compressible flows.', chapters: [{ name: 'Incompressible & Compressible Flow', topics: [['Potential Flow, Thin Airfoil & Lifting Line', 'Hard', 105, 'High', ['Kutta-Joukowski', 'Circulation', 'Induced Drag']], ['Normal/Oblique Shocks & Nozzle Flow', 'Hard', 105, 'High', ['Isentropic Relations', 'Expansion Fans', 'Fanno/Rayleigh']]] }] },
    { code: 'sp', name: 'Structures & Propulsion', shortName: 'Structures & Prop.', weightage: 24, difficulty: 'Hard', desc: 'Thin-walled beams, vibrations, jet/rocket propulsion cycles.', chapters: [{ name: 'Aero Structures & Propulsion', topics: [['Thin-Walled Structures & Shear Flow', 'Hard', 105, 'High', ['Shear Center', 'Torsion', 'Aeroelasticity']], ['Gas Turbines, Jet & Rocket Propulsion', 'Medium', 90, 'High', ['Brayton Cycle', 'Specific Impulse', 'Compressors/Turbines']]] }] },
  ]),
  BT: buildPaperSyllabus('BT', [
    { code: 'bio', name: 'Biochemistry, Microbiology & Cell Biology', shortName: 'Biochem & Micro', weightage: 28, difficulty: 'Medium', desc: 'Biomolecules, enzyme kinetics, metabolism, microbes, and cell structure.', chapters: [{ name: 'Core Life Sciences', topics: [['Biomolecules, Metabolism & Enzyme Kinetics', 'Medium', 90, 'High', ['Michaelis-Menten', 'Inhibition', 'Glycolysis/TCA']], ['Microbiology, Cell Biology & Immunology', 'Easy', 90, 'High', ['Growth Curve', 'Cell Cycle', 'Antibodies/ELISA']]] }] },
    { code: 'mol', name: 'Molecular Biology, Genetics & rDNA', shortName: 'Mol. Bio & rDNA', weightage: 24, difficulty: 'Medium', desc: 'Replication, transcription, translation, Mendelian genetics, PCR, and cloning.', chapters: [{ name: 'Genetics & Biotechnology', topics: [['Central Dogma & Gene Regulation', 'Medium', 90, 'High', ['Lac Operon', 'Replication', 'Translation']], ['Recombinant DNA & Bioinformatics', 'Medium', 90, 'High', ['PCR', 'Vectors', 'BLAST/Alignment', 'Sequence Analysis']]] }] },
    { code: 'bpe', name: 'Bioprocess Engineering', shortName: 'Bioprocess', weightage: 20, difficulty: 'Hard', desc: 'Bioreactor mass balances, sterilization, oxygen transfer, and downstream processing.', chapters: [{ name: 'Process Engineering', topics: [['Bioreactor Kinetics, kLa & Sterilization', 'Hard', 105, 'High', ['Monod Eq.', 'Chemostat', 'Washout', 'Batch/Fed-Batch']], ['Downstream Processing & Unit Operations', 'Medium', 75, 'High', ['Chromatography', 'Centrifugation', 'Membrane Filtration']]] }] },
  ]),
  MA: buildPaperSyllabus('MA', [
    { code: 'ana', name: 'Calculus, Real & Complex Analysis', shortName: 'Analysis', weightage: 34, difficulty: 'Hard', desc: 'Sequences, series, metric spaces, uniform convergence, holomorphic functions, and residues.', chapters: [{ name: 'Real & Complex Analysis', topics: [['Calculus & Real Analysis', 'Hard', 105, 'High', ['Compactness', 'Riemann Integration', 'Uniform Convergence']], ['Complex Analysis & Residues', 'Medium', 90, 'High', ['Cauchy-Riemann', 'Cauchy Integral', 'Residue Theorem']]] }] },
    { code: 'alg', name: 'Linear Algebra, Algebra & Topology', shortName: 'Algebra & Top.', weightage: 28, difficulty: 'Hard', desc: 'Vector spaces, Jordan forms, groups, rings, fields, and point-set topology.', chapters: [{ name: 'Algebraic Structures', topics: [['Linear Algebra & Inner Product Spaces', 'Medium', 90, 'High', ['Eigenvalues', 'SVD', 'Quadratic Forms']], ['Group Theory, Rings, Fields & Topology', 'Hard', 105, 'High', ['Sylow Theorems', 'PID/UFD', 'Connectedness']]] }] },
    { code: 'de', name: 'ODE, PDE, Functional & Numerical', shortName: 'DE & Numerical', weightage: 23, difficulty: 'Medium', desc: 'Sturm-Liouville, heat/wave/Laplace PDEs, Banach/Hilbert spaces, and numerical methods.', chapters: [{ name: 'Equations & Numerics', topics: [['ODE, PDE & Linear Programming', 'Medium', 90, 'High', ['Characteristics', 'Simplex', 'Duality']], ['Functional Analysis & Numerical Analysis', 'Hard', 105, 'High', ['Hahn-Banach', 'Newton-Raphson', 'Runge-Kutta']]] }] },
  ], false),
  PH: buildPaperSyllabus('PH', [
    { code: 'mp', name: 'Mathematical & Classical Mechanics', shortName: 'Math & Classical', weightage: 26, difficulty: 'Medium', desc: 'Vector calculus, complex analysis, Lagrangian/Hamiltonian mechanics, and special relativity.', chapters: [{ name: 'Mathematical & Classical', topics: [['Mathematical Physics & Green Functions', 'Medium', 90, 'High', ['Matrices', 'Fourier/Laplace', 'Residues']], ['Lagrangian, Hamiltonian & Relativity', 'Medium', 90, 'High', ['Central Force', 'Poisson Brackets', 'Lorentz Transforms']]] }] },
    { code: 'em', name: 'EM Theory & Quantum Mechanics', shortName: 'EMT & Quantum', weightage: 32, difficulty: 'Hard', desc: 'Maxwell equations, EM waves, Schrödinger equation, perturbation theory, and angular momentum.', chapters: [{ name: 'Fields & Quanta', topics: [['Electromagnetic Theory & Waveguides', 'Hard', 105, 'High', ['Electrostatics', 'Multipoles', 'Poynting Vector']], ['Quantum Mechanics & Perturbation', 'Hard', 120, 'High', ['Hydrogen Atom', 'Spin', 'WKB', 'Scattering']]] }] },
    { code: 'th', name: 'Thermo, Atomic, Solid State & Electronics', shortName: 'Thermo & SSP', weightage: 27, difficulty: 'Medium', desc: 'Statistical ensembles, atomic spectra, nuclear models, band theory, and semiconductor electronics.', chapters: [{ name: 'Matter & Devices', topics: [['Thermodynamics & Statistical Physics', 'Medium', 90, 'High', ['Partition Function', 'Fermi-Dirac/Bose-Einstein']], ['Atomic, Nuclear, Solid State & Electronics', 'Medium', 90, 'High', ['Crystal Lattice', 'Zeeman Effect', 'Op-Amps & Logic']]] }] },
  ], false),
  CY: buildPaperSyllabus('CY', [
    { code: 'pc', name: 'Physical Chemistry', shortName: 'Physical Chem.', weightage: 28, difficulty: 'Hard', desc: 'Quantum chemistry, group theory, spectroscopy, thermodynamics, kinetics, and electrochemistry.', chapters: [{ name: 'Quantum, Thermo & Kinetics', topics: [['Quantum Chemistry & Spectroscopy', 'Hard', 105, 'High', ['Particle in a Box', 'IR/Raman/NMR', 'Point Groups']], ['Thermodynamics, Kinetics & Electrochemistry', 'Medium', 90, 'High', ['Nernst Eq.', 'Arrhenius', 'Transition State Theory']]] }] },
    { code: 'ic', name: 'Inorganic Chemistry', shortName: 'Inorganic Chem.', weightage: 28, difficulty: 'Medium', desc: 'Main group, transition metals, CFT, organometallics, and bioinorganic chemistry.', chapters: [{ name: 'Coordination & Bonding', topics: [['Main Group, Chemical Bonding & Solids', 'Easy', 90, 'High', ['VSEPR', 'MOT', 'Wade Rules']], ['Coordination, Organometallics & Bioinorganic', 'Medium', 90, 'High', ['CFT/CFSE', '18-Electron Rule', 'Hemoglobin/Cytochromes']]] }] },
    { code: 'oc', name: 'Organic Chemistry', shortName: 'Organic Chem.', weightage: 29, difficulty: 'Medium', desc: 'Stereochemistry, reaction mechanisms, pericyclic reactions, photochemistry, and named reactions.', chapters: [{ name: 'Mechanisms & Synthesis', topics: [['Stereochemistry & Named Mechanisms', 'Medium', 90, 'High', ['R/S, E/Z', 'SN1/SN2/E2', 'Aldol/Grignard/Wittig']], ['Pericyclic, Photochemistry & Spectroscopy', 'Hard', 105, 'High', ['Woodward-Hoffmann', 'Norrish', 'NMR Chemical Shifts']]] }] },
  ], false),
  ST: buildPaperSyllabus('ST', [
    { code: 'prob', name: 'Calculus, Matrix & Probability', shortName: 'Prob. & Matrix', weightage: 32, difficulty: 'Medium', desc: 'Matrix decompositions, random variables, limit theorems, and stochastic processes.', chapters: [{ name: 'Probability Foundations', topics: [['Calculus, Matrices & Limit Theorems', 'Medium', 90, 'High', ['WLLN/CLT', 'Characteristic Functions', 'Eigenvalues']], ['Markov Chains & Stochastic Processes', 'Hard', 105, 'High', ['Stationary Distribution', 'Poisson Process', 'Birth-Death']]] }] },
    { code: 'inf', name: 'Inference & Hypothesis Testing', shortName: 'Inference', weightage: 28, difficulty: 'Hard', desc: 'MLE, UMVUE, Cramer-Rao bound, Neyman-Pearson lemma, and Bayesian estimation.', chapters: [{ name: 'Statistical Inference', topics: [['Point Estimation & Sufficiency', 'Hard', 105, 'High', ['CRLB', 'Rao-Blackwell', 'MLE/MOM']], ['Hypothesis Testing & Confidence Intervals', 'Medium', 90, 'High', ['Neyman-Pearson', 'UMP Tests', 'LRT & Chi-Square']]] }] },
    { code: 'mv', name: 'Multivariate, Regression & Design', shortName: 'Regression & MV', weightage: 25, difficulty: 'Medium', desc: 'Multivariate normal, PCA, linear models, ANOVA, and non-parametric tests.', chapters: [{ name: 'Applied Statistics', topics: [['Regression, ANOVA & Design of Experiments', 'Medium', 90, 'High', ['OLS', 'Gauss-Markov', 'CRD/RBD/LSD']], ['Multivariate Analysis & Non-Parametrics', 'Medium', 90, 'Medium', ['PCA', 'Hotelling T2', 'Wilcoxon/KS Tests']]] }] },
  ], false),
  XE: buildPaperSyllabus('XE', [
    { code: 'fm', name: 'Fluid Mechanics (Section B)', shortName: 'Fluid Mechanics', weightage: 35, difficulty: 'Medium', desc: 'Fluid statics, kinematics, Navier-Stokes, boundary layers, and compressible flow.', chapters: [{ name: 'Fluid Core', topics: [['Statics, Bernoulli & Pipe Flows', 'Medium', 90, 'High', ['Manometry', 'Stream Function', 'Moody Chart']], ['Boundary Layers & Turbomachinery', 'Hard', 105, 'High', ['Prandtl Eq.', 'Drag/Lift', 'Pumps/Turbines']]] }] },
    { code: 'sm', name: 'Solid Mechanics & Thermodynamics (D/E)', shortName: 'Solids & Thermo', weightage: 35, difficulty: 'Medium', desc: 'Elasticity, bending, torsion, energy methods, laws of thermodynamics, and cycles.', chapters: [{ name: 'Solids & Thermal', topics: [['Stress-Strain, Torsion & Energy Methods', 'Medium', 90, 'High', ['Mohr Circle', 'Castigliano', 'Columns']], ['Laws of Thermodynamics & Power Cycles', 'Medium', 90, 'High', ['Entropy', 'Maxwell Relations', 'Rankine/Brayton']]] }] },
  ]),
  XH: buildPaperSyllabus('XH', [
    { code: 'rc', name: 'Reasoning & Comprehension (B1)', shortName: 'Reasoning (B1)', weightage: 25, difficulty: 'Easy', desc: 'Compulsory verbal reasoning, critical reading, expression, and analytical puzzles.', chapters: [{ name: 'Reasoning Core', topics: [['Reading Comprehension & Critical Logic', 'Easy', 75, 'High', ['Inference', 'Assumption', 'Argument Strength']], ['Analytical Expression & Deduction', 'Easy', 75, 'High', ['Syllogisms', 'Logical Equivalence', 'Arrangements']]] }] },
    { code: 'dom', name: 'Core Elective Discipline (C1–C6)', shortName: 'Core Elective', weightage: 60, difficulty: 'Medium', desc: 'Structured study track for Economics, Psychology, Sociology, Linguistics, Philosophy, or English.', chapters: [{ name: 'Theory & Methods', topics: [['Foundational Theories & Thinkers', 'Medium', 105, 'High', ['Core Frameworks', 'Historical Context', 'Comparative Models']], ['Research Methods, Quantitative Analysis & Application', 'Medium', 105, 'High', ['Qualitative/Quantitative Design', 'Data Interpretation', 'Case Studies']]] }] },
  ], false),
  ES: buildPaperSyllabus('ES', [
    { code: 'ec', name: 'Environmental Chemistry & Microbiology', shortName: 'Chem. & Micro', weightage: 22, difficulty: 'Medium', desc: 'Water/air/soil chemistry, equilibrium, microbial ecology, and biogeochemical cycles.', chapters: [{ name: 'Chemistry & Biology', topics: [['Environmental Chemistry & Equilibria', 'Medium', 90, 'High', ['Acid-Base', 'Redox', 'Atmospheric Reactions']], ['Environmental Microbiology & Ecology', 'Easy', 75, 'High', ['Biogeochemical Cycles', 'Pathogens', 'Population Dynamics']]] }] },
    { code: 'ww', name: 'Water, Wastewater & Air Pollution', shortName: 'Water & Air', weightage: 30, difficulty: 'Medium', desc: 'Treatment processes, hydraulics, BOD kinetics, air dispersion, and noise control.', chapters: [{ name: 'Treatment & Control', topics: [['Water & Wastewater Treatment Systems', 'Medium', 90, 'High', ['Sedimentation', 'Coagulation', 'ASP & Trickling Filter']], ['Air & Noise Pollution Control', 'Medium', 90, 'High', ['Gaussian Plume', 'Cyclones/ESP', 'Decibel Addition']]] }] },
    { code: 'sw', name: 'Solid Waste, Policy & EIA', shortName: 'Waste & Policy', weightage: 20, difficulty: 'Easy', desc: 'Municipal/hazardous waste, environmental laws, EIA, and sustainability.', chapters: [{ name: 'Waste & Governance', topics: [['Solid & Hazardous Waste Management', 'Easy', 75, 'High', ['Landfill Design', 'Composting', 'Incineration']], ['Environmental Laws, Policies & EIA', 'Easy', 75, 'Medium', ['EPA/Air/Water Acts', 'Impact Assessment', 'SDG Targets']]] }] },
  ]),
};

export function getSyllabusForPaper(paperCode?: string): SubjectItem[] {
  if (!paperCode || paperCode === 'CS') return CS_SYLLABUS;
  return OTHER_SYLLABI[paperCode] ?? CS_SYLLABUS;
}

export interface FlatTopicEntry {
  subject: SubjectItem;
  chapterId: string;
  chapterName: string;
  topic: TopicItem;
}

export function getAllTopicsForPaper(paperCode?: string): FlatTopicEntry[] {
  const subjects = getSyllabusForPaper(paperCode);
  const flat: FlatTopicEntry[] = [];
  for (const subject of subjects) {
    for (const chapter of subject.chapters) {
      for (const topic of chapter.topics) {
        flat.push({ subject, chapterId: chapter.id, chapterName: chapter.name, topic });
      }
    }
  }
  return flat;
}

export function findTopicById(paperCode: string, topicId: string) {
  return getAllTopicsForPaper(paperCode).find((t) => t.topic.id === topicId) ?? null;
}
