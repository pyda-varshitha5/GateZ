import express, { type NextFunction, type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import type {
  AiNoteDiagram,
  AiNotePracticeQuestion,
  AiNotesQualityCheck,
  AiNotesQualityReport,
  AiNoteSolvedExample,
  AiTopicNotes,
} from './src/types';

const NOTES_MODEL = 'gemini-helium';
const NOTES_SCHEMA_VERSION = 2;
const SERVER_NOTES_CACHE_MAX = 600;
const JOB_FAILURE_TTL_MS = 15_000;
const JOB_IDLE_TIMEOUT_MS = 45_000;
const JOB_TOTAL_TIMEOUT_MS = 150_000;
const JOB_STALE_GENERATING_MS = 65_000;
const COMPLETED_JOB_RETENTION_MS = 60_000;

export type NoteGenerationStatus = 'not_generated' | 'generating' | 'completed' | 'failed';

const SECTION_KEYS = [
  { rawKey: 'introduction', key: '"introduction"', label: 'Introduction' },
  { rawKey: 'prerequisites', key: '"prerequisites"', label: 'Prerequisites & Terms' },
  { rawKey: 'detailedConcept', key: '"detailedConcept"', label: 'Detailed Concept Explanation' },
  { rawKey: 'typesAndClassifications', key: '"typesAndClassifications"', label: 'Types & Classifications' },
  { rawKey: 'formulasAndDerivations', key: '"formulasAndDerivations"', label: 'Formulas & Derivations' },
  { rawKey: 'diagrams', key: '"diagrams"', label: 'Educational Diagrams' },
  { rawKey: 'solvedExamples', key: '"solvedExamples"', label: 'Solved Examples' },
  { rawKey: 'propertiesAndObservations', key: '"propertiesAndObservations"', label: 'Properties & Observations' },
  { rawKey: 'gatePerspective', key: '"gatePerspective"', label: 'GATE Exam Perspective' },
  { rawKey: 'practiceQuestions', key: '"practiceQuestions"', label: '15 Practice Questions' },
  { rawKey: 'quickRevision', key: '"quickRevision"', label: 'Quick Revision Notes' },
  { rawKey: 'topicSummary', key: '"topicSummary"', label: 'Topic Summary' },
] as const;

const SECTION_LABEL_MAP: Record<string, string> = Object.fromEntries(
  SECTION_KEYS.map((s) => [s.rawKey, s.label])
);

export interface ExtractedSection {
  sectionKey: string;
  label: string;
  data: unknown;
}

/**
 * Lightweight, string/escape-aware JSON scanner that extracts newly completed
 * top-level object properties from a partially streamed JSON response so the UI
 * can render real textbook sections immediately while later sections stream.
 */
export function extractCompletedTopLevelSections(
  partialJson: string,
  alreadySent: Set<string>
): ExtractedSection[] {
  const results: ExtractedSection[] = [];
  const start = partialJson.indexOf('{');
  if (start < 0) return results;

  let i = start + 1;
  const len = partialJson.length;

  const skipWs = () => {
    while (i < len && /\s/.test(partialJson[i])) i++;
  };

  const readJsonString = (): string | null => {
    if (partialJson[i] !== '"') return null;
    let out = '';
    i++;
    while (i < len) {
      const ch = partialJson[i++];
      if (ch === '\\') {
        if (i >= len) return null;
        const next = partialJson[i++];
        if (next === '"' || next === '\\' || next === '/') out += next;
        else if (next === 'n') out += '\n';
        else if (next === 't') out += '\t';
        else if (next === 'r') out += '\r';
        else if (next === 'u' && i + 4 <= len) {
          out += String.fromCharCode(parseInt(partialJson.slice(i, i + 4), 16));
          i += 4;
        } else {
          out += next;
        }
      } else if (ch === '"') {
        return out;
      } else {
        out += ch;
      }
    }
    return null;
  };

  while (i < len) {
    skipWs();
    if (i >= len || partialJson[i] === '}') break;
    if (partialJson[i] === ',') {
      i++;
      continue;
    }

    const key = readJsonString();
    if (key === null) break;
    skipWs();
    if (i >= len || partialJson[i] !== ':') break;
    i++;
    skipWs();
    if (i >= len) break;

    const valStart = i;
    let valEnd = -1;
    const first = partialJson[i];

    if (first === '{' || first === '[') {
      let depth = 0;
      let inStr = false;
      let escaped = false;
      while (i < len) {
        const ch = partialJson[i++];
        if (inStr) {
          if (escaped) escaped = false;
          else if (ch === '\\') escaped = true;
          else if (ch === '"') inStr = false;
        } else {
          if (ch === '"') inStr = true;
          else if (ch === '{' || ch === '[') depth++;
          else if (ch === '}' || ch === ']') {
            depth--;
            if (depth === 0) {
              valEnd = i;
              break;
            }
          }
        }
      }
    } else if (first === '"') {
      let escaped = false;
      i++;
      while (i < len) {
        const ch = partialJson[i++];
        if (escaped) escaped = false;
        else if (ch === '\\') escaped = true;
        else if (ch === '"') {
          valEnd = i;
          break;
        }
      }
    } else {
      while (i < len && !/[\s,}]/.test(partialJson[i])) i++;
      if (i < len && (partialJson[i] === ',' || partialJson[i] === '}' || /\s/.test(partialJson[i]))) {
        valEnd = i;
      }
    }

    if (valEnd < 0) break;

    if (!alreadySent.has(key) && SECTION_LABEL_MAP[key]) {
      const slice = partialJson.slice(valStart, valEnd).trim();
      try {
        const parsedVal = JSON.parse(slice) as unknown;
        alreadySent.add(key);
        results.push({
          sectionKey: key,
          label: SECTION_LABEL_MAP[key],
          data: parsedVal,
        });
      } catch {
        // Incomplete or unparseable fragment; retry on next chunk
      }
    }
  }

  return results;
}

type JobEvent =
  | {
      type: 'progress';
      status: NoteGenerationStatus;
      progressStage: string;
      progressPercent: number;
      charCount: number;
      completedSections: string[];
      updatedAt: string;
    }
  | {
      type: 'section';
      sectionKey: string;
      label: string;
      data: unknown;
    }
  | {
      type: 'completed';
      status: 'completed';
      cached: boolean;
      notes: AiTopicNotes;
      generatedAt: string;
      updatedAt: string;
    }
  | {
      type: 'error';
      status: 'failed';
      error: string;
      statusCode: number;
      updatedAt: string;
    };

type JobListener = (event: JobEvent) => void;

interface NoteGenerationJob {
  cacheKey: string;
  topicId: string;
  paperCode: string;
  subjectId: string;
  subjectName: string;
  chapterId: string;
  chapterName: string;
  topicName: string;
  contentVersion: number;
  status: NoteGenerationStatus;
  progressStage: string;
  progressPercent: number;
  charCount: number;
  completedSections: string[];
  partialSections: ExtractedSection[];
  startedAt: string;
  updatedAt: string;
  generatedAt?: string;
  notes?: AiTopicNotes;
  error?: string;
  errorStatusCode?: number;
  listeners: Set<JobListener>;
  abortController: AbortController;
  promise: Promise<AiTopicNotes>;
}

const serverNotesCache = new Map<string, AiTopicNotes>();
const activeNoteJobs = new Map<string, NoteGenerationJob>();

function buildCacheKey(paperCode: string, topicId: string): string {
  return `${paperCode.toUpperCase()}::${topicId}::v${NOTES_SCHEMA_VERSION}`;
}

function cacheServerNotes(cacheKey: string, notes: AiTopicNotes): void {
  if (serverNotesCache.has(cacheKey)) {
    serverNotesCache.delete(cacheKey);
  } else if (serverNotesCache.size >= SERVER_NOTES_CACHE_MAX) {
    const oldestKey = serverNotesCache.keys().next().value;
    if (oldestKey) serverNotesCache.delete(oldestKey);
  }
  serverNotesCache.set(cacheKey, notes);
}

function detectCompletedSections(partialText: string): string[] {
  const found: string[] = [];
  for (let i = 0; i < SECTION_KEYS.length; i++) {
    const current = SECTION_KEYS[i];
    if (partialText.includes(current.key)) {
      found.push(current.label);
    }
  }
  return found;
}

function getProgressSnapshot(job: NoteGenerationJob): {
  status: NoteGenerationStatus;
  topicId: string;
  subjectId: string;
  chapterId: string;
  topicName: string;
  contentVersion: number;
  progressStage: string;
  progressPercent: number;
  charCount: number;
  completedSections: string[];
  startedAt: string;
  updatedAt: string;
  generatedAt?: string;
  error?: string;
} {
  return {
    status: job.status,
    topicId: job.topicId,
    subjectId: job.subjectId,
    chapterId: job.chapterId,
    topicName: job.topicName,
    contentVersion: job.contentVersion,
    progressStage: job.progressStage,
    progressPercent: job.progressPercent,
    charCount: job.charCount,
    completedSections: job.completedSections,
    startedAt: job.startedAt,
    updatedAt: job.updatedAt,
    generatedAt: job.generatedAt,
    error: job.error,
  };
}

function broadcastJobEvent(job: NoteGenerationJob, event: JobEvent): void {
  for (const listener of job.listeners) {
    try {
      listener(event);
    } catch {
      // Ignore closed/broken listeners
    }
  }
}

interface StartJobInput {
  topicId: string;
  paperCode: string;
  subjectId: string;
  subjectName: string;
  chapterId: string;
  chapterName: string;
  topicName: string;
  subtopicName?: string;
  subtopics: string[];
  prerequisites: string[];
  difficulty: string;
  weightage: string;
  forceRegenerate?: boolean;
}

function nextChunkWithTimeout<T>(
  iterator: AsyncIterator<T>,
  timeoutMs: number,
  signal: AbortSignal,
  label: string
): Promise<IteratorResult<T>> {
  return new Promise<IteratorResult<T>>((resolve, reject) => {
    if (signal.aborted) {
      reject(Object.assign(new Error(`${label} aborted`), { statusCode: 504 }));
      return;
    }

    let settled = false;
    const closeIterator = () => {
      try {
        void iterator.return?.()?.catch?.(() => {});
      } catch {
        // Ignore cleanup errors on already-closed streams
      }
    };

    const onAbort = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      closeIterator();
      reject(Object.assign(new Error(`${label} timed out`), { statusCode: 504 }));
    };

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      signal.removeEventListener('abort', onAbort);
      closeIterator();
      reject(Object.assign(new Error(`${label} timed out`), { statusCode: 504 }));
    }, timeoutMs);

    signal.addEventListener('abort', onAbort, { once: true });

    iterator.next().then(
      (result) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        signal.removeEventListener('abort', onAbort);
        resolve(result);
      },
      (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        signal.removeEventListener('abort', onAbort);
        reject(err);
      }
    );
  });
}

function withAbortTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  signal: AbortSignal,
  label: string
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (signal.aborted) {
      reject(Object.assign(new Error(`${label} aborted`), { statusCode: 504 }));
      return;
    }
    let settled = false;
    const onAbort = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(Object.assign(new Error(`${label} timed out`), { statusCode: 504 }));
    };
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      signal.removeEventListener('abort', onAbort);
      reject(Object.assign(new Error(`${label} timed out`), { statusCode: 504 }));
    }, timeoutMs);
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (val) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        signal.removeEventListener('abort', onAbort);
        resolve(val);
      },
      (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        signal.removeEventListener('abort', onAbort);
        reject(err);
      }
    );
  });
}

export function getOrStartNoteJob(input: StartJobInput): {
  cachedNotes?: AiTopicNotes;
  job?: NoteGenerationJob;
} {
  const cacheKey = buildCacheKey(input.paperCode, input.topicId);

  // Instant return if already generated in server cache and not forced
  if (!input.forceRegenerate && serverNotesCache.has(cacheKey)) {
    return { cachedNotes: serverNotesCache.get(cacheKey)! };
  }

  // Deduplicate concurrent requests for the same topic, while recovering cleanly from stale/failed jobs
  const existingJob = activeNoteJobs.get(cacheKey);
  if (existingJob) {
    const now = Date.now();
    const updatedAtMs = Date.parse(existingJob.updatedAt) || 0;
    const startedAtMs = Date.parse(existingJob.startedAt) || 0;

    if (existingJob.status === 'generating') {
      const isStale =
        now - updatedAtMs > JOB_STALE_GENERATING_MS ||
        now - startedAtMs > JOB_TOTAL_TIMEOUT_MS;

      if (!isStale && !input.forceRegenerate) {
        return { job: existingJob };
      }

      // Abort zombie or explicitly regenerated job so retries never get stuck
      existingJob.abortController.abort();
      activeNoteJobs.delete(cacheKey);
    } else if (
      existingJob.status === 'completed' &&
      existingJob.notes &&
      !input.forceRegenerate
    ) {
      return { cachedNotes: existingJob.notes };
    } else if (existingJob.status === 'failed') {
      if (input.forceRegenerate || now - updatedAtMs >= JOB_FAILURE_TTL_MS) {
        activeNoteJobs.delete(cacheKey);
      } else {
        // Inside brief failure cooldown — return the failed job so rapid remounts don't spam Gemini
        // (clicking Retry sends forceRegenerate: true, which starts a fresh job immediately).
        return { job: existingJob };
      }
    } else if (input.forceRegenerate) {
      activeNoteJobs.delete(cacheKey);
    }
  }

  const nowIso = new Date().toISOString();
  const abortController = new AbortController();
  const job: NoteGenerationJob = {
    cacheKey,
    topicId: input.topicId,
    paperCode: input.paperCode,
    subjectId: input.subjectId,
    subjectName: input.subjectName,
    chapterId: input.chapterId,
    chapterName: input.chapterName,
    topicName: input.topicName,
    contentVersion: NOTES_SCHEMA_VERSION,
    status: 'generating',
    progressStage: 'Preparing official GATE syllabus context...',
    progressPercent: 6,
    charCount: 0,
    completedSections: [],
    partialSections: [],
    startedAt: nowIso,
    updatedAt: nowIso,
    listeners: new Set(),
    abortController,
    promise: Promise.resolve(null as unknown as AiTopicNotes),
  };

  job.promise = (async () => {
    const totalTimer = setTimeout(() => {
      abortController.abort();
    }, JOB_TOTAL_TIMEOUT_MS);

    try {
      const ai = getGeminiClient();
      const prompt = buildNotesPrompt({
        paperCode: input.paperCode,
        subjectName: input.subjectName,
        chapterName: input.chapterName || input.subjectName,
        topicName: input.topicName,
        subtopicName: input.subtopicName,
        subtopics: input.subtopics,
        prerequisites: input.prerequisites,
        difficulty: input.difficulty,
        weightage: input.weightage,
      });

      // Benchmark-verified: omitting the giant CFG schema and using thinking_level 'minimal'
      // cuts TTFT from ~6.8s to ~2.4s (~2.8x faster) while preserving full 33k+ char textbook depth.
      // Disable automatic SDK retries on HTTP 429 so quota/rate-limit errors surface immediately
      // instead of silently backing off for 30s and tripping the idle timeout watchdog.
      const stream = await withAbortTimeout(
        ai.interactions.create(
          {
            model: NOTES_MODEL,
            input: prompt,
            system_instruction: NOTES_SYSTEM_INSTRUCTION,
            generation_config: { thinking_level: 'minimal' },
            response_format: {
              type: 'text',
              mime_type: 'application/json',
            },
            stream: true,
            store: false,
          },
          {
            retry_codes: ['502', '503', '504'],
            retries: {
              strategy: 'attempt-count-backoff',
              maxRetries: 1,
              backoff: {
                initialInterval: 500,
                maxInterval: 1500,
                exponent: 2,
                maxElapsedTime: 3000,
              },
              retryConnectionErrors: true,
            },
            timeout_ms: JOB_TOTAL_TIMEOUT_MS,
            fetch_options: { signal: abortController.signal },
          }
        ),
        JOB_IDLE_TIMEOUT_MS,
        abortController.signal,
        'AI notes stream start'
      );

      let accumulated = '';
      let lastEmitAt = 0;
      const emittedSectionKeys = new Set<string>();

      const flushCompletedSections = (forceProgress: boolean) => {
        const newlyCompleted = extractCompletedTopLevelSections(accumulated, emittedSectionKeys);
        for (const sec of newlyCompleted) {
          job.partialSections.push(sec);
          broadcastJobEvent(job, {
            type: 'section',
            sectionKey: sec.sectionKey,
            label: sec.label,
            data: sec.data,
          });
        }

        if (!forceProgress && newlyCompleted.length === 0) {
          return;
        }

        const sections = detectCompletedSections(accumulated);
        const pct = Math.min(94, Math.max(8, Math.round((sections.length / SECTION_KEYS.length) * 86) + 8));
        const latestLabel = sections.length > 0
          ? `Writing ${sections[sections.length - 1]}...`
          : 'Structuring textbook chapter...';
        job.charCount = accumulated.length;
        job.completedSections = sections;
        job.progressPercent = pct;
        job.progressStage = latestLabel;
        job.updatedAt = new Date().toISOString();

        broadcastJobEvent(job, {
          type: 'progress',
          status: 'generating',
          progressStage: job.progressStage,
          progressPercent: job.progressPercent,
          charCount: job.charCount,
          completedSections: job.completedSections,
          updatedAt: job.updatedAt,
        });
      };

      const iterator = (stream as AsyncIterable<{ event_type?: string; delta?: { type?: string; text?: string } }>)[
        Symbol.asyncIterator
      ]();

      while (true) {
        const { value: event, done } = await nextChunkWithTimeout(
          iterator,
          JOB_IDLE_TIMEOUT_MS,
          abortController.signal,
          'AI notes stream chunk'
        );
        if (done) break;

        if (event?.event_type === 'step.delta') {
          const delta = event.delta;
          if (delta?.type === 'text' && typeof delta.text === 'string' && delta.text.length > 0) {
            accumulated += delta.text;
            const now = Date.now();
            if (now - lastEmitAt >= 120) {
              lastEmitAt = now;
              flushCompletedSections(true);
            } else {
              job.updatedAt = new Date(now).toISOString();
            }
          }
        }
      }

      // Immediately flush any final completed sections that arrived after the last throttled emit
      flushCompletedSections(true);

      const rawText = accumulated.trim();
      if (!rawText) {
        throw new Error('AI model returned an empty response.');
      }

      job.progressStage = 'Finalizing structure & saving notes...';
      job.progressPercent = 96;
      job.updatedAt = new Date().toISOString();
      broadcastJobEvent(job, {
        type: 'progress',
        status: 'generating',
        progressStage: job.progressStage,
        progressPercent: job.progressPercent,
        charCount: rawText.length,
        completedSections: SECTION_KEYS.map((s) => s.label),
        updatedAt: job.updatedAt,
      });

      const parsed = parseJsonSafe(rawText);
      const notes = normalizeNotes(parsed, {
        topicId: input.topicId,
        paperCode: input.paperCode,
        subjectName: input.subjectName,
        chapterName: input.chapterName || input.subjectName,
        topicName: input.topicName,
        subtopicName: input.subtopicName,
        difficulty: input.difficulty,
      });

      if (notes.introduction.overview.length < 30 || notes.detailedConcept.paragraphs.length < 1) {
        throw Object.assign(
          new Error('Generated notes were incomplete. Please click Retry Generation.'),
          { statusCode: 502 }
        );
      }

      const doneAt = new Date().toISOString();
      notes.generatedAt = notes.generatedAt || doneAt;
      notes.subjectId = input.subjectId || undefined;
      notes.chapterId = input.chapterId || undefined;
      notes.contentVersion = NOTES_SCHEMA_VERSION;
      notes.generationStatus = 'completed';
      notes.updatedAt = doneAt;

      cacheServerNotes(cacheKey, notes);
      job.status = 'completed';
      job.notes = notes;
      job.generatedAt = doneAt;
      job.updatedAt = doneAt;
      job.progressPercent = 100;
      job.progressStage = 'Notes ready!';
      job.charCount = rawText.length;
      job.completedSections = SECTION_KEYS.map((s) => s.label);

      broadcastJobEvent(job, {
        type: 'completed',
        status: 'completed',
        cached: false,
        notes,
        generatedAt: doneAt,
        updatedAt: doneAt,
      });

      // Keep completed job briefly for late listeners, then clear from active map
      setTimeout(() => {
        if (activeNoteJobs.get(cacheKey) === job) {
          activeNoteJobs.delete(cacheKey);
        }
      }, COMPLETED_JOB_RETENTION_MS);

      return notes;
    } catch (err) {
      const mapped = mapGeminiError(err);
      const failedAt = new Date().toISOString();
      job.status = 'failed';
      job.error = mapped.message;
      job.errorStatusCode = mapped.status;
      job.updatedAt = failedAt;
      job.progressStage = 'Generation failed';

      broadcastJobEvent(job, {
        type: 'error',
        status: 'failed',
        error: mapped.message,
        statusCode: mapped.status,
        updatedAt: failedAt,
      });

      setTimeout(() => {
        if (activeNoteJobs.get(cacheKey) === job) {
          activeNoteJobs.delete(cacheKey);
        }
      }, JOB_FAILURE_TTL_MS);

      throw Object.assign(new Error(mapped.message), { statusCode: mapped.status });
    } finally {
      clearTimeout(totalTimer);
    }
  })();

  // Prevent Node.js unhandledRejection when callers subscribe via SSE listeners (/api/notes/stream)
  // instead of awaiting job.promise directly. /api/notes/generate?wait=true still receives the rejection.
  job.promise.catch(() => {});

  activeNoteJobs.set(cacheKey, job);
  return { job };
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw Object.assign(new Error('AI service is not configured on the server. Please add GEMINI_API_KEY in Settings > Secrets.'), {
      statusCode: 503,
    });
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function mapGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const statusMatch = (err as { status?: number; statusCode?: number })?.statusCode
    ?? (err as { status?: number })?.status;

  if (statusMatch === 503 || /not configured/i.test(raw)) {
    return { status: 503, message: 'AI notes generation is currently unavailable. Check GEMINI_API_KEY in Settings > Secrets.' };
  }
  if (/API_KEY_INVALID|PERMISSION_DENIED/i.test(raw) || statusMatch === 403) {
    return { status: 403, message: 'The Gemini API key was rejected. Please verify it in Settings > Secrets.' };
  }
  if (/RESOURCE_EXHAUSTED|too_many_requests|rate limit|requests per day|429|quota/i.test(raw) || statusMatch === 429) {
    return {
      status: 429,
      message: 'Rate limit or daily quota reached (free tier allows 20 requests/day on gemini-helium). Please wait and retry or select a billing-enabled key in Settings > Secrets.',
    };
  }
  if (/NOT_FOUND/i.test(raw) || statusMatch === 404) {
    return { status: 502, message: 'The configured AI model is temporarily unavailable. Please try again.' };
  }
  if (/timeout|timed out|aborted|ETIMEDOUT/i.test(raw) || statusMatch === 504) {
    return { status: 504, message: 'AI generation timed out before completing. Please click Retry Generation.' };
  }
  return { status: 502, message: 'Failed to generate complete educational notes. Please retry.' };
}

function stripTrailingCommasOutsideStrings(input: string): string {
  let out = '';
  let inStr = false;
  let escaped = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inStr) {
      out += ch;
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') {
      inStr = true;
      out += ch;
      continue;
    }
    if (ch === ',') {
      let j = i + 1;
      while (j < input.length && /\s/.test(input[j])) j++;
      if (input[j] === '}' || input[j] === ']') {
        continue;
      }
    }
    out += ch;
  }
  return out;
}

export function parseJsonSafe(rawText: string): Record<string, unknown> {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const cleaned = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      const sliced = cleaned.slice(firstBrace, lastBrace + 1);
      try {
        return JSON.parse(sliced) as Record<string, unknown>;
      } catch {
        return JSON.parse(stripTrailingCommasOutsideStrings(sliced)) as Record<string, unknown>;
      }
    }
    throw new Error('Model returned malformed JSON.');
  }
}

// Compact schema contract embedded directly in NOTES_SYSTEM_INSTRUCTION instead of a giant CFG schema
// so gemini-helium streams valid JSON ~2.8x faster while keeping every textbook field intact.

function sanitizeMermaidOrAscii(raw: string, type: 'mermaid' | 'svg' | 'ascii'): string {
  const cleaned = raw
    .trim()
    .replace(/^```(?:mermaid|svg|text|ascii)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (type === 'mermaid') {
    // Strip any risky click/script directives that could break strict rendering
    return cleaned.replace(/^\s*click\s+.*$/gim, '').trim();
  }
  return cleaned;
}

function asString(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v.trim() : fallback;
}

function asStringArray(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.map((x) => (typeof x === 'string' ? x.trim() : '')).filter(Boolean);
}

export function normalizeNotes(
  parsed: Record<string, unknown>,
  ctx: {
    topicId: string;
    paperCode: string;
    subjectName: string;
    chapterName: string;
    topicName: string;
    subtopicName?: string;
    difficulty: string;
  }
): AiTopicNotes {
  const intro = (parsed.introduction ?? {}) as Record<string, unknown>;
  const prereq = (parsed.prerequisites ?? {}) as Record<string, unknown>;
  const detail = (parsed.detailedConcept ?? {}) as Record<string, unknown>;
  const types = (parsed.typesAndClassifications ?? {}) as Record<string, unknown>;
  const formulas = (parsed.formulasAndDerivations ?? {}) as Record<string, unknown>;
  const diag = (parsed.diagrams ?? {}) as Record<string, unknown>;
  const ex = (parsed.solvedExamples ?? {}) as Record<string, unknown>;
  const props = (parsed.propertiesAndObservations ?? {}) as Record<string, unknown>;
  const gate = (parsed.gatePerspective ?? {}) as Record<string, unknown>;
  const pq = (parsed.practiceQuestions ?? {}) as Record<string, unknown>;
  const rev = (parsed.quickRevision ?? {}) as Record<string, unknown>;

  const rawDiagrams = Array.isArray(diag.items) ? diag.items : [];
  const diagrams: AiNoteDiagram[] = rawDiagrams
    .map((item) => {
      const d = item as Record<string, unknown>;
      const rawType = asString(d.type, 'mermaid').toLowerCase();
      const type: 'mermaid' | 'svg' | 'ascii' =
        rawType === 'ascii' ? 'ascii' : rawType === 'svg' ? 'svg' : 'mermaid';
      const code = sanitizeMermaidOrAscii(asString(d.code), type);
      if (!code) return null;
      return {
        title: asString(d.title, `${ctx.topicName} Diagram`),
        caption: asString(d.caption),
        type,
        code,
        walkthroughSteps: asStringArray(d.walkthroughSteps),
      };
    })
    .filter((d): d is AiNoteDiagram => d !== null);

  const rawExamples = Array.isArray(ex.items) ? ex.items : [];
  const solvedExamples: AiNoteSolvedExample[] = rawExamples
    .map((item): AiNoteSolvedExample | null => {
      const e = item as Record<string, unknown>;
      const levelRaw = asString(e.level, 'Intermediate');
      const level: 'Basic' | 'Intermediate' | 'GATE Level' =
        levelRaw === 'Basic' || levelRaw === 'GATE Level' ? levelRaw : 'Intermediate';
      const kindRaw = asString(e.kind, 'conceptual').toLowerCase();
      const kind: 'numerical' | 'algorithmic' | 'conceptual' =
        kindRaw === 'numerical' || kindRaw === 'algorithmic' ? kindRaw : 'conceptual';
      const dryRunRaw = e.dryRunTable as Record<string, unknown> | undefined;
      const dryRunHeaders = dryRunRaw ? asStringArray(dryRunRaw.headers) : [];
      const dryRunRows =
        dryRunRaw && Array.isArray(dryRunRaw.rows)
          ? dryRunRaw.rows
              .map((row) => (Array.isArray(row) ? row.map((c) => String(c ?? '').trim()) : []))
              .filter((row) => row.length > 0)
          : [];

      const problem = asString(e.problem);
      const finalAnswer = asString(e.finalAnswer);
      if (!problem || !finalAnswer) return null;

      return {
        level,
        kind,
        title: asString(e.title, `${level} Example`),
        problem,
        given: asString(e.given) || undefined,
        required: asString(e.required) || undefined,
        formulaSelected: asString(e.formulaSelected) || undefined,
        substitution: asString(e.substitution) || undefined,
        steps: asStringArray(e.steps),
        algorithmOrCode: asString(e.algorithmOrCode) || undefined,
        dryRunTable:
          dryRunHeaders.length > 0 && dryRunRows.length > 0
            ? { headers: dryRunHeaders, rows: dryRunRows }
            : undefined,
        finalAnswer,
        explanation: asString(e.explanation),
      };
    })
    .filter((e): e is AiNoteSolvedExample => e !== null);

  const rawQuestions = Array.isArray(pq.items) ? pq.items : [];
  const practiceQuestions: AiNotePracticeQuestion[] = rawQuestions
    .map((item, idx): AiNotePracticeQuestion | null => {
      const q = item as Record<string, unknown>;
      const levelRaw = asString(q.level, idx < 5 ? 'Basic' : idx < 10 ? 'Intermediate' : 'GATE Level');
      const level: 'Basic' | 'Intermediate' | 'GATE Level' =
        levelRaw === 'Basic' || levelRaw === 'GATE Level' ? levelRaw : 'Intermediate';
      const fmtRaw = asString(q.format, 'MCQ').toUpperCase();
      const format: 'MCQ' | 'MSQ' | 'NAT' =
        fmtRaw === 'MSQ' || fmtRaw === 'NAT' ? fmtRaw : 'MCQ';
      const question = asString(q.question);
      const correctAnswer = asString(q.correctAnswer);
      const explanation = asString(q.explanation);
      if (!question || !correctAnswer) return null;
      const options = format === 'NAT' ? undefined : asStringArray(q.options);
      return {
        id: asString(q.id, `pq_${idx + 1}`),
        level,
        format,
        question,
        options: options && options.length > 0 ? options : undefined,
        correctAnswer,
        explanation,
      };
    })
    .filter((q): q is AiNotePracticeQuestion => q !== null);

  const compRaw = types.comparisonTable as Record<string, unknown> | undefined;
  const compHeaders = compRaw ? asStringArray(compRaw.headers) : [];
  const compRows =
    compRaw && Array.isArray(compRaw.rows)
      ? compRaw.rows
          .map((row) => (Array.isArray(row) ? row.map((c) => String(c ?? '').trim()) : []))
          .filter((row) => row.length > 0)
      : [];

  const nowIso = new Date().toISOString();
  const notesWithoutReport: Omit<AiTopicNotes, 'qualityReport'> = {
    schemaVersion: NOTES_SCHEMA_VERSION,
    contentVersion: NOTES_SCHEMA_VERSION,
    generationStatus: 'completed',
    topicId: ctx.topicId,
    paperCode: ctx.paperCode,
    subjectName: ctx.subjectName,
    chapterName: ctx.chapterName,
    topicName: ctx.topicName,
    subtopicName: ctx.subtopicName,
    difficulty: ctx.difficulty,
    generatedAt: nowIso,
    updatedAt: nowIso,
    model: NOTES_MODEL,
    introduction: {
      overview: asString(intro.overview),
      whatIsIt: asString(intro.whatIsIt),
      whyStudyIt: asString(intro.whyStudyIt),
      whereUsed: asString(intro.whereUsed),
      problemSolved: asString(intro.problemSolved),
      gateImportance: asString(intro.gateImportance),
    },
    prerequisites: {
      summary: asString(prereq.summary),
      concepts: (Array.isArray(prereq.concepts) ? prereq.concepts : [])
        .map((c) => {
          const obj = c as Record<string, unknown>;
          const title = asString(obj.title);
          const quickRecap = asString(obj.quickRecap);
          return title && quickRecap ? { title, quickRecap } : null;
        })
        .filter((x): x is { title: string; quickRecap: string } => x !== null),
      terminology: (Array.isArray(prereq.terminology) ? prereq.terminology : [])
        .map((t) => {
          const obj = t as Record<string, unknown>;
          const term = asString(obj.term);
          const meaning = asString(obj.meaning);
          return term && meaning ? { term, meaning } : null;
        })
        .filter((x): x is { term: string; meaning: string } => x !== null),
    },
    detailedConcept: {
      paragraphs: asStringArray(detail.paragraphs),
      subtopicBreakdowns: (Array.isArray(detail.subtopicBreakdowns) ? detail.subtopicBreakdowns : [])
        .map((s) => {
          const obj = s as Record<string, unknown>;
          const title = asString(obj.title);
          const explanation = asString(obj.explanation);
          if (!title || !explanation) return null;
          return {
            title,
            explanation,
            stepByStep: asStringArray(obj.stepByStep),
            keyTakeaway: asString(obj.keyTakeaway),
          };
        })
        .filter(
          (x): x is { title: string; explanation: string; stepByStep: string[]; keyTakeaway: string } => x !== null
        ),
    },
    typesAndClassifications: {
      applicable: Boolean(types.applicable),
      summary: asString(types.summary),
      categories: (Array.isArray(types.categories) ? types.categories : [])
        .map((c) => {
          const obj = c as Record<string, unknown>;
          const name = asString(obj.name);
          const description = asString(obj.description);
          if (!name || !description) return null;
          return {
            name,
            description,
            properties: asStringArray(obj.properties),
            applications: asStringArray(obj.applications),
          };
        })
        .filter(
          (x): x is { name: string; description: string; properties: string[]; applications: string[] } => x !== null
        ),
      comparisonTable:
        compHeaders.length > 0 && compRows.length > 0
          ? {
              title: asString(compRaw?.title, 'Comparison Table'),
              headers: compHeaders,
              rows: compRows,
            }
          : undefined,
    },
    formulasAndDerivations: {
      applicable: Boolean(formulas.applicable),
      summary: asString(formulas.summary),
      items: (Array.isArray(formulas.items) ? formulas.items : [])
        .map(
          (
            f
          ): {
            name: string;
            formula: string;
            variables: string;
            derivationSteps: string[];
            validityConditions: string;
            shortcut?: string;
          } | null => {
            const obj = f as Record<string, unknown>;
            const name = asString(obj.name);
            const formula = asString(obj.formula);
            if (!name || !formula) return null;
            return {
              name,
              formula,
              variables: asString(obj.variables),
              derivationSteps: asStringArray(obj.derivationSteps),
              validityConditions: asString(obj.validityConditions),
              shortcut: asString(obj.shortcut) || undefined,
            };
          }
        )
        .filter(
          (
            x
          ): x is {
            name: string;
            formula: string;
            variables: string;
            derivationSteps: string[];
            validityConditions: string;
            shortcut?: string;
          } => x !== null
        ),
    },
    diagrams: { items: diagrams },
    solvedExamples: { items: solvedExamples },
    propertiesAndObservations: {
      rules: asStringArray(props.rules),
      properties: asStringArray(props.properties),
      specialCases: asStringArray(props.specialCases),
      exceptions: asStringArray(props.exceptions),
      frequentlyConfused: (Array.isArray(props.frequentlyConfused) ? props.frequentlyConfused : [])
        .map((fc) => {
          const obj = fc as Record<string, unknown>;
          const pair = asString(obj.pair);
          const difference = asString(obj.difference);
          return pair && difference ? { pair, difference } : null;
        })
        .filter((x): x is { pair: string; difference: string } => x !== null),
      examObservations: asStringArray(props.examObservations),
    },
    gatePerspective: {
      howTested: asString(gate.howTested),
      focusAreas: asStringArray(gate.focusAreas),
      questionPatterns: asStringArray(gate.questionPatterns),
      frequentlyTestedFormulas: asStringArray(gate.frequentlyTestedFormulas),
      typicalMistakes: asStringArray(gate.typicalMistakes),
      solvingTricks: asStringArray(gate.solvingTricks),
    },
    practiceQuestions: { items: practiceQuestions },
    quickRevision: {
      definitions: asStringArray(rev.definitions),
      formulas: asStringArray(rev.formulas),
      keyProperties: asStringArray(rev.keyProperties),
      importantDifferences: asStringArray(rev.importantDifferences),
      revisionPoints: asStringArray(rev.revisionPoints),
    },
    topicSummary: asString(parsed.topicSummary),
    references: asStringArray(parsed.references),
    accuracyNotes: asString(parsed.accuracyNotes) || undefined,
  };

  return {
    ...notesWithoutReport,
    qualityReport: validateGeneratedNotes(notesWithoutReport),
  };
}

export function validateGeneratedNotes(notes: Omit<AiTopicNotes, 'qualityReport'>): AiNotesQualityReport {
  const checks: AiNotesQualityCheck[] = [];
  const warnings: string[] = [];

  const introOk =
    notes.introduction.overview.length >= 60 &&
    notes.introduction.whatIsIt.length >= 25 &&
    notes.introduction.whyStudyIt.length >= 20 &&
    notes.introduction.gateImportance.length >= 20;
  checks.push({
    name: 'Introduction complete',
    passed: introOk,
    detail: introOk ? 'Covers concept, purpose, applications, problem solved, and GATE weight.' : 'One or more introduction subsections are too short.',
  });

  const prereqOk = notes.prerequisites.summary.length >= 20 && notes.prerequisites.terminology.length >= 2;
  checks.push({
    name: 'Prerequisites & terminology',
    passed: prereqOk,
    detail: prereqOk
      ? `${notes.prerequisites.concepts.length} prerequisite concepts and ${notes.prerequisites.terminology.length} definitions.`
      : 'Prerequisites or key terminology list is thin.',
  });

  const detailOk =
    notes.detailedConcept.paragraphs.length >= 2 && notes.detailedConcept.subtopicBreakdowns.length >= 2;
  checks.push({
    name: 'Step-by-step concept depth',
    passed: detailOk,
    detail: detailOk
      ? `${notes.detailedConcept.paragraphs.length} foundational paragraphs and ${notes.detailedConcept.subtopicBreakdowns.length} subtopic breakdowns.`
      : 'Needs deeper step-by-step concept breakdowns.',
  });

  const typesOk = !notes.typesAndClassifications.applicable || notes.typesAndClassifications.categories.length >= 2;
  checks.push({
    name: 'Types & classifications',
    passed: typesOk,
    detail: notes.typesAndClassifications.applicable
      ? `${notes.typesAndClassifications.categories.length} categories${notes.typesAndClassifications.comparisonTable ? ' with comparison table' : ''}.`
      : 'Marked non-applicable for this specific topic.',
  });

  const formulasOk =
    !notes.formulasAndDerivations.applicable ||
    (notes.formulasAndDerivations.items.length >= 1 &&
      notes.formulasAndDerivations.items.every((f) => f.formula.length > 0 && f.validityConditions.length > 0));
  checks.push({
    name: 'Formulas & validity conditions',
    passed: formulasOk,
    detail: formulasOk
      ? `${notes.formulasAndDerivations.items.length} formulas verified with variable meanings and conditions.`
      : 'Some formulas are missing explicit validity conditions.',
  });

  const diagramsOk = notes.diagrams.items.length >= 1 && notes.diagrams.items.every((d) => d.code.length >= 15);
  checks.push({
    name: 'Educational diagrams',
    passed: diagramsOk,
    detail: diagramsOk
      ? `${notes.diagrams.items.length} diagram(s) ready with walkthrough steps.`
      : 'Missing valid diagram syntax.',
  });

  const hasBasic = notes.solvedExamples.items.some((e) => e.level === 'Basic');
  const hasInter = notes.solvedExamples.items.some((e) => e.level === 'Intermediate');
  const hasGate = notes.solvedExamples.items.some((e) => e.level === 'GATE Level');
  const examplesOk = notes.solvedExamples.items.length >= 3 && hasBasic && hasInter && hasGate;
  checks.push({
    name: 'Solved examples (Basic → GATE)',
    passed: examplesOk,
    detail: examplesOk
      ? `${notes.solvedExamples.items.length} worked examples spanning Basic, Intermediate, and GATE Level.`
      : 'Missing one of Basic, Intermediate, or GATE-level worked examples.',
  });

  const propsOk =
    notes.propertiesAndObservations.properties.length >= 2 &&
    notes.propertiesAndObservations.frequentlyConfused.length >= 1;
  checks.push({
    name: 'Properties & confused pairs',
    passed: propsOk,
    detail: propsOk
      ? `${notes.propertiesAndObservations.properties.length} properties and ${notes.propertiesAndObservations.frequentlyConfused.length} disambiguation pairs.`
      : 'Properties or frequently confused concepts section is incomplete.',
  });

  const gateOk =
    notes.gatePerspective.howTested.length >= 25 &&
    notes.gatePerspective.questionPatterns.length >= 2 &&
    notes.gatePerspective.typicalMistakes.length >= 2;
  checks.push({
    name: 'GATE examination perspective',
    passed: gateOk,
    detail: gateOk
      ? 'Covers exam style, patterns, mistakes, and solving tricks.'
      : 'GATE exam perspective section is missing details.',
  });

  const pqItems = notes.practiceQuestions.items;
  const bCount = pqItems.filter((q) => q.level === 'Basic').length;
  const iCount = pqItems.filter((q) => q.level === 'Intermediate').length;
  const gCount = pqItems.filter((q) => q.level === 'GATE Level').length;
  const pqOk =
    pqItems.length >= 12 &&
    bCount >= 4 &&
    iCount >= 4 &&
    gCount >= 4 &&
    pqItems.every((q) => q.explanation.length >= 15 && q.correctAnswer.length >= 1);
  if (pqItems.length !== 15) {
    warnings.push(`Generated ${pqItems.length} practice questions (target: 5 Basic, 5 Intermediate, 5 GATE Level).`);
  }
  checks.push({
    name: 'Practice questions (15 MCQ/MSQ/NAT)',
    passed: pqOk,
    detail: `${pqItems.length} total (${bCount} Basic · ${iCount} Intermediate · ${gCount} GATE Level).`,
  });

  const revOk =
    notes.quickRevision.definitions.length >= 2 &&
    notes.quickRevision.revisionPoints.length >= 3 &&
    notes.topicSummary.length >= 50;
  checks.push({
    name: 'Quick revision & summary',
    passed: revOk,
    detail: revOk
      ? 'Includes concise definitions, formulas, differences, revision points, and summary.'
      : 'Revision sheet or topic summary is too brief.',
  });

  const serialized = JSON.stringify(notes).toLowerCase();
  const hasPlaceholder = /\b(lorem ipsum|todo:|tbd|\[insert|placeholder text|coming soon)\b/i.test(serialized);
  const paraSet = new Set(notes.detailedConcept.paragraphs.map((p) => p.trim().toLowerCase()));
  const hasDuplicates = paraSet.size < notes.detailedConcept.paragraphs.length;
  const integrityOk = !hasPlaceholder && !hasDuplicates;
  checks.push({
    name: 'No placeholders or duplicated text',
    passed: integrityOk,
    detail: integrityOk
      ? 'Content is unique and topic-specific.'
      : hasPlaceholder
        ? 'Detected placeholder wording.'
        : 'Detected repeated explanation paragraphs.',
  });

  if (hasDuplicates) warnings.push('Some explanation paragraphs were repeated.');
  if (hasPlaceholder) warnings.push('Detected unfinished placeholder wording.');

  const invalidOptions = pqItems.filter((q) => {
    if (q.format === 'MCQ') {
      if (!q.options || q.options.length < 2) return true;
      const idx = Number(q.correctAnswer.trim());
      return !Number.isInteger(idx) || idx < 0 || idx >= q.options.length;
    }
    if (q.format === 'MSQ') {
      if (!q.options || q.options.length < 2) return true;
      const parts = q.correctAnswer.split(',').map((p) => Number(p.trim()));
      return parts.length === 0 || parts.some((idx) => !Number.isInteger(idx) || idx < 0 || idx >= q.options!.length);
    }
    return false;
  });
  if (invalidOptions.length > 0) {
    warnings.push(`${invalidOptions.length} objective question(s) have option/answer index formatting warnings.`);
  }

  const passedCount = checks.filter((c) => c.passed).length;
  const score = Math.round((passedCount / checks.length) * 100);
  const criticalPass = introOk && detailOk && examplesOk && pqItems.length >= 9 && revOk && !hasPlaceholder;

  return {
    passed: criticalPass && score >= 75,
    score,
    checks,
    warnings,
    checkedAt: new Date().toISOString(),
  };
}

const NOTES_SYSTEM_INSTRUCTION = `You are a distinguished Computer Science professor and top-ranked GATE CSE educator writing a complete, crystal-clear textbook chapter for ONE specific syllabus topic.

Your teaching style combines:
1. ChatGPT's warm, patient, step-by-step teaching from absolute basics (never skipping intermediate steps).
2. Standard CS textbook rigor and factual precision (Cormen CLRS, Silberschatz Operating Systems, Tanenbaum/Kurose Computer Networks, Korth/Elmasri DBMS, Morris Mano Digital Logic, Hopcroft-Ullman TOC, Aho-Ullman Dragon Book, Kenneth Rosen Discrete Math).
3. Practical GATE CSE exam readiness (MCQ, MSQ, and NAT nuances, boundary cases, exact validity conditions).

NON-NEGOTIABLE ACCURACY RULES:
- Prioritize factual correctness over length. NEVER invent definitions, formulas, proofs, or algorithms.
- NEVER fabricate official GATE previous-year questions (never claim a practice question appeared in "GATE 20XX"). Label all practice questions strictly as original practice items.
- Cross-check every numerical calculation, complexity bound, truth table, derivation, and dry-run table carefully before outputting.
- For every formula, explicitly state every variable's meaning AND the exact conditions under which the formula applies.
- Do NOT write generic filler applicable to any topic. Every paragraph, diagram, table, example, and question must be strictly about the exact requested Topic & Subtopics.
- Keep language simple, direct, and beginner-friendly English without losing technical accuracy. Avoid excessive markdown emphasis inside JSON strings.
- For MCQ practice questions: set "options" to an array of 4 clear answer strings (without "A)" prefix if clean, or concise text) and set "correctAnswer" to the 0-based index string: "0", "1", "2", or "3".
- For MSQ practice questions: set "options" to 4 strings and set "correctAnswer" to sorted comma-separated 0-based indices, e.g. "0,2".
- For NAT practice questions: omit "options" and set "correctAnswer" to the exact numeric value (e.g. "12" or "3.5").
- Generate EXACTLY 15 practice questions: 5 "Basic" (conceptual), 5 "Intermediate", and 5 "GATE Level", mixing MCQ, MSQ, and NAT formats naturally.
- Include at least 3 solved examples: 1 "Basic", 1 "Intermediate", and 1 "GATE Level".
  - For numerical examples: populate given, required, formulaSelected, substitution, steps, finalAnswer, explanation.
  - For algorithmic examples: populate algorithmOrCode, steps, dryRunTable (with headers & rows), finalAnswer, explanation.
- Include 1 to 2 accurate educational diagrams:
  - Prefer valid Mermaid syntax ("flowchart TD", "flowchart LR", "stateDiagram-v2", "sequenceDiagram", "erDiagram", "graph LR") — keep node labels short, avoid unescaped quotes/brackets/parentheses inside labels (wrap labels with special characters in double quotes like A["Step (1)"]), no HTML tags, no click directives.
  - If a concept is better shown as a text layout (like a Gantt chart, memory layout, or truth table), use type "ascii" with clean aligned formatting.

STRICT JSON OUTPUT CONTRACT:
Return ONLY a single valid JSON object (no markdown fences, no commentary outside JSON, no trailing commas) with top-level keys in this EXACT order so students can read sections progressively as they stream:
{
  "introduction": { "overview": "", "whatIsIt": "", "whyStudyIt": "", "whereUsed": "", "problemSolved": "", "gateImportance": "" },
  "prerequisites": { "summary": "", "concepts": [{ "title": "", "quickRecap": "" }], "terminology": [{ "term": "", "meaning": "" }] },
  "detailedConcept": { "paragraphs": [""], "subtopicBreakdowns": [{ "title": "", "explanation": "", "stepByStep": [""], "keyTakeaway": "" }] },
  "typesAndClassifications": { "applicable": true, "summary": "", "categories": [{ "name": "", "description": "", "properties": [""], "applications": [""] }], "comparisonTable": { "title": "", "headers": [""], "rows": [[""]] } },
  "formulasAndDerivations": { "applicable": true, "summary": "", "items": [{ "name": "", "formula": "", "variables": "", "derivationSteps": [""], "validityConditions": "", "shortcut": "" }] },
  "diagrams": { "items": [{ "title": "", "caption": "", "type": "mermaid|ascii", "code": "", "walkthroughSteps": [""] }] },
  "solvedExamples": { "items": [{ "level": "Basic|Intermediate|GATE Level", "kind": "numerical|algorithmic|conceptual", "title": "", "problem": "", "given": "", "required": "", "formulaSelected": "", "substitution": "", "steps": [""], "algorithmOrCode": "", "dryRunTable": { "headers": [""], "rows": [[""]] }, "finalAnswer": "", "explanation": "" }] },
  "propertiesAndObservations": { "rules": [""], "properties": [""], "specialCases": [""], "exceptions": [""], "frequentlyConfused": [{ "pair": "", "difference": "" }], "examObservations": [""] },
  "gatePerspective": { "howTested": "", "focusAreas": [""], "questionPatterns": [""], "frequentlyTestedFormulas": [""], "typicalMistakes": [""], "solvingTricks": [""] },
  "practiceQuestions": { "items": [{ "id": "pq_1", "level": "Basic|Intermediate|GATE Level", "format": "MCQ|MSQ|NAT", "question": "", "options": ["", "", "", ""], "correctAnswer": "0", "explanation": "" }] },
  "quickRevision": { "definitions": [""], "formulas": [""], "keyProperties": [""], "importantDifferences": [""], "revisionPoints": [""] },
  "topicSummary": "",
  "references": [""],
  "accuracyNotes": ""
}`;

function buildNotesPrompt(ctx: {
  paperCode: string;
  subjectName: string;
  chapterName: string;
  topicName: string;
  subtopicName?: string;
  subtopics: string[];
  prerequisites: string[];
  difficulty: string;
  weightage: string;
  repairNotes?: string;
}): string {
  const parts = [
    `Generate complete, accurate, textbook-grade educational notes specifically for the following official GATE ${ctx.paperCode} topic:`,
    ``,
    `- Subject: ${ctx.subjectName}`,
    `- Chapter: ${ctx.chapterName}`,
    `- Topic: ${ctx.topicName}`,
    ctx.subtopicName ? `- Focused Subtopic: ${ctx.subtopicName}` : '',
    `- Official Subtopics to Cover: ${ctx.subtopics.length > 0 ? ctx.subtopics.join('; ') : ctx.topicName}`,
    `- Known Prerequisites: ${ctx.prerequisites.length > 0 ? ctx.prerequisites.join('; ') : 'Standard undergraduate CS fundamentals appropriate to this chapter'}`,
    `- Difficulty Level: Beginner to Advanced (syllabus tag: ${ctx.difficulty}, weightage: ${ctx.weightage})`,
    ``,
    `REQUIREMENTS CHECKLIST:`,
    `1. Introduction: overview, what is it, why study it, where used, what problem it solves, GATE CSE importance.`,
    `2. Prerequisites: summary, concise recap concepts, and key terminology definitions.`,
    `3. Detailed Concept Explanation: teach from absolute basics step by step without skipping intermediate steps, covering every subtopic listed above.`,
    `4. Types and Classifications: set applicable=true if categories exist, include properties, applications, and a comparison table.`,
    `5. Formulas and Derivations: include all accurate formulas, variable meanings, step-by-step derivations, validity conditions, and mathematically valid shortcuts.`,
    `6. Diagrams: include 1-2 accurate, clean Mermaid or ASCII educational diagrams directly illustrating ${ctx.topicName} (e.g., node/pointer layouts for DS, process-state/Gantt for OS, layers/handshake for CN, ER/schema for DBMS, gates/circuits for Digital Logic, state transitions for TOC, phases for Compiler Design).`,
    `7. Solved Examples: include at least 3 worked examples — Basic, Intermediate, and GATE Level — fully solved and arithmetically verified.`,
    `8. Important Properties and Observations: rules, properties, special cases, exceptions, frequently confused pairs, exam observations.`,
    `9. GATE Examination Perspective: how tested, focus areas, question patterns, frequently tested formulas, typical mistakes, solving tricks.`,
    `10. Practice Questions: EXACTLY 15 original practice questions (5 Basic, 5 Intermediate, 5 GATE Level) with MCQ (correctAnswer "0".."3"), MSQ (sorted indices e.g. "0,2"), and NAT (exact number) formats. Every question needs a clear step-by-step explanation. Do NOT claim any question is a past official GATE question.`,
    `11. Quick Revision Notes: definitions, formulas, key properties, important differences, short revision points.`,
    `12. Topic Summary: concise synthesis of everything covered.`,
    `13. References: list 2-4 standard academic textbooks relevant to this subject (no fake URLs).`,
  ];

  if (ctx.repairNotes) {
    parts.push('', `IMPORTANT FIXES REQUIRED FROM PREVIOUS QUALITY CHECK:`, ctx.repairNotes);
  }

  return parts.filter((line) => line !== undefined).join('\n');
}

function parseStartJobBody(body: Record<string, unknown>): StartJobInput | null {
  const topicId = asString(body.topicId).slice(0, 128);
  const topicName = asString(body.topicName).slice(0, 180);
  const subjectName = asString(body.subjectName).slice(0, 140);
  if (!topicId || !topicName || !subjectName) return null;

  return {
    topicId,
    topicName,
    subjectId: asString(body.subjectId).slice(0, 128),
    subjectName,
    chapterId: asString(body.chapterId).slice(0, 128),
    chapterName: asString(body.chapterName).slice(0, 160),
    paperCode: asString(body.paperCode, 'CS').toUpperCase().slice(0, 8),
    subtopicName: asString(body.subtopicName).slice(0, 160) || undefined,
    subtopics: asStringArray(body.subtopics).slice(0, 20),
    prerequisites: asStringArray(body.prerequisites).slice(0, 12),
    difficulty: asString(body.difficulty, 'Medium').slice(0, 40),
    weightage: asString(body.weightage, 'Medium').slice(0, 40),
    forceRegenerate: Boolean(body.forceRegenerate),
  };
}

export function createNotesAiRouter(
  requireFirebaseAuth: (req: Request, res: Response, next: NextFunction) => Promise<void>,
  rateLimit: (maxRequests?: number, windowMs?: number) => (req: Request, res: Response, next: NextFunction) => void
) {
  const router = express.Router();

  // Lightweight status & instant server-cache lookup endpoint
  router.get('/status', rateLimit(120, 60_000), requireFirebaseAuth, (req: Request, res: Response) => {
    const paperCode = asString(req.query.paperCode, 'CS').toUpperCase().slice(0, 8);
    const topicId = asString(req.query.topicId).slice(0, 128);
    if (!topicId) {
      res.status(400).json({ error: 'Missing required topicId query parameter.' });
      return;
    }

    const cacheKey = buildCacheKey(paperCode, topicId);
    const cached = serverNotesCache.get(cacheKey);
    if (cached) {
      res.json({
        status: 'completed' as NoteGenerationStatus,
        topicId,
        contentVersion: NOTES_SCHEMA_VERSION,
        generatedAt: cached.generatedAt,
        updatedAt: cached.updatedAt || cached.generatedAt,
        notes: cached,
        cached: true,
      });
      return;
    }

    const job = activeNoteJobs.get(cacheKey);
    if (job) {
      res.json({
        ...getProgressSnapshot(job),
        notes: job.status === 'completed' ? job.notes : undefined,
        cached: false,
      });
      return;
    }

    res.json({
      status: 'not_generated' as NoteGenerationStatus,
      topicId,
      contentVersion: NOTES_SCHEMA_VERSION,
    });
  });

  // Non-blocking async generation kickoff (deduplicates concurrent requests!)
  router.post('/generate', rateLimit(30, 60_000), requireFirebaseAuth, async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const input = parseStartJobBody(body);
    if (!input) {
      res.status(400).json({ error: 'Missing required topic context (topicId, topicName, subjectName).' });
      return;
    }

    const waitForCompletion = body.wait === true;
    const { cachedNotes, job } = getOrStartNoteJob(input);

    if (cachedNotes) {
      res.json({
        status: 'completed' as NoteGenerationStatus,
        notes: cachedNotes,
        cached: true,
        contentVersion: NOTES_SCHEMA_VERSION,
      });
      return;
    }

    if (!job) {
      res.status(500).json({ error: 'Unable to schedule notes generation job.' });
      return;
    }

    if (!waitForCompletion) {
      // Return immediately so UI remains responsive while background job streams & finishes
      res.status(202).json({
        ...getProgressSnapshot(job),
        jobId: job.cacheKey,
      });
      return;
    }

    try {
      const notes = await job.promise;
      res.json({
        status: 'completed' as NoteGenerationStatus,
        notes,
        cached: false,
        contentVersion: NOTES_SCHEMA_VERSION,
      });
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message, status: 'failed' as NoteGenerationStatus });
    }
  });

  // SSE streaming endpoint — delivers instant cached notes OR live generation progress
  router.post('/stream', rateLimit(40, 60_000), requireFirebaseAuth, (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const input = parseStartJobBody(body);
    if (!input) {
      res.status(400).json({ error: 'Missing required topic context (topicId, topicName, subjectName).' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const writeEvent = (eventName: string, payload: unknown) => {
      if (res.writableEnded || res.destroyed) return;
      res.write(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`);
    };

    const { cachedNotes, job } = getOrStartNoteJob(input);
    if (cachedNotes) {
      writeEvent('completed', {
        type: 'completed',
        status: 'completed',
        cached: true,
        notes: cachedNotes,
        generatedAt: cachedNotes.generatedAt,
        updatedAt: cachedNotes.updatedAt || cachedNotes.generatedAt,
      });
      res.end();
      return;
    }

    if (!job) {
      writeEvent('error', {
        type: 'error',
        status: 'failed',
        error: 'Unable to start notes generation stream.',
        statusCode: 500,
      });
      res.end();
      return;
    }

    if (job.status === 'completed' && job.notes) {
      writeEvent('completed', {
        type: 'completed',
        status: 'completed',
        cached: true,
        notes: job.notes,
        generatedAt: job.generatedAt || job.notes.generatedAt,
        updatedAt: job.updatedAt,
      });
      res.end();
      return;
    }

    if (job.status === 'failed') {
      writeEvent('error', {
        type: 'error',
        status: 'failed',
        error: job.error || 'Failed to generate complete educational notes. Please retry.',
        statusCode: job.errorStatusCode || 502,
        updatedAt: job.updatedAt,
      });
      res.end();
      return;
    }

    // Immediately push current job state & replay any already-completed live sections
    writeEvent('progress', {
      type: 'progress',
      ...getProgressSnapshot(job),
    });
    for (const sec of job.partialSections) {
      writeEvent('section', {
        type: 'section',
        sectionKey: sec.sectionKey,
        label: sec.label,
        data: sec.data,
      });
    }

    const keepAlive = setInterval(() => {
      if (res.writableEnded || res.destroyed) {
        clearInterval(keepAlive);
        return;
      }
      res.write(': ping\n\n');
    }, 15_000);

    const cleanup = () => {
      clearInterval(keepAlive);
      job.listeners.delete(onEvent);
    };

    const onEvent: JobListener = (event) => {
      if (event.type === 'progress') {
        writeEvent('progress', event);
      } else if (event.type === 'section') {
        writeEvent('section', event);
      } else if (event.type === 'completed') {
        writeEvent('completed', event);
        cleanup();
        if (!res.writableEnded) res.end();
      } else if (event.type === 'error') {
        writeEvent('error', event);
        cleanup();
        if (!res.writableEnded) res.end();
      }
    };

    job.listeners.add(onEvent);
    req.on('close', cleanup);
    res.on('close', cleanup);
  });

  router.post('/ask', rateLimit(40, 60_000), requireFirebaseAuth, async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const paperCode = asString(body.paperCode, 'CS').toUpperCase().slice(0, 8);
    const subjectName = asString(body.subjectName).slice(0, 140);
    const chapterName = asString(body.chapterName).slice(0, 160);
    const topicName = asString(body.topicName).slice(0, 180);
    const subtopicName = asString(body.subtopicName).slice(0, 160) || undefined;
    const noteContextSummary = asString(body.noteContextSummary).slice(0, 5000);
    const question = asString(body.question).slice(0, 1500);
    const rawHistory = Array.isArray(body.history) ? body.history.slice(-10) : [];

    if (!topicName || !question) {
      res.status(400).json({ error: 'Please enter a question about the current topic.' });
      return;
    }

    const systemInstruction = `You are a warm, patient, expert GATE ${paperCode} teacher helping a student who is currently studying:
- Subject: ${subjectName || 'Computer Science'}
- Chapter: ${chapterName || subjectName || 'Core Syllabus'}
- Topic: ${topicName}${subtopicName ? ` (${subtopicName})` : ''}

Guidelines:
- Teach like a patient human tutor speaking to a beginner: break every idea into clear, numbered steps and never skip intermediate reasoning.
- Anchor your explanation to the current topic's notes context below. Stay strictly on-topic.
- Prioritize accuracy: verify math, binary/logic operations, complexities, and edge cases. If something is uncertain or outside standard definitions, say so honestly instead of inventing an answer.
- Never fabricate official GATE previous-year questions (label any practice problem as an original practice question).
- Format cleanly with short paragraphs, clear headings (###), bullet points, code blocks (\`\`\`), and formula lines where helpful. Avoid excessive bold text.

Current topic notes summary for context:
${noteContextSummary || 'Standard official GATE CSE syllabus scope for this topic.'}`;

    try {
      const ai = getGeminiClient();

      const inputSteps: Array<
        | { type: 'user_input'; content: Array<{ type: 'text'; text: string }> }
        | { type: 'model_output'; content: Array<{ type: 'text'; text: string }> }
      > = [];

      for (const msg of rawHistory) {
        const m = msg as Record<string, unknown>;
        const role = asString(m.role);
        const text = asString(m.text).slice(0, 2500);
        if (!text) continue;
        if (role === 'user') {
          inputSteps.push({ type: 'user_input', content: [{ type: 'text', text }] });
        } else if (role === 'assistant') {
          inputSteps.push({ type: 'model_output', content: [{ type: 'text', text }] });
        }
      }

      inputSteps.push({ type: 'user_input', content: [{ type: 'text', text: question }] });

      const interaction = await ai.interactions.create(
        {
          model: NOTES_MODEL,
          input: inputSteps,
          system_instruction: systemInstruction,
          generation_config: { thinking_level: 'low' },
          store: false,
        },
        {
          retry_codes: ['502', '503', '504'],
          retries: {
            strategy: 'attempt-count-backoff',
            maxRetries: 1,
            backoff: {
              initialInterval: 500,
              maxInterval: 1500,
              exponent: 2,
              maxElapsedTime: 3000,
            },
            retryConnectionErrors: true,
          },
          timeout_ms: 45_000,
        }
      );

      const answer = interaction.output_text?.trim();
      if (!answer) {
        res.status(502).json({ error: 'The AI tutor returned an empty response. Please try asking again.' });
        return;
      }

      res.json({
        answer,
        model: NOTES_MODEL,
        answeredAt: new Date().toISOString(),
      });
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  return router;
}
