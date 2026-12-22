# GateZ Firestore Security Specification

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every student subcollection document (`/users/{userId}/roadmaps`, `roadmapTasks`, `topicProgress`, `testAttempts`, `bookmarks`, `pyqProgress`, `studySessions`) must have `ownerId == userId == request.auth.uid`. No student can read, list, create, update, or delete another student's records.
2. **PII Protection**: Student profile documents (`/users/{userId}`) store `email` and `fullName`. Read access is restricted strictly to `isOwner(userId) || isAdmin()`. List queries on `/users` are restricted to `isAdmin()` only.
3. **Anti-Privilege Escalation**: Newly created user profiles must set `role == 'student'`. Users cannot modify `role`, `uid`, or `createdAt` on update. Admin access requires either a trusted document in `/admins/{uid}` or verified email matching the bootstrapped admin account (`request.auth.token.email_verified == true && request.auth.token.email == 'pydavarshitha5@gmail.com'`).
4. **Immutable Test Attempts**: Submitted `testAttempts` are terminal audit records. Students may create attempts but cannot modify or delete them after submission.
5. **Admin-Only Shared Catalog Writes**: `/customContent` (official PYQs, curated questions, and syllabus notes) is readable by signed-in users, but create, update, and delete operations require `isAdmin()`.
6. **Temporal & Structural Integrity**: All `createdAt` and `updatedAt` timestamps must equal `request.time` (via `serverTimestamp()`). Every string field has an explicit `.size()` bound. Every document ID matches `^[a-zA-Z0-9_\-]+$` (max 128 chars).

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Self-Assigned Admin**: Create `/users/u1` with `{ role: 'admin', ... }`.
2. **Shadow Field Injection**: Update `/users/u1` with `{ fullName: 'Bob', isVerified: true }`.
3. **Role Escalation Update**: Update `/users/u1` changing `role` from `'student'` to `'admin'`.
4. **Cross-User Profile Read**: User `u2` calls `getDoc('/users/u1')`.
5. **Cross-User Task Read/List**: User `u2` lists `/users/u1/roadmapTasks`.
6. **Spoofed Owner ID**: User `u1` creates `/users/u1/bookmarks/b1` with `ownerId: 'u2'`.
7. **Tampering Submitted Test Score**: User `u1` updates `/users/u1/testAttempts/a1` changing `marksObtained` to `100`.
8. **Deleting Historical Test Attempt**: User `u1` deletes `/users/u1/testAttempts/a1`.
9. **Spoofed Admin Email (Unverified)**: User with email matching admin and `email_verified: false` attempts to create `/customContent/c1`.
10. **Non-Admin PYQ Injection**: Regular student creates `/customContent/c1` with `isVerifiedOfficial: true`.
11. **ID Poisoning**: Create `/users/u1/bookmarks/bad$id$with$spaces!`.
12. **Client-Forged Timestamp / Oversized String**: Create `/users/u1/bookmarks/b2` with `createdAt: new Date(2000,0,1)` and a 5,000-character `title`.
