import React, { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  Info,
  KeyRound,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { GATE_PAPERS } from '../data/papers';
import { OFFICIAL_ARCHIVE_DISCOVERED_AT, VERIFIED_OFFICIAL_ARCHIVES } from '../data/verifiedOfficialArchives';
import { buildPdfDownloadUrl } from '../services/firestoreService';
import { useAppStore } from '../store/useAppStore';
import type { PyqDocumentRecord } from '../types';
import { getRollingPyqYears } from '../utils/examLogic';
import { PdfViewer } from './PdfViewer';

interface LibraryEntry {
  key: string;
  year: number;
  paperCode: string;
  paperSet: string;
  questionPaper: PyqDocumentRecord | null;
  answerKey: PyqDocumentRecord | null;
}

function buildDownloadName(doc: PyqDocumentRecord): string {
  const kind = doc.documentType === 'question_paper' ? 'Question_Paper' : 'Answer_Key';
  const label = (doc.paperSet || doc.paperCode).replace(/[^A-Za-z0-9_-]/g, '_');
  return `GATE_${label}_${doc.examinationYear}_${kind}.pdf`;
}

function getVerificationBadge(doc: PyqDocumentRecord | null): { label: string; className: string } {
  if (!doc) return { label: 'Under Verification', className: 'text-[#858194]' };
  if (doc.isBroken || doc.verificationStatus === 'broken') {
    return { label: 'Link Check Needed', className: 'text-[#C03E3E]' };
  }
  if (doc.isVerifiedOfficial || doc.verificationStatus === 'verified_official') {
    return { label: 'Verified Official', className: 'text-[#1E8259]' };
  }
  if (doc.verificationStatus === 'approved_alternative') {
    return { label: 'Approved Source', className: 'text-[#6E4FBC]' };
  }
  return { label: 'Pending Review', className: 'text-[#B86B14]' };
}

export const PyqView: React.FC = () => {
  const profile = useAppStore((s) => s.profile);
  const isAdmin = useAppStore((s) => s.isAdmin);
  const pyqDocuments = useAppStore((s) => s.pyqDocuments);
  const loadingPyqDocs = useAppStore((s) => s.loadingPyqDocs);
  const loadPyqDocuments = useAppStore((s) => s.loadPyqDocuments);
  const setRoute = useAppStore((s) => s.setRoute);

  const rollingWindow = useMemo(() => getRollingPyqYears(), []);
  const defaultPaper = profile?.paperCode || 'CS';

  const [selectedPaperCode, setSelectedPaperCode] = useState<string>(defaultPaper);
  const [selectedYear, setSelectedYear] = useState<number>(0);
  const [yearSearch, setYearSearch] = useState<string>('');
  const [paperCodeFilter, setPaperCodeFilter] = useState<string>('');
  const [includeLatestYear, setIncludeLatestYear] = useState<boolean>(true);
  const [activeDocument, setActiveDocument] = useState<PyqDocumentRecord | null>(null);

  useEffect(() => {
    setSelectedPaperCode(defaultPaper);
  }, [defaultPaper]);

  useEffect(() => {
    void loadPyqDocuments(selectedPaperCode, false);
  }, [selectedPaperCode, loadPyqDocuments]);

  const activePaperMeta = useMemo(
    () => GATE_PAPERS.find((p) => p.code === selectedPaperCode) ?? GATE_PAPERS[0],
    [selectedPaperCode]
  );

  // Merge automatically discovered verified official IIT archive PDFs with Firestore overrides/additions
  const mergedDocsForPaper = useMemo(() => {
    const map = new Map<string, PyqDocumentRecord>();
    for (const d of VERIFIED_OFFICIAL_ARCHIVES) {
      if (d.paperCode !== selectedPaperCode) continue;
      const setLabel = d.paperSet || d.paperCode;
      map.set(`${d.examinationYear}_${setLabel}_${d.documentType}`, d);
    }
    for (const d of pyqDocuments) {
      if (d.paperCode !== selectedPaperCode) continue;
      const setLabel = d.paperSet || d.paperCode;
      map.set(`${d.examinationYear}_${setLabel}_${d.documentType}`, d);
    }
    return Array.from(map.values());
  }, [pyqDocuments, selectedPaperCode]);

  // Display years: rolling 15-year window + latest published official year (e.g. 2026) when available
  const displayYears = useMemo(() => {
    const set = new Set<number>(rollingWindow.years);
    if (includeLatestYear) {
      for (const d of mergedDocsForPaper) {
        if (d.examinationYear >= rollingWindow.startYear) {
          set.add(d.examinationYear);
        }
      }
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [rollingWindow.years, rollingWindow.startYear, includeLatestYear, mergedDocsForPaper]);

  // Expand each year into separate rows when multiple sets exist (e.g. 2026 – CS-1, 2026 – CS-2)
  const entries = useMemo<LibraryEntry[]>(() => {
    const codeQuery = paperCodeFilter.trim().toUpperCase();
    const yearQuery = yearSearch.trim();
    const out: LibraryEntry[] = [];

    for (const year of displayYears) {
      if (selectedYear > 0 && year !== selectedYear) continue;
      if (yearQuery && !String(year).includes(yearQuery)) continue;

      const yearDocs = mergedDocsForPaper.filter((d) => d.examinationYear === year);
      const setNames = Array.from(new Set(yearDocs.map((d) => d.paperSet || d.paperCode))).sort();

      if (setNames.length === 0) {
        if (codeQuery && !selectedPaperCode.toUpperCase().includes(codeQuery)) continue;
        out.push({
          key: `${selectedPaperCode}_${year}`,
          year,
          paperCode: selectedPaperCode,
          paperSet: selectedPaperCode,
          questionPaper: null,
          answerKey: null,
        });
      } else {
        for (const setName of setNames) {
          if (codeQuery && !setName.toUpperCase().includes(codeQuery)) continue;
          const exactDocs = yearDocs.filter((d) => (d.paperSet || d.paperCode) === setName);
          out.push({
            key: `${setName}_${year}`,
            year,
            paperCode: selectedPaperCode,
            paperSet: setName,
            questionPaper: exactDocs.find((d) => d.documentType === 'question_paper') ?? null,
            answerKey: exactDocs.find((d) => d.documentType === 'answer_key') ?? null,
          });
        }
      }
    }
    return out;
  }, [displayYears, mergedDocsForPaper, selectedPaperCode, selectedYear, yearSearch, paperCodeFilter]);

  const stats = useMemo(() => {
    const qps = mergedDocsForPaper.filter((d) => d.documentType === 'question_paper').length;
    const keys = mergedDocsForPaper.filter((d) => d.documentType === 'answer_key').length;
    const missingYears = displayYears.filter(
      (y) => !mergedDocsForPaper.some((d) => d.examinationYear === y && d.documentType === 'question_paper')
    ).length;
    return { qps, keys, missingYears };
  }, [mergedDocsForPaper, displayYears]);

  if (activeDocument) {
    return (
      <div className="space-y-4">
        <PdfViewer document={activeDocument} onBack={() => setActiveDocument(null)} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#9275D8] font-medium tabular-nums">
            Auto-Discovered Official Archive · Rolling 15-Year Window: {rollingWindow.startYear}–{rollingWindow.endYear}
            {includeLatestYear && displayYears[0] > rollingWindow.endYear ? ` (+ ${displayYears[0]} published)` : ''}
          </p>
          <h1 className="font-display text-2xl font-bold text-[#272438] mt-1">
            GATE {selectedPaperCode} — Previous Year Papers
          </h1>
          <p className="text-sm text-[#858194] mt-1">
            {activePaperMeta.name}. Real official question papers and matched answer keys retrieved from IIT Madras & IIT Guwahati archives.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="px-4 py-2 rounded-xl bg-white border border-[#E6E1F2] text-xs tabular-nums">
            <span className="font-mono font-semibold text-[#272438]">{stats.qps}</span>
            <span className="text-[#858194]"> Question Papers</span>
            <span className="mx-2 text-[#D5CEEA]">·</span>
            <span className="font-mono font-semibold text-[#272438]">{stats.keys}</span>
            <span className="text-[#858194]"> Answer Keys</span>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setRoute('admin')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] text-white text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Discovery Console
            </button>
          )}
        </div>
      </div>

      {/* Verification & Source Policy Banner */}
      <div className="flex items-start gap-2.5 p-4 rounded-xl bg-[#F8F7FC] border border-[#E6E1F2] text-xs text-[#4C495C]">
        <Info className="w-4 h-4 text-[#9275D8] shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <span className="font-semibold text-[#272438]">Automatically discovered & verified:</span> Official PDFs are sourced directly from{' '}
          <span className="font-mono text-[#272438]">gate2027.iitm.ac.in</span> and{' '}
          <span className="font-mono text-[#272438]">gate2026.iitg.ac.in</span> (last indexed{' '}
          {new Date(OFFICIAL_ARCHIVE_DISCOVERED_AT).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}).
          Multi-set papers (<span className="font-mono">CS-1</span>, <span className="font-mono">CS-2</span>, etc.) are listed separately so every answer key maps to its exact paper. Older unavailable years show <span className="font-medium text-[#272438]">Not Found – Under Verification</span>.
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#E6E1F2] rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
        <div>
          <label htmlFor="pyq-branch-filter" className="block text-[11px] font-medium text-[#858194] mb-1">
            GATE Branch
          </label>
          <select
            id="pyq-branch-filter"
            value={selectedPaperCode}
            onChange={(e) => {
              setSelectedPaperCode(e.target.value);
              setPaperCodeFilter('');
            }}
            className="w-full px-3 py-2 rounded-xl border border-[#E6E1F2] text-xs font-medium text-[#272438] bg-white focus:outline-none focus:border-[#9275D8]"
          >
            {GATE_PAPERS.map((paper) => (
              <option key={paper.code} value={paper.code}>
                {paper.code} — {paper.shortName}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="pyq-year-select" className="block text-[11px] font-medium text-[#858194] mb-1">
            Examination Year
          </label>
          <select
            id="pyq-year-select"
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="w-full px-3 py-2 rounded-xl border border-[#E6E1F2] text-xs font-medium text-[#272438] bg-white focus:outline-none focus:border-[#9275D8] tabular-nums"
          >
            <option value={0}>All Years ({displayYears[displayYears.length - 1]}–{displayYears[0]})</option>
            {displayYears.map((yr) => (
              <option key={yr} value={yr}>
                GATE {yr}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="pyq-year-search" className="block text-[11px] font-medium text-[#858194] mb-1">
            Search by Year
          </label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#858194] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="pyq-year-search"
              type="text"
              inputMode="numeric"
              value={yearSearch}
              onChange={(e) => setYearSearch(e.target.value.replace(/[^0-9]/g, '').slice(0, 4))}
              placeholder="e.g. 2025"
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-[#E6E1F2] text-xs font-mono text-[#272438] focus:outline-none focus:border-[#9275D8] tabular-nums"
            />
          </div>
        </div>

        <div>
          <label htmlFor="pyq-code-filter" className="block text-[11px] font-medium text-[#858194] mb-1">
            Filter by Set / Code
          </label>
          <input
            id="pyq-code-filter"
            type="text"
            value={paperCodeFilter}
            onChange={(e) => setPaperCodeFilter(e.target.value.toUpperCase().slice(0, 8))}
            placeholder="e.g. CS-1, CS-2"
            className="w-full px-3 py-2 rounded-xl border border-[#E6E1F2] text-xs font-mono text-[#272438] focus:outline-none focus:border-[#9275D8] uppercase"
          />
        </div>

        <label className="flex items-center gap-2 text-xs text-[#272438] py-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={includeLatestYear}
            onChange={(e) => setIncludeLatestYear(e.target.checked)}
            className="accent-[#9275D8]"
          />
          Include latest published ({Math.max(rollingWindow.endYear, ...mergedDocsForPaper.map((d) => d.examinationYear), rollingWindow.endYear)})
        </label>
      </div>

      {/* Year & Set-wise Document Library */}
      <section className="bg-white border border-[#E6E1F2] rounded-2xl overflow-hidden">
        <div className="hidden md:grid grid-cols-12 gap-4 px-6 py-3 bg-[#F8F7FC] border-b border-[#E6E1F2] text-xs font-semibold text-[#858194]">
          <div className="col-span-2">Year & Set</div>
          <div className="col-span-4">Question Paper PDF</div>
          <div className="col-span-4">Official Answer Key PDF</div>
          <div className="col-span-2">Source Status</div>
        </div>

        {loadingPyqDocs && mergedDocsForPaper.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#858194]">
            Loading GATE {selectedPaperCode} verified papers...
          </div>
        ) : entries.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#858194] space-y-2">
            <p>No papers match your current filters.</p>
            <button
              type="button"
              onClick={() => {
                setSelectedYear(0);
                setYearSearch('');
                setPaperCodeFilter('');
              }}
              className="text-xs font-medium text-[#6E4FBC] hover:underline"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#F0EDF8]">
            {entries.map((entry) => {
              const statusDoc = entry.questionPaper || entry.answerKey;
              const badge = getVerificationBadge(statusDoc);
              return (
                <div
                  key={entry.key}
                  className="px-5 sm:px-6 py-4 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-4 md:items-center hover:bg-[#FCFBFE] transition-colors"
                >
                  {/* Year & Set */}
                  <div className="md:col-span-2">
                    <div className="font-mono text-base font-bold text-[#272438] tabular-nums">
                      {entry.year} <span className="text-[#6E4FBC] text-sm">— {entry.paperSet}</span>
                    </div>
                    {statusDoc?.sourceDomain && (
                      <div className="text-[11px] text-[#858194] truncate font-mono">
                        {statusDoc.sourceDomain}
                      </div>
                    )}
                  </div>

                  {/* Question Paper Actions */}
                  <div className="md:col-span-4 flex flex-wrap items-center gap-2">
                    {entry.questionPaper ? (
                      <>
                        <a
                          href={entry.questionPaper.pdfUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] text-white text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
                          title="Open original Question Paper PDF in a new tab"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Open PDF
                        </a>
                        <button
                          type="button"
                          onClick={() => setActiveDocument(entry.questionPaper)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F0EBFA] hover:bg-[#E2D8F7] text-[#272438] text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
                          title="Preview Question Paper inside GateZ"
                        >
                          <FileText className="w-3.5 h-3.5 text-[#6E4FBC]" />
                          Preview
                        </button>
                        <a
                          href={buildPdfDownloadUrl(entry.questionPaper.pdfUrl)}
                          download={buildDownloadName(entry.questionPaper)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-[#E6E1F2] bg-white hover:bg-[#F0EBFA] text-xs font-medium text-[#272438] whitespace-nowrap shrink-0 transition-colors"
                          aria-label={`Download GATE ${entry.paperSet} ${entry.year} Question Paper`}
                          title="Download Question Paper PDF"
                        >
                          <Download className="w-3.5 h-3.5 text-[#6E4FBC]" />
                        </a>
                      </>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs text-[#858194]">
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        Not Found – Under Verification
                      </span>
                    )}
                  </div>

                  {/* Official Answer Key Actions */}
                  <div className="md:col-span-4 flex flex-wrap items-center gap-2">
                    {entry.answerKey ? (
                      <>
                        <a
                          href={entry.answerKey.pdfUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F0EBFA] hover:bg-[#E2D8F7] text-[#272438] text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
                          title="Open original Answer Key PDF in a new tab"
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-[#6E4FBC]" />
                          Open Key
                        </a>
                        <button
                          type="button"
                          onClick={() => setActiveDocument(entry.answerKey)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E6E1F2] bg-white hover:bg-[#F0EBFA] text-[#272438] text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
                          title="Preview Official Answer Key inside GateZ"
                        >
                          <KeyRound className="w-3.5 h-3.5 text-[#6E4FBC]" />
                          Preview
                        </button>
                        <a
                          href={buildPdfDownloadUrl(entry.answerKey.pdfUrl)}
                          download={buildDownloadName(entry.answerKey)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-[#E6E1F2] bg-white hover:bg-[#F0EBFA] text-xs font-medium text-[#272438] whitespace-nowrap shrink-0 transition-colors"
                          aria-label={`Download GATE ${entry.paperSet} ${entry.year} Answer Key`}
                          title="Download Answer Key PDF"
                        >
                          <Download className="w-3.5 h-3.5 text-[#6E4FBC]" />
                        </a>
                      </>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs text-[#858194]">
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        Not Found – Under Verification
                      </span>
                    )}
                  </div>

                  {/* Source Verification Status */}
                  <div className="md:col-span-2 flex items-center justify-between md:justify-start gap-2">
                    <span className={`inline-flex items-center gap-1 text-xs font-medium ${badge.className}`}>
                      {entry.questionPaper?.isVerifiedOfficial ? (
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      ) : entry.questionPaper ? (
                        <FileCheck2 className="w-3.5 h-3.5 shrink-0" />
                      ) : null}
                      {badge.label}
                    </span>
                    {statusDoc?.sourceUrl && (
                      <a
                        href={statusDoc.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#858194] hover:text-[#6E4FBC]"
                        title="Open source archive page"
                        aria-label="Open official source archive page"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
