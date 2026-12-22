import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  FileText,
  KeyRound,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { GATE_PAPERS } from '../data/papers';
import { getSyllabusForPaper } from '../data/syllabus';
import { OFFICIAL_ARCHIVE_DISCOVERED_AT, VERIFIED_OFFICIAL_ARCHIVES } from '../data/verifiedOfficialArchives';
import {
  deletePyqPdfFromStorage,
  fetchAllStudentsAdmin,
  saveDiscoveredPyqBatch,
  triggerGoogleSearchApi,
  triggerPyqDiscoveryApi,
  uploadPyqPdfFile,
  validateHttpsPdfUrl,
  validatePdfFile,
  verifyPyqUrlsApi,
} from '../services/firestoreService';
import { useAppStore } from '../store/useAppStore';
import type {
  DifficultyLevel,
  PyqDocumentRecord,
  PyqDocumentType,
  QuestionType,
  UserProfile,
} from '../types';
import { getRollingPyqYears } from '../utils/examLogic';
import { PdfViewer } from './PdfViewer';

export const AdminView: React.FC = () => {
  const isAdmin = useAppStore((s) => s.isAdmin);
  const customContent = useAppStore((s) => s.customContent);
  const pyqDocuments = useAppStore((s) => s.pyqDocuments);
  const loadingPyqDocs = useAppStore((s) => s.loadingPyqDocs);
  const addAdminContent = useAppStore((s) => s.addAdminContent);
  const deleteAdminContent = useAppStore((s) => s.deleteAdminContent);
  const loadPyqDocuments = useAppStore((s) => s.loadPyqDocuments);
  const addPyqDocument = useAppStore((s) => s.addPyqDocument);
  const updatePyqDocument = useAppStore((s) => s.updatePyqDocument);
  const deletePyqDocument = useAppStore((s) => s.deletePyqDocument);
  const pushToast = useAppStore((s) => s.pushToast);

  const firebaseUser = useAppStore((s) => s.firebaseUser);
  const rollingWindow = useMemo(() => getRollingPyqYears(), []);

  const [tab, setTab] = useState<'discovery' | 'pdfs' | 'content' | 'students' | 'bulk'>('discovery');
  const [students, setStudents] = useState<UserProfile[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);

  // Auto-Discovery Dashboard state
  const [discoveryBranch, setDiscoveryBranch] = useState('CS');
  const [discoveryYear, setDiscoveryYear] = useState(rollingWindow.endYear);
  const [discoveryRunning, setDiscoveryRunning] = useState(false);
  const [lastDiscoveryDate, setLastDiscoveryDate] = useState<string>(OFFICIAL_ARCHIVE_DISCOVERED_AT);
  const [googleCseConfigured, setGoogleCseConfigured] = useState<boolean>(false);
  const [googleCseMessage, setGoogleCseMessage] = useState<string>('');
  const [missingGoogleEnvVars, setMissingGoogleEnvVars] = useState<string[]>([]);
  const [discoveryLog, setDiscoveryLog] = useState<string>('');

  // PYQ PDF form state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [editingDoc, setEditingDoc] = useState<PyqDocumentRecord | null>(null);
  const [pdfPaperCode, setPdfPaperCode] = useState('CS');
  const [pdfYear, setPdfYear] = useState(rollingWindow.endYear);
  const [pdfDocType, setPdfDocType] = useState<PyqDocumentType>('question_paper');
  const [pdfTitle, setPdfTitle] = useState('');
  const [pdfMode, setPdfMode] = useState<'upload' | 'url'>('upload');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [pdfUrlInput, setPdfUrlInput] = useState('');
  const [pdfSourceUrl, setPdfSourceUrl] = useState('');
  const [pdfVerified, setPdfVerified] = useState(true);
  const [pdfSubmitting, setPdfSubmitting] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [pdfFilterPaper, setPdfFilterPaper] = useState('ALL');
  const [previewDoc, setPreviewDoc] = useState<PyqDocumentRecord | null>(null);

  // Add item form (existing customContent questions/notes)
  const [contentType, setContentType] = useState<'pyq' | 'question' | 'topic_note'>('pyq');
  const [paperCode, setPaperCode] = useState('CS');
  const [subjectId, setSubjectId] = useState('cs_em');
  const [examYear, setExamYear] = useState(rollingWindow.endYear);
  const [questionType, setQuestionType] = useState<QuestionType>('MCQ');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('GATE Level');
  const [marks, setMarks] = useState(1);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [optionsText, setOptionsText] = useState('');
  const [correctAnswer, setCorrectAnswer] = useState('0');
  const [solution, setSolution] = useState('');
  const [source, setSource] = useState('');
  const [isVerifiedOfficial, setIsVerifiedOfficial] = useState(true);
  const [bulkJson, setBulkJson] = useState('');

  const subjects = getSyllabusForPaper(paperCode);

  useEffect(() => {
    setSubjectId(subjects[0]?.id || 'cs_em');
  }, [paperCode]);

  useEffect(() => {
    if (!isAdmin || (tab !== 'pdfs' && tab !== 'discovery')) return;
    void loadPyqDocuments(undefined, true);
  }, [isAdmin, tab, loadPyqDocuments]);

  useEffect(() => {
    if (!isAdmin || tab !== 'discovery') return;
    fetch('/api/pyq/health')
      .then((r) => r.json())
      .then((data: {
        googleCseConfigured?: boolean;
        missingGoogleEnvVars?: string[];
        googleCseMessage?: string;
      }) => {
        setGoogleCseConfigured(Boolean(data.googleCseConfigured));
        setMissingGoogleEnvVars(Array.isArray(data.missingGoogleEnvVars) ? data.missingGoogleEnvVars : []);
        setGoogleCseMessage(typeof data.googleCseMessage === 'string' ? data.googleCseMessage : '');
      })
      .catch(() => {
        setGoogleCseConfigured(false);
        setMissingGoogleEnvVars(['GOOGLE_CSE_API_KEY', 'GOOGLE_CSE_CX']);
        setGoogleCseMessage('Could not check Google Custom Search configuration status.');
      });
  }, [isAdmin, tab]);

  useEffect(() => {
    if (!isAdmin || tab !== 'students') return;
    setLoadingStudents(true);
    fetchAllStudentsAdmin()
      .then(setStudents)
      .catch(() => pushToast('error', 'Could not load students list.'))
      .finally(() => setLoadingStudents(false));
  }, [isAdmin, tab, pushToast]);

  const filteredPdfDocs = useMemo(() => {
    if (pdfFilterPaper === 'ALL') return pyqDocuments;
    return pyqDocuments.filter((d) => d.paperCode === pdfFilterPaper);
  }, [pyqDocuments, pdfFilterPaper]);

  const discoveryStats = useMemo(() => {
    const mergedMap = new Map<string, PyqDocumentRecord>();
    let duplicateCount = 0;
    for (const d of VERIFIED_OFFICIAL_ARCHIVES) {
      mergedMap.set(`${d.examinationYear}_${d.paperSet || d.paperCode}_${d.documentType}`, d);
    }
    const seenFs = new Set<string>();
    for (const d of pyqDocuments) {
      const k = `${d.examinationYear}_${d.paperSet || d.paperCode}_${d.documentType}`;
      if (seenFs.has(k)) duplicateCount++;
      seenFs.add(k);
      mergedMap.set(k, d);
    }
    const all = Array.from(mergedMap.values());
    const verifiedOfficialPapers = all.filter(
      (d) => d.documentType === 'question_paper' && (d.isVerifiedOfficial || d.verificationStatus === 'verified_official')
    ).length;
    const verifiedKeys = all.filter(
      (d) => d.documentType === 'answer_key' && (d.isVerifiedOfficial || d.verificationStatus === 'verified_official')
    ).length;
    const brokenLinks = all.filter((d) => d.isBroken || d.verificationStatus === 'broken').length;
    const awaitingVerification = all.filter((d) => d.verificationStatus === 'pending_review');

    const expectedTotalPaperSlots = GATE_PAPERS.length * rollingWindow.years.length;
    const coveredPaperYearSet = new Set(
      all
        .filter((d) => d.documentType === 'question_paper' && rollingWindow.years.includes(d.examinationYear))
        .map((d) => `${d.paperCode}_${d.examinationYear}`)
    );
    const missingPapers = Math.max(0, expectedTotalPaperSlots - coveredPaperYearSet.size);

    return {
      totalDiscovered: all.length,
      verifiedOfficialPapers,
      verifiedKeys,
      missingPapers,
      brokenLinks,
      duplicateCount,
      awaitingVerification,
      allMerged: all,
    };
  }, [pyqDocuments, rollingWindow.years]);

  if (!isAdmin) {
    return (
      <div className="bg-white border border-[#E6E1F2] rounded-2xl p-10 text-center max-w-lg mx-auto">
        <ShieldCheck className="w-8 h-8 text-[#C03E3E] mx-auto mb-3" />
        <h1 className="font-display text-lg font-bold text-[#242234]">Administrator Access Required</h1>
        <p className="text-sm text-[#777486] mt-2">
          This console is protected by Firestore security rules and accessible only to authorized administrators.
        </p>
      </div>
    );
  }

  if (previewDoc) {
    return <PdfViewer document={previewDoc} onBack={() => setPreviewDoc(null)} />;
  }

  const resetPdfForm = () => {
    setEditingDoc(null);
    setPdfTitle('');
    setSelectedFile(null);
    setPdfUrlInput('');
    setPdfSourceUrl('');
    setPdfVerified(true);
    setUploadPercent(0);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleStartEdit = (doc: PyqDocumentRecord) => {
    setEditingDoc(doc);
    setPdfPaperCode(doc.paperCode);
    setPdfYear(doc.examinationYear);
    setPdfDocType(doc.documentType);
    setPdfTitle(doc.documentTitle);
    setPdfSourceUrl(doc.sourceUrl || '');
    setPdfVerified(doc.isVerifiedOfficial);
    setPdfUrlInput(doc.pdfUrl);
    setSelectedFile(null);
    setPdfMode('url');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const err = validatePdfFile(file);
    if (err) {
      pushToast('error', err);
      e.target.value = '';
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
    if (!pdfTitle.trim()) {
      const kind = pdfDocType === 'question_paper' ? 'Question Paper' : 'Answer Key';
      setPdfTitle(`GATE ${pdfPaperCode} ${pdfYear} ${kind}`);
    }
  };

  const handleSavePdfDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    const paperMeta = GATE_PAPERS.find((p) => p.code === pdfPaperCode) ?? GATE_PAPERS[0];
    const resolvedTitle =
      pdfTitle.trim() ||
      `GATE ${pdfPaperCode} ${pdfYear} ${
        pdfDocType === 'question_paper' ? 'Question Paper' : 'Answer Key'
      }`;

    if (pdfYear < 1990 || pdfYear > 2100) {
      pushToast('error', 'Enter a valid GATE examination year (1990–2100).');
      return;
    }
    if (pdfSourceUrl.trim()) {
      const srcErr = validateHttpsPdfUrl(pdfSourceUrl);
      if (srcErr) {
        pushToast('error', `Source URL: ${srcErr}`);
        return;
      }
    }

    setPdfSubmitting(true);
    setUploadPercent(0);
    try {
      let nextPdfUrl = editingDoc?.pdfUrl || '';
      let nextStoragePath = editingDoc?.storagePath;
      let oldStorageToDelete: string | undefined;

      if (pdfMode === 'upload' && selectedFile) {
        const uploaded = await uploadPyqPdfFile(
          selectedFile,
          pdfPaperCode,
          pdfYear,
          pdfDocType,
          setUploadPercent
        );
        if (editingDoc?.storagePath && editingDoc.storagePath !== uploaded.storagePath) {
          oldStorageToDelete = editingDoc.storagePath;
        }
        nextPdfUrl = uploaded.pdfUrl;
        nextStoragePath = uploaded.storagePath;
      } else if (pdfMode === 'url' && pdfUrlInput.trim()) {
        const urlErr = validateHttpsPdfUrl(pdfUrlInput);
        if (urlErr) {
          pushToast('error', urlErr);
          setPdfSubmitting(false);
          return;
        }
        if (editingDoc?.storagePath && pdfUrlInput.trim() !== editingDoc.pdfUrl) {
          oldStorageToDelete = editingDoc.storagePath;
          nextStoragePath = '';
        }
        nextPdfUrl = pdfUrlInput.trim();
      } else if (!editingDoc) {
        pushToast('error', pdfMode === 'upload' ? 'Select a .pdf file to upload.' : 'Enter a valid https:// PDF URL.');
        setPdfSubmitting(false);
        return;
      }

      if (editingDoc) {
        await updatePyqDocument(editingDoc.paperId, {
          branch: paperMeta.name,
          paperCode: pdfPaperCode,
          examinationYear: pdfYear,
          documentType: pdfDocType,
          documentTitle: resolvedTitle,
          pdfUrl: nextPdfUrl,
          ...(nextStoragePath !== undefined ? { storagePath: nextStoragePath } : {}),
          isVerifiedOfficial: pdfVerified,
          sourceUrl: pdfSourceUrl.trim(),
        });
        if (oldStorageToDelete) {
          await deletePyqPdfFromStorage(oldStorageToDelete);
        }
      } else {
        await addPyqDocument({
          branch: paperMeta.name,
          paperCode: pdfPaperCode,
          examinationYear: pdfYear,
          documentType: pdfDocType,
          documentTitle: resolvedTitle,
          pdfUrl: nextPdfUrl,
          ...(nextStoragePath ? { storagePath: nextStoragePath } : {}),
          isVerifiedOfficial: pdfVerified,
          sourceUrl: pdfSourceUrl.trim(),
        });
      }

      resetPdfForm();
    } catch (err) {
      pushToast(
        'error',
        err instanceof Error ? err.message : 'Could not save PDF document. Check permissions and try again.'
      );
    } finally {
      setPdfSubmitting(false);
    }
  };

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      pushToast('error', 'Title and question/note body are required.');
      return;
    }
    const opts = optionsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 6);

    try {
      await addAdminContent({
        contentType,
        paperCode,
        subjectId,
        examYear,
        questionType,
        difficulty,
        marks,
        negativeMarks: questionType === 'MCQ' ? (marks === 2 ? 0.67 : 0.33) : 0,
        title: title.trim(),
        body: body.trim(),
        options: opts,
        correctAnswer: correctAnswer.trim(),
        solution: solution.trim(),
        isVerifiedOfficial,
        source: source.trim() || (isVerifiedOfficial ? `Official GATE ${paperCode} ${examYear}` : 'Admin Curated'),
      });
      setTitle('');
      setBody('');
      setOptionsText('');
      setSolution('');
      setSource('');
    } catch {
      pushToast('error', 'Could not save entry. Verify admin permissions in Firestore.');
    }
  };

  const handleBulkImport = async () => {
    try {
      const parsed = JSON.parse(bulkJson);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        pushToast('error', 'Provide a non-empty JSON array of PYQ objects.');
        return;
      }
      let added = 0;
      for (const item of parsed.slice(0, 20)) {
        if (!item.title || !item.body || !item.paperCode) continue;
        await addAdminContent({
          contentType: 'pyq',
          paperCode: String(item.paperCode).toUpperCase().slice(0, 8),
          subjectId: String(item.subjectId || `${String(item.paperCode).toLowerCase()}_ga`),
          examYear: Number(item.examYear) || rollingWindow.endYear,
          questionType: (item.questionType as QuestionType) || 'MCQ',
          difficulty: (item.difficulty as DifficultyLevel) || 'GATE Level',
          marks: Number(item.marks) || 1,
          negativeMarks: Number(item.negativeMarks) || 0.33,
          title: String(item.title),
          body: String(item.body),
          options: Array.isArray(item.options) ? item.options.map(String) : [],
          correctAnswer: String(item.correctAnswer ?? '0'),
          solution: String(item.solution ?? ''),
          isVerifiedOfficial: Boolean(item.isVerifiedOfficial ?? true),
          source: String(item.source ?? 'Admin Bulk Dataset Import'),
        });
        added++;
      }
      pushToast('success', `Imported ${added} verified dataset entries.`);
      setBulkJson('');
    } catch {
      pushToast('error', 'Invalid JSON format. Please check your payload.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#242234]">Admin Dashboard</h1>
        <p className="text-sm text-[#777486] mt-1">
          Upload and manage official year-wise GATE PDF question papers, matched answer keys, practice items, and student records.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-[#E6E1F2] rounded-xl w-fit max-w-full">
        {([
          ['discovery', 'Auto Discovery'],
          ['pdfs', `PYQ PDFs (${pyqDocuments.length})`],
          ['content', `Questions & Notes (${customContent.length})`],
          ['bulk', 'Bulk JSON Import'],
          ['students', 'Registered Students'],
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

      {tab === 'discovery' && (
        <div className="space-y-6">
          {/* Discovery KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 tabular-nums">
            <div className="bg-white border border-[#E6E1F2] rounded-2xl p-4">
              <div className="text-xs text-[#858194]">Total Discovered PDFs</div>
              <div className="font-mono text-2xl font-bold text-[#272438] mt-1">
                {discoveryStats.totalDiscovered}
              </div>
              <div className="text-[11px] text-[#858194] mt-1">
                Last run: {new Date(lastDiscoveryDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
              </div>
            </div>
            <div className="bg-white border border-[#E6E1F2] rounded-2xl p-4">
              <div className="text-xs text-[#858194]">Verified Official Papers</div>
              <div className="font-mono text-2xl font-bold text-[#1E8259] mt-1">
                {discoveryStats.verifiedOfficialPapers}
              </div>
              <div className="text-[11px] text-[#858194] mt-1">
                {discoveryStats.verifiedKeys} verified answer keys
              </div>
            </div>
            <div className="bg-white border border-[#E6E1F2] rounded-2xl p-4">
              <div className="text-xs text-[#858194]">Missing (15-Yr Window)</div>
              <div className="font-mono text-2xl font-bold text-[#B86B14] mt-1">
                {discoveryStats.missingPapers}
              </div>
              <div className="text-[11px] text-[#858194] mt-1">
                {discoveryStats.awaitingVerification.length} awaiting review
              </div>
            </div>
            <div className="bg-white border border-[#E6E1F2] rounded-2xl p-4">
              <div className="text-xs text-[#858194]">Broken / Duplicates</div>
              <div className="font-mono text-2xl font-bold text-[#C03E3E] mt-1">
                {discoveryStats.brokenLinks} / {discoveryStats.duplicateCount}
              </div>
              <div className="text-[11px] text-[#858194] mt-1">
                Google CSE: {googleCseConfigured ? 'Configured' : 'Not set (IIT archives active)'}
              </div>
            </div>
          </div>

          {/* Discovery Controls */}
          <div className="bg-white border border-[#E6E1F2] rounded-2xl p-6 space-y-5">
            <div>
              <h2 className="font-display text-base font-semibold text-[#272438]">
                Automatic Official GATE Archive Discovery
              </h2>
              <p className="text-xs text-[#858194] mt-1">
                Scans <span className="font-mono">gate2027.iitm.ac.in</span>, <span className="font-mono">gate2026.iitg.ac.in</span>, and <span className="font-mono">gate2024.iisc.ac.in</span>, plus Google Custom Search through a protected server route when configured.
              </p>
            </div>

            {!googleCseConfigured && (
              <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#FDF4E7] border border-[#F3DCBA] text-xs text-[#6B4411]">
                <AlertCircle className="w-4 h-4 text-[#B86B14] shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  <span className="font-semibold text-[#4A2E08]">Google Custom Search not configured:</span>{' '}
                  {googleCseMessage ||
                    `Set ${missingGoogleEnvVars.length ? missingGoogleEnvVars.join(' and ') : 'GOOGLE_CSE_API_KEY and GOOGLE_CSE_CX'} in server environment settings to enable Google Search paper discovery.`}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <select
                value={discoveryBranch}
                onChange={(e) => setDiscoveryBranch(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[#E6E1F2] text-xs bg-white"
              >
                {GATE_PAPERS.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.code} — {p.shortName}
                  </option>
                ))}
              </select>

              <input
                type="number"
                min={1990}
                max={2027}
                value={discoveryYear}
                onChange={(e) => setDiscoveryYear(Number(e.target.value))}
                className="px-3 py-2 rounded-xl border border-[#E6E1F2] font-mono text-xs tabular-nums"
              />

              <button
                type="button"
                disabled={discoveryRunning}
                onClick={async () => {
                  if (!firebaseUser) return;
                  setDiscoveryRunning(true);
                  setDiscoveryLog('Scanning official GATE organizing portals...');
                  try {
                    const result = await triggerPyqDiscoveryApi({ useGoogleSearch: googleCseConfigured });
                    const saved = await saveDiscoveredPyqBatch(firebaseUser.uid, result.documents);
                    setLastDiscoveryDate(result.discoveredAt);
                    setDiscoveryLog(
                      `Discovered ${result.totalDiscovered} official PDFs and synced ${saved} metadata records to Firestore.`
                    );
                    await loadPyqDocuments(undefined, true);
                    pushToast('success', `Discovery synced ${saved} official PDF records.`);
                  } catch (err) {
                    const msg = err instanceof Error ? err.message : 'Discovery failed.';
                    setDiscoveryLog(msg);
                    pushToast('error', msg);
                  } finally {
                    setDiscoveryRunning(false);
                  }
                }}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] disabled:opacity-60 text-white text-xs font-medium whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {discoveryRunning ? 'Discovering...' : 'Discover All Papers'}
              </button>

              <button
                type="button"
                disabled={discoveryRunning}
                onClick={async () => {
                  if (!firebaseUser) return;
                  setDiscoveryRunning(true);
                  setDiscoveryLog(`Scanning official portals for GATE ${discoveryBranch}...`);
                  try {
                    const result = await triggerPyqDiscoveryApi({
                      paperCode: discoveryBranch,
                      useGoogleSearch: googleCseConfigured,
                    });
                    const saved = await saveDiscoveredPyqBatch(firebaseUser.uid, result.documents);
                    setLastDiscoveryDate(result.discoveredAt);
                    setDiscoveryLog(
                      `Synced ${saved} official PDFs for GATE ${discoveryBranch} (Google CSE matches: ${result.googleCseCount}).`
                    );
                    await loadPyqDocuments(undefined, true);
                    pushToast('success', `Synced ${saved} GATE ${discoveryBranch} PDFs.`);
                  } catch (err) {
                    const msg = err instanceof Error ? err.message : 'Branch discovery failed.';
                    setDiscoveryLog(msg);
                    pushToast('error', msg);
                  } finally {
                    setDiscoveryRunning(false);
                  }
                }}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#F0EBFA] hover:bg-[#E2D8F7] text-[#272438] text-xs font-medium whitespace-nowrap"
              >
                Discover Branch ({discoveryBranch})
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={discoveryRunning}
                onClick={async () => {
                  if (!firebaseUser) return;
                  setDiscoveryRunning(true);
                  setDiscoveryLog(`Scanning for GATE ${discoveryYear} papers...`);
                  try {
                    const result = await triggerPyqDiscoveryApi({
                      year: discoveryYear,
                      useGoogleSearch: googleCseConfigured,
                    });
                    const saved = await saveDiscoveredPyqBatch(firebaseUser.uid, result.documents);
                    setLastDiscoveryDate(result.discoveredAt);
                    setDiscoveryLog(`Synced ${saved} official PDFs for year ${discoveryYear}.`);
                    await loadPyqDocuments(undefined, true);
                    pushToast('success', `Synced ${saved} papers for ${discoveryYear}.`);
                  } catch (err) {
                    setDiscoveryLog(err instanceof Error ? err.message : 'Year discovery failed.');
                  } finally {
                    setDiscoveryRunning(false);
                  }
                }}
                className="px-3.5 py-2 rounded-xl border border-[#E6E1F2] bg-white hover:bg-[#F8F7FC] text-xs font-medium text-[#272438]"
              >
                Discover Year ({discoveryYear})
              </button>

              <button
                type="button"
                disabled={discoveryRunning}
                onClick={async () => {
                  if (!firebaseUser) return;
                  setDiscoveryRunning(true);
                  setDiscoveryLog(`Searching Google for validated GATE ${discoveryBranch} ${discoveryYear} PDFs...`);
                  try {
                    const res = await triggerGoogleSearchApi({
                      paperCode: discoveryBranch,
                      year: discoveryYear,
                      docType: 'all',
                    });
                    if (!res.configured) {
                      setGoogleCseConfigured(false);
                      setMissingGoogleEnvVars(res.missingEnvVars);
                      setGoogleCseMessage(res.message);
                      setDiscoveryLog(res.message);
                      pushToast('info', 'Google Custom Search credentials are not configured.');
                      return;
                    }
                    const saved = res.documents.length > 0
                      ? await saveDiscoveredPyqBatch(firebaseUser.uid, res.documents)
                      : 0;
                    setDiscoveryLog(
                      `Google Search verified ${res.totalFound} PDF(s) (${res.rejectedCount} invalid/broken skipped), saved ${saved} record(s).`
                    );
                    if (saved > 0) {
                      await loadPyqDocuments(undefined, true);
                      pushToast('success', `Added ${saved} validated PDF(s) from Google Search.`);
                    } else {
                      pushToast('info', res.message || 'No new valid PDFs found.');
                    }
                  } catch (err) {
                    const msg = err instanceof Error ? err.message : 'Google Search failed.';
                    setDiscoveryLog(msg);
                    pushToast('error', msg);
                  } finally {
                    setDiscoveryRunning(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E6E1F2] bg-[#F0EBFA] hover:bg-[#E2D8F7] text-xs font-medium text-[#272438] disabled:opacity-60"
              >
                <Search className="w-3.5 h-3.5 text-[#6E4FBC]" />
                Search Google ({discoveryBranch} {discoveryYear})
              </button>

              <button
                type="button"
                disabled={discoveryRunning}
                onClick={async () => {
                  setDiscoveryRunning(true);
                  const targets = discoveryStats.allMerged
                    .filter((d) => d.paperCode === discoveryBranch)
                    .slice(0, 25);
                  setDiscoveryLog(`Checking HTTP & PDF headers for ${targets.length} GATE ${discoveryBranch} links...`);
                  try {
                    const resp = await verifyPyqUrlsApi(targets.map((t) => t.pdfUrl));
                    const brokenCount = resp.results.filter((r) => !r.ok || !r.isPdf).length;
                    setDiscoveryLog(
                      `Verified ${resp.results.length} URLs for GATE ${discoveryBranch}: ${resp.results.length - brokenCount} valid PDFs, ${brokenCount} broken.`
                    );
                    pushToast('success', `Link check complete: ${brokenCount} broken.`);
                  } catch (err) {
                    setDiscoveryLog(err instanceof Error ? err.message : 'Verification failed.');
                  } finally {
                    setDiscoveryRunning(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E6E1F2] bg-white hover:bg-[#F8F7FC] text-xs font-medium text-[#272438]"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#6E4FBC]" />
                Refresh Broken Links
              </button>

              <button
                type="button"
                disabled={discoveryRunning}
                onClick={async () => {
                  setDiscoveryRunning(true);
                  const keys = discoveryStats.allMerged
                    .filter((d) => d.documentType === 'answer_key' && d.paperCode === discoveryBranch)
                    .slice(0, 25);
                  setDiscoveryLog(`Rechecking ${keys.length} answer key PDFs for GATE ${discoveryBranch}...`);
                  try {
                    const resp = await verifyPyqUrlsApi(keys.map((k) => k.pdfUrl));
                    const okCount = resp.results.filter((r) => r.ok && r.isPdf).length;
                    setDiscoveryLog(`Answer key check: ${okCount}/${resp.results.length} valid PDFs.`);
                    pushToast('success', `Answer keys verified: ${okCount}/${resp.results.length}.`);
                  } catch (err) {
                    setDiscoveryLog(err instanceof Error ? err.message : 'Key check failed.');
                  } finally {
                    setDiscoveryRunning(false);
                  }
                }}
                className="px-3.5 py-2 rounded-xl border border-[#E6E1F2] bg-white hover:bg-[#F8F7FC] text-xs font-medium text-[#272438]"
              >
                Recheck Answer Keys
              </button>

              <button
                type="button"
                disabled={discoveryRunning || discoveryStats.duplicateCount === 0}
                onClick={async () => {
                  setDiscoveryRunning(true);
                  try {
                    const seen = new Set<string>();
                    let removed = 0;
                    for (const d of pyqDocuments) {
                      const k = `${d.examinationYear}_${d.paperSet || d.paperCode}_${d.documentType}`;
                      if (seen.has(k)) {
                        await deletePyqDocument(d.paperId, d.storagePath);
                        removed++;
                      } else {
                        seen.add(k);
                      }
                    }
                    setDiscoveryLog(`Removed ${removed} duplicate Firestore document${removed === 1 ? '' : 's'}.`);
                    pushToast('success', `Removed ${removed} duplicates.`);
                  } finally {
                    setDiscoveryRunning(false);
                  }
                }}
                className="px-3.5 py-2 rounded-xl border border-[#E6E1F2] bg-white hover:bg-[#FDECEC] text-xs font-medium text-[#C03E3E] disabled:opacity-50"
              >
                Remove Duplicates ({discoveryStats.duplicateCount})
              </button>
            </div>

            {discoveryLog && (
              <div className="p-3.5 rounded-xl bg-[#F8F7FC] border border-[#E6E1F2] text-xs font-mono text-[#272438]">
                {discoveryLog}
              </div>
            )}
          </div>

          {/* Pending Approval Queue (for alternative-source documents) */}
          <div className="bg-white border border-[#E6E1F2] rounded-2xl overflow-hidden">
            <div className="px-6 py-4 bg-[#F8F7FC] border-b border-[#E6E1F2]">
              <h3 className="font-display text-sm font-semibold text-[#272438]">
                Alternative-Source Documents Awaiting Review ({discoveryStats.awaitingVerification.length})
              </h3>
            </div>
            {discoveryStats.awaitingVerification.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#858194]">
                No alternative-source documents awaiting approval. Official IIT/IISc documents are auto-verified.
              </div>
            ) : (
              <div className="divide-y divide-[#F0EDF8]">
                {discoveryStats.awaitingVerification.map((doc) => (
                  <div key={doc.paperId} className="px-6 py-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs text-[#858194]">
                        GATE {doc.paperSet || doc.paperCode} {doc.examinationYear} · {doc.sourceDomain}
                      </div>
                      <div className="text-sm font-medium text-[#272438]">{doc.documentTitle}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewDoc(doc)}
                        className="px-3 py-1.5 rounded-lg border border-[#E6E1F2] text-xs font-medium text-[#272438]"
                      >
                        Preview
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void updatePyqDocument(doc.paperId, {
                            verificationStatus: 'approved_alternative',
                            isBroken: false,
                          })
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EAF6F0] text-[#1E8259] text-xs font-medium"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'pdfs' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Upload / Edit PDF Form */}
          <form
            onSubmit={handleSavePdfDocument}
            className="xl:col-span-5 bg-white border border-[#E6E1F2] rounded-2xl p-6 space-y-4 h-fit"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-[#242234]">
                {editingDoc ? 'Edit / Replace PYQ PDF' : 'Upload PYQ Paper or Answer Key'}
              </h2>
              {editingDoc && (
                <button
                  type="button"
                  onClick={resetPdfForm}
                  className="inline-flex items-center gap-1 text-xs text-[#777486] hover:text-[#242234]"
                >
                  <X className="w-3.5 h-3.5" /> Cancel
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="admin-pdf-paper" className="block text-xs font-medium text-[#242234] mb-1">
                  GATE Branch
                </label>
                <select
                  id="admin-pdf-paper"
                  value={pdfPaperCode}
                  onChange={(e) => setPdfPaperCode(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E6E1F2] text-xs bg-white focus:outline-none focus:border-[#9275D8]"
                >
                  {GATE_PAPERS.map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.code} — {p.shortName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="admin-pdf-year" className="block text-xs font-medium text-[#242234] mb-1">
                  Exam Year
                </label>
                <input
                  id="admin-pdf-year"
                  type="number"
                  min={1990}
                  max={2100}
                  value={pdfYear}
                  onChange={(e) => setPdfYear(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-[#E6E1F2] font-mono text-xs tabular-nums focus:outline-none focus:border-[#9275D8]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="admin-pdf-type" className="block text-xs font-medium text-[#242234] mb-1">
                Document Type
              </label>
              <select
                id="admin-pdf-type"
                value={pdfDocType}
                onChange={(e) => setPdfDocType(e.target.value as PyqDocumentType)}
                className="w-full px-3 py-2 rounded-xl border border-[#E6E1F2] text-xs bg-white focus:outline-none focus:border-[#9275D8]"
              >
                <option value="question_paper">Question Paper PDF</option>
                <option value="answer_key">Official Answer Key PDF</option>
              </select>
            </div>

            <div>
              <label htmlFor="admin-pdf-title" className="block text-xs font-medium text-[#242234] mb-1">
                Document Title
              </label>
              <input
                id="admin-pdf-title"
                type="text"
                value={pdfTitle}
                onChange={(e) => setPdfTitle(e.target.value)}
                placeholder={`GATE ${pdfPaperCode} ${pdfYear} ${pdfDocType === 'question_paper' ? 'Question Paper' : 'Answer Key'}`}
                className="w-full px-3.5 py-2 rounded-xl border border-[#E6E1F2] text-xs focus:outline-none focus:border-[#9275D8]"
              />
            </div>

            {/* Source toggle: File upload vs verified HTTPS URL */}
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1 p-1 bg-[#F8F7FC] border border-[#E6E1F2] rounded-xl w-full">
                <button
                  type="button"
                  onClick={() => setPdfMode('upload')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    pdfMode === 'upload' ? 'bg-white text-[#242234] shadow-xs' : 'text-[#777486]'
                  }`}
                >
                  Upload PDF File
                </button>
                <button
                  type="button"
                  onClick={() => setPdfMode('url')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    pdfMode === 'url' ? 'bg-white text-[#242234] shadow-xs' : 'text-[#777486]'
                  }`}
                >
                  Verified HTTPS URL
                </button>
              </div>

              {pdfMode === 'upload' ? (
                <div className="p-4 rounded-xl border border-dashed border-[#C7BCE6] bg-[#FCFBFE] space-y-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={handleFileChange}
                    className="block w-full text-xs text-[#4C495C] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-[#EDE7FA] file:text-[#242234] hover:file:bg-[#E1D7F7]"
                  />
                  <p className="text-[11px] text-[#777486]">
                    PDF only · max 25 MB. Stored in Firebase Storage under{' '}
                    <span className="font-mono">pyq_pdfs/{pdfPaperCode}/{pdfYear}/</span>.
                    {editingDoc ? ' Leave empty to keep the current PDF.' : ''}
                  </p>
                  {selectedFile && (
                    <p className="text-xs font-medium text-[#1E8259] truncate">
                      Ready: {selectedFile.name} ({(selectedFile.size / (1024 * 1024)).toFixed(2)} MB)
                    </p>
                  )}
                  {pdfSubmitting && uploadPercent > 0 && (
                    <div className="space-y-1">
                      <div className="h-1.5 bg-[#EDE7FA] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#9275D8] transition-all"
                          style={{ width: `${uploadPercent}%` }}
                        />
                      </div>
                      <p className="text-[11px] font-mono text-[#6E4FBC] tabular-nums">
                        Uploading {uploadPercent}%
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  <label htmlFor="admin-pdf-url" className="block text-[11px] text-[#777486] mb-1">
                    Direct PDF URL (must start with https://)
                  </label>
                  <input
                    id="admin-pdf-url"
                    type="url"
                    value={pdfUrlInput}
                    onChange={(e) => setPdfUrlInput(e.target.value)}
                    placeholder="https://gate2025.iitr.ac.in/..."
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E6E1F2] font-mono text-xs focus:outline-none focus:border-[#9275D8]"
                  />
                </div>
              )}
            </div>

            <div>
              <label htmlFor="admin-pdf-source" className="block text-xs font-medium text-[#242234] mb-1">
                Official Source Page URL (Optional)
              </label>
              <input
                id="admin-pdf-source"
                type="url"
                value={pdfSourceUrl}
                onChange={(e) => setPdfSourceUrl(e.target.value)}
                placeholder="https://gate2025.iitr.ac.in/question-papers"
                className="w-full px-3.5 py-2 rounded-xl border border-[#E6E1F2] font-mono text-xs focus:outline-none focus:border-[#9275D8]"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-[#242234] cursor-pointer">
              <input
                type="checkbox"
                checked={pdfVerified}
                onChange={(e) => setPdfVerified(e.target.checked)}
                className="accent-[#9275D8]"
              />
              Mark as Verified Official GATE Document
            </label>

            <button
              type="submit"
              disabled={pdfSubmitting}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] disabled:opacity-60 text-white text-sm font-medium transition-colors"
            >
              <Upload className="w-4 h-4" />
              {pdfSubmitting
                ? 'Saving PDF...'
                : editingDoc
                  ? 'Save Changes'
                  : 'Publish PDF Document'}
            </button>
          </form>

          {/* Uploaded PDFs Directory */}
          <div className="xl:col-span-7 bg-white border border-[#E6E1F2] rounded-2xl overflow-hidden">
            <div className="px-6 py-4 bg-[#F8F7FC] border-b border-[#E6E1F2] flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-sm font-semibold text-[#242234]">
                Managed PDF Documents ({filteredPdfDocs.length})
              </h2>
              <select
                value={pdfFilterPaper}
                onChange={(e) => setPdfFilterPaper(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-[#E6E1F2] bg-white text-xs text-[#242234] focus:outline-none focus:border-[#9275D8]"
              >
                <option value="ALL">All Branches</option>
                {GATE_PAPERS.map((p) => (
                  <option key={p.code} value={p.code}>
                    GATE {p.code}
                  </option>
                ))}
              </select>
            </div>

            {loadingPyqDocs ? (
              <div className="p-10 text-center text-sm text-[#777486]">
                Loading PDF records...
              </div>
            ) : filteredPdfDocs.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#777486]">
                No PYQ PDF documents uploaded yet. Add a question paper or answer key on the left.
              </div>
            ) : (
              <div className="divide-y divide-[#F0EDF8]">
                {filteredPdfDocs.map((doc) => (
                  <div
                    key={doc.paperId}
                    className="px-6 py-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#777486] tabular-nums">
                        <span className="font-mono font-semibold text-[#242234]">
                          GATE {doc.paperCode} {doc.examinationYear}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          {doc.documentType === 'question_paper' ? (
                            <>
                              <FileText className="w-3 h-3 text-[#6E4FBC]" /> Question Paper
                            </>
                          ) : (
                            <>
                              <KeyRound className="w-3 h-3 text-[#6E4FBC]" /> Answer Key
                            </>
                          )}
                        </span>
                        {doc.isVerifiedOfficial && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#1E8259] font-medium">Official</span>
                          </>
                        )}
                      </div>
                      <div className="text-sm font-medium text-[#242234] mt-0.5 truncate">
                        {doc.documentTitle}
                      </div>
                      <div className="text-[11px] text-[#777486] truncate font-mono mt-0.5">
                        {doc.storagePath ? `Storage: ${doc.storagePath}` : doc.pdfUrl}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPreviewDoc(doc)}
                        className="p-2 rounded-lg border border-[#E6E1F2] bg-white hover:bg-[#EDE7FA] text-[#6E4FBC]"
                        title="Preview PDF"
                        aria-label={`Preview ${doc.documentTitle}`}
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStartEdit(doc)}
                        className="p-2 rounded-lg border border-[#E6E1F2] bg-white hover:bg-[#EDE7FA] text-[#242234]"
                        title="Edit details or replace PDF"
                        aria-label={`Edit ${doc.documentTitle}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deletePyqDocument(doc.paperId, doc.storagePath)}
                        className="p-2 rounded-lg border border-[#E6E1F2] bg-white hover:bg-[#FDECEC] text-[#C03E3E]"
                        title="Delete PDF document"
                        aria-label={`Delete ${doc.documentTitle}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'content' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <form onSubmit={handleCreateItem} className="xl:col-span-5 bg-white border border-[#E6E1F2] rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-[#242234]">Add Official PYQ / Question / Note</h2>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#242234] mb-1">Type</label>
                <select value={contentType} onChange={(e) => setContentType(e.target.value as 'pyq' | 'question' | 'topic_note')} className="w-full px-3 py-2 rounded-xl border border-[#E6E1F2] text-xs bg-white">
                  <option value="pyq">Official PYQ</option>
                  <option value="question">Practice Question</option>
                  <option value="topic_note">Study Note</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#242234] mb-1">GATE Paper</label>
                <select value={paperCode} onChange={(e) => setPaperCode(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#E6E1F2] text-xs bg-white">
                  {GATE_PAPERS.map((p) => (
                    <option key={p.code} value={p.code}>{p.code}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#242234] mb-1">Subject</label>
                <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#E6E1F2] text-xs bg-white">
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>{s.shortName}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#242234] mb-1">Exam Year</label>
                <input type="number" value={examYear} onChange={(e) => setExamYear(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-[#E6E1F2] font-mono text-xs tabular-nums" />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <select value={questionType} onChange={(e) => setQuestionType(e.target.value as QuestionType)} className="px-2.5 py-2 rounded-xl border border-[#E6E1F2] text-xs bg-white">
                <option value="MCQ">MCQ</option>
                <option value="MSQ">MSQ</option>
                <option value="NAT">NAT</option>
              </select>
              <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)} className="px-2.5 py-2 rounded-xl border border-[#E6E1F2] text-xs bg-white">
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
                <option value="GATE Level">GATE Level</option>
              </select>
              <select value={marks} onChange={(e) => setMarks(Number(e.target.value))} className="px-2.5 py-2 rounded-xl border border-[#E6E1F2] text-xs bg-white">
                <option value={1}>1 Mark</option>
                <option value={2}>2 Marks</option>
              </select>
            </div>

            <input type="text" placeholder="Short title / Topic tag" value={title} onChange={(e) => setTitle(e.target.value)} className="w-full px-3.5 py-2 rounded-xl border border-[#E6E1F2] text-xs" />
            <textarea rows={3} placeholder="Exact question text or study note body" value={body} onChange={(e) => setBody(e.target.value)} className="w-full px-3.5 py-2 rounded-xl border border-[#E6E1F2] text-xs" />
            {contentType !== 'topic_note' && questionType !== 'NAT' && (
              <textarea rows={3} placeholder="Options (one per line, up to 4)" value={optionsText} onChange={(e) => setOptionsText(e.target.value)} className="w-full px-3.5 py-2 rounded-xl border border-[#E6E1F2] text-xs" />
            )}
            {contentType !== 'topic_note' && (
              <div className="grid grid-cols-2 gap-3">
                <input type="text" placeholder="Answer (e.g. 0 or 0,2 or 42.5)" value={correctAnswer} onChange={(e) => setCorrectAnswer(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#E6E1F2] font-mono text-xs" />
                <input type="text" placeholder="Source citation" value={source} onChange={(e) => setSource(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#E6E1F2] text-xs" />
              </div>
            )}
            <textarea rows={2} placeholder="Official explanation / detailed solution" value={solution} onChange={(e) => setSolution(e.target.value)} className="w-full px-3.5 py-2 rounded-xl border border-[#E6E1F2] text-xs" />

            <label className="flex items-center gap-2 text-xs text-[#242234] cursor-pointer">
              <input type="checkbox" checked={isVerifiedOfficial} onChange={(e) => setIsVerifiedOfficial(e.target.checked)} className="accent-[#9275D8]" />
              Mark as Verified Official GATE Question Paper Item
            </label>

            <button type="submit" className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] text-white text-sm font-medium">
              <Plus className="w-4 h-4" /> Save Entry to Firestore
            </button>
          </form>

          <div className="xl:col-span-7 bg-white border border-[#E6E1F2] rounded-2xl overflow-hidden">
            <div className="px-6 py-4 bg-[#F8F7FC] border-b border-[#E6E1F2]">
              <h2 className="font-display text-sm font-semibold text-[#242234]">
                Published Entries ({customContent.length})
              </h2>
            </div>
            {customContent.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#777486]">
                No admin-uploaded practice questions or notes yet. Add an item on the left or bulk import JSON.
              </div>
            ) : (
              <div className="divide-y divide-[#F0EDF8]">
                {customContent.map((item) => (
                  <div key={item.id} className="px-6 py-4 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-xs text-[#777486]">
                        {item.paperCode} {item.examYear} · {item.contentType.toUpperCase()} · {item.isVerifiedOfficial ? 'Verified Official' : 'Practice'}
                      </div>
                      <div className="text-sm font-medium text-[#242234] mt-0.5">{item.title}</div>
                      <div className="text-xs text-[#777486] mt-1 line-clamp-2">{item.body}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteAdminContent(item.id)}
                      className="text-[#777486] hover:text-[#C03E3E] shrink-0"
                      aria-label="Delete entry"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'bulk' && (
        <div className="bg-white border border-[#E6E1F2] rounded-2xl p-6 max-w-3xl space-y-4">
          <h2 className="font-display text-base font-semibold text-[#242234]">Bulk Import Question Dataset (JSON)</h2>
          <p className="text-xs text-[#777486] leading-relaxed">
            Paste a JSON array (up to 20 items per batch). Fields: <span className="font-mono">paperCode, subjectId, examYear, questionType, marks, title, body, options, correctAnswer, solution, source, isVerifiedOfficial</span>.
          </p>
          <textarea
            rows={8}
            value={bulkJson}
            onChange={(e) => setBulkJson(e.target.value)}
            placeholder='[{"paperCode":"CS","subjectId":"cs_algo","examYear":2024,"questionType":"MCQ","marks":2,"title":"Master Theorem","body":"...","options":["A","B","C","D"],"correctAnswer":"0","solution":"...","source":"IIT Official Key","isVerifiedOfficial":true}]'
            className="w-full p-4 rounded-xl border border-[#E6E1F2] font-mono text-xs focus:outline-none focus:border-[#9275D8]"
          />
          <button
            type="button"
            onClick={handleBulkImport}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] text-white text-sm font-medium"
          >
            <Upload className="w-4 h-4" /> Validate & Import Dataset
          </button>
        </div>
      )}

      {tab === 'students' && (
        <div className="bg-white border border-[#E6E1F2] rounded-2xl overflow-hidden">
          <div className="px-6 py-4 bg-[#F8F7FC] border-b border-[#E6E1F2] flex items-center gap-2">
            <Users className="w-4 h-4 text-[#9275D8]" />
            <h2 className="font-display text-sm font-semibold text-[#242234]">
              Registered Students ({students.length})
            </h2>
          </div>
          {loadingStudents ? (
            <div className="p-8 text-center text-sm text-[#777486]">Loading student directory...</div>
          ) : students.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#777486]">No registered student records found.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E6E1F2] text-left text-xs text-[#777486]">
                    <th className="py-3 px-6 font-medium">Name</th>
                    <th className="py-3 px-3 font-medium">Email</th>
                    <th className="py-3 px-3 font-medium">Paper</th>
                    <th className="py-3 px-3 font-medium text-right">Streak</th>
                    <th className="py-3 px-6 font-medium text-right">Hours</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EDF8] tabular-nums">
                  {students.map((s) => (
                    <tr key={s.uid}>
                      <td className="py-3.5 px-6 font-medium text-[#242234]">{s.fullName}</td>
                      <td className="py-3.5 px-3 text-xs text-[#777486]">{s.email}</td>
                      <td className="py-3.5 px-3 font-mono text-xs">{s.paperCode || 'Onboarding'}</td>
                      <td className="py-3.5 px-3 text-right font-mono">{s.streakDays || 0}d</td>
                      <td className="py-3.5 px-6 text-right font-mono">{(s.studyHoursTotal || 0).toFixed(1)}h</td>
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
