import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  ref as storageRef,
  uploadBytesResumable,
} from 'firebase/storage';
import { auth, db, handleFirestoreError, OperationType, storage } from '../firebase';
import type {
  BookmarkItemType,
  BookmarkRecord,
  CustomContentRecord,
  PyqDocumentRecord,
  PyqDocumentType,
  PyqProgressRecord,
  QuestionItem,
  RoadmapRecord,
  RoadmapTaskRecord,
  StudySessionRecord,
  TestAttemptRecord,
  TopicProgressRecord,
  UserProfile,
} from '../types';
import { getTodayDateStr, sanitizeId } from '../utils/examLogic';
import { generatePersonalizedRoadmap } from '../utils/roadmapGenerator';

export function customContentToQuestion(c: CustomContentRecord): QuestionItem {
  return {
    id: `custom_${c.id}`,
    paperCode: c.paperCode,
    subjectId: c.subjectId,
    subjectName: c.subjectId.toUpperCase(),
    topicId: c.topicId || c.subjectId,
    topicName: c.title,
    section: c.subjectId.endsWith('_ga') ? 'GA' : 'CORE',
    questionType: c.questionType || 'MCQ',
    difficulty: c.difficulty || 'GATE Level',
    marks: c.marks ?? 1,
    negativeMarks: c.questionType === 'MCQ' ? (c.negativeMarks ?? ((c.marks ?? 1) === 2 ? 0.67 : 0.33)) : 0,
    questionText: c.body,
    options: c.options && c.options.length > 0 ? c.options : undefined,
    correctAnswer: c.correctAnswer || '0',
    natTolerance: c.questionType === 'NAT' ? 0.02 : undefined,
    solution: c.solution || 'Official explanation pending review.',
    examYear: c.examYear,
    isVerifiedOfficial: Boolean(c.isVerifiedOfficial),
    source: c.source || (c.isVerifiedOfficial ? 'Official GATE Paper (Admin Verified)' : 'Admin Curated Practice'),
  };
}

async function requireAuthedUid(expectedUid?: string): Promise<string> {
  await auth.authStateReady();
  const activeUid = auth.currentUser?.uid;
  if (!activeUid) {
    throw new Error('Authentication required before accessing Firestore.');
  }
  if (expectedUid && expectedUid !== activeUid) {
    throw new Error('Authenticated user mismatch.');
  }
  return activeUid;
}

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const activeUid = await requireAuthedUid(uid);
  const path = `users/${activeUid}`;
  try {
    const snap = await getDoc(doc(db, 'users', activeUid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function checkIsAdminRecord(uid: string): Promise<boolean> {
  try {
    const activeUid = await requireAuthedUid(uid);
    const snap = await getDoc(doc(db, 'admins', activeUid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function createUserProfile(
  uid: string,
  fullName: string,
  email: string,
  photoURL?: string
): Promise<UserProfile> {
  const activeUid = await requireAuthedUid(uid);
  const path = `users/${activeUid}`;
  const cleanName = fullName.trim().slice(0, 100) || 'GATE Aspirant';
  const cleanEmail = email.trim().slice(0, 200);
  const cleanPhoto = photoURL && /^https?:\/\//i.test(photoURL.trim()) ? photoURL.trim().slice(0, 500) : '';
  const payload: Record<string, unknown> = {
    uid: activeUid,
    fullName: cleanName,
    email: cleanEmail,
    selectedBranch: '',
    onboardingComplete: false,
    isPaused: false,
    studyHoursTotal: 0,
    streakDays: 0,
    dailyReminders: true,
    mockReminders: true,
    weeklyDigest: false,
    role: 'student' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (cleanPhoto) payload.photoURL = cleanPhoto;
  try {
    await setDoc(doc(db, 'users', activeUid), payload);
    return {
      uid: activeUid,
      fullName: cleanName,
      email: cleanEmail,
      ...(cleanPhoto ? { photoURL: cleanPhoto } : {}),
      selectedBranch: '',
      onboardingComplete: false,
      isPaused: false,
      studyHoursTotal: 0,
      streakDays: 0,
      dailyReminders: true,
      mockReminders: true,
      weeklyDigest: false,
      role: 'student' as const,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserProfileFields(
  uid: string,
  fields: Partial<
    Pick<
      UserProfile,
      | 'fullName'
      | 'photoURL'
      | 'paperCode'
      | 'examYear'
      | 'durationMonths'
      | 'customDays'
      | 'roadmapStartDate'
      | 'selectedBranch'
      | 'targetYear'
      | 'roadmapDuration'
      | 'onboardingComplete'
      | 'isPaused'
      | 'lastTopicId'
      | 'lastSubjectId'
      | 'studyHoursTotal'
      | 'streakDays'
      | 'lastStudyDate'
      | 'dailyReminders'
      | 'mockReminders'
      | 'weeklyDigest'
    >
  >
): Promise<void> {
  const activeUid = await requireAuthedUid(uid);
  const path = `users/${activeUid}`;
  const safe: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (fields.fullName !== undefined) safe.fullName = fields.fullName.trim().slice(0, 100);
  if (fields.photoURL !== undefined) {
    const trimmed = fields.photoURL.trim();
    safe.photoURL = /^https?:\/\//i.test(trimmed) ? trimmed.slice(0, 500) : '';
  }
  if (fields.paperCode !== undefined) safe.paperCode = fields.paperCode.slice(0, 8);
  if (fields.examYear !== undefined) safe.examYear = fields.examYear;
  if (fields.durationMonths !== undefined) safe.durationMonths = fields.durationMonths;
  if (fields.customDays !== undefined) safe.customDays = fields.customDays;
  if (fields.roadmapStartDate !== undefined) safe.roadmapStartDate = fields.roadmapStartDate.slice(0, 32);
  if (fields.selectedBranch !== undefined) safe.selectedBranch = fields.selectedBranch.slice(0, 8);
  if (fields.targetYear !== undefined) safe.targetYear = fields.targetYear;
  if (fields.roadmapDuration !== undefined) safe.roadmapDuration = fields.roadmapDuration;
  if (fields.onboardingComplete !== undefined) safe.onboardingComplete = fields.onboardingComplete;
  if (fields.isPaused !== undefined) safe.isPaused = fields.isPaused;
  if (fields.lastTopicId !== undefined) safe.lastTopicId = fields.lastTopicId.slice(0, 128);
  if (fields.lastSubjectId !== undefined) safe.lastSubjectId = fields.lastSubjectId.slice(0, 128);
  if (fields.studyHoursTotal !== undefined) safe.studyHoursTotal = Math.round(fields.studyHoursTotal * 100) / 100;
  if (fields.streakDays !== undefined) safe.streakDays = fields.streakDays;
  if (fields.lastStudyDate !== undefined) safe.lastStudyDate = fields.lastStudyDate.slice(0, 32);
  if (fields.dailyReminders !== undefined) safe.dailyReminders = fields.dailyReminders;
  if (fields.mockReminders !== undefined) safe.mockReminders = fields.mockReminders;
  if (fields.weeklyDigest !== undefined) safe.weeklyDigest = fields.weeklyDigest;

  try {
    await updateDoc(doc(db, 'users', activeUid), safe);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createOrRegenerateRoadmap(
  uid: string,
  paperCode: string,
  durationMonths: number,
  customDays?: number,
  startDate?: string,
  targetExamYear?: number
): Promise<{ roadmap: RoadmapRecord; tasks: RoadmapTaskRecord[] }> {
  const activeUid = await requireAuthedUid(uid);
  const uniqueSuffix = `${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const roadmapId = `rm_${sanitizeId(paperCode.toLowerCase())}_${uniqueSuffix}`;
  const bundle = generatePersonalizedRoadmap(
    paperCode,
    durationMonths,
    customDays,
    roadmapId,
    startDate,
    targetExamYear
  );

  // Gather previous active roadmap docs & active learning progress to reset.
  // NEVER delete testAttempts, bookmarks, or pyqProgress (preserved for historical reference).
  const runCleanupList = async <T,>(path: string, fn: () => Promise<T>): Promise<T> => {
    try {
      return await fn();
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  };

  const [oldRoadmapsSnap, oldTasksSnap, oldTopicProgSnap, oldSessionsSnap] = await Promise.all([
    runCleanupList(`users/${activeUid}/roadmaps`, () =>
      getDocs(query(collection(db, 'users', activeUid, 'roadmaps'), where('ownerId', '==', activeUid), limit(20)))
    ),
    runCleanupList(`users/${activeUid}/roadmapTasks`, () =>
      getDocs(query(collection(db, 'users', activeUid, 'roadmapTasks'), where('ownerId', '==', activeUid), limit(1500)))
    ),
    runCleanupList(`users/${activeUid}/topicProgress`, () =>
      getDocs(query(collection(db, 'users', activeUid, 'topicProgress'), where('ownerId', '==', activeUid), limit(1000)))
    ),
    runCleanupList(`users/${activeUid}/studySessions`, () =>
      getDocs(query(collection(db, 'users', activeUid, 'studySessions'), where('ownerId', '==', activeUid), limit(500)))
    ),
  ]);

  const deleteRefs: ReturnType<typeof doc>[] = [
    ...oldRoadmapsSnap.docs.map((d) => d.ref),
    ...oldTasksSnap.docs.map((d) => d.ref),
    ...oldTopicProgSnap.docs.map((d) => d.ref),
    ...oldSessionsSnap.docs.map((d) => d.ref),
  ];

  const roadmapPayload = {
    ownerId: activeUid,
    paperCode: bundle.paperCode,
    examYear: bundle.examYear,
    durationMonths: bundle.durationMonths,
    totalDays: bundle.totalDays,
    startDate: bundle.startDate,
    isActive: true,
    isPaused: false,
    totalTopics: bundle.totalTopics,
    completedTopics: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const profileResetPayload = {
    paperCode: bundle.paperCode.slice(0, 8),
    examYear: bundle.examYear,
    durationMonths: bundle.durationMonths,
    customDays: bundle.totalDays,
    roadmapStartDate: bundle.startDate.slice(0, 32),
    selectedBranch: bundle.paperCode.slice(0, 8),
    targetYear: bundle.examYear,
    roadmapDuration: bundle.durationMonths,
    onboardingComplete: true,
    isPaused: false,
    streakDays: 0,
    lastStudyDate: '',
    studyHoursTotal: 0,
    lastTopicId: '',
    lastSubjectId: '',
    updatedAt: serverTimestamp(),
  };

  // Unique task IDs scoped to this roadmapId guarantee zero delete/set collisions inside writeBatch
  const preparedTasks: { id: string; data: Record<string, unknown>; record: RoadmapTaskRecord }[] =
    bundle.tasks.map((seed, idx) => {
      const taskId = `tsk_${uniqueSuffix}_${idx + 1}_${sanitizeId(seed.topicId).slice(0, 32)}`.slice(0, 120);
      return {
        id: taskId,
        data: {
          ownerId: activeUid,
          roadmapId,
          dayNumber: seed.dayNumber,
          weekNumber: seed.weekNumber,
          monthNumber: seed.monthNumber,
          subjectId: seed.subjectId.slice(0, 128),
          subjectName: seed.subjectName.slice(0, 160),
          chapterId: seed.chapterId.slice(0, 128),
          topicId: seed.topicId.slice(0, 128),
          topicName: seed.topicName.slice(0, 200),
          taskType: seed.taskType,
          durationMins: seed.durationMins,
          scheduledDate: seed.scheduledDate,
          completed: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        record: {
          id: taskId,
          ownerId: activeUid,
          roadmapId,
          ...seed,
        },
      };
    });

  const totalAtomicOps = deleteRefs.length + 1 + preparedTasks.length + 1;

  try {
    if (totalAtomicOps <= 450) {
      // Single atomic writeBatch: guarantees roadmap cannot be left partially updated
      const batch = writeBatch(db);
      for (const ref of deleteRefs) batch.delete(ref);
      batch.set(doc(db, 'users', activeUid, 'roadmaps', roadmapId), roadmapPayload);
      for (const t of preparedTasks) {
        batch.set(doc(db, 'users', activeUid, 'roadmapTasks', t.id), t.data);
      }
      batch.update(doc(db, 'users', activeUid), profileResetPayload);
      await batch.commit();
    } else {
      // Overflow fallback: delete old docs in chunks, then commit new roadmap + tasks + profile reset
      for (let i = 0; i < deleteRefs.length; i += 400) {
        const delBatch = writeBatch(db);
        deleteRefs.slice(i, i + 400).forEach((ref) => delBatch.delete(ref));
        await delBatch.commit();
      }

      if (preparedTasks.length + 2 <= 450) {
        const createBatch = writeBatch(db);
        createBatch.set(doc(db, 'users', activeUid, 'roadmaps', roadmapId), roadmapPayload);
        for (const t of preparedTasks) {
          createBatch.set(doc(db, 'users', activeUid, 'roadmapTasks', t.id), t.data);
        }
        createBatch.update(doc(db, 'users', activeUid), profileResetPayload);
        await createBatch.commit();
      } else {
        await setDoc(doc(db, 'users', activeUid, 'roadmaps', roadmapId), roadmapPayload);
        for (let i = 0; i < preparedTasks.length; i += 400) {
          const taskBatch = writeBatch(db);
          preparedTasks.slice(i, i + 400).forEach((t) => {
            taskBatch.set(doc(db, 'users', activeUid, 'roadmapTasks', t.id), t.data);
          });
          await taskBatch.commit();
        }
        await updateDoc(doc(db, 'users', activeUid), profileResetPayload);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${activeUid}/roadmaps/${roadmapId}`);
  }

  return {
    roadmap: {
      id: roadmapId,
      ownerId: activeUid,
      paperCode: bundle.paperCode,
      examYear: bundle.examYear,
      durationMonths: bundle.durationMonths,
      totalDays: bundle.totalDays,
      startDate: bundle.startDate,
      isActive: true,
      isPaused: false,
      totalTopics: bundle.totalTopics,
      completedTopics: 0,
    },
    tasks: preparedTasks.map((t) => t.record),
  };
}

export async function loadAllUserData(uid: string, paperCode?: string): Promise<{
  roadmap: RoadmapRecord | null;
  tasks: RoadmapTaskRecord[];
  topicProgress: Record<string, TopicProgressRecord>;
  testAttempts: TestAttemptRecord[];
  bookmarks: BookmarkRecord[];
  pyqProgress: Record<string, PyqProgressRecord>;
  studySessions: StudySessionRecord[];
  customContent: CustomContentRecord[];
  deniedPaths: string[];
}> {
  const activeUid = await requireAuthedUid(uid);
  const activePaper = (paperCode || 'CS').slice(0, 8);

  const isPermissionDenied = (error: unknown): boolean => {
    const code = (error as { code?: string } | null)?.code?.toLowerCase() || '';
    const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
    return code === 'permission-denied' || msg.includes('missing or insufficient permissions') || msg.includes('permission-denied');
  };

  const deniedPaths: string[] = [];
  const runList = async <T,>(path: string, fn: () => Promise<T>): Promise<T | null> => {
    try {
      return await fn();
    } catch (error) {
      if (isPermissionDenied(error)) {
        deniedPaths.push(path);
        return null;
      }
      handleFirestoreError(error, OperationType.LIST, path);
    }
  };

  const [rmSnap, tskSnap, tpSnap, attSnap, bmSnap, pyqSnap, ssSnap, ccSnap] = await Promise.all([
    runList(`users/${activeUid}/roadmaps`, () =>
      getDocs(query(collection(db, 'users', activeUid, 'roadmaps'), where('ownerId', '==', activeUid), limit(5)))
    ),
    runList(`users/${activeUid}/roadmapTasks`, () =>
      getDocs(query(collection(db, 'users', activeUid, 'roadmapTasks'), where('ownerId', '==', activeUid), limit(1500)))
    ),
    runList(`users/${activeUid}/topicProgress`, () =>
      getDocs(query(collection(db, 'users', activeUid, 'topicProgress'), where('ownerId', '==', activeUid), limit(1000)))
    ),
    runList(`users/${activeUid}/testAttempts`, () =>
      getDocs(query(collection(db, 'users', activeUid, 'testAttempts'), where('ownerId', '==', activeUid), limit(100)))
    ),
    runList(`users/${activeUid}/bookmarks`, () =>
      getDocs(query(collection(db, 'users', activeUid, 'bookmarks'), where('ownerId', '==', activeUid), limit(200)))
    ),
    runList(`users/${activeUid}/pyqProgress`, () =>
      getDocs(query(collection(db, 'users', activeUid, 'pyqProgress'), where('ownerId', '==', activeUid), limit(200)))
    ),
    runList(`users/${activeUid}/studySessions`, () =>
      getDocs(query(collection(db, 'users', activeUid, 'studySessions'), where('ownerId', '==', activeUid), limit(500)))
    ),
    getDocs(query(collection(db, 'customContent'), where('paperCode', '==', activePaper), limit(150))).catch(
      () => null
    ),
  ]);

  if (deniedPaths.length > 0) {
    console.warn(
      `Firestore rules denied read access to: ${deniedPaths.join(', ')}. Publish the latest firestore.rules in Firebase Console.`
    );
  }

  const roadmaps = rmSnap
    ? rmSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RoadmapRecord, 'id'>) }))
    : [];
  const activeRoadmap = roadmaps.find((r) => r.isActive) ?? roadmaps[0] ?? null;

  const tasks = tskSnap
    ? tskSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<RoadmapTaskRecord, 'id'>) }))
        .sort((a, b) => a.dayNumber - b.dayNumber)
    : [];

  const topicProgress: Record<string, TopicProgressRecord> = {};
  tpSnap?.docs.forEach((d) => {
    const data = d.data() as TopicProgressRecord;
    topicProgress[data.topicId] = data;
  });

  const testAttempts = attSnap
    ? attSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<TestAttemptRecord, 'id'>) }))
        .sort((a, b) => {
          const ta = (a.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
          const tb = (b.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
          return tb - ta;
        })
    : [];

  const bookmarks = bmSnap
    ? bmSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BookmarkRecord, 'id'>) }))
    : [];

  const pyqProgress: Record<string, PyqProgressRecord> = {};
  pyqSnap?.docs.forEach((d) => {
    const data = d.data() as PyqProgressRecord;
    pyqProgress[data.pyqId] = data;
  });

  const studySessions = ssSnap
    ? ssSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<StudySessionRecord, 'id'>) }))
        .sort((a, b) => a.dateStr.localeCompare(b.dateStr))
    : [];

  const customContent = ccSnap
    ? ccSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<CustomContentRecord, 'id'>),
      }))
    : [];

  return {
    roadmap: activeRoadmap,
    tasks,
    topicProgress,
    testAttempts,
    bookmarks,
    pyqProgress,
    studySessions,
    customContent,
    deniedPaths,
  };
}

export async function toggleRoadmapTaskDoc(
  uid: string,
  taskId: string,
  completed: boolean
): Promise<void> {
  const activeUid = await requireAuthedUid(uid);
  const path = `users/${activeUid}/roadmapTasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'users', activeUid, 'roadmapTasks', taskId), {
      completed,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setRoadmapPausedDoc(
  uid: string,
  roadmapId: string,
  isPaused: boolean
): Promise<void> {
  const activeUid = await requireAuthedUid(uid);
  try {
    await updateDoc(doc(db, 'users', activeUid, 'roadmaps', roadmapId), {
      isPaused,
      updatedAt: serverTimestamp(),
    });
    await updateUserProfileFields(activeUid, { isPaused });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${activeUid}/roadmaps/${roadmapId}`);
  }
}

export async function updateRoadmapCompletedCount(
  uid: string,
  roadmapId: string,
  completedTopics: number
): Promise<void> {
  const activeUid = await requireAuthedUid(uid);
  try {
    await updateDoc(doc(db, 'users', activeUid, 'roadmaps', roadmapId), {
      completedTopics: Math.max(0, completedTopics),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${activeUid}/roadmaps/${roadmapId}`);
  }
}

export async function upsertTopicProgressDoc(
  uid: string,
  data: Omit<TopicProgressRecord, 'ownerId' | 'updatedAt'>,
  isExisting: boolean
): Promise<'extended' | 'legacy'> {
  const activeUid = await requireAuthedUid(uid);
  const docId = sanitizeId(data.topicId);
  const path = `users/${activeUid}/topicProgress/${docId}`;
  const lastVisited = (data.lastVisitedAt || new Date().toISOString()).slice(0, 40);
  const timeSpent = Math.max(0, Math.round(data.timeSpentMins));

  const coreUpdate: Record<string, unknown> = {
    completed: Boolean(data.completed),
    timeSpentMins: timeSpent,
    lastVisitedAt: lastVisited,
    updatedAt: serverTimestamp(),
  };

  const extendedFlags: Record<string, boolean> = {};
  if (typeof data.notesOpened === 'boolean') extendedFlags.notesOpened = data.notesOpened;
  if (typeof data.lecturesWatched === 'boolean') extendedFlags.lecturesWatched = data.lecturesWatched;
  if (typeof data.animationViewed === 'boolean') extendedFlags.animationViewed = data.animationViewed;
  if (typeof data.practiceAttempted === 'boolean') extendedFlags.practiceAttempted = data.practiceAttempted;
  const hasExtended = Object.keys(extendedFlags).length > 0;

  const coreCreate: Record<string, unknown> = {
    ownerId: activeUid,
    paperCode: data.paperCode.slice(0, 8),
    subjectId: data.subjectId.slice(0, 128),
    chapterId: (data.chapterId || '').slice(0, 128),
    topicId: data.topicId.slice(0, 128),
    ...coreUpdate,
  };

  const targetRef = doc(db, 'users', activeUid, 'topicProgress', docId);
  try {
    if (isExisting) {
      await updateDoc(targetRef, { ...coreUpdate, ...extendedFlags });
    } else {
      await setDoc(targetRef, { ...coreCreate, ...extendedFlags });
    }
    return hasExtended ? 'extended' : 'legacy';
  } catch (error) {
    const rawMsg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
    const isPermErr = rawMsg.includes('permission-denied') || rawMsg.includes('missing or insufficient permissions');
    if (hasExtended && isPermErr) {
      try {
        if (isExisting) {
          await updateDoc(targetRef, coreUpdate);
        } else {
          await setDoc(targetRef, coreCreate);
        }
        return 'legacy';
      } catch (retryError) {
        handleFirestoreError(retryError, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
      }
    }
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function saveTestAttemptDoc(
  uid: string,
  attempt: Omit<TestAttemptRecord, 'id' | 'ownerId' | 'createdAt'>
): Promise<TestAttemptRecord> {
  const activeUid = await requireAuthedUid(uid);
  const attemptId = `att_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const path = `users/${activeUid}/testAttempts/${attemptId}`;
  const payload = {
    ownerId: activeUid,
    testType: attempt.testType,
    testId: attempt.testId.slice(0, 128),
    testTitle: attempt.testTitle.slice(0, 200),
    paperCode: attempt.paperCode.slice(0, 8),
    subjectId: (attempt.subjectId || '').slice(0, 128),
    topicId: (attempt.topicId || '').slice(0, 128),
    difficulty: (attempt.difficulty || 'Mixed').slice(0, 32),
    totalQuestions: attempt.totalQuestions,
    totalMarks: attempt.totalMarks,
    marksObtained: attempt.marksObtained,
    correctCount: attempt.correctCount,
    incorrectCount: attempt.incorrectCount,
    unattemptedCount: attempt.unattemptedCount,
    accuracy: attempt.accuracy,
    timeTakenSecs: Math.max(0, Math.round(attempt.timeTakenSecs)),
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', activeUid, 'testAttempts', attemptId), payload);
    return {
      ...payload,
      id: attemptId,
      createdAt: { toMillis: () => Date.now() },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function addBookmarkDoc(
  uid: string,
  input: {
    itemType: BookmarkItemType;
    itemId: string;
    paperCode: string;
    subjectName?: string;
    title: string;
    snippet?: string;
  }
): Promise<BookmarkRecord> {
  const activeUid = await requireAuthedUid(uid);
  const docId = sanitizeId(`${input.itemType}_${input.itemId}`);
  const path = `users/${activeUid}/bookmarks/${docId}`;
  const payload = {
    ownerId: activeUid,
    itemType: input.itemType,
    itemId: input.itemId.slice(0, 128),
    paperCode: input.paperCode.slice(0, 8),
    subjectName: (input.subjectName || '').slice(0, 160),
    title: input.title.slice(0, 220),
    snippet: (input.snippet || '').slice(0, 600),
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', activeUid, 'bookmarks', docId), payload);
    return { ...payload, id: docId, createdAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeBookmarkDoc(uid: string, bookmarkId: string): Promise<void> {
  const activeUid = await requireAuthedUid(uid);
  const docId = sanitizeId(bookmarkId);
  const path = `users/${activeUid}/bookmarks/${docId}`;
  try {
    await deleteDoc(doc(db, 'users', activeUid, 'bookmarks', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function savePyqProgressDoc(
  uid: string,
  pyqId: string,
  paperCode: string,
  subjectId: string,
  examYear: number,
  isCorrect: boolean,
  selectedAnswer: string,
  isExisting: boolean
): Promise<void> {
  const activeUid = await requireAuthedUid(uid);
  const docId = sanitizeId(pyqId);
  const path = `users/${activeUid}/pyqProgress/${docId}`;
  try {
    if (isExisting) {
      await updateDoc(doc(db, 'users', activeUid, 'pyqProgress', docId), {
        isCorrect,
        selectedAnswer: selectedAnswer.slice(0, 120),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'users', activeUid, 'pyqProgress', docId), {
        ownerId: activeUid,
        pyqId: docId,
        paperCode: paperCode.slice(0, 8),
        subjectId: subjectId.slice(0, 128),
        examYear,
        isCorrect,
        selectedAnswer: selectedAnswer.slice(0, 120),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function recordStudySessionDelta(
  uid: string,
  addMinutes: number,
  addTasksCompleted: number,
  existingSession: StudySessionRecord | undefined
): Promise<StudySessionRecord> {
  const activeUid = await requireAuthedUid(uid);
  const dateStr = getTodayDateStr();
  const docId = sanitizeId(`ss_${dateStr}`);
  const nextMinutes = Math.min(1440, Math.max(0, (existingSession?.minutes ?? 0) + addMinutes));
  const nextTasks = Math.min(500, Math.max(0, (existingSession?.tasksCompleted ?? 0) + addTasksCompleted));

  try {
    if (existingSession) {
      await updateDoc(doc(db, 'users', activeUid, 'studySessions', docId), {
        minutes: nextMinutes,
        tasksCompleted: nextTasks,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'users', activeUid, 'studySessions', docId), {
        ownerId: activeUid,
        dateStr,
        minutes: nextMinutes,
        tasksCompleted: nextTasks,
        updatedAt: serverTimestamp(),
      });
    }
    return { id: docId, ownerId: activeUid, dateStr, minutes: nextMinutes, tasksCompleted: nextTasks };
  } catch (error) {
    handleFirestoreError(error, existingSession ? OperationType.UPDATE : OperationType.CREATE, `users/${activeUid}/studySessions/${docId}`);
  }
}

export async function resetLearningProgress(uid: string): Promise<void> {
  const activeUid = await requireAuthedUid(uid);
  try {
    const [tpSnap, tskSnap] = await Promise.all([
      getDocs(query(collection(db, 'users', activeUid, 'topicProgress'), where('ownerId', '==', activeUid), limit(1000))),
      getDocs(query(collection(db, 'users', activeUid, 'roadmapTasks'), where('ownerId', '==', activeUid), limit(1500))),
    ]);

    let batch = writeBatch(db);
    const batches: ReturnType<typeof writeBatch>[] = [batch];
    let opCount = 0;
    const ensureBatch = () => {
      if (opCount >= 400) {
        batch = writeBatch(db);
        batches.push(batch);
        opCount = 0;
      }
      opCount++;
      return batch;
    };

    tpSnap.docs.forEach((d) => {
      ensureBatch().delete(d.ref);
    });
    tskSnap.docs.forEach((d) => {
      ensureBatch().update(d.ref, { completed: false, updatedAt: serverTimestamp() });
    });

    for (const b of batches) {
      await b.commit();
    }
    await updateUserProfileFields(activeUid, { studyHoursTotal: 0, streakDays: 0 });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${activeUid}/topicProgress`);
  }
}

// --- Admin Only Operations ---
export async function fetchAllStudentsAdmin(): Promise<UserProfile[]> {
  await requireAuthedUid();
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(100)));
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function createCustomContentDoc(
  authorId: string,
  input: Omit<CustomContentRecord, 'id' | 'authorId' | 'createdAt' | 'updatedAt'>
): Promise<CustomContentRecord> {
  const activeUid = await requireAuthedUid(authorId);
  const id = `cc_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const payload = {
    authorId: activeUid,
    contentType: input.contentType,
    paperCode: input.paperCode.slice(0, 8),
    subjectId: input.subjectId.slice(0, 128),
    topicId: (input.topicId || '').slice(0, 128),
    examYear: input.examYear ?? new Date().getFullYear() - 1,
    questionType: input.questionType ?? 'MCQ',
    difficulty: input.difficulty ?? 'GATE Level',
    marks: input.marks ?? 1,
    negativeMarks: input.questionType === 'MCQ' ? (input.negativeMarks ?? 0.33) : 0,
    title: input.title.trim().slice(0, 240),
    body: input.body.trim().slice(0, 4000),
    options: (input.options ?? []).slice(0, 6).map((o) => o.slice(0, 400)),
    correctAnswer: (input.correctAnswer ?? '').trim().slice(0, 200),
    solution: (input.solution ?? '').trim().slice(0, 4000),
    isVerifiedOfficial: Boolean(input.isVerifiedOfficial),
    source: (input.source ?? '').trim().slice(0, 300),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'customContent', id), payload);
    return { ...payload, id, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `customContent/${id}`);
  }
}

export async function deleteCustomContentDoc(id: string): Promise<void> {
  await requireAuthedUid();
  try {
    await deleteDoc(doc(db, 'customContent', sanitizeId(id)));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `customContent/${id}`);
  }
}

// --- Year-wise PYQ PDF Document Library ---
const MAX_PDF_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

export function validatePdfFile(file: File): string | null {
  const lower = file.name.toLowerCase();
  const isPdfMime = file.type === 'application/pdf';
  const isPdfExt = lower.endsWith('.pdf');
  if (!isPdfMime && !isPdfExt) {
    return 'Only valid PDF (.pdf) documents are allowed.';
  }
  if (file.size === 0) {
    return 'The selected PDF file is empty.';
  }
  if (file.size > MAX_PDF_SIZE_BYTES) {
    return 'PDF file size must be 25 MB or smaller.';
  }
  return null;
}

export function validateHttpsPdfUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return 'Please provide a PDF URL or upload a PDF file.';
  if (trimmed.length > 2000) return 'PDF URL is too long (maximum 2000 characters).';
  if (!trimmed.startsWith('https://')) {
    return 'PDF URL must start with https:// for security.';
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return 'PDF URL must use HTTPS.';
    }
    return null;
  } catch {
    return 'Please enter a valid HTTPS URL.';
  }
}

export async function uploadPyqPdfFile(
  file: File,
  paperCode: string,
  examinationYear: number,
  documentType: PyqDocumentType,
  onProgress?: (percent: number) => void
): Promise<{ pdfUrl: string; storagePath: string }> {
  const validationError = validatePdfFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const cleanCode = sanitizeId(paperCode.toUpperCase()).slice(0, 8) || 'CS';
  const safeYear = Math.max(1990, Math.min(2100, Math.round(examinationYear)));
  const storagePath = `pyq_pdfs/${cleanCode}/${safeYear}/${documentType}_${Date.now()}.pdf`;
  const fileRef = storageRef(storage, storagePath);

  return new Promise((resolve, reject) => {
    const task = uploadBytesResumable(fileRef, file, {
      contentType: 'application/pdf',
      customMetadata: {
        paperCode: cleanCode,
        examinationYear: String(safeYear),
        documentType,
      },
    });

    task.on(
      'state_changed',
      (snap) => {
        if (onProgress && snap.totalBytes > 0) {
          onProgress(Math.round((snap.bytesTransferred / snap.totalBytes) * 100));
        }
      },
      (err) => {
        console.error('Firebase Storage upload error:', err);
        reject(
          new Error(
            'Could not upload PDF to Firebase Storage. Verify Storage is enabled in Firebase Console with admin upload rules, or paste a verified https:// PDF URL instead.'
          )
        );
      },
      async () => {
        try {
          const pdfUrl = await getDownloadURL(task.snapshot.ref);
          resolve({ pdfUrl, storagePath });
        } catch (err) {
          console.error('Failed to obtain download URL:', err);
          reject(new Error('Upload finished, but the PDF download URL could not be retrieved.'));
        }
      }
    );
  });
}

export async function deletePyqPdfFromStorage(storagePath?: string): Promise<void> {
  if (!storagePath || !storagePath.trim()) return;
  try {
    await deleteObject(storageRef(storage, storagePath));
  } catch (err) {
    console.warn('Could not delete old PDF from Storage (may already be removed):', err);
  }
}

export async function fetchPyqDocuments(
  paperCode?: string,
  loadAllAdmin = false
): Promise<PyqDocumentRecord[]> {
  await requireAuthedUid();
  try {
    const colRef = collection(db, 'pyqDocuments');
    const q = loadAllAdmin
      ? query(colRef, limit(250))
      : query(colRef, where('paperCode', '==', (paperCode || 'CS').slice(0, 8)), limit(150));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({
        ...(d.data() as PyqDocumentRecord),
        paperId: d.id,
      }))
      .sort((a, b) => {
        if (b.examinationYear !== a.examinationYear) return b.examinationYear - a.examinationYear;
        if (a.paperCode !== b.paperCode) return a.paperCode.localeCompare(b.paperCode);
        return a.documentType.localeCompare(b.documentType);
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'pyqDocuments');
  }
}

export async function createPyqDocumentDoc(
  authorId: string,
  input: Omit<PyqDocumentRecord, 'paperId' | 'authorId' | 'uploadedAt' | 'updatedAt'>
): Promise<PyqDocumentRecord> {
  const activeUid = await requireAuthedUid(authorId);
  const urlErr = validateHttpsPdfUrl(input.pdfUrl);
  if (urlErr) throw new Error(urlErr);
  if (input.sourceUrl && input.sourceUrl.trim()) {
    const srcErr = validateHttpsPdfUrl(input.sourceUrl);
    if (srcErr) throw new Error(`Source URL: ${srcErr}`);
  }

  const cleanCode = sanitizeId(input.paperCode.toUpperCase()).slice(0, 8);
  const safeYear = Math.max(1990, Math.min(2100, Math.round(input.examinationYear)));
  const cleanSet = (input.paperSet || cleanCode).trim().toUpperCase().slice(0, 16);
  const paperId = sanitizeId(`pyq_${cleanCode}_${safeYear}_${input.documentType}_${Date.now()}`);
  let sourceDomain = input.sourceDomain || '';
  if (!sourceDomain) {
    try {
      sourceDomain = new URL(input.pdfUrl.trim()).hostname.slice(0, 200);
    } catch {
      sourceDomain = '';
    }
  }

  const payload: Record<string, unknown> = {
    paperId,
    authorId: activeUid,
    branch: input.branch.trim().slice(0, 160),
    paperCode: cleanCode,
    paperSet: cleanSet,
    examinationYear: safeYear,
    documentType: input.documentType,
    documentTitle: input.documentTitle.trim().slice(0, 240),
    pdfUrl: input.pdfUrl.trim().slice(0, 2000),
    isVerifiedOfficial: Boolean(input.isVerifiedOfficial),
    sourceUrl: (input.sourceUrl ?? '').trim().slice(0, 2000),
    sourceDomain: sourceDomain.slice(0, 200),
    verificationStatus: input.verificationStatus ?? (input.isVerifiedOfficial ? 'verified_official' : 'pending_review'),
    lastCheckedAt: (input.lastCheckedAt || new Date().toISOString()).slice(0, 64),
    isBroken: Boolean(input.isBroken ?? false),
    uploadedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (input.storagePath) {
    payload.storagePath = input.storagePath.slice(0, 300);
  }
  if (input.httpStatus !== undefined) {
    payload.httpStatus = Math.max(0, Math.min(599, Math.round(input.httpStatus)));
  }
  if (input.fileSizeBytes !== undefined) {
    payload.fileSizeBytes = Math.max(0, Math.round(input.fileSizeBytes));
  }

  try {
    await setDoc(doc(db, 'pyqDocuments', paperId), payload);
    return {
      paperId,
      authorId: activeUid,
      branch: payload.branch as string,
      paperCode: cleanCode,
      paperSet: cleanSet,
      examinationYear: safeYear,
      documentType: input.documentType,
      documentTitle: payload.documentTitle as string,
      pdfUrl: payload.pdfUrl as string,
      storagePath: input.storagePath,
      isVerifiedOfficial: Boolean(input.isVerifiedOfficial),
      sourceUrl: payload.sourceUrl as string,
      sourceDomain: payload.sourceDomain as string,
      verificationStatus: payload.verificationStatus as PyqDocumentRecord['verificationStatus'],
      lastCheckedAt: payload.lastCheckedAt as string,
      isBroken: Boolean(payload.isBroken),
      httpStatus: input.httpStatus,
      fileSizeBytes: input.fileSizeBytes,
      uploadedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `pyqDocuments/${paperId}`);
  }
}

export async function updatePyqDocumentDoc(
  paperId: string,
  updates: Partial<
    Pick<
      PyqDocumentRecord,
      | 'branch'
      | 'paperCode'
      | 'paperSet'
      | 'examinationYear'
      | 'documentType'
      | 'documentTitle'
      | 'pdfUrl'
      | 'storagePath'
      | 'isVerifiedOfficial'
      | 'sourceUrl'
      | 'sourceDomain'
      | 'verificationStatus'
      | 'lastCheckedAt'
      | 'isBroken'
      | 'httpStatus'
      | 'fileSizeBytes'
    >
  >
): Promise<void> {
  await requireAuthedUid();
  if (updates.pdfUrl !== undefined) {
    const urlErr = validateHttpsPdfUrl(updates.pdfUrl);
    if (urlErr) throw new Error(urlErr);
  }
  if (updates.sourceUrl !== undefined && updates.sourceUrl.trim()) {
    const srcErr = validateHttpsPdfUrl(updates.sourceUrl);
    if (srcErr) throw new Error(`Source URL: ${srcErr}`);
  }

  const safeId = sanitizeId(paperId);
  const safe: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.branch !== undefined) safe.branch = updates.branch.trim().slice(0, 160);
  if (updates.paperCode !== undefined) safe.paperCode = sanitizeId(updates.paperCode.toUpperCase()).slice(0, 8);
  if (updates.paperSet !== undefined) safe.paperSet = updates.paperSet.trim().toUpperCase().slice(0, 16);
  if (updates.examinationYear !== undefined) safe.examinationYear = Math.max(1990, Math.min(2100, Math.round(updates.examinationYear)));
  if (updates.documentType !== undefined) safe.documentType = updates.documentType;
  if (updates.documentTitle !== undefined) safe.documentTitle = updates.documentTitle.trim().slice(0, 240);
  if (updates.pdfUrl !== undefined) safe.pdfUrl = updates.pdfUrl.trim().slice(0, 2000);
  if (updates.storagePath !== undefined) safe.storagePath = updates.storagePath.slice(0, 300);
  if (updates.isVerifiedOfficial !== undefined) safe.isVerifiedOfficial = Boolean(updates.isVerifiedOfficial);
  if (updates.sourceUrl !== undefined) safe.sourceUrl = updates.sourceUrl.trim().slice(0, 2000);
  if (updates.sourceDomain !== undefined) safe.sourceDomain = updates.sourceDomain.trim().slice(0, 200);
  if (updates.verificationStatus !== undefined) safe.verificationStatus = updates.verificationStatus;
  if (updates.lastCheckedAt !== undefined) safe.lastCheckedAt = updates.lastCheckedAt.slice(0, 64);
  if (updates.isBroken !== undefined) safe.isBroken = Boolean(updates.isBroken);
  if (updates.httpStatus !== undefined) safe.httpStatus = Math.max(0, Math.min(599, Math.round(updates.httpStatus)));
  if (updates.fileSizeBytes !== undefined) safe.fileSizeBytes = Math.max(0, Math.round(updates.fileSizeBytes));

  try {
    await updateDoc(doc(db, 'pyqDocuments', safeId), safe);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `pyqDocuments/${safeId}`);
  }
}

export async function deletePyqDocumentDoc(
  paperId: string,
  storagePath?: string
): Promise<void> {
  await requireAuthedUid();
  const safeId = sanitizeId(paperId);
  try {
    await deleteDoc(doc(db, 'pyqDocuments', safeId));
    await deletePyqPdfFromStorage(storagePath);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `pyqDocuments/${safeId}`);
  }
}

export async function saveDiscoveredPyqBatch(
  authorId: string,
  candidates: PyqDocumentRecord[]
): Promise<number> {
  const activeUid = await requireAuthedUid(authorId);
  let savedCount = 0;
  for (let i = 0; i < candidates.length; i += 200) {
    const chunk = candidates.slice(i, i + 200);
    const batch = writeBatch(db);
    for (const docItem of chunk) {
      if (validateHttpsPdfUrl(docItem.pdfUrl)) continue;
      const safeId = sanitizeId(docItem.paperId).slice(0, 128);
      const ref = doc(db, 'pyqDocuments', safeId);
      batch.set(ref, {
        paperId: safeId,
        authorId: activeUid,
        branch: docItem.branch.trim().slice(0, 160),
        paperCode: docItem.paperCode.toUpperCase().slice(0, 8),
        paperSet: (docItem.paperSet || docItem.paperCode).toUpperCase().slice(0, 16),
        examinationYear: Math.max(1990, Math.min(2100, Math.round(docItem.examinationYear))),
        documentType: docItem.documentType,
        documentTitle: docItem.documentTitle.trim().slice(0, 240),
        pdfUrl: docItem.pdfUrl.trim().slice(0, 2000),
        isVerifiedOfficial: Boolean(docItem.isVerifiedOfficial),
        sourceUrl: (docItem.sourceUrl || '').trim().slice(0, 2000),
        sourceDomain: (docItem.sourceDomain || '').trim().slice(0, 200),
        verificationStatus: docItem.verificationStatus || (docItem.isVerifiedOfficial ? 'verified_official' : 'pending_review'),
        lastCheckedAt: (docItem.lastCheckedAt || new Date().toISOString()).slice(0, 64),
        isBroken: Boolean(docItem.isBroken ?? false),
        uploadedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      savedCount++;
    }
    await batch.commit();
  }
  return savedCount;
}

export interface DiscoveryApiResponse {
  discoveredAt: string;
  totalDiscovered: number;
  sources: { domain: string; ok: boolean; count: number }[];
  googleCseConfigured: boolean;
  missingGoogleEnvVars?: string[];
  googleCseMessage?: string;
  googleCseCount: number;
  documents: PyqDocumentRecord[];
}

export interface GoogleSearchApiResponse {
  configured: boolean;
  missingEnvVars: string[];
  message: string;
  searchedAt: string;
  totalFound: number;
  rejectedCount: number;
  documents: PyqDocumentRecord[];
}

async function getProtectedAuthHeaders(): Promise<Record<string, string>> {
  await auth.authStateReady();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const user = auth.currentUser;
  if (user) {
    const token = await user.getIdToken();
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export async function triggerPyqDiscoveryApi(params: {
  paperCode?: string;
  year?: number;
  useGoogleSearch?: boolean;
}): Promise<DiscoveryApiResponse> {
  const headers = await getProtectedAuthHeaders();
  const res = await fetch('/api/pyq/discover', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || 'Discovery service returned an error.');
  }
  return (await res.json()) as DiscoveryApiResponse;
}

export async function triggerGoogleSearchApi(params: {
  paperCode: string;
  year: number;
  docType?: 'all' | 'question_paper' | 'answer_key';
}): Promise<GoogleSearchApiResponse> {
  const headers = await getProtectedAuthHeaders();
  const res = await fetch('/api/pyq/google-search', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || 'Google Search discovery service returned an error.');
  }
  return (await res.json()) as GoogleSearchApiResponse;
}

export async function verifyPyqUrlsApi(urls: string[]): Promise<{
  checkedAt: string;
  results: { url: string; ok: boolean; isPdf: boolean; status: number; contentLength: number }[];
}> {
  const headers = await getProtectedAuthHeaders();
  const res = await fetch('/api/pyq/verify', {
    method: 'POST',
    headers,
    body: JSON.stringify({ urls }),
  });
  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || 'PDF verification service returned an error.');
  }
  return (await res.json()) as {
    checkedAt: string;
    results: { url: string; ok: boolean; isPdf: boolean; status: number; contentLength: number }[];
  };
}

export function isOfficialProxyEligible(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:') return false;
    const h = u.hostname.toLowerCase();
    return (
      h.endsWith('.iitm.ac.in') ||
      h.endsWith('.iitg.ac.in') ||
      h.endsWith('.iisc.ac.in') ||
      h.endsWith('.iitk.ac.in') ||
      h.endsWith('.iitkgp.ac.in') ||
      h.endsWith('.iitd.ac.in') ||
      h.endsWith('.iitb.ac.in') ||
      h.endsWith('.iitr.ac.in') ||
      h.endsWith('.iitbhilai.ac.in') ||
      h.endsWith('.gov.in') ||
      h.endsWith('.nic.in')
    );
  } catch {
    return false;
  }
}

export function buildPdfPreviewUrl(rawUrl: string): string {
  if (isOfficialProxyEligible(rawUrl)) {
    return `/api/pyq/pdf?url=${encodeURIComponent(rawUrl)}`;
  }
  return rawUrl;
}

export function buildPdfDownloadUrl(rawUrl: string): string {
  if (isOfficialProxyEligible(rawUrl)) {
    return `/api/pyq/pdf?url=${encodeURIComponent(rawUrl)}&download=1`;
  }
  return rawUrl;
}


