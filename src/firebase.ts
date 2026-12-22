import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  setPersistence,
} from 'firebase/auth';
import { doc, getDocFromServer, initializeFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
const firestoreSettings = {
  experimentalForceLongPolling: true,
};
export const db = initializeFirestore(
  app,
  firestoreSettings,
  firebaseConfig.firestoreDatabaseId || '(default)'
);
export const auth = getAuth(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Explicitly persist user sessions across refreshes and browser reopens
void setPersistence(auth, browserLocalPersistence).catch((err) => {
  console.warn('Auth persistence fallback active:', err);
});

export const BOOTSTRAPPED_ADMIN_EMAIL = 'pydavarshitha5@gmail.com';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export interface FirestoreDiagnostic {
  message: string;
  consoleUrl: string;
  consoleLabel: string;
}

/**
 * Runs a single read-only REST probe using the signed-in user's ID token ONLY when the
 * Firestore Web SDK reports "client is offline" or "unavailable", so we can show the
 * exact server-side cause (missing database, disabled API, blocked key, rules, or network).
 */
export async function diagnoseFirestoreFailure(uid: string): Promise<FirestoreDiagnostic> {
  const projectId = firebaseConfig.projectId;
  const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
  const firestoreConsoleUrl = `https://console.firebase.google.com/project/${projectId}/firestore`;

  try {
    const idToken = await auth.currentUser?.getIdToken();
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbId)}/documents/users/${encodeURIComponent(uid)}?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
    const res = await fetch(url, {
      method: 'GET',
      headers: idToken ? { Authorization: `Bearer ${idToken}` } : undefined,
      signal: AbortSignal.timeout(8000),
    });

    if (res.ok) {
      return {
        message: `Firestore (${projectId} / ${dbId}) is reachable, but the browser's live Firestore stream stalled. Please reload the page or disable ad-blockers/VPNs interfering with firestore.googleapis.com.`,
        consoleUrl: firestoreConsoleUrl,
        consoleLabel: 'Open Firestore Console',
      };
    }

    let bodyText = '';
    let errorStatus = '';
    let errorReason = '';
    try {
      const json = (await res.json()) as {
        error?: {
          message?: string;
          status?: string;
          details?: { reason?: string }[];
        };
      };
      bodyText = json.error?.message || '';
      errorStatus = json.error?.status || '';
      errorReason = json.error?.details?.find((d) => d.reason)?.reason || '';
    } catch {
      bodyText = '';
    }

    const combined = `${errorStatus} ${errorReason} ${bodyText}`.toLowerCase();

    if (
      res.status === 404 &&
      (combined.includes('does not exist') || combined.includes('database') || errorStatus === 'NOT_FOUND')
    ) {
      if (combined.includes('document') && combined.includes('not found')) {
        return {
          message: `Firestore (${projectId} / ${dbId}) is reachable, but the browser's live Firestore stream could not connect. Disable any blocker/VPN on firestore.googleapis.com and click Retry Connection.`,
          consoleUrl: firestoreConsoleUrl,
          consoleLabel: 'Open Firestore Console',
        };
      }
      return {
        message: `The Firestore database "${dbId}" has not been created yet in project "${projectId}". Open Firebase Console → Build → Firestore Database → Create database, then click Retry Connection.`,
        consoleUrl: firestoreConsoleUrl,
        consoleLabel: 'Create Firestore Database',
      };
    }

    if (errorReason === 'SERVICE_DISABLED' || combined.includes('has not been used in project') || combined.includes('api is disabled')) {
      return {
        message: `The Cloud Firestore API (firestore.googleapis.com) is disabled for project "${projectId}". Enable it in Google Cloud Console, wait 1–2 minutes, then click Retry Connection.`,
        consoleUrl: `https://console.cloud.google.com/apis/library/firestore.googleapis.com?project=${projectId}`,
        consoleLabel: 'Enable Cloud Firestore API',
      };
    }

    if (errorReason.startsWith('API_KEY_')) {
      return {
        message: `Your Firebase Web API key blocks Firestore requests (${errorReason}). Check API key restrictions in Google Cloud Console for project "${projectId}".`,
        consoleUrl: `https://console.cloud.google.com/apis/credentials?project=${projectId}`,
        consoleLabel: 'Check API Key Restrictions',
      };
    }

    if (res.status === 403) {
      return {
        message: `Firestore (${projectId} / ${dbId}) is online, but access was denied (${bodyText || 'Missing or insufficient permissions'}). Publish firestore.rules in Firebase Console → Firestore Database → Rules.`,
        consoleUrl: `https://console.firebase.google.com/project/${projectId}/firestore/rules`,
        consoleLabel: 'Open Firestore Rules',
      };
    }

    return {
      message: `Firestore (${projectId} / ${dbId}) returned HTTP ${res.status}: ${bodyText || errorStatus || 'Connection failed'}.`,
      consoleUrl: firestoreConsoleUrl,
      consoleLabel: 'Open Firestore Console',
    };
  } catch {
    return {
      message: `Your browser could not connect to firestore.googleapis.com for "${projectId}". Check your internet connection, VPN, firewall, or browser extensions (ad/tracker blockers).`,
      consoleUrl: firestoreConsoleUrl,
      consoleLabel: 'Open Firestore Console',
    };
  }
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error) {
      const msg = error.message.toLowerCase();
      if (msg.includes('permission-denied') || msg.includes('missing or insufficient permissions')) {
        // Reaching Firestore rules confirms the database exists and is online.
        return;
      }
      if (msg.includes('the client is offline') || msg.includes('unavailable')) {
        const dbLabel = firebaseConfig.firestoreDatabaseId || '(default)';
        console.warn(
          `Firestore (${firebaseConfig.projectId} / ${dbLabel}) is unreachable. Ensure the Cloud Firestore database is created in Firebase Console and your network allows access to firestore.googleapis.com.`
        );
      }
    }
  }
}

void testConnection();
