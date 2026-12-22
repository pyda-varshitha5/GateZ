import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { Readable } from 'stream';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { createNotesAiRouter } from './notesAi';
import { buildTopicLectureSpec } from './src/data/topicResourceLibrary';
import {
  isValidYouTubeId,
  rankAndPickVerifiedLectures,
  type LectureCandidate,
} from './lectureMatcher';

dotenv.config({ path: ['.env.local', '.env'] });

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Load Firebase web apiKey (public identifier) for server-side ID token verification via Identity Toolkit
let firebaseWebApiKey = '';
try {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const parsedCfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as { apiKey?: string };
    firebaseWebApiKey = typeof parsedCfg.apiKey === 'string' ? parsedCfg.apiKey.trim() : '';
  }
} catch {
  firebaseWebApiKey = '';
}

const GATE_CODES = new Set([
  'CS', 'EC', 'EE', 'ME', 'CE', 'IN', 'CH', 'AE',
  'BT', 'MA', 'PH', 'CY', 'ST', 'XE', 'XH', 'ES',
]);

const PAPER_NAMES: Record<string, string> = {
  CS: 'Computer Science and Information Technology',
  EC: 'Electronics and Communication Engineering',
  EE: 'Electrical Engineering',
  ME: 'Mechanical Engineering',
  CE: 'Civil Engineering',
  IN: 'Instrumentation Engineering',
  CH: 'Chemical Engineering',
  AE: 'Aerospace Engineering',
  BT: 'Biotechnology',
  MA: 'Mathematics',
  PH: 'Physics',
  CY: 'Chemistry',
  ST: 'Statistics',
  XE: 'Engineering Sciences',
  XH: 'Humanities and Social Sciences',
  ES: 'Environmental Science and Engineering',
};

const OFFICIAL_DOMAIN_SUFFIXES = [
  '.iitm.ac.in',
  '.iitg.ac.in',
  '.iisc.ac.in',
  '.iitk.ac.in',
  '.iitkgp.ac.in',
  '.iitd.ac.in',
  '.iitb.ac.in',
  '.iitr.ac.in',
  '.iitbhilai.ac.in',
  '.gov.in',
  '.nic.in',
];

const EXTRA_TRUSTED_HOSTS = new Set([
  'firebasestorage.googleapis.com',
  'gate.iitk.ac.in',
  'gate.iitkgp.ac.in',
  'gate.iitb.ac.in',
  'gate.iitm.ac.in',
  'gate.iisc.ac.in',
  'gate2024.iisc.ac.in',
  'gate2025.iitr.ac.in',
  'gate2026.iitg.ac.in',
  'gate2027.iitm.ac.in',
]);

const OFFICIAL_ARCHIVE_SOURCES = [
  { pageUrl: 'https://gate2027.iitm.ac.in/download', baseUrl: 'https://gate2027.iitm.ac.in/', domain: 'gate2027.iitm.ac.in' },
  { pageUrl: 'https://gate2026.iitg.ac.in/download.html', baseUrl: 'https://gate2026.iitg.ac.in/', domain: 'gate2026.iitg.ac.in' },
  { pageUrl: 'https://gate2024.iisc.ac.in/download/', baseUrl: 'https://gate2024.iisc.ac.in/', domain: 'gate2024.iisc.ac.in' },
];

interface GoogleCseConfigStatus {
  configured: boolean;
  missingEnvVars: string[];
  message: string;
}

function getGoogleCseConfigStatus(): GoogleCseConfigStatus {
  const apiKey = process.env.GOOGLE_CSE_API_KEY?.trim();
  const cx = process.env.GOOGLE_CSE_CX?.trim();
  const missingEnvVars: string[] = [];
  if (!apiKey) missingEnvVars.push('GOOGLE_CSE_API_KEY');
  if (!cx) missingEnvVars.push('GOOGLE_CSE_CX');

  if (missingEnvVars.length > 0) {
    return {
      configured: false,
      missingEnvVars,
      message: `Google Custom Search is not configured. Missing server environment variable${missingEnvVars.length > 1 ? 's' : ''}: ${missingEnvVars.join(', ')}. Official IIT/IISc archive discovery remains active.`,
    };
  }

  return {
    configured: true,
    missingEnvVars: [],
    message: 'Google Custom Search is configured and ready.',
  };
}

function isPrivateOrBlockedHostname(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (h === 'localhost' || h === '0.0.0.0' || h.endsWith('.local') || h.endsWith('.internal')) {
    return true;
  }
  if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h)) {
    return true;
  }
  const m172 = h.match(/^172\.(\d+)\./);
  if (m172) {
    const second = Number(m172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  if (h === '::1' || h.startsWith('fc') || h.startsWith('fd') || h.startsWith('fe80')) {
    return true;
  }
  return false;
}

function isOfficialDomain(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (isPrivateOrBlockedHostname(h)) return false;
  if (EXTRA_TRUSTED_HOSTS.has(h)) return true;
  return OFFICIAL_DOMAIN_SUFFIXES.some((suffix) => h.endsWith(suffix));
}

function parseSafeHttpsUrl(raw: string): URL | null {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:') return null;
    if (u.username || u.password) return null;
    if (u.port && u.port !== '443') return null;
    if (isPrivateOrBlockedHostname(u.hostname)) return null;
    return u;
  } catch {
    return null;
  }
}

// Simple in-memory rate limiter for protected backend discovery/search routes
const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();

function rateLimit(maxRequests = 30, windowMs = 60_000) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip || 'unknown'}:${req.path}`;
    const now = Date.now();
    const bucket = rateLimitBuckets.get(key);
    if (!bucket || now >= bucket.resetAt) {
      rateLimitBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (bucket.count >= maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please wait a minute and try again.' });
      return;
    }
    bucket.count += 1;
    next();
  };
}

// Verify Firebase ID token via Identity Toolkit lookup (no private secrets stored in code)
async function requireFirebaseAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in to use this endpoint.' });
    return;
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length < 20) {
    res.status(401).json({ error: 'Invalid authentication token.' });
    return;
  }
  if (!firebaseWebApiKey) {
    res.status(503).json({ error: 'Authentication verification is unavailable on the server.' });
    return;
  }
  try {
    const lookupUrl = `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseWebApiKey)}`;
    const verifyRes = await fetch(lookupUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
      signal: AbortSignal.timeout(6000),
    });
    if (!verifyRes.ok) {
      res.status(401).json({ error: 'Invalid or expired authentication session.' });
      return;
    }
    const payload = (await verifyRes.json()) as { users?: { localId?: string }[] };
    if (!payload.users || payload.users.length === 0 || !payload.users[0]?.localId) {
      res.status(401).json({ error: 'User session could not be verified.' });
      return;
    }
    next();
  } catch {
    res.status(503).json({ error: 'Could not verify authentication session.' });
  }
}

interface DiscoveredPdf {
  paperId: string;
  authorId: string;
  branch: string;
  paperCode: string;
  paperSet: string;
  examinationYear: number;
  documentType: 'question_paper' | 'answer_key';
  documentTitle: string;
  pdfUrl: string;
  sourceUrl: string;
  sourceDomain: string;
  isVerifiedOfficial: boolean;
  verificationStatus: 'verified_official' | 'pending_review';
  lastCheckedAt: string;
  httpStatus?: number;
  fileSizeBytes?: number;
}

function parseOfficialPdfEntry(
  rawHref: string,
  sourcePageUrl: string,
  baseUrl: string,
  sourceDomain: string
): DiscoveredPdf | null {
  let abs: string;
  try {
    abs = new URL(rawHref.replace(/ /g, '%20'), baseUrl).toString();
  } catch {
    return null;
  }
  const parsed = parseSafeHttpsUrl(abs);
  if (!parsed || !abs.toLowerCase().endsWith('.pdf')) return null;
  if (/brochure|poster|report|advert|sample|syllabus|history|schedule|notice|corrigend/i.test(abs)) {
    return null;
  }

  const yearMatch = abs.match(/\/(20\d{2})(?:_Key)?\/|_(20\d{2})\.pdf|(?:Answer_keys)(20\d{2})/i);
  if (!yearMatch) return null;
  const year = Number(yearMatch[1] || yearMatch[2] || yearMatch[3]);
  if (!year || year < 1990 || year > 2100) return null;

  const fileName = decodeURIComponent(abs.split('/').pop() || '').replace(/\.pdf$/i, '');
  const isKey = /key|ans|answer/i.test(abs);

  const m = fileName.match(/^([A-Z]{2})([123])?(?:Final|Answer|Key|20\d{2}|24S\d|_|-|$)/i);
  if (!m) return null;
  const code = m[1].toUpperCase();
  if (!GATE_CODES.has(code)) return null;
  if (/^XH[_-]?C/i.test(fileName) || /^XL[_-]?/i.test(fileName)) return null;

  const setNum = m[2] || '';
  const paperSet = setNum ? `${code}-${setNum}` : code;
  const paperId = `official_${year}_${paperSet.replace(/[^A-Z0-9]/gi, '_')}_${isKey ? 'key' : 'qp'}`;

  return {
    paperId,
    authorId: 'official_discovery',
    branch: PAPER_NAMES[code] || code,
    paperCode: code,
    paperSet,
    examinationYear: year,
    documentType: isKey ? 'answer_key' : 'question_paper',
    documentTitle: `GATE ${year} ${paperSet} ${isKey ? 'Official Answer Key' : 'Question Paper'}`,
    pdfUrl: abs,
    sourceUrl: sourcePageUrl,
    sourceDomain,
    isVerifiedOfficial: true,
    verificationStatus: 'verified_official',
    lastCheckedAt: new Date().toISOString(),
  };
}

async function fetchSafeWithRedirects(
  startUrl: URL,
  options: { method: 'HEAD' | 'GET'; headers?: Record<string, string>; allowlistOnly?: boolean; timeoutMs?: number },
  maxHops = 3
): Promise<globalThis.Response> {
  let current = startUrl;
  const timeoutMs = options.timeoutMs ?? 8000;

  for (let hop = 0; hop <= maxHops; hop++) {
    const resp = await fetch(current.toString(), {
      method: options.method,
      headers: options.headers,
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (resp.status >= 300 && resp.status < 400) {
      const loc = resp.headers.get('location');
      if (!loc) throw new Error('Redirect without location.');
      const nextParsed = parseSafeHttpsUrl(new URL(loc, current).toString());
      if (!nextParsed) {
        throw new Error('Blocked unsafe redirect target.');
      }
      if (options.allowlistOnly && !isOfficialDomain(nextParsed.hostname)) {
        throw new Error('Redirect target is not an allowlisted official domain.');
      }
      current = nextParsed;
      continue;
    }
    return resp;
  }
  throw new Error('Too many redirects.');
}

async function verifyPdfUrl(rawUrl: string): Promise<{
  url: string;
  ok: boolean;
  isPdf: boolean;
  status: number;
  contentLength: number;
}> {
  const parsed = parseSafeHttpsUrl(rawUrl);
  if (!parsed) {
    return { url: rawUrl, ok: false, isPdf: false, status: 400, contentLength: 0 };
  }
  try {
    // Check HEAD first (with manual SSRF-safe redirects)
    let res = await fetchSafeWithRedirects(parsed, { method: 'HEAD', timeoutMs: 7000 });
    const ctHead = (res.headers.get('content-type') || '').toLowerCase();
    const lenHead = Number(res.headers.get('content-length') || 0);

    if (res.ok && ctHead.includes('pdf')) {
      return { url: rawUrl, ok: true, isPdf: true, status: res.status, contentLength: lenHead };
    }

    // Fall back to ranged GET and verify actual %PDF- magic bytes
    res = await fetchSafeWithRedirects(parsed, {
      method: 'GET',
      headers: { Range: 'bytes=0-15' },
      timeoutMs: 7000,
    });
    const ctGet = (res.headers.get('content-type') || '').toLowerCase();
    const buf = Buffer.from(await res.arrayBuffer());
    const hasPdfMagic = buf.subarray(0, 5).toString('ascii') === '%PDF-';
    return {
      url: rawUrl,
      ok: res.ok && (hasPdfMagic || ctGet.includes('pdf')),
      isPdf: hasPdfMagic || ctGet.includes('pdf'),
      status: res.status,
      contentLength: Number(res.headers.get('content-length') || lenHead || 0),
    };
  } catch {
    return { url: rawUrl, ok: false, isPdf: false, status: 0, contentLength: 0 };
  }
}

interface GoogleSearchResult {
  status: GoogleCseConfigStatus;
  documents: DiscoveredPdf[];
  rejectedCount: number;
  errorMessage?: string;
}

async function runGoogleCseDiscovery(params: {
  paperCode?: string;
  year?: number;
  docType?: 'all' | 'question_paper' | 'answer_key';
}): Promise<GoogleSearchResult> {
  const status = getGoogleCseConfigStatus();
  if (!status.configured) {
    return { status, documents: [], rejectedCount: 0 };
  }

  const apiKey = process.env.GOOGLE_CSE_API_KEY!.trim();
  const cx = process.env.GOOGLE_CSE_CX!.trim();
  const targetCode = params.paperCode && GATE_CODES.has(params.paperCode.toUpperCase())
    ? params.paperCode.toUpperCase()
    : 'CS';
  const branchName = PAPER_NAMES[targetCode] || targetCode;
  const targetYear = params.year && params.year >= 1990 && params.year <= 2100
    ? Math.round(params.year)
    : new Date().getFullYear() - 1;
  const docType = params.docType || 'all';

  // Prioritize official IIT/IISc/gov domains first, then broader reputable PDF search
  const queries: { q: string; inferredType: 'question_paper' | 'answer_key' }[] = [];
  if (docType === 'all' || docType === 'question_paper') {
    queries.push({
      q: `GATE ${targetYear} ${targetCode} "${branchName}" question paper filetype:pdf (site:ac.in OR site:gov.in)`,
      inferredType: 'question_paper',
    });
    queries.push({
      q: `GATE ${targetYear} ${targetCode} official question paper filetype:pdf`,
      inferredType: 'question_paper',
    });
  }
  if (docType === 'all' || docType === 'answer_key') {
    queries.push({
      q: `GATE ${targetYear} ${targetCode} official answer key filetype:pdf (site:ac.in OR site:gov.in)`,
      inferredType: 'answer_key',
    });
  }

  const candidates = new Map<string, DiscoveredPdf>();
  let errorMessage: string | undefined;

  for (const queryDef of queries) {
    try {
      const apiUrl = new URL('https://www.googleapis.com/customsearch/v1');
      apiUrl.searchParams.set('key', apiKey);
      apiUrl.searchParams.set('cx', cx);
      apiUrl.searchParams.set('q', queryDef.q);
      apiUrl.searchParams.set('num', '6');
      apiUrl.searchParams.set('fileType', 'pdf');

      const res = await fetch(apiUrl.toString(), { signal: AbortSignal.timeout(8000) });
      if (!res.ok) {
        if (res.status === 429) {
          errorMessage = 'Google Custom Search daily quota or rate limit exceeded. Try again later or check quota in Google Cloud Console.';
        } else if (res.status === 400 || res.status === 403) {
          errorMessage = 'Google Custom Search rejected the request. Verify GOOGLE_CSE_API_KEY, GOOGLE_CSE_CX, and API quota in Google Cloud Console.';
        }
        continue;
      }
      const json = (await res.json()) as {
        items?: { link?: string; title?: string; displayLink?: string }[];
      };

      for (const item of json.items || []) {
        const link = item.link || '';
        const parsed = parseSafeHttpsUrl(link);
        if (!parsed || !link.toLowerCase().includes('.pdf')) continue;
        if (/brochure|poster|syllabus|schedule|corrigend|admit|score/i.test(`${item.title || ''} ${link}`)) {
          continue;
        }
        const canonicalUrl = parsed.toString();
        if (candidates.has(canonicalUrl)) continue;

        const official = isOfficialDomain(parsed.hostname);
        const titleStr = item.title || '';
        const isKey = /answer\s*key|final\s*key|_key|keys\.pdf|official\s*key/i.test(`${titleStr} ${link}`) ||
          queryDef.inferredType === 'answer_key';
        const setMatch = `${titleStr} ${parsed.pathname}`.match(new RegExp(`\\b${targetCode}[-_ ]?([123])\\b`, 'i'));
        const paperSet = setMatch ? `${targetCode}-${setMatch[1]}` : targetCode;
        const paperId = `cse_${targetYear}_${paperSet.replace(/[^A-Z0-9]/gi, '_')}_${isKey ? 'key' : 'qp'}_${Buffer.from(canonicalUrl).toString('base64url').slice(0, 10)}`;

        candidates.set(canonicalUrl, {
          paperId,
          authorId: 'google_cse_discovery',
          branch: branchName,
          paperCode: targetCode,
          paperSet,
          examinationYear: targetYear,
          documentType: isKey ? 'answer_key' : 'question_paper',
          documentTitle: (titleStr || `GATE ${targetYear} ${paperSet} ${isKey ? 'Official Answer Key' : 'Question Paper'}`).slice(0, 220),
          pdfUrl: canonicalUrl,
          sourceUrl: `https://${parsed.hostname}`,
          sourceDomain: parsed.hostname,
          isVerifiedOfficial: official,
          verificationStatus: official ? 'verified_official' : 'pending_review',
          lastCheckedAt: new Date().toISOString(),
        });
      }
    } catch {
      errorMessage = 'Could not reach Google Custom Search right now. Please try again.';
    }
  }

  // Validate EVERY discovered PDF link before returning it to the library
  const verifiedDocs: DiscoveredPdf[] = [];
  let rejectedCount = 0;
  const candidateList = Array.from(candidates.values()).slice(0, 16);
  const checks = await Promise.all(candidateList.map((c) => verifyPdfUrl(c.pdfUrl)));

  for (let i = 0; i < candidateList.length; i++) {
    const doc = candidateList[i];
    const check = checks[i];
    if (check.ok && check.isPdf) {
      verifiedDocs.push({
        ...doc,
        httpStatus: check.status,
        fileSizeBytes: check.contentLength || undefined,
        lastCheckedAt: new Date().toISOString(),
      });
    } else {
      rejectedCount++;
    }
  }

  // Sort official domains ahead of alternative domains
  verifiedDocs.sort((a, b) => {
    if (a.isVerifiedOfficial !== b.isVerifiedOfficial) {
      return a.isVerifiedOfficial ? -1 : 1;
    }
    return a.documentType.localeCompare(b.documentType);
  });

  return { status, documents: verifiedDocs, rejectedCount, errorMessage };
}

function createApiRouter() {
  const router = express.Router();

  router.get('/health', (_req: Request, res: Response) => {
    const cse = getGoogleCseConfigStatus();
    res.json({
      ok: true,
      officialArchives: OFFICIAL_ARCHIVE_SOURCES.map((s) => s.domain),
      googleCseConfigured: cse.configured,
      missingGoogleEnvVars: cse.missingEnvVars,
      googleCseMessage: cse.message,
    });
  });

  // Safe allowlisted PDF streaming proxy for official IIT/IISc PDFs (used by PDF.js canvas preview & downloads)
  router.get('/pdf', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    const asDownload = req.query.download === '1';
    const parsed = parseSafeHttpsUrl(rawUrl);

    if (!parsed || !isOfficialDomain(parsed.hostname)) {
      res.status(403).json({ error: 'PDF proxy only permits verified official HTTPS domains.' });
      return;
    }

    try {
      const upstream = await fetchSafeWithRedirects(parsed, {
        method: 'GET',
        allowlistOnly: true,
        timeoutMs: 18000,
      });

      if (!upstream.ok || !upstream.body) {
        res.status(upstream.status || 502).json({ error: 'Official PDF could not be retrieved.' });
        return;
      }

      const ct = (upstream.headers.get('content-type') || '').toLowerCase();
      if (!ct.includes('pdf') && !parsed.pathname.toLowerCase().endsWith('.pdf')) {
        res.status(415).json({ error: 'Target URL did not return a PDF document.' });
        return;
      }

      const rawName = decodeURIComponent(parsed.pathname.split('/').pop() || 'GATE_Paper.pdf')
        .replace(/[^a-zA-Z0-9._-]/g, '_');
      const safeFilename = rawName.toLowerCase().endsWith('.pdf') ? rawName : `${rawName}.pdf`;

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `${asDownload ? 'attachment' : 'inline'}; filename="${safeFilename}"`
      );
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=86400');

      const len = upstream.headers.get('content-length');
      if (len) res.setHeader('Content-Length', len);

      Readable.fromWeb(upstream.body as Parameters<typeof Readable.fromWeb>[0]).pipe(res);
    } catch {
      res.status(504).json({ error: 'Timed out while fetching official PDF.' });
    }
  });

  // Protected Google Custom Search endpoint (reads GOOGLE_CSE_API_KEY & GOOGLE_CSE_CX server-side only)
  router.post('/google-search', rateLimit(20, 60_000), requireFirebaseAuth, async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as {
      paperCode?: string;
      year?: number;
      docType?: 'all' | 'question_paper' | 'answer_key';
    };

    const paperCode = typeof body.paperCode === 'string' && GATE_CODES.has(body.paperCode.trim().toUpperCase())
      ? body.paperCode.trim().toUpperCase()
      : 'CS';
    const year = typeof body.year === 'number' && Number.isFinite(body.year)
      ? Math.max(1990, Math.min(2100, Math.round(body.year)))
      : new Date().getFullYear() - 1;
    const docType = body.docType === 'question_paper' || body.docType === 'answer_key'
      ? body.docType
      : 'all';

    const result = await runGoogleCseDiscovery({ paperCode, year, docType });
    res.json({
      configured: result.status.configured,
      missingEnvVars: result.status.missingEnvVars,
      message: result.errorMessage || result.status.message,
      searchedAt: new Date().toISOString(),
      totalFound: result.documents.length,
      rejectedCount: result.rejectedCount,
      documents: result.documents,
    });
  });

  // Protected live discovery across official GATE organizing portals + optional validated Google CSE
  router.post('/discover', rateLimit(20, 60_000), requireFirebaseAuth, async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as { paperCode?: string; year?: number; useGoogleSearch?: boolean };
    const filterCode = typeof body.paperCode === 'string' && body.paperCode.trim()
      ? body.paperCode.trim().toUpperCase().slice(0, 8)
      : undefined;
    const filterYear = typeof body.year === 'number' && Number.isFinite(body.year)
      ? Math.round(body.year)
      : undefined;

    const seen = new Map<string, DiscoveredPdf>();
    const sourceResults: { domain: string; ok: boolean; count: number }[] = [];

    for (const src of OFFICIAL_ARCHIVE_SOURCES) {
      let count = 0;
      try {
        const resp = await fetch(src.pageUrl, { signal: AbortSignal.timeout(10000) });
        if (!resp.ok) {
          sourceResults.push({ domain: src.domain, ok: false, count: 0 });
          continue;
        }
        const html = await resp.text();
        const hrefs = [...new Set([...html.matchAll(/href=['"]([^'"]*\.pdf[^'"]*)['"]/gi)].map((m) => m[1]))];
        for (const h of hrefs) {
          const entry = parseOfficialPdfEntry(h, src.pageUrl, src.baseUrl, src.domain);
          if (!entry) continue;
          if (filterCode && entry.paperCode !== filterCode) continue;
          if (filterYear && entry.examinationYear !== filterYear) continue;
          const dedupeKey = `${entry.examinationYear}_${entry.paperSet}_${entry.documentType}`;
          if (!seen.has(dedupeKey)) {
            seen.set(dedupeKey, entry);
            count++;
          }
        }
        sourceResults.push({ domain: src.domain, ok: true, count });
      } catch {
        sourceResults.push({ domain: src.domain, ok: false, count: 0 });
      }
    }

    const cseStatus = getGoogleCseConfigStatus();
    let googleCseCount = 0;
    let googleCseMessage = cseStatus.message;
    if (body.useGoogleSearch && cseStatus.configured) {
      const cseResult = await runGoogleCseDiscovery({
        paperCode: filterCode,
        year: filterYear,
        docType: 'all',
      });
      if (cseResult.errorMessage) {
        googleCseMessage = cseResult.errorMessage;
      }
      for (const entry of cseResult.documents) {
        const dedupeKey = `${entry.examinationYear}_${entry.paperSet}_${entry.documentType}`;
        if (!seen.has(dedupeKey)) {
          seen.set(dedupeKey, entry);
          googleCseCount++;
        }
      }
    }

    const documents = Array.from(seen.values()).sort(
      (a, b) =>
        b.examinationYear - a.examinationYear ||
        a.paperCode.localeCompare(b.paperCode) ||
        a.paperSet.localeCompare(b.paperSet) ||
        a.documentType.localeCompare(b.documentType)
    );

    res.json({
      discoveredAt: new Date().toISOString(),
      totalDiscovered: documents.length,
      sources: sourceResults,
      googleCseConfigured: cseStatus.configured,
      missingGoogleEnvVars: cseStatus.missingEnvVars,
      googleCseMessage,
      googleCseCount,
      documents,
    });
  });

  // Protected URL verifier checking HTTP status & PDF magic header with SSRF-safe redirects
  router.post('/verify', rateLimit(30, 60_000), requireFirebaseAuth, async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as { urls?: unknown };
    if (!Array.isArray(body.urls)) {
      res.status(400).json({ error: 'Expected urls array.' });
      return;
    }
    const cleanUrls = body.urls
      .filter((u): u is string => typeof u === 'string' && u.startsWith('https://'))
      .slice(0, 25);

    const results = await Promise.all(cleanUrls.map((u) => verifyPdfUrl(u)));
    res.json({
      checkedAt: new Date().toISOString(),
      results,
    });
  });

  return router;
}

interface CachedLecturePayload {
  expiresAt: number;
  source: 'youtube_api' | 'youtube_search' | 'unavailable';
  query: string;
  fallbackSearchUrl: string;
  recommended: LectureCandidate | null;
  alternatives: LectureCandidate[];
  verified: boolean;
  topicId: string;
  subjectId: string;
  message?: string;
}

const LECTURE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const lectureCache = new Map<string, CachedLecturePayload>();
// Cross-topic dedupe tracker: ensures a videoId is never reused across unrelated topics/subjects
const videoTopicAssignments = new Map<string, string>();

function parseIsoDurationToSecs(iso: string): number {
  const m = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i);
  if (!m) return 0;
  return (Number(m[1] || 0) * 3600) + (Number(m[2] || 0) * 60) + Number(m[3] || 0);
}

function parseClockDurationToSecs(text: string): number {
  const parts = text.trim().split(':').map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

function formatDurationSecs(secs: number): string {
  if (!Number.isFinite(secs) || secs <= 0) return 'Lecture';
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = Math.floor(secs % 60);
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function readRunsText(obj: unknown): string {
  if (!obj || typeof obj !== 'object') return '';
  const rec = obj as { runs?: { text?: string }[]; simpleText?: string };
  if (Array.isArray(rec.runs)) {
    return rec.runs.map((r) => r.text || '').join('').trim();
  }
  return typeof rec.simpleText === 'string' ? rec.simpleText.trim() : '';
}

function extractVideoRenderers(node: unknown, out: LectureCandidate[], maxItems = 20): void {
  if (!node || typeof node !== 'object' || out.length >= maxItems) return;
  if (Array.isArray(node)) {
    for (const el of node) {
      if (out.length >= maxItems) break;
      extractVideoRenderers(el, out, maxItems);
    }
    return;
  }
  const obj = node as Record<string, unknown>;
  if (obj.videoRenderer && typeof obj.videoRenderer === 'object') {
    const vr = obj.videoRenderer as Record<string, unknown>;
    const videoId = typeof vr.videoId === 'string' ? vr.videoId : '';
    const title = readRunsText(vr.title);
    const channelTitle =
      readRunsText(vr.ownerText) ||
      readRunsText(vr.longBylineText) ||
      readRunsText(vr.shortBylineText) ||
      'YouTube';
    const rawDuration = readRunsText(vr.lengthText);
    const secs = rawDuration ? parseClockDurationToSecs(rawDuration) : 0;

    // Extract description snippet so strict cross-subject & topic verification inspects BOTH title and description
    let description = readRunsText(vr.descriptionSnippet);
    if (!description && Array.isArray(vr.detailedMetadataSnippets)) {
      const parts = (vr.detailedMetadataSnippets as { snippetText?: unknown }[])
        .map((sn) => readRunsText(sn?.snippetText))
        .filter(Boolean);
      description = parts.join(' ');
    }

    if (isValidYouTubeId(videoId) && title) {
      out.push({
        videoId,
        title: title.slice(0, 180),
        channelTitle: channelTitle.slice(0, 100),
        description: description ? description.slice(0, 600) : undefined,
        duration: rawDuration || (secs > 0 ? formatDurationSecs(secs) : 'Lecture'),
        durationSeconds: secs || undefined,
        thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        embeddable: true,
      });
    }
    return;
  }
  for (const val of Object.values(obj)) {
    if (out.length >= maxItems) break;
    if (val && typeof val === 'object') {
      extractVideoRenderers(val, out, maxItems);
    }
  }
}

async function searchViaYouTubeDataApi(
  queryText: string,
  apiKey: string
): Promise<LectureCandidate[]> {
  const searchUrl = new URL('https://www.googleapis.com/youtube/v3/search');
  searchUrl.searchParams.set('part', 'snippet');
  searchUrl.searchParams.set('type', 'video');
  searchUrl.searchParams.set('videoEmbeddable', 'true');
  searchUrl.searchParams.set('safeSearch', 'strict');
  searchUrl.searchParams.set('relevanceLanguage', 'en');
  searchUrl.searchParams.set('maxResults', '15');
  searchUrl.searchParams.set('q', queryText);
  searchUrl.searchParams.set('key', apiKey);

  const searchRes = await fetch(searchUrl.toString(), { signal: AbortSignal.timeout(8000) });
  if (!searchRes.ok) {
    throw new Error(`YouTube Data API returned ${searchRes.status}`);
  }
  const searchJson = (await searchRes.json()) as {
    items?: {
      id?: { videoId?: string };
      snippet?: {
        title?: string;
        description?: string;
        channelTitle?: string;
        publishedAt?: string;
        thumbnails?: { high?: { url?: string }; medium?: { url?: string } };
      };
    }[];
  };

  const ids = (searchJson.items || [])
    .map((it) => it.id?.videoId || '')
    .filter((id) => isValidYouTubeId(id));
  if (ids.length === 0) return [];

  // Enrich with exact duration, embeddable status, AND full snippet description
  const detailsMap = new Map<
    string,
    { duration: string; secs: number; embeddable: boolean; description?: string }
  >();
  try {
    const vidUrl = new URL('https://www.googleapis.com/youtube/v3/videos');
    vidUrl.searchParams.set('part', 'snippet,contentDetails,status');
    vidUrl.searchParams.set('id', ids.join(','));
    vidUrl.searchParams.set('key', apiKey);
    const vidRes = await fetch(vidUrl.toString(), { signal: AbortSignal.timeout(6000) });
    if (vidRes.ok) {
      const vidJson = (await vidRes.json()) as {
        items?: {
          id?: string;
          snippet?: { description?: string };
          contentDetails?: { duration?: string };
          status?: { embeddable?: boolean };
        }[];
      };
      for (const v of vidJson.items || []) {
        if (!v.id) continue;
        const secs = v.contentDetails?.duration ? parseIsoDurationToSecs(v.contentDetails.duration) : 0;
        detailsMap.set(v.id, {
          duration: secs > 0 ? formatDurationSecs(secs) : 'Lecture',
          secs,
          embeddable: v.status?.embeddable !== false,
          description: v.snippet?.description?.slice(0, 1200),
        });
      }
    }
  } catch {
    // Non-fatal: fall back to search snippet description
  }

  return (searchJson.items || [])
    .map((it): LectureCandidate | null => {
      const id = it.id?.videoId || '';
      if (!isValidYouTubeId(id)) return null;
      const meta = detailsMap.get(id);
      const description = meta?.description || it.snippet?.description || '';
      return {
        videoId: id,
        title: (it.snippet?.title || '').slice(0, 180),
        channelTitle: (it.snippet?.channelTitle || 'YouTube').slice(0, 100),
        description: description ? description.slice(0, 1200) : undefined,
        duration: meta?.duration || 'Lecture',
        durationSeconds: meta?.secs || undefined,
        thumbnailUrl:
          it.snippet?.thumbnails?.high?.url ||
          it.snippet?.thumbnails?.medium?.url ||
          `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
        publishedAt: it.snippet?.publishedAt,
        embeddable: meta?.embeddable ?? true,
      };
    })
    .filter((v): v is LectureCandidate => v !== null && Boolean(v.title));
}

async function searchViaYouTubeResultsPage(queryText: string): Promise<LectureCandidate[]> {
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(queryText)}&hl=en`;
  const resp = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      'Accept-Language': 'en-US,en;q=0.9',
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!resp.ok) throw new Error(`YouTube search returned ${resp.status}`);
  const html = await resp.text();
  const match = html.match(/var ytInitialData = (\{.+?\});<\/script>/);
  if (!match) return [];
  const data = JSON.parse(match[1]) as unknown;
  const extracted: LectureCandidate[] = [];
  extractVideoRenderers(data, extracted, 20);
  return extracted;
}

function createLecturesRouter() {
  const router = express.Router();

  router.get('/search', rateLimit(60, 60_000), requireFirebaseAuth, async (req: Request, res: Response) => {
    const topicId = typeof req.query.topicId === 'string' ? req.query.topicId.trim().slice(0, 128) : '';
    const subjectId = typeof req.query.subjectId === 'string' ? req.query.subjectId.trim().slice(0, 128) : '';
    const topic = typeof req.query.topic === 'string' ? req.query.topic.trim().slice(0, 140) : '';
    const subject = typeof req.query.subject === 'string' ? req.query.subject.trim().slice(0, 100) : '';
    const chapter = typeof req.query.chapter === 'string' ? req.query.chapter.trim().slice(0, 100) : '';
    const subtopicName = typeof req.query.subtopicName === 'string' ? req.query.subtopicName.trim().slice(0, 140) : '';
    const subtopicsRaw = typeof req.query.subtopics === 'string' ? req.query.subtopics.trim().slice(0, 500) : '';
    const subtopics = subtopicsRaw
      ? subtopicsRaw.split('|').map((s) => s.trim()).filter(Boolean).slice(0, 6)
      : [];
    const focus = typeof req.query.focus === 'string' ? req.query.focus.trim().toLowerCase() : 'complete';

    if (!topic) {
      res.status(400).json({ error: 'Missing required topic parameter.' });
      return;
    }

    const spec = buildTopicLectureSpec({
      topicId: topicId || undefined,
      subjectId: subjectId || undefined,
      subjectName: subject || 'Computer Science',
      chapterName: chapter || undefined,
      topicName: topic,
      subtopicName: subtopicName || undefined,
      subtopics,
      focus,
    });

    const queryText = spec.canonicalQuery;
    const fallbackSearchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(queryText)}`;
    const cacheKey = `v2|${spec.subjectId}|${spec.topicId}|${focus}`;

    const now = Date.now();
    const cached = lectureCache.get(cacheKey);
    if (cached && cached.expiresAt > now && cached.verified && cached.recommended) {
      res.json({
        source: cached.source,
        query: cached.query,
        fallbackSearchUrl: cached.fallbackSearchUrl,
        recommended: cached.recommended,
        alternatives: cached.alternatives,
        cached: true,
        verified: cached.verified,
        topicId: cached.topicId,
        subjectId: cached.subjectId,
        message: cached.message,
      });
      return;
    }

    let source: 'youtube_api' | 'youtube_search' | 'unavailable' = 'unavailable';
    let candidates: LectureCandidate[] = [];
    let message: string | undefined;

    const ytApiKey = process.env.YOUTUBE_API_KEY?.trim();
    if (ytApiKey) {
      try {
        candidates = await searchViaYouTubeDataApi(queryText, ytApiKey);
        if (candidates.length > 0) source = 'youtube_api';
      } catch {
        message = 'YouTube Data API temporarily unavailable; verifying live search results.';
      }
    }

    if (candidates.length === 0) {
      try {
        candidates = await searchViaYouTubeResultsPage(queryText);
        if (candidates.length > 0) source = 'youtube_search';
      } catch {
        message = 'Could not fetch live YouTube lectures right now.';
      }
    }

    const { recommended, alternatives } = rankAndPickVerifiedLectures(
      candidates,
      spec,
      videoTopicAssignments
    );

    const verified = Boolean(recommended);
    const finalMessage = verified
      ? message
      : message || 'No verified lecture available yet';

    const payload: CachedLecturePayload = {
      expiresAt: now + LECTURE_CACHE_TTL_MS,
      source: verified ? source : 'unavailable',
      query: queryText,
      fallbackSearchUrl,
      recommended,
      alternatives,
      verified,
      topicId: spec.topicId,
      subjectId: spec.subjectId,
      message: finalMessage,
    };

    // Only cache strictly verified non-empty results for 24h; never cache empty/failed lookups
    if (verified && recommended) {
      if (lectureCache.size > 800) {
        const oldestKey = lectureCache.keys().next().value;
        if (oldestKey) lectureCache.delete(oldestKey);
      }
      lectureCache.set(cacheKey, payload);
    }

    res.json({
      source: payload.source,
      query: payload.query,
      fallbackSearchUrl: payload.fallbackSearchUrl,
      recommended: payload.recommended,
      alternatives: payload.alternatives,
      cached: false,
      verified: payload.verified,
      topicId: payload.topicId,
      subjectId: payload.subjectId,
      message: payload.message,
    });
  });

  return router;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '256kb' }));

  app.use('/api/pyq', createApiRouter());
  app.use('/api/lectures', createLecturesRouter());
  app.use('/api/notes', createNotesAiRouter(requireFirebaseAuth, rateLimit));

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GateZ server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
