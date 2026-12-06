import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets.readonly',
  'https://www.googleapis.com/auth/drive.readonly',
];

const provider = new GoogleAuthProvider();
for (const scope of WORKSPACE_SCOPES) {
  provider.addScope(scope);
}
provider.setCustomParameters({
  prompt: 'consent',
  access_type: 'online',
});

let isSigningIn = false;
let cachedAccessToken: string | null = null;

export function initGoogleWorkspaceAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthCleared?: (user: User | null) => void
) {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user && cachedAccessToken) {
      onAuthSuccess?.(user, cachedAccessToken);
    } else if (!user) {
      cachedAccessToken = null;
      onAuthCleared?.(null);
    } else if (!isSigningIn) {
      // Token is strictly in-memory; prompt re-auth if page reloaded without token
      cachedAccessToken = null;
      onAuthCleared?.(user);
    }
  });
}

function formatFirebaseAuthError(err: unknown): Error {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  switch (code) {
    case 'auth/unauthorized-domain':
      return new Error(
        `دامنه فعلی (${origin}) در فهرست دامنه‌های مجاز Firebase Auth ثبت نشده است (auth/unauthorized-domain). از URL رسمی پیش‌نمایش/اپلیکیشن یا بخش بارگذاری CSV/XLSX در پایین استفاده کنید.`
      );
    case 'auth/popup-blocked':
      return new Error(
        'مرورگر پنجره ورود گوگل (Popup) را مسدود کرده است. لطفاً Pop-up را برای این صفحه مجاز کنید و دوباره تلاش کنید.'
      );
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return new Error('پنجره ورود گوگل پیش از تکمیل احراز هویت بسته شد.');
    case 'auth/network-request-failed':
      return new Error('خطای شبکه در ارتباط با سرویس احراز هویت گوگل. اتصال اینترنت خود را بررسی کنید.');
    default:
      return err instanceof Error
        ? err
        : new Error('خطای ناشناخته در ورود با حساب گوگل.');
  }
}

export async function signInWithGoogleWorkspace(): Promise<{
  user: User;
  accessToken: string;
}> {
  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('توکن دسترسی Google Sheets/Drive دریافت نشد. لطفاً مجدداً مجوز را تایید کنید.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (err: unknown) {
    throw formatFirebaseAuthError(err);
  } finally {
    isSigningIn = false;
  }
}

export function getInMemoryAccessToken(): string | null {
  return cachedAccessToken;
}

export function clearInMemoryAccessToken(): void {
  cachedAccessToken = null;
}

export async function signOutGoogleWorkspace(): Promise<void> {
  await auth.signOut();
  cachedAccessToken = null;
}
