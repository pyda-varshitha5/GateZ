import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Clock,
  ExternalLink,
  Loader2,
  Play,
  RefreshCw,
  Tv,
  AlertCircle,
} from 'lucide-react';
import { auth } from '../firebase';
import type { LectureSearchResponse, YouTubeLectureItem } from '../types';

type LectureFocus = 'complete' | 'problems' | 'revision';

interface LecturePlayerViewProps {
  subjectId?: string;
  subjectName: string;
  chapterName: string;
  topicName: string;
  topicId: string;
  subtopicName?: string;
  subtopics?: string[];
  lecturesWatched: boolean;
  onMarkLectureWatched: (watched: boolean) => void;
}

const YT_CACHE_KEY = 'gatez_yt_cache_v2';
const YT_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

interface LocalCacheEntry {
  expiresAt: number;
  data: LectureSearchResponse;
}

function readLocalLectureCache(cacheKey: string): LectureSearchResponse | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(YT_CACHE_KEY);
    if (!raw) return null;
    const store = JSON.parse(raw) as Record<string, LocalCacheEntry>;
    const hit = store[cacheKey];
    if (
      hit &&
      hit.expiresAt > Date.now() &&
      hit.data?.recommended &&
      hit.data?.verified !== false
    ) {
      return { ...hit.data, cached: true };
    }
    return null;
  } catch {
    return null;
  }
}

function writeLocalLectureCache(cacheKey: string, data: LectureSearchResponse): void {
  if (typeof window === 'undefined' || !data.recommended || data.verified === false) return;
  try {
    const raw = window.localStorage.getItem(YT_CACHE_KEY);
    const store: Record<string, LocalCacheEntry> = raw ? (JSON.parse(raw) as Record<string, LocalCacheEntry>) : {};
    const now = Date.now();
    // Prune expired entries and cap size
    const entries = Object.entries(store).filter(([, v]) => v && v.expiresAt > now);
    const nextStore: Record<string, LocalCacheEntry> = {};
    for (const [k, v] of entries.slice(-80)) {
      nextStore[k] = v;
    }
    nextStore[cacheKey] = { expiresAt: now + YT_CACHE_TTL_MS, data };
    window.localStorage.setItem(YT_CACHE_KEY, JSON.stringify(nextStore));
  } catch {
    // Ignore quota errors
  }
}

const FOCUS_OPTIONS: { id: LectureFocus; label: string; hint: string }[] = [
  { id: 'complete', label: 'Complete Lecture', hint: 'Full concept walkthrough' },
  { id: 'problems', label: 'Solved Problems & PYQs', hint: 'GATE numerical practice' },
  { id: 'revision', label: 'Quick Revision', hint: 'Fast recap & shortcuts' },
];

export const LecturePlayerView: React.FC<LecturePlayerViewProps> = ({
  subjectId,
  subjectName,
  chapterName,
  topicName,
  topicId,
  subtopicName,
  subtopics,
  lecturesWatched,
  onMarkLectureWatched,
}) => {
  const [focus, setFocus] = useState<LectureFocus>('complete');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LectureSearchResponse | null>(null);
  const [selectedVideo, setSelectedVideo] = useState<YouTubeLectureItem | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const normalizedSubjectId = (subjectId || subjectName).toLowerCase();
  const cacheKey = useMemo(
    () => `v2|${normalizedSubjectId}|${topicId}|${focus}`,
    [normalizedSubjectId, topicId, focus]
  );

  const subtopicsParam = useMemo(
    () => (subtopics && subtopics.length > 0 ? subtopics.slice(0, 6).join('|') : ''),
    [subtopics]
  );

  useEffect(() => {
    setFocus('complete');
    setResult(null);
    setSelectedVideo(null);
    setError(null);
  }, [topicId, normalizedSubjectId]);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    // Immediately clear any previously shown topic's video so switching topics never leaks stale lectures
    setResult(null);
    setSelectedVideo(null);
    setError(null);

    const loadLectures = async () => {
      if (reloadTick === 0) {
        const cached = readLocalLectureCache(cacheKey);
        if (cached) {
          setResult(cached);
          setSelectedVideo(cached.recommended);
          setLoading(false);
          return;
        }
      }

      setLoading(true);
      try {
        await auth.authStateReady();
        if (cancelled) return;
        const user = auth.currentUser;
        if (!user) {
          throw new Error('Please sign in to load embedded YouTube lectures.');
        }
        const idToken = await user.getIdToken();
        if (cancelled) return;

        const params = new URLSearchParams({
          topicId,
          topic: topicName,
          subject: subjectName,
          chapter: chapterName,
          focus,
        });
        if (subjectId) params.set('subjectId', subjectId);
        if (subtopicName) params.set('subtopicName', subtopicName);
        if (subtopicsParam) params.set('subtopics', subtopicsParam);

        const resp = await fetch(`/api/lectures/search?${params.toString()}`, {
          headers: {
            Authorization: `Bearer ${idToken}`,
          },
          signal: controller.signal,
        });
        if (!resp.ok) {
          const errBody = (await resp.json().catch(() => ({}))) as { error?: string };
          throw new Error(errBody.error || 'Could not load YouTube lectures right now.');
        }
        const data = (await resp.json()) as LectureSearchResponse;
        if (cancelled) return;

        // Verify returned payload matches the currently active topicId
        if (data.topicId && data.topicId !== topicId) return;

        if (data.recommended && data.verified !== false) {
          writeLocalLectureCache(cacheKey, data);
        }
        setResult(data);
        setSelectedVideo(data.recommended);
      } catch (err) {
        if (cancelled || (err as { name?: string })?.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Unable to load lectures.');
        setResult(null);
        setSelectedVideo(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadLectures();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [cacheKey, topicId, subjectId, topicName, subjectName, chapterName, subtopicName, subtopicsParam, focus, reloadTick]);

  const fallbackUrl =
    result?.fallbackSearchUrl ||
    `https://www.youtube.com/results?search_query=${encodeURIComponent(
      `${topicName} ${subjectName} GATE lecture`
    )}`;

  const allVideos: YouTubeLectureItem[] = useMemo(() => {
    if (!result) return [];
    return [
      ...(result.recommended ? [result.recommended] : []),
      ...(result.alternatives || []),
    ];
  }, [result]);

  const handleSelectVideo = (video: YouTubeLectureItem) => {
    setSelectedVideo(video);
    if (!lecturesWatched) {
      onMarkLectureWatched(true);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Focus Controls */}
      <div className="bg-white border border-[#E6E1F2] rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6E4FBC]">
              <Tv className="w-3.5 h-3.5" />
              <span>YouTube Lecture Studio · {subjectName}</span>
            </div>
            <h2 className="font-display text-xl font-bold text-[#242234] leading-snug">
              {topicName}
            </h2>
            <p className="text-xs text-[#777486]">
              GATE-focused video lectures curated by relevance. Watching lectures tracks your activity separately and never auto-completes the topic.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onMarkLectureWatched(!lecturesWatched)}
              className={`inline-flex items-center gap-1.5 px-3.5 min-h-[42px] sm:min-h-0 sm:py-2 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap ${
                lecturesWatched
                  ? 'bg-[#EAF6F0] border-[#C6E8D8] text-[#1E8259]'
                  : 'bg-[#F8F7FC] border-[#E6E1F2] text-[#242234] hover:border-[#9275D8]'
              }`}
            >
              {lecturesWatched ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <Circle className="w-4 h-4 text-[#9275D8]" />
              )}
              {lecturesWatched ? 'Lecture Watched' : 'Mark Lecture Watched'}
            </button>

            <a
              href={fallbackUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 min-h-[42px] sm:min-h-0 sm:py-2 rounded-xl border border-[#E6E1F2] bg-white hover:bg-[#F8F7FC] text-xs font-medium text-[#4C495C] whitespace-nowrap transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              More on YouTube
            </a>
          </div>
        </div>

        {/* Lecture Focus Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#F0EDF8]">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {FOCUS_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFocus(opt.id)}
                className={`px-3.5 min-h-[40px] sm:min-h-0 sm:py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  focus === opt.id
                    ? 'bg-[#9275D8] text-white'
                    : 'bg-[#F8F7FC] text-[#4C495C] hover:bg-[#EDE7FA] hover:text-[#242234]'
                }`}
                title={opt.hint}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => setReloadTick((t) => t + 1)}
            className="inline-flex items-center gap-1.5 text-xs text-[#777486] hover:text-[#6E4FBC] disabled:opacity-50 self-start sm:self-auto min-h-[36px]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Lectures
          </button>
        </div>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="bg-white border border-[#E6E1F2] rounded-2xl p-12 flex flex-col items-center justify-center gap-3 text-center">
          <Loader2 className="w-7 h-7 text-[#9275D8] animate-spin" />
          <p className="text-sm font-medium text-[#242234]">
            Finding the best GATE CSE lectures for {topicName}...
          </p>
          <p className="text-xs text-[#777486]">
            Prioritizing beginner-friendly, complete conceptual coverage from trusted CS channels.
          </p>
        </div>
      )}

      {/* Error or Unavailable State */}
      {!loading && (error || !selectedVideo) && (
        <div className="bg-white border border-[#E6E1F2] rounded-2xl p-8 text-center space-y-4">
          <div className="w-11 h-11 rounded-2xl bg-[#FDF4E7] border border-[#F0D6B0] flex items-center justify-center mx-auto">
            <AlertCircle className="w-5 h-5 text-[#B86B14]" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="font-display text-base font-semibold text-[#242234]">
              {error ? 'Could not load embedded lectures' : 'No verified lecture available yet'}
            </h3>
            <p className="text-xs text-[#777486] leading-relaxed">
              {error ||
                `We strictly filter out unrelated subjects and only embed lectures verified for "${topicName}" (${subjectName}). You can retry or search YouTube manually.`}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setReloadTick((t) => t + 1)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#E6E1F2] bg-white hover:bg-[#F8F7FC] text-xs font-medium text-[#242234]"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Try Again
            </button>
            <a
              href={fallbackUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] text-white text-xs font-medium"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Search YouTube for {topicName}
            </a>
          </div>
        </div>
      )}

      {/* Main Player + Playlist Layout */}
      {!loading && selectedVideo && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Embedded Player Column */}
          <div className="xl:col-span-8 space-y-4">
            <div className="bg-white border border-[#E6E1F2] rounded-2xl overflow-hidden">
              {selectedVideo.embeddable ? (
                <div className="relative w-full aspect-video bg-[#1A1826]">
                  <iframe
                    key={selectedVideo.videoId}
                    src={`https://www.youtube-nocookie.com/embed/${selectedVideo.videoId}?rel=0&modestbranding=1`}
                    title={selectedVideo.title}
                    className="w-full h-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    referrerPolicy="strict-origin-when-cross-origin"
                  />
                </div>
              ) : (
                <div className="w-full aspect-video bg-[#F4F0FC] flex flex-col items-center justify-center p-6 text-center space-y-3">
                  <Tv className="w-10 h-10 text-[#9275D8]" />
                  <p className="text-sm font-medium text-[#242234]">
                    This video does not allow embedding inside external websites.
                  </p>
                  <a
                    href={`https://www.youtube.com/watch?v=${selectedVideo.videoId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#9275D8] hover:bg-[#7F61C9] text-white text-xs font-medium"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Watch on YouTube
                  </a>
                </div>
              )}

              {/* Current Video Metadata */}
              <div className="p-5 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  {selectedVideo.isRecommended && (
                    <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-md bg-[#EDE7FA] text-[#6E4FBC]">
                      Recommended Lecture
                    </span>
                  )}
                  {selectedVideo.duration && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#4C495C] bg-[#F8F7FC] border border-[#EFEBF7] px-2 py-0.5 rounded-md tabular-nums">
                      <Clock className="w-3 h-3 text-[#9275D8]" />
                      {selectedVideo.duration}
                    </span>
                  )}
                  {selectedVideo.reason && (
                    <span className="text-[11px] text-[#777486]">{selectedVideo.reason}</span>
                  )}
                </div>

                <h3 className="font-display text-base sm:text-lg font-semibold text-[#242234] leading-snug">
                  {selectedVideo.title}
                </h3>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#F0EDF8]">
                  <span className="text-xs font-medium text-[#4C495C]">
                    Channel: <span className="text-[#242234]">{selectedVideo.channelTitle}</span>
                  </span>
                  <a
                    href={`https://www.youtube.com/watch?v=${selectedVideo.videoId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6E4FBC] hover:underline"
                  >
                    Open on YouTube (if playback is restricted)
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* Alternative Lectures List */}
          <aside className="xl:col-span-4 space-y-3">
            <div className="bg-white border border-[#E6E1F2] rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 px-1">
                <h3 className="font-display text-sm font-semibold text-[#242234]">
                  Curated Lectures ({allVideos.length})
                </h3>
                {result?.cached && (
                  <span className="text-[10px] text-[#858194]">Cached</span>
                )}
              </div>

              <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
                {allVideos.map((vid) => {
                  const isActive = vid.videoId === selectedVideo.videoId;
                  return (
                    <button
                      key={vid.videoId}
                      type="button"
                      onClick={() => handleSelectVideo(vid)}
                      className={`w-full text-left rounded-xl border p-2.5 flex gap-3 transition-all ${
                        isActive
                          ? 'border-[#9275D8] bg-[#F4F0FC]'
                          : 'border-[#EFEBF7] bg-white hover:border-[#D8CCF2] hover:bg-[#FAF8FE]'
                      }`}
                    >
                      <div className="relative w-28 aspect-video rounded-lg overflow-hidden bg-[#1A1826] shrink-0">
                        <img
                          src={vid.thumbnailUrl}
                          alt={vid.title}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-[#242234]/20 flex items-center justify-center">
                          {isActive ? (
                            <span className="px-1.5 py-0.5 rounded bg-[#6E4FBC] text-white text-[9px] font-medium">
                              Playing
                            </span>
                          ) : (
                            <Play className="w-5 h-5 text-white drop-shadow" />
                          )}
                        </div>
                        {vid.duration && (
                          <span className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-[#242234]/85 text-white text-[9px] font-mono tabular-nums">
                            {vid.duration}
                          </span>
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="text-xs font-medium text-[#242234] line-clamp-2 leading-snug">
                          {vid.title}
                        </div>
                        <div className="text-[11px] text-[#777486] truncate">
                          {vid.channelTitle}
                        </div>
                        {vid.isRecommended && (
                          <span className="inline-block text-[10px] font-medium text-[#6E4FBC]">
                            Recommended
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
