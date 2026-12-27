import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

export const OperationType = Object.freeze({
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
});

/**
 * Structured FirestoreErrorInfo logger & error thrower
 */
export function handleFirestoreError(error, operationType, path = null) {
  const u = auth.currentUser;
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: u?.uid ?? null,
      email: u?.email ?? null,
      emailVerified: u?.emailVerified ?? null,
      isAnonymous: u?.isAnonymous ?? null,
      tenantId: u?.tenantId ?? null,
      providerInfo:
        u?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function getStandaloneUrl() {
  const url = new URL(window.location.href);
  if (url.hostname === '127.0.0.1') {
    url.hostname = 'localhost';
  }
  return url.toString();
}

export function isEmbeddedPreview() {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

const POPUP_FALLBACK_CODES = new Set([
  'auth/popup-blocked',
  'auth/popup-closed-by-user',
  'auth/cancelled-popup-request',
  'auth/unauthorized-domain',
]);

/**
 * Google Sign-In via signInWithPopup with 127.0.0.1 normalization and embedded-iframe fallback metadata.
 */
export async function signInWithGoogle() {
  const currentUrl = new URL(window.location.href);
  if (currentUrl.hostname === '127.0.0.1') {
    currentUrl.hostname = 'localhost';
    window.location.replace(currentUrl.toString());
    return { redirected: true, user: null, needsExternalBrowser: false };
  }

  const provider = new GoogleAuthProvider();
  try {
    const result = await signInWithPopup(auth, provider);
    return { user: result.user, redirected: false, needsExternalBrowser: false };
  } catch (err) {
    const code = err?.code || '';
    const needsExternalBrowser = isEmbeddedPreview() || POPUP_FALLBACK_CODES.has(code);
    return {
      user: null,
      redirected: false,
      needsExternalBrowser,
      errorCode: code,
      errorMessage: err?.message || 'Não foi possível concluir o login com Google.',
    };
  }
}

export async function signOutUser() {
  await signOut(auth);
}
