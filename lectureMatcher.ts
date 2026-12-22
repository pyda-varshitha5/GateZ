import type { TopicLectureSpec } from './src/data/topicResourceLibrary';

export interface LectureCandidate {
  videoId: string;
  title: string;
  channelTitle: string;
  description?: string;
  duration: string;
  durationSeconds?: number;
  thumbnailUrl: string;
  publishedAt?: string;
  embeddable: boolean;
  isRecommended?: boolean;
  relevanceScore?: number;
  reason?: string;
}

export const TRUSTED_EDU_CHANNELS = [
  'neso academy',
  'gate smashers',
  'abdul bari',
  'knowledgegate',
  'knowledge gate',
  "jenny's lectures",
  'nptel',
  'ravindrababu ravula',
  'amit khurana',
  'go classes',
  'geeksforgeeks',
  'unacademy gate',
  'gate wallah',
  'education 4u',
  '3blue1brown',
  'mit opencourseware',
  'sudhakar atchala',
  'sanchit jain',
  'easy engineering classes',
  'tutorialspoint',
  'theorganicchemistrytutor',
  'computerphile',
  'mycodeschool',
  'take u forward',
];

export function isValidYouTubeId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{11}$/.test(id);
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Word-boundary matcher that prevents substring collisions such as:
 * - "mst" matching inside "armstrong"
 * - "cnf" matching inside a longer random token
 * - "os" matching inside "those" or "cost"
 */
export function containsTerm(text: string, term: string): boolean {
  const hay = text.toLowerCase();
  const needle = term.toLowerCase().trim();
  if (!needle) return false;
  const startsWord = /^[a-z0-9]/i.test(needle);
  const endsWord = /[a-z0-9]$/i.test(needle);
  const prefix = startsWord ? '\\b' : '';
  const suffix = endsWord ? '\\b' : '';
  const pattern = new RegExp(`${prefix}${escapeRegExp(needle)}${suffix}`, 'i');
  return pattern.test(hay);
}

/**
 * Returns true if the candidate is clearly a Short, meme, trailer, or tiny clip.
 */
function isNonLectureNoise(video: LectureCandidate): boolean {
  const titleLower = video.title.toLowerCase();
  if (
    /#?shorts\b|\bstatus\b|\bmemes?\b|\breel\b|\bofficial music video\b|\btrailer\b|\bteaser\b|\bunboxing\b|\bvlog\b/.test(
      titleLower
    )
  ) {
    return true;
  }
  if (video.durationSeconds !== undefined && video.durationSeconds > 0 && video.durationSeconds < 90) {
    return true;
  }
  return false;
}

export interface VerificationOutcome {
  accepted: boolean;
  score: number;
  reason: string;
  rejectReason?: string;
}

/**
 * Strictly verifies a single candidate lecture against a TopicLectureSpec.
 * Checks BOTH video title AND description.
 */
export function verifyAndScoreLecture(
  video: LectureCandidate,
  spec: TopicLectureSpec
): VerificationOutcome {
  if (!isValidYouTubeId(video.videoId)) {
    return { accepted: false, score: -1000, reason: '', rejectReason: 'invalid_video_id' };
  }
  if (isNonLectureNoise(video)) {
    return { accepted: false, score: -500, reason: '', rejectReason: 'non_lecture_noise' };
  }

  const title = video.title || '';
  const description = video.description || '';
  const combined = `${title} \n ${description}`;
  const chanLower = (video.channelTitle || '').toLowerCase();

  // 1. Hard-reject if ANY forbidden cross-subject term appears in title OR description
  for (const forbidden of spec.forbiddenTerms) {
    if (containsTerm(title, forbidden)) {
      return {
        accepted: false,
        score: -300,
        reason: '',
        rejectReason: `forbidden_in_title:${forbidden}`,
      };
    }
    if (description && containsTerm(description, forbidden)) {
      return {
        accepted: false,
        score: -250,
        reason: '',
        rejectReason: `forbidden_in_description:${forbidden}`,
      };
    }
  }

  // 2. Hard-require at least one match from EVERY required synonym group
  let titleRequiredHits = 0;
  let descOnlyRequiredHits = 0;
  for (let i = 0; i < spec.requiredGroups.length; i++) {
    const group = spec.requiredGroups[i];
    const inTitle = group.some((term) => containsTerm(title, term));
    const inCombined = inTitle || group.some((term) => containsTerm(combined, term));
    if (!inCombined) {
      return {
        accepted: false,
        score: -100,
        reason: '',
        rejectReason: `missing_required_group_${i}`,
      };
    }
    if (inTitle) titleRequiredHits++;
    else descOnlyRequiredHits++;
  }

  // Require the PRIMARY group (group 0: exact topic identity) to match in title or strongly in description
  const primaryInTitle = spec.requiredGroups[0]?.some((term) => containsTerm(title, term)) ?? false;
  if (!primaryInTitle && !description) {
    return {
      accepted: false,
      score: -80,
      reason: '',
      rejectReason: 'primary_topic_not_in_title',
    };
  }

  // 3. Score strictly verified candidates
  let score = 0;
  const reasons: string[] = [];

  score += titleRequiredHits * 26 + descOnlyRequiredHits * 10;
  if (primaryInTitle) {
    score += 18;
    reasons.push('Verified topic match');
  } else {
    reasons.push('Verified in description');
  }

  // Preferred topic / subtopic terms (bounded so padding cannot overpower accuracy)
  let prefTitleHits = 0;
  let prefDescHits = 0;
  for (const term of spec.preferredTerms) {
    if (containsTerm(title, term)) prefTitleHits++;
    else if (description && containsTerm(description, term)) prefDescHits++;
  }
  score += Math.min(28, prefTitleHits * 7) + Math.min(10, prefDescHits * 3);

  // Subject anchor boost
  const subjectInTitle = spec.subjectKeywords.some((kw) => containsTerm(title, kw));
  const subjectInDesc = !subjectInTitle && spec.subjectKeywords.some((kw) => containsTerm(description, kw));
  if (subjectInTitle) {
    score += 12;
  } else if (subjectInDesc) {
    score += 6;
  }

  // GATE / academic lecture quality signals
  if (containsTerm(combined, 'gate')) {
    score += 14;
    reasons.push('GATE-focused');
  }
  if (/complete|full|lecture|explained|introduction|tutorial|one shot|crash course/i.test(title)) {
    score += 6;
  }
  if (/previous year|pyq|solved|problems|questions|example/i.test(title)) {
    score += 5;
  }

  // Trusted CS/GATE channel boost (applied ONLY after hard domain verification passed)
  if (TRUSTED_EDU_CHANNELS.some((ch) => chanLower.includes(ch))) {
    score += 14;
    reasons.push('Trusted CS/GATE channel');
  }

  // Sweet-spot duration (6 min to 90 min)
  if (video.durationSeconds) {
    if (video.durationSeconds >= 360 && video.durationSeconds <= 5400) {
      score += 6;
    } else if (video.durationSeconds > 5400 && video.durationSeconds <= 18000) {
      score += 3;
    }
  }

  if (video.embeddable) score += 5;

  if (score < spec.minScore) {
    return {
      accepted: false,
      score,
      reason: '',
      rejectReason: `below_min_score:${score}<${spec.minScore}`,
    };
  }

  return {
    accepted: true,
    score,
    reason: reasons.length > 0 ? reasons.slice(0, 2).join(' · ') : 'Verified lecture',
  };
}

/**
 * Ranks strictly verified lectures while ensuring a videoId is never reused
 * across unrelated topics/subjects (tracked in `videoAssignments`).
 */
export function rankAndPickVerifiedLectures(
  candidates: LectureCandidate[],
  spec: TopicLectureSpec,
  videoAssignments?: Map<string, string>
): { recommended: LectureCandidate | null; alternatives: LectureCandidate[] } {
  const seen = new Set<string>();
  const verified: LectureCandidate[] = [];

  for (const item of candidates) {
    if (!isValidYouTubeId(item.videoId) || seen.has(item.videoId)) continue;
    seen.add(item.videoId);

    // Cross-topic dedupe: skip if this video is already assigned to a different topic/subject bucket
    if (videoAssignments) {
      const existingGroup = videoAssignments.get(item.videoId);
      if (existingGroup && existingGroup !== spec.dedupeGroup) {
        continue;
      }
    }

    const check = verifyAndScoreLecture(item, spec);
    if (!check.accepted) continue;

    verified.push({
      videoId: item.videoId,
      title: item.title,
      channelTitle: item.channelTitle,
      duration: item.duration,
      durationSeconds: item.durationSeconds,
      thumbnailUrl: item.thumbnailUrl || `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`,
      publishedAt: item.publishedAt,
      embeddable: item.embeddable,
      relevanceScore: check.score,
      reason: check.reason,
    });
  }

  verified.sort((a, b) => {
    if ((b.embeddable ? 1 : 0) !== (a.embeddable ? 1 : 0)) {
      return (b.embeddable ? 1 : 0) - (a.embeddable ? 1 : 0);
    }
    return (b.relevanceScore ?? 0) - (a.relevanceScore ?? 0);
  });

  if (verified.length === 0) {
    return { recommended: null, alternatives: [] };
  }

  const [first, ...rest] = verified;
  const alternatives = rest.slice(0, 5);

  if (videoAssignments) {
    // Reserve the recommended lecture for this topic so unrelated topics cannot reuse it
    videoAssignments.set(first.videoId, spec.dedupeGroup);
    if (videoAssignments.size > 2000) {
      const oldest = videoAssignments.keys().next().value;
      if (oldest) videoAssignments.delete(oldest);
    }
  }

  return {
    recommended: { ...first, isRecommended: true },
    alternatives,
  };
}
