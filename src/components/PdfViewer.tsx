import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  AlertCircle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Loader2,
  Maximize2,
  Minimize2,
  RotateCcw,
  ShieldCheck,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { PyqDocumentRecord } from '../types';
import { buildPdfDownloadUrl, buildPdfPreviewUrl } from '../services/firestoreService';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfViewerProps {
  document: PyqDocumentRecord;
  onBack: () => void;
}

type PreviewErrorState = {
  title: string;
  message: string;
};

const MIN_ZOOM = 50;
const MAX_ZOOM = 250;
const ZOOM_STEP = 25;

function buildDownloadFilename(doc: PyqDocumentRecord): string {
  const kind = doc.documentType === 'question_paper' ? 'Question_Paper' : 'Answer_Key';
  const label = (doc.paperSet || doc.paperCode).replace(/[^A-Za-z0-9_-]/g, '_');
  return `GATE_${label}_${doc.examinationYear}_${kind}.pdf`;
}

function getSourceHost(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname;
  } catch {
    return 'external source';
  }
}

function classifyPdfLoadError(err: unknown, sourceHost: string): PreviewErrorState {
  const rawMessage = err instanceof Error ? err.message : String(err || '');
  const lower = rawMessage.toLowerCase();

  if (lower.includes('404') || lower.includes('not found') || lower.includes('missing')) {
    return {
      title: 'Document link could not be found',
      message: `The server at ${sourceHost} returned a missing-file error (404). Open the original link directly to verify availability or try again later.`,
    };
  }
  if (lower.includes('403') || lower.includes('forbidden') || lower.includes('cors') || lower.includes('failed to fetch')) {
    return {
      title: 'Embedded preview is blocked by the document host',
      message: `Security restrictions on ${sourceHost} prevent displaying this PDF inside GateZ. Please open the original PDF directly in a new tab or download it below.`,
    };
  }
  if (lower.includes('invalid pdf') || lower.includes('formaterror') || lower.includes('unexpected server response')) {
    return {
      title: 'Unable to preview this document inline',
      message: `The response from ${sourceHost} could not be rendered inside the built-in preview. Open the original verified PDF directly in a new browser tab.`,
    };
  }
  return {
    title: 'Inline PDF preview unavailable',
    message: `GateZ could not load a preview from ${sourceHost}. Use Open Original PDF to view it directly in a new tab or download a copy.`,
  };
}

export const PdfViewer: React.FC<PdfViewerProps> = ({ document: pdfDoc, onBack }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const loadingTaskRef = useRef<pdfjsLib.PDFDocumentLoadingTask | null>(null);
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);

  const [pdfInstance, setPdfInstance] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [page, setPage] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const [zoom, setZoom] = useState(100);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [loadingDoc, setLoadingDoc] = useState(true);
  const [renderingPage, setRenderingPage] = useState(false);
  const [errorState, setErrorState] = useState<PreviewErrorState | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const previewUrl = useMemo(() => buildPdfPreviewUrl(pdfDoc.pdfUrl), [pdfDoc.pdfUrl]);
  const downloadUrl = useMemo(() => buildPdfDownloadUrl(pdfDoc.pdfUrl), [pdfDoc.pdfUrl]);
  const downloadFilename = useMemo(() => buildDownloadFilename(pdfDoc), [pdfDoc]);
  const sourceHost = useMemo(() => getSourceHost(pdfDoc.pdfUrl), [pdfDoc.pdfUrl]);
  const docTypeLabel =
    pdfDoc.documentType === 'question_paper' ? 'Question Paper PDF' : 'Official Answer Key PDF';

  // Reset viewer state cleanly whenever switching between Question Paper and Answer Key
  useEffect(() => {
    setPage(1);
    setPageInput('1');
    setZoom(100);
    setNumPages(0);
    setErrorState(null);
    setLoadingDoc(true);
    setPdfInstance(null);
    setRetryCount(0);
  }, [pdfDoc.paperId, pdfDoc.pdfUrl]);

  // Listen to browser fullscreen state changes
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Load PDF document via PDF.js without iframes (prevents Chrome blocked PDF plugin error)
  useEffect(() => {
    let cancelled = false;
    const abortController = new AbortController();
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    const loadPdf = async () => {
      setLoadingDoc(true);
      setErrorState(null);
      setPdfInstance(null);
      setNumPages(0);

      // Tear down any previous PDF instance cleanly
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // Ignore cancel errors
        }
        renderTaskRef.current = null;
      }
      if (pdfDocRef.current) {
        try {
          await pdfDocRef.current.cleanup();
        } catch {
          // Ignore cleanup errors
        }
        pdfDocRef.current = null;
      }
      if (loadingTaskRef.current) {
        try {
          await loadingTaskRef.current.destroy();
        } catch {
          // Ignore destroy errors
        }
        loadingTaskRef.current = null;
      }

      const timeoutId = window.setTimeout(() => abortController.abort(), 25000);

      try {
        const res = await fetch(previewUrl, {
          method: 'GET',
          signal: abortController.signal,
          credentials: 'same-origin',
        });

        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }

        const data = await res.arrayBuffer();
        if (cancelled) return;

        // Quick magic-bytes check so HTML error pages never render as blank PDFs
        const header = new TextDecoder('ascii').decode(data.slice(0, 8));
        if (!header.includes('%PDF-')) {
          throw new Error('Invalid PDF response');
        }

        loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(data) });
        loadingTaskRef.current = loadingTask;
        const loaded = await loadingTask.promise;

        if (cancelled) {
          await loaded.cleanup();
          await loadingTask.destroy();
          return;
        }

        pdfDocRef.current = loaded;
        setPdfInstance(loaded);
        setNumPages(loaded.numPages);
        setPage(1);
        setPageInput('1');
      } catch (err) {
        if (cancelled) return;
        setErrorState(classifyPdfLoadError(err, sourceHost));
      } finally {
        window.clearTimeout(timeoutId);
        if (!cancelled) {
          setLoadingDoc(false);
        }
      }
    };

    void loadPdf();

    return () => {
      cancelled = true;
      abortController.abort();
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // Ignore cancel errors
        }
        renderTaskRef.current = null;
      }
      if (loadingTask) {
        try {
          void loadingTask.destroy();
        } catch {
          // Ignore destroy errors
        }
      }
      if (pdfDocRef.current) {
        try {
          void pdfDocRef.current.cleanup();
        } catch {
          // Ignore cleanup errors
        }
        pdfDocRef.current = null;
      }
      if (loadingTaskRef.current) {
        try {
          void loadingTaskRef.current.destroy();
        } catch {
          // Ignore destroy errors
        }
        loadingTaskRef.current = null;
      }
    };
  }, [previewUrl, sourceHost, pdfDoc.paperId, retryCount]);

  // Render active page onto HiDPI <canvas>
  useEffect(() => {
    if (!pdfInstance || !canvasRef.current || errorState) return;

    let cancelled = false;
    const renderCurrentPage = async () => {
      setRenderingPage(true);
      try {
        if (renderTaskRef.current) {
          try {
            renderTaskRef.current.cancel();
          } catch {
            // Ignore cancel errors
          }
          renderTaskRef.current = null;
        }

        const safePage = Math.max(1, Math.min(pdfInstance.numPages, page));
        const pdfPage = await pdfInstance.getPage(safePage);
        if (cancelled || !canvasRef.current) return;

        const baseScale = 1.25 * (zoom / 100);
        const cssViewport = pdfPage.getViewport({ scale: baseScale });
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const canvas = canvasRef.current;

        canvas.width = Math.floor(cssViewport.width * dpr);
        canvas.height = Math.floor(cssViewport.height * dpr);
        canvas.style.width = `${Math.floor(cssViewport.width)}px`;
        canvas.style.height = `${Math.floor(cssViewport.height)}px`;

        const task = pdfPage.render({
          canvas,
          viewport: cssViewport,
          transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
        });
        renderTaskRef.current = task;
        await task.promise;
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (!cancelled && !msg.toLowerCase().includes('cancelled')) {
          setErrorState(classifyPdfLoadError(err, sourceHost));
        }
      } finally {
        if (!cancelled) {
          setRenderingPage(false);
        }
      }
    };

    void renderCurrentPage();

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // Ignore cancel errors
        }
        renderTaskRef.current = null;
      }
    };
  }, [pdfInstance, page, zoom, errorState, sourceHost]);

  const commitPage = useCallback(
    (nextPage: number) => {
      const upper = numPages > 0 ? numPages : 1;
      const safe = Math.max(1, Math.min(upper, Math.round(nextPage) || 1));
      setPage(safe);
      setPageInput(String(safe));
    },
    [numPages]
  );

  const handleToggleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Some sandboxed preview containers disallow fullscreen
    }
  };

  return (
    <div
      ref={containerRef}
      className={`flex flex-col bg-white border border-[#E6E1F2] rounded-2xl overflow-hidden ${
        isFullscreen ? 'fixed inset-0 z-50 rounded-none border-none h-screen' : 'min-h-[78vh]'
      }`}
    >
      {/* Top Toolbar */}
      <div className="px-4 sm:px-5 py-3.5 bg-[#F8F7FC] border-b border-[#E6E1F2] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E6E1F2] hover:bg-[#EDE7FA] text-xs font-medium text-[#242234] whitespace-nowrap shrink-0 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Library
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="font-display text-sm font-semibold text-[#242234] truncate">
                {pdfDoc.documentTitle}
              </h2>
              {pdfDoc.isVerifiedOfficial && (
                <span
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1E8259] shrink-0"
                  title="Verified Official Document"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Official
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#777486] truncate tabular-nums">
              GATE {pdfDoc.paperSet || pdfDoc.paperCode} · {pdfDoc.examinationYear} · {docTypeLabel}
            </p>
          </div>
        </div>

        {/* Viewer Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Page Navigation */}
          <div className="inline-flex items-center bg-white border border-[#E6E1F2] rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => commitPage(page - 1)}
              disabled={page <= 1 || loadingDoc || Boolean(errorState)}
              className="p-1.5 text-[#242234] hover:bg-[#F8F7FC] disabled:opacity-40 disabled:hover:bg-white transition-colors"
              aria-label="Previous page"
              title="Previous page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                commitPage(Number(pageInput));
              }}
              className="inline-flex items-center border-x border-[#E6E1F2] px-2 gap-1"
            >
              <input
                type="number"
                min={1}
                max={numPages || 1}
                value={pageInput}
                disabled={loadingDoc || Boolean(errorState)}
                onChange={(e) => setPageInput(e.target.value)}
                onBlur={() => commitPage(Number(pageInput))}
                aria-label="Page number"
                className="w-10 text-center font-mono text-xs text-[#242234] focus:outline-none tabular-nums disabled:opacity-50"
              />
              <span className="text-[11px] text-[#777486] tabular-nums whitespace-nowrap">
                / {numPages > 0 ? numPages : '—'}
              </span>
            </form>
            <button
              type="button"
              onClick={() => commitPage(page + 1)}
              disabled={numPages === 0 || page >= numPages || loadingDoc || Boolean(errorState)}
              className="p-1.5 text-[#242234] hover:bg-[#F8F7FC] disabled:opacity-40 disabled:hover:bg-white transition-colors"
              aria-label="Next page"
              title="Next page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Zoom Controls */}
          <div className="inline-flex items-center bg-white border border-[#E6E1F2] rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(MIN_ZOOM, z - ZOOM_STEP))}
              disabled={zoom <= MIN_ZOOM || loadingDoc || Boolean(errorState)}
              className="p-1.5 text-[#242234] hover:bg-[#F8F7FC] disabled:opacity-40 disabled:hover:bg-white transition-colors"
              aria-label="Zoom out"
              title="Zoom out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="px-2 font-mono text-xs text-[#242234] border-x border-[#E6E1F2] tabular-nums min-w-[3.25rem] text-center">
              {zoom}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(MAX_ZOOM, z + ZOOM_STEP))}
              disabled={zoom >= MAX_ZOOM || loadingDoc || Boolean(errorState)}
              className="p-1.5 text-[#242234] hover:bg-[#F8F7FC] disabled:opacity-40 disabled:hover:bg-white transition-colors"
              aria-label="Zoom in"
              title="Zoom in"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(100)}
              disabled={loadingDoc || Boolean(errorState)}
              className="p-1.5 text-[#777486] hover:text-[#242234] hover:bg-[#F8F7FC] border-l border-[#E6E1F2] disabled:opacity-40 transition-colors"
              aria-label="Reset zoom"
              title="Reset zoom"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Fullscreen Toggle */}
          <button
            type="button"
            onClick={handleToggleFullscreen}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white border border-[#E6E1F2] hover:bg-[#EDE7FA] text-xs font-medium text-[#242234] whitespace-nowrap shrink-0 transition-colors"
            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{isFullscreen ? 'Exit' : 'Fullscreen'}</span>
          </button>

          {/* Open Original PDF in new tab */}
          <a
            href={pdfDoc.pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EDE7FA] hover:bg-[#E1D7F7] text-[#242234] text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
            title="Open original verified PDF directly in a new tab"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#6E4FBC]" />
            Open Original PDF
          </a>

          {/* Download PDF */}
          <a
            href={downloadUrl}
            download={downloadFilename}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] text-white text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Download PDF
          </a>
        </div>
      </div>

      {/* Canvas Viewport / Loading / Fallback */}
      <div
        className={`flex-1 bg-[#EFEBF7] overflow-auto flex justify-center p-4 sm:p-6 ${
          isFullscreen ? 'h-[calc(100vh-108px)]' : 'min-h-[64vh] max-h-[76vh]'
        }`}
      >
        {loadingDoc ? (
          <div className="self-center bg-white border border-[#E6E1F2] rounded-2xl px-8 py-10 text-center max-w-md shadow-xs">
            <Loader2 className="w-7 h-7 text-[#9275D8] animate-spin mx-auto" />
            <p className="text-sm font-medium text-[#242234] mt-3">Loading PDF preview...</p>
            <p className="text-xs text-[#777486] mt-1">
              Rendering via PDF.js from <span className="font-mono">{sourceHost}</span>
            </p>
          </div>
        ) : errorState ? (
          <div className="self-center bg-white border border-[#E6E1F2] rounded-2xl p-8 text-center max-w-lg shadow-xs space-y-4">
            <div className="w-11 h-11 rounded-2xl bg-[#FDF4E7] text-[#B86B14] flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-display text-base font-semibold text-[#242234]">
                {errorState.title}
              </h3>
              <p className="text-xs text-[#777486] mt-2 leading-relaxed">
                {errorState.message}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <a
                href={pdfDoc.pdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] text-white text-xs font-medium whitespace-nowrap transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open Original PDF
              </a>
              <a
                href={downloadUrl}
                download={downloadFilename}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EDE7FA] hover:bg-[#E1D7F7] text-[#242234] text-xs font-medium whitespace-nowrap transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-[#6E4FBC]" />
                Download PDF
              </a>
              <button
                type="button"
                onClick={() => setRetryCount((c) => c + 1)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#E6E1F2] bg-white hover:bg-[#F8F7FC] text-[#242234] text-xs font-medium whitespace-nowrap transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Retry Preview
              </button>
            </div>
          </div>
        ) : (
          <div className="relative flex flex-col items-center">
            {renderingPage && (
              <div className="absolute top-3 right-3 z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/95 border border-[#E6E1F2] text-[11px] text-[#777486] shadow-xs">
                <Loader2 className="w-3 h-3 animate-spin text-[#9275D8]" />
                Rendering...
              </div>
            )}
            <canvas
              ref={canvasRef}
              className="bg-white shadow-md rounded-sm max-w-none"
              aria-label={`${pdfDoc.documentTitle} page ${page} of ${numPages}`}
            />
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="px-5 py-2.5 bg-[#F8F7FC] border-t border-[#E6E1F2] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#777486]">
        <span>
          Source document:{' '}
          <a
            href={pdfDoc.pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#6E4FBC] hover:underline font-medium inline-flex items-center gap-1"
          >
            {sourceHost} <ExternalLink className="w-3 h-3" />
          </a>
        </span>
        {pdfDoc.sourceUrl && (
          <a
            href={pdfDoc.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#6E4FBC] hover:underline inline-flex items-center gap-1"
          >
            Official archive page <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>
    </div>
  );
};
