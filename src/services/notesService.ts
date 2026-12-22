import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import type { AiTopicNotes, AiTutorMessage, NoteGenerationStatus } from '../types';
import { sanitizeId } from '../utils/examLogic';

const LOCAL_CACHE_PREFIX = 'gatez_ai_notes_v2_';
const LOCAL_INDEX_PREFIX = 'gatez_ai_notes_idx_v2_';
const IDB_NAME = 'gatez_notes_idb_v2';
const IDB_STORE = 'topicNotes';
const MAX_LOCAL_NOTES = 40;
const MAX_MEMORY_NOTES = 120;
const NOTES_SCHEMA_VERSION = 2;
const FIRESTORE_READ_TIMEOUT_MS = 2500;
const STREAM_IDLE_TIMEOUT_MS = 60_000;
const STREAM_TOTAL_TIMEOUT_MS = 165_000;

export type NoteCacheSource = 'memory' | 'local' | 'indexeddb' | 'firestore' | 'none';

// Tier 1: Ultra-fast in-memory cache keyed by `${safeUid}::${safeTopicId}`
const memoryNotesCache = new Map<string, AiTopicNotes>();

// Deduplicate concurrent prefetch / IndexedDB / Firestore reads for the same user + topic
const inflightReadMap = new Map<string, Promise<{ notes: AiTopicNotes | null; source: NoteCacheSource }>>();

let idbPromise: Promise<IDBDatabase | null> | null = null;

function openNotesIdb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (idbPromise) return idbPromise;

  idbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const database = req.result;
        if (!database.objectStoreNames.contains(IDB_STORE)) {
          database.createObjectStore(IDB_STORE, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return idbPromise;
}

async function readIdbCachedNote(safeUid: string, safeTopicId: string): Promise<AiTopicNotes | null> {
  const database = await openNotesIdb();
  if (!database) return null;
  const key = memoryKey(safeUid, safeTopicId);
  return new Promise<AiTopicNotes | null>((resolve) => {
    try {
      const tx = database.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => {
        const record = req.result as { key?: string; notes?: AiTopicNotes } | undefined;
        const notes = record?.notes;
        if (notes && notes.schemaVersion === NOTES_SCHEMA_VERSION && notes.topicId && notes.introduction?.overview) {
          resolve(notes);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeIdbCachedNote(safeUid: string, notes: AiTopicNotes): Promise<void> {
  const database = await openNotesIdb();
  if (!database) return;
  const safeTopicId = sanitizeId(notes.topicId);
  const key = memoryKey(safeUid, safeTopicId);
  await new Promise<void>((resolve) => {
    try {
      const tx = database.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put({
        key,
        uid: safeUid,
        topicId: safeTopicId,
        savedAt: Date.now(),
        notes,
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T | null> {
  return new Promise<T | null>((resolve) => {
    let done = false;
    const timer = setTimeout(() => {
      if (done) return;
      done = true;
      resolve(null);
    }, timeoutMs);
    promise.then(
      (val) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve(val);
      },
      () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve(null);
      }
    );
  });
}

function memoryKey(safeUid: string, safeTopicId: string): string {
  return `${safeUid}::${safeTopicId}`;
}

function setMemoryNote(safeUid: string, notes: AiTopicNotes): void {
  const key = memoryKey(safeUid, sanitizeId(notes.topicId));
  if (memoryNotesCache.has(key)) {
    memoryNotesCache.delete(key);
  } else if (memoryNotesCache.size >= MAX_MEMORY_NOTES) {
    const oldest = memoryNotesCache.keys().next().value;
    if (oldest) memoryNotesCache.delete(oldest);
  }
  memoryNotesCache.set(key, notes);
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  await auth.authStateReady();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in to generate AI notes.');
  }
  const token = await user.getIdToken();
  headers.Authorization = `Bearer ${token}`;
  return headers;
}

function readLocalCachedNote(safeUid: string, safeTopicId: string): AiTopicNotes | null {
  try {
    const raw = localStorage.getItem(`${LOCAL_CACHE_PREFIX}${safeUid}_${safeTopicId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AiTopicNotes;
    if (!parsed || parsed.schemaVersion !== NOTES_SCHEMA_VERSION || !parsed.topicId) {
      return null;
    }
    setMemoryNote(safeUid, parsed);
    return parsed;
  } catch {
    return null;
  }
}

function writeLocalCachedNote(safeUid: string, notes: AiTopicNotes): void {
  const safeTopicId = sanitizeId(notes.topicId);
  const normalized: AiTopicNotes = {
    ...notes,
    topicId: safeTopicId,
    contentVersion: notes.contentVersion ?? NOTES_SCHEMA_VERSION,
    generationStatus: 'completed',
  };
  setMemoryNote(safeUid, normalized);

  try {
    const idxKey = `${LOCAL_INDEX_PREFIX}${safeUid}`;
    const rawIdx = localStorage.getItem(idxKey);
    const list: string[] = rawIdx ? (JSON.parse(rawIdx) as string[]) : [];
    const filtered = list.filter((id) => id !== safeTopicId);
    filtered.push(safeTopicId);

    while (filtered.length > MAX_LOCAL_NOTES) {
      const oldest = filtered.shift();
      if (oldest) {
        localStorage.removeItem(`${LOCAL_CACHE_PREFIX}${safeUid}_${oldest}`);
      }
    }

    localStorage.setItem(`${LOCAL_CACHE_PREFIX}${safeUid}_${safeTopicId}`, JSON.stringify(normalized));
    localStorage.setItem(idxKey, JSON.stringify(filtered));
  } catch {
    // Ignore storage quota errors gracefully — memory & Firestore remain available
  }
}

/**
 * Synchronous zero-latency lookup (Tier 1 memory -> Tier 2 localStorage).
 * Lets AiNotesView render cached notes on the very first frame without a spinner flash!
 */
export function getCachedTopicNotesSync(
  uid: string | undefined,
  topicId: string
): { notes: AiTopicNotes; source: 'memory' | 'local' } | null {
  if (!uid || !topicId) return null;
  const safeUid = sanitizeId(uid);
  const safeTopicId = sanitizeId(topicId);
  const mem = memoryNotesCache.get(memoryKey(safeUid, safeTopicId));
  if (mem) return { notes: mem, source: 'memory' };
  const local = readLocalCachedNote(safeUid, safeTopicId);
  if (local) return { notes: local, source: 'local' };
  return null;
}

/**
 * Fast 4-tier lookup: Memory (L1) -> localStorage (L2) -> IndexedDB (L3, unlimited for all 500+ topics)
 * -> Firestore single-doc get with 2.5s timeout (L4).
 * Never runs redundant AI calls or stalls indefinitely on offline Firestore.
 */
export async function loadSavedTopicNotes(
  uid: string,
  topicId: string
): Promise<{ notes: AiTopicNotes | null; source: NoteCacheSource }> {
  const safeUid = sanitizeId(uid);
  const safeTopicId = sanitizeId(topicId);

  const instant = getCachedTopicNotesSync(safeUid, safeTopicId);
  if (instant) {
    return instant;
  }

  const key = memoryKey(safeUid, safeTopicId);
  const existingRead = inflightReadMap.get(key);
  if (existingRead) return existingRead;

  const readPromise = (async (): Promise<{ notes: AiTopicNotes | null; source: NoteCacheSource }> => {
    // Tier 3: Unlimited IndexedDB cache (survives localStorage 5MB limit across 6/9/12-month roadmaps)
    const idbHit = await readIdbCachedNote(safeUid, safeTopicId);
    if (idbHit) {
      writeLocalCachedNote(safeUid, idbHit);
      return { notes: idbHit, source: 'indexeddb' };
    }

    // Tier 4: Firestore single-doc read guarded by a 2.5s timeout so slow/offline networks never hang
    try {
      await withTimeout(auth.authStateReady(), FIRESTORE_READ_TIMEOUT_MS);
      if (auth.currentUser?.uid === safeUid) {
        const ref = doc(db, 'users', safeUid, 'topicNotes', safeTopicId);
        const snap = await withTimeout(getDoc(ref), FIRESTORE_READ_TIMEOUT_MS);
        if (snap && snap.exists()) {
          const data = snap.data() as {
            schemaVersion?: number;
            payloadJson?: string;
            generationStatus?: NoteGenerationStatus;
          };
          if (
            data.schemaVersion === NOTES_SCHEMA_VERSION &&
            typeof data.payloadJson === 'string' &&
            data.payloadJson.length > 10 &&
            data.generationStatus !== 'failed'
          ) {
            const parsed = JSON.parse(data.payloadJson) as AiTopicNotes;
            if (parsed && parsed.topicId && parsed.introduction?.overview) {
              writeLocalCachedNote(safeUid, parsed);
              void writeIdbCachedNote(safeUid, parsed);
              return { notes: parsed, source: 'firestore' };
            }
          }
        }
      }
    } catch {
      // Fall back cleanly if offline or Firestore rules are not yet republished
    }
    return { notes: null, source: 'none' };
  })();

  inflightReadMap.set(key, readPromise);
  try {
    return await readPromise;
  } finally {
    inflightReadMap.delete(key);
  }
}

/**
 * Intelligent background prefetch: warms the cache ONLY for already-generated notes.
 * STRICTLY never triggers AI generation or wastes API quota.
 */
export function prefetchCachedTopicNotes(uid: string | undefined, topicId: string | undefined): void {
  if (!uid || !topicId) return;
  const instant = getCachedTopicNotesSync(uid, topicId);
  if (instant) return;
  // Trigger a gentle single-doc Firestore lookup only (no server AI call)
  void loadSavedTopicNotes(uid, topicId).catch(() => {});
}

export async function saveTopicNotesToDb(
  uid: string,
  notes: AiTopicNotes
): Promise<'firestore' | 'local'> {
  const safeUid = sanitizeId(uid);
  const safeTopicId = sanitizeId(notes.topicId);
  const enriched: AiTopicNotes = {
    ...notes,
    topicId: safeTopicId,
    contentVersion: notes.contentVersion ?? NOTES_SCHEMA_VERSION,
    generationStatus: 'completed',
    updatedAt: notes.updatedAt || new Date().toISOString(),
  };

  writeLocalCachedNote(safeUid, enriched);
  void writeIdbCachedNote(safeUid, enriched);

  try {
    await auth.authStateReady();
    if (auth.currentUser?.uid !== safeUid) return 'local';
    const serialized = JSON.stringify(enriched);
    if (serialized.length > 590000) {
      return 'local';
    }

    const corePayload: Record<string, unknown> = {
      ownerId: safeUid,
      topicId: safeTopicId,
      paperCode: (enriched.paperCode || 'CS').slice(0, 8),
      subjectName: (enriched.subjectName || 'Computer Science').slice(0, 160),
      topicName: (enriched.topicName || 'Topic').slice(0, 220),
      schemaVersion: NOTES_SCHEMA_VERSION,
      model: (enriched.model || 'gemini-helium').slice(0, 64),
      qualityScore: Math.max(0, Math.min(100, Math.round(enriched.qualityReport?.score ?? 0))),
      payloadJson: serialized,
      generatedAt: (enriched.generatedAt || new Date().toISOString()).slice(0, 48),
      updatedAt: serverTimestamp(),
    };

    const extendedPayload: Record<string, unknown> = {
      ...corePayload,
      contentVersion: enriched.contentVersion ?? NOTES_SCHEMA_VERSION,
      generationStatus: 'completed',
    };
    if (enriched.subjectId) extendedPayload.subjectId = sanitizeId(enriched.subjectId).slice(0, 128);
    if (enriched.chapterId) extendedPayload.chapterId = sanitizeId(enriched.chapterId).slice(0, 128);

    const ref = doc(db, 'users', safeUid, 'topicNotes', safeTopicId);
    try {
      await setDoc(ref, extendedPayload);
      return 'firestore';
    } catch {
      // Backward-compatible retry: if deployed Firestore rules predate the optional metadata keys,
      // persist the core v2 doc (all extended metadata remains safely inside payloadJson).
      await setDoc(ref, corePayload);
      return 'firestore';
    }
  } catch {
    return 'local';
  }
}

export interface GenerateNotesParams {
  paperCode: string;
  subjectId?: string;
  subjectName: string;
  chapterId?: string;
  chapterName: string;
  topicId: string;
  topicName: string;
  subtopicName?: string;
  subtopics: string[];
  prerequisites?: string[];
  difficulty: string;
  weightage: string;
  forceRegenerate?: boolean;
}

export interface NotesStatusResponse {
  status: NoteGenerationStatus;
  topicId: string;
  contentVersion?: number;
  progressStage?: string;
  progressPercent?: number;
  charCount?: number;
  completedSections?: string[];
  generatedAt?: string;
  updatedAt?: string;
  notes?: AiTopicNotes;
  cached?: boolean;
  error?: string;
}

export async function fetchNotesGenerationStatus(
  paperCode: string,
  topicId: string
): Promise<NotesStatusResponse | null> {
  try {
    const headers = await getAuthHeaders();
    const qs = new URLSearchParams({ paperCode, topicId });
    const res = await fetch(`/api/notes/status?${qs.toString()}`, {
      method: 'GET',
      headers,
    });
    if (!res.ok) return null;
    return (await res.json()) as NotesStatusResponse;
  } catch {
    return null;
  }
}

export interface StreamProgressPayload {
  status: NoteGenerationStatus;
  progressStage: string;
  progressPercent: number;
  charCount: number;
  completedSections: string[];
  updatedAt?: string;
}

/**
 * Streams AI notes generation progress via Server-Sent Events (SSE).
 * If notes are already cached on the server, immediately fires onCompleted.
 * If another request is already generating this topic, attaches to that job instead of duplicating work!
 */
export async function streamTopicNotes(
  params: GenerateNotesParams,
  callbacks: {
    onProgress: (progress: StreamProgressPayload) => void;
    onSection?: (sectionKey: string, label: string, data: unknown) => void;
    onCompleted: (notes: AiTopicNotes, cached: boolean) => void;
    onError: (message: string) => void;
  },
  signal?: AbortSignal
): Promise<void> {
  let headers: Record<string, string>;
  try {
    headers = await getAuthHeaders();
  } catch (err) {
    callbacks.onError(err instanceof Error ? err.message : 'Please sign in to generate AI notes.');
    return;
  }

  let res: Response;
  try {
    res = await fetch('/api/notes/stream', {
      method: 'POST',
      headers: {
        ...headers,
        Accept: 'text/event-stream',
      },
      body: JSON.stringify(params),
      signal,
    });
  } catch (err) {
    if ((err as { name?: string })?.name === 'AbortError') return;
    callbacks.onError('Network error while connecting to notes generator. Please retry.');
    return;
  }

  if (!res.ok || !res.body) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    callbacks.onError(body.error || 'Could not start AI notes generation right now. Please retry.');
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finished = false;
  let timedOutReason: string | null = null;
  let idleTimer: ReturnType<typeof setTimeout> | null = null;
  let totalTimer: ReturnType<typeof setTimeout> | null = null;

  const clearTimers = () => {
    if (idleTimer) {
      clearTimeout(idleTimer);
      idleTimer = null;
    }
    if (totalTimer) {
      clearTimeout(totalTimer);
      totalTimer = null;
    }
  };

  const triggerTimeout = (message: string) => {
    if (finished || timedOutReason) return;
    timedOutReason = message;
    clearTimers();
    void reader.cancel().catch(() => {});
    callbacks.onError(message);
  };

  const resetIdleTimer = () => {
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      triggerTimeout('Generation timed out waiting for response. Please click Retry Generation.');
    }, STREAM_IDLE_TIMEOUT_MS);
  };

  totalTimer = setTimeout(() => {
    triggerTimeout('Notes generation took too long and timed out. Please click Retry Generation.');
  }, STREAM_TOTAL_TIMEOUT_MS);
  resetIdleTimer();

  const handleBlock = (block: string) => {
    const lines = block.split('\n');
    let eventName = 'message';
    const dataLines: string[] = [];
    for (const line of lines) {
      if (line.startsWith(':')) continue;
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trim());
      }
    }
    if (dataLines.length === 0) return;
    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(dataLines.join('\n')) as Record<string, unknown>;
    } catch {
      return;
    }

    if (eventName === 'progress') {
      callbacks.onProgress({
        status: (payload.status as NoteGenerationStatus) || 'generating',
        progressStage: typeof payload.progressStage === 'string' ? payload.progressStage : 'Generating notes...',
        progressPercent: typeof payload.progressPercent === 'number' ? payload.progressPercent : 15,
        charCount: typeof payload.charCount === 'number' ? payload.charCount : 0,
        completedSections: Array.isArray(payload.completedSections)
          ? (payload.completedSections.filter((s): s is string => typeof s === 'string'))
          : [],
        updatedAt: typeof payload.updatedAt === 'string' ? payload.updatedAt : undefined,
      });
    } else if (eventName === 'section' && typeof payload.sectionKey === 'string') {
      callbacks.onSection?.(
        payload.sectionKey,
        typeof payload.label === 'string' ? payload.label : payload.sectionKey,
        payload.data
      );
    } else if (eventName === 'completed' && payload.notes) {
      finished = true;
      clearTimers();
      callbacks.onCompleted(payload.notes as AiTopicNotes, Boolean(payload.cached));
    } else if (eventName === 'error') {
      finished = true;
      clearTimers();
      callbacks.onError(
        typeof payload.error === 'string'
          ? payload.error
          : 'Notes generation failed before completing. Please retry.'
      );
    }
  };

  try {
    while (!timedOutReason && !finished) {
      const { value, done } = await reader.read();
      if (done) break;
      resetIdleTimer();
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split('\n\n');
      buffer = parts.pop() || '';
      for (const part of parts) {
        if (part.trim()) handleBlock(part);
      }
    }
    if (!timedOutReason && !finished && buffer.trim()) handleBlock(buffer);
    if (!finished && !timedOutReason && !signal?.aborted) {
      callbacks.onError('Stream ended unexpectedly. Click Retry or wait a moment — generation may still be finishing.');
    }
  } catch (err) {
    if ((err as { name?: string })?.name === 'AbortError' || timedOutReason) return;
    if (!finished) {
      callbacks.onError('Connection interrupted while generating notes. Reopen this topic in a moment or retry.');
    }
  } finally {
    clearTimers();
    try {
      reader.releaseLock();
    } catch {
      // Ignore already released reader
    }
  }
}

export async function generateAiTopicNotes(params: GenerateNotesParams): Promise<AiTopicNotes> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/notes/generate', {
    method: 'POST',
    headers,
    body: JSON.stringify({ ...params, wait: true }),
  });
  const body = (await res.json().catch(() => ({}))) as {
    notes?: AiTopicNotes;
    error?: string;
  };
  if (!res.ok || !body.notes) {
    throw new Error(body.error || 'Could not generate AI notes right now. Please try again.');
  }
  return body.notes;
}

export function buildNoteContextSummary(notes: AiTopicNotes): string {
  const parts: string[] = [
    `Topic: ${notes.topicName} (${notes.subjectName} -> ${notes.chapterName})`,
    `Overview: ${notes.introduction.overview}`,
    `What it is: ${notes.introduction.whatIsIt}`,
    `Key prerequisites: ${notes.prerequisites.concepts.map((c) => c.title).join(', ')}`,
    `Subtopics covered: ${notes.detailedConcept.subtopicBreakdowns.map((s) => s.title).join(', ')}`,
  ];
  if (notes.formulasAndDerivations.items.length > 0) {
    parts.push(
      `Formulas:\n${notes.formulasAndDerivations.items
        .slice(0, 6)
        .map((f) => `- ${f.name}: ${f.formula} (Conditions: ${f.validityConditions})`)
        .join('\n')}`
    );
  }
  if (notes.diagrams.items.length > 0) {
    parts.push(
      `Diagrams included: ${notes.diagrams.items.map((d) => `${d.title} (${d.caption})`).join(' | ')}`
    );
  }
  if (notes.propertiesAndObservations.frequentlyConfused.length > 0) {
    parts.push(
      `Frequently confused pairs: ${notes.propertiesAndObservations.frequentlyConfused
        .slice(0, 4)
        .map((p) => `${p.pair}: ${p.difference}`)
        .join(' | ')}`
    );
  }
  parts.push(`Summary: ${notes.topicSummary}`);
  return parts.join('\n').slice(0, 4800);
}

export async function askAiAboutTopic(params: {
  paperCode: string;
  subjectName: string;
  chapterName: string;
  topicName: string;
  subtopicName?: string;
  noteContextSummary: string;
  history: AiTutorMessage[];
  question: string;
}): Promise<string> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/notes/ask', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      paperCode: params.paperCode,
      subjectName: params.subjectName,
      chapterName: params.chapterName,
      topicName: params.topicName,
      subtopicName: params.subtopicName,
      noteContextSummary: params.noteContextSummary,
      history: params.history.slice(-10).map((m) => ({ role: m.role, text: m.text })),
      question: params.question,
    }),
  });
  const body = (await res.json().catch(() => ({}))) as {
    answer?: string;
    error?: string;
  };
  if (!res.ok || !body.answer) {
    throw new Error(body.error || 'Could not get an answer right now. Please try again.');
  }
  return body.answer;
}

/**
 * Dynamically imports jsPDF ONLY when the student clicks Download PDF,
 * keeping initial bundle weight light on mobile connections.
 */
export async function exportNotesToPdf(notes: AiTopicNotes): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const docPdf = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = docPdf.internal.pageSize.getWidth();
  const pageHeight = docPdf.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = 52;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 48) {
      docPdf.addPage();
      y = 48;
    }
  };

  const cleanText = (s: string) =>
    s
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/[\u2013\u2014]/g, '-')
      .replace(/→|⇒/g, '->')
      .replace(/↔/g, '<->')
      .replace(/≤/g, '<=')
      .replace(/≥/g, '>=')
      .replace(/≠/g, '!=')
      .replace(/≡/g, '===')
      .replace(/∀/g, 'for all ')
      .replace(/∃/g, 'exists ')
      .replace(/¬/g, 'NOT ')
      .replace(/∧/g, ' AND ')
      .replace(/∨/g, ' OR ')
      .replace(/⊕/g, ' XOR ')
      .replace(/∑/g, 'Sum ')
      .replace(/∈/g, ' in ')
      .replace(/[^\x09\x0A\x0D\x20-\x7E]/g, ' ');

  const addHeading = (text: string, size = 13, color: [number, number, number] = [110, 79, 188]) => {
    ensureSpace(26);
    y += 8;
    docPdf.setFont('helvetica', 'bold');
    docPdf.setFontSize(size);
    docPdf.setTextColor(color[0], color[1], color[2]);
    const lines = docPdf.splitTextToSize(cleanText(text), maxWidth) as string[];
    docPdf.text(lines, margin, y);
    y += lines.length * (size + 4) + 2;
  };

  const addParagraph = (text: string, size = 9.5, muted = false, indent = 0) => {
    if (!text) return;
    docPdf.setFont('helvetica', 'normal');
    docPdf.setFontSize(size);
    docPdf.setTextColor(muted ? 95 : 42, muted ? 92 : 40, muted ? 112 : 58);
    const lines = docPdf.splitTextToSize(cleanText(text), maxWidth - indent) as string[];
    for (const line of lines) {
      ensureSpace(14);
      docPdf.text(line, margin + indent, y);
      y += size + 4;
    }
    y += 3;
  };

  const addBullet = (text: string, prefix = '- ') => {
    addParagraph(`${prefix}${text}`, 9.3, false, 10);
  };

  const addMonoBox = (text: string) => {
    const cleaned = cleanText(text);
    const lines = docPdf.splitTextToSize(cleaned, maxWidth - 20) as string[];
    const boxHeight = Math.min(pageHeight - 100, lines.length * 12 + 16);
    ensureSpace(boxHeight + 8);
    docPdf.setFillColor(248, 247, 252);
    docPdf.setDrawColor(230, 225, 242);
    docPdf.roundedRect(margin, y - 8, maxWidth, boxHeight, 4, 4, 'FD');
    docPdf.setFont('courier', 'normal');
    docPdf.setFontSize(8.2);
    docPdf.setTextColor(36, 34, 52);
    for (const line of lines) {
      if (y > pageHeight - 54) {
        docPdf.addPage();
        y = 48;
      }
      docPdf.text(line, margin + 10, y + 4);
      y += 12;
    }
    y += 12;
  };

  // Cover Header
  docPdf.setFillColor(244, 240, 252);
  docPdf.roundedRect(margin, y - 18, maxWidth, 68, 6, 6, 'F');
  docPdf.setFont('helvetica', 'bold');
  docPdf.setFontSize(9);
  docPdf.setTextColor(110, 79, 188);
  docPdf.text(`GATE ${notes.paperCode}  |  ${cleanText(notes.subjectName)}  |  ${cleanText(notes.chapterName)}`, margin + 14, y);
  docPdf.setFontSize(17);
  docPdf.setTextColor(36, 34, 52);
  const titleLines = docPdf.splitTextToSize(cleanText(notes.topicName), maxWidth - 28) as string[];
  docPdf.text(titleLines, margin + 14, y + 22);
  docPdf.setFont('helvetica', 'normal');
  docPdf.setFontSize(8.5);
  docPdf.setTextColor(119, 116, 134);
  docPdf.text(`GateZ Educational Textbook Notes  |  Generated ${new Date(notes.generatedAt).toLocaleDateString()}`, margin + 14, y + 40);
  y += 74;

  // 1. Introduction
  addHeading('1. Introduction');
  addParagraph(notes.introduction.overview);
  addBullet(`What is it: ${notes.introduction.whatIsIt}`);
  addBullet(`Why study it: ${notes.introduction.whyStudyIt}`);
  addBullet(`Where used: ${notes.introduction.whereUsed}`);
  addBullet(`Problem solved: ${notes.introduction.problemSolved}`);
  addBullet(`GATE importance: ${notes.introduction.gateImportance}`);

  // 2. Prerequisites
  addHeading('2. Prerequisites & Terminology');
  addParagraph(notes.prerequisites.summary);
  notes.prerequisites.concepts.forEach((c) => addBullet(`${c.title}: ${c.quickRecap}`));
  notes.prerequisites.terminology.forEach((t) => addBullet(`${t.term} - ${t.meaning}`));

  // 3. Detailed Explanation
  addHeading('3. Detailed Concept Explanation');
  notes.detailedConcept.paragraphs.forEach((p) => addParagraph(p));
  notes.detailedConcept.subtopicBreakdowns.forEach((s) => {
    addHeading(s.title, 10.5, [36, 34, 52]);
    addParagraph(s.explanation);
    s.stepByStep.forEach((st, i) => addBullet(st, `${i + 1}. `));
    if (s.keyTakeaway) addParagraph(`Key takeaway: ${s.keyTakeaway}`, 9, true);
  });

  // 4. Types and Classifications
  if (notes.typesAndClassifications.applicable) {
    addHeading('4. Types and Classifications');
    addParagraph(notes.typesAndClassifications.summary);
    notes.typesAndClassifications.categories.forEach((cat) => {
      addHeading(cat.name, 10.2, [36, 34, 52]);
      addParagraph(cat.description);
      cat.properties.forEach((p) => addBullet(`Property: ${p}`));
      cat.applications.forEach((a) => addBullet(`Application: ${a}`));
    });
  }

  // 5. Formulas & Derivations
  if (notes.formulasAndDerivations.applicable && notes.formulasAndDerivations.items.length > 0) {
    addHeading('5. Formulas and Derivations');
    notes.formulasAndDerivations.items.forEach((f) => {
      addHeading(f.name, 10.2, [36, 34, 52]);
      addMonoBox(f.formula);
      addParagraph(`Variables: ${f.variables}`, 9);
      addParagraph(`Valid when: ${f.validityConditions}`, 9, true);
      f.derivationSteps.forEach((d, idx) => addBullet(d, `${idx + 1}. `));
      if (f.shortcut) addParagraph(`Shortcut: ${f.shortcut}`, 9);
    });
  }

  // 6. Diagrams
  if (notes.diagrams.items.length > 0) {
    addHeading('6. Educational Diagrams');
    notes.diagrams.items.forEach((d) => {
      addHeading(d.title, 10.2, [36, 34, 52]);
      if (d.caption) addParagraph(d.caption, 9, true);
      addMonoBox(d.code);
      d.walkthroughSteps.forEach((w, i) => addBullet(w, `${i + 1}. `));
    });
  }

  // 7. Solved Examples
  addHeading('7. Solved Examples');
  notes.solvedExamples.items.forEach((ex, i) => {
    addHeading(`Example ${i + 1} [${ex.level} - ${ex.kind}]: ${ex.title}`, 10.2, [36, 34, 52]);
    addParagraph(`Problem: ${ex.problem}`);
    if (ex.given) addParagraph(`Given: ${ex.given}`, 9);
    if (ex.required) addParagraph(`Required: ${ex.required}`, 9);
    if (ex.formulaSelected) addParagraph(`Formula: ${ex.formulaSelected}`, 9);
    if (ex.substitution) addParagraph(`Substitution: ${ex.substitution}`, 9);
    if (ex.algorithmOrCode) addMonoBox(ex.algorithmOrCode);
    ex.steps.forEach((st, si) => addBullet(st, `${si + 1}. `));
    addParagraph(`Final Answer: ${ex.finalAnswer}`, 9.5);
    if (ex.explanation) addParagraph(`Why: ${ex.explanation}`, 9, true);
  });

  // 8. Properties & Observations
  addHeading('8. Important Properties and Observations');
  notes.propertiesAndObservations.rules.forEach((r) => addBullet(`Rule: ${r}`));
  notes.propertiesAndObservations.properties.forEach((p) => addBullet(`Property: ${p}`));
  notes.propertiesAndObservations.specialCases.forEach((s) => addBullet(`Special case: ${s}`));
  notes.propertiesAndObservations.exceptions.forEach((e) => addBullet(`Exception: ${e}`));
  notes.propertiesAndObservations.frequentlyConfused.forEach((fc) =>
    addBullet(`${fc.pair}: ${fc.difference}`)
  );

  // 9. GATE Perspective
  addHeading('9. GATE Examination Perspective');
  addParagraph(notes.gatePerspective.howTested);
  notes.gatePerspective.focusAreas.forEach((f) => addBullet(`Focus: ${f}`));
  notes.gatePerspective.questionPatterns.forEach((q) => addBullet(`Pattern: ${q}`));
  notes.gatePerspective.typicalMistakes.forEach((m) => addBullet(`Mistake to avoid: ${m}`));
  notes.gatePerspective.solvingTricks.forEach((t) => addBullet(`Trick: ${t}`));

  // 10. Practice Questions
  addHeading('10. Practice Questions & Solutions (Original Practice Set)');
  notes.practiceQuestions.items.forEach((q, idx) => {
    addHeading(`Q${idx + 1} [${q.level} | ${q.format}]`, 9.8, [36, 34, 52]);
    addParagraph(q.question, 9.2);
    if (q.options && q.options.length > 0) {
      q.options.forEach((opt, oi) => addBullet(opt, `${String.fromCharCode(65 + oi)}) `));
    }
    const answerLabel =
      q.format === 'MCQ'
        ? String.fromCharCode(65 + Number(q.correctAnswer))
        : q.format === 'MSQ'
          ? q.correctAnswer
              .split(',')
              .map((v) => String.fromCharCode(65 + Number(v.trim())))
              .join(', ')
          : q.correctAnswer;
    addParagraph(`Answer: ${answerLabel}  |  Explanation: ${q.explanation}`, 8.8, true);
  });

  // 11. Quick Revision
  addHeading('11. Quick Revision Notes');
  notes.quickRevision.definitions.forEach((d) => addBullet(d));
  notes.quickRevision.formulas.forEach((f) => addBullet(f));
  notes.quickRevision.keyProperties.forEach((k) => addBullet(k));
  notes.quickRevision.importantDifferences.forEach((d) => addBullet(d));
  notes.quickRevision.revisionPoints.forEach((r) => addBullet(r));

  // 12. Summary & References
  addHeading('12. Topic Summary');
  addParagraph(notes.topicSummary);
  if (notes.references.length > 0) {
    addHeading('Standard Textbook References', 10.2, [119, 116, 134]);
    notes.references.forEach((ref) => addBullet(ref));
  }

  const fileSlug = notes.topicName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 50);
  docPdf.save(`GateZ_${notes.paperCode}_${fileSlug || 'notes'}.pdf`);
}
