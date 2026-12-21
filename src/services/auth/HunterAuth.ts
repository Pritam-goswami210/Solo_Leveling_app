// ---------------------------------------------------------------------------
// HUNTER AUTHENTICATION SERVICE (V2)
//
// Target: Firebase Authentication (Google Sign-In + Email/Password).
// Baseline: the no-cost Spark plan. No paid custom auth server is required.
//
// IMPORTANT — NO FABRICATED CREDENTIALS
// -------------------------------------
// Firebase project configuration is supplied by the app owner via environment
// variables. When it is absent this module degrades cleanly to a
// `configured === false` state and the UI shows a clear setup message instead
// of pretending authentication succeeded.
//
// Setup (see FIREBASE_SETUP.md):
//   VITE_FIREBASE_API_KEY
//   VITE_FIREBASE_AUTH_DOMAIN
//   VITE_FIREBASE_PROJECT_ID
//   VITE_FIREBASE_APP_ID
//   VITE_FIREBASE_STORAGE_BUCKET   (optional)
//   VITE_FIREBASE_MESSAGING_SENDER_ID (optional)
//   VITE_FIREBASE_MEASUREMENT_ID    (optional)
// ---------------------------------------------------------------------------

export type AuthProvider = 'google' | 'password';

export type AuthStatus =
  | 'signed_out'
  | 'signed_in'
  | 'restoring'
  | 'not_configured'
  | 'error';

export interface AuthUser {
  /** Stable provider-local identifier. Never a secret. */
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  provider: AuthProvider;
  /** ISO timestamp of sign-in. */
  signedInAt: string;
}

export interface AuthResult {
  success: boolean;
  user?: AuthUser;
  /** Machine readable failure code. */
  code?: 'not_configured' | 'invalid_credentials' | 'cancelled' | 'network' | 'unknown';
  /** Safe to render directly. */
  message: string;
}

export interface AuthState {
  status: AuthStatus;
  user: AuthUser | null;
  /** True when Firebase env vars are present. */
  configured: boolean;
  /** Explanation shown when configured === false. */
  setupHint: string;
}

function readEnv(key: string): string | undefined {
  try {
    const meta = import.meta as unknown as { env?: Record<string, string | undefined> };
    return meta.env?.[key];
  } catch {
    return undefined;
  }
}

export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  measurementId?: string;
}

/**
 * Read Firebase config from environment. Returns null when any required value
 * is missing — we never invent values.
 */
export function readFirebaseConfig(): FirebaseConfig | null {
  const apiKey = readEnv('VITE_FIREBASE_API_KEY');
  const authDomain = readEnv('VITE_FIREBASE_AUTH_DOMAIN');
  const projectId = readEnv('VITE_FIREBASE_PROJECT_ID');
  const appId = readEnv('VITE_FIREBASE_APP_ID');

  if (!apiKey || !authDomain || !projectId || !appId) return null;

  return {
    apiKey,
    authDomain,
    projectId,
    appId,
    storageBucket: readEnv('VITE_FIREBASE_STORAGE_BUCKET'),
    messagingSenderId: readEnv('VITE_FIREBASE_MESSAGING_SENDER_ID'),
    measurementId: readEnv('VITE_FIREBASE_MEASUREMENT_ID'),
  };
}

export const FIREBASE_SETUP_HINT =
  'Firebase is not configured. Add VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, ' +
  'VITE_FIREBASE_PROJECT_ID and VITE_FIREBASE_APP_ID to your environment (see FIREBASE_SETUP.md), ' +
  'then rebuild. Guest mode remains available.';

const SESSION_STORAGE_KEY = 'the_system_auth_session_v1';
const GUEST_SESSION_KEY = 'the_system_guest_session_v1';

/**
 * Singleton auth service.
 *
 * Design notes:
 *  - The Firebase SDK is loaded DYNAMICALLY and only when configured, so the
 *    app never ships a hard dependency on an unconfigured provider.
 *  - The Hunter profile remains localStorage-backed; authentication only binds
 *    an identity to it. Signing out never deletes Hunter data.
 *  - Passwords are never logged and never written to localStorage.
 */
class HunterAuthService {
  private static instance: HunterAuthService | null = null;

  private state: AuthState = {
    status: 'signed_out',
    user: null,
    configured: false,
    setupHint: FIREBASE_SETUP_HINT,
  };

  private listeners: Set<(state: AuthState) => void> = new Set();
  private config: FirebaseConfig | null = null;
  private auth: any = null;

  private constructor() {
    this.config = readFirebaseConfig();
    this.state.configured = !!this.config;
    if (this.config) {
      this.state.setupHint = '';
    }
    this.restoreSession();
  }

  public static getInstance(): HunterAuthService {
    if (!HunterAuthService.instance) HunterAuthService.instance = new HunterAuthService();
    return HunterAuthService.instance;
  }

  public getState(): AuthState {
    return { ...this.state };
  }

  public subscribe(listener: (state: AuthState) => void): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => this.listeners.delete(listener);
  }

  public isConfigured(): boolean {
    return !!this.config;
  }

  private emit(): void {
    const snapshot = this.getState();
    this.listeners.forEach(fn => fn(snapshot));
  }

  private setStatus(status: AuthStatus, user: AuthUser | null = this.state.user): void {
    this.state = { ...this.state, status, user };
    this.emit();
  }

  /**
   * Lazily initialise the Firebase Auth module.
   * Returns null when unconfigured or when the SDK cannot be loaded.
   */
  private async ensureAuth(): Promise<any | null> {
    if (!this.config) return null;
    if (this.auth) return this.auth;

    try {
      // Dynamic import keeps Firebase out of the critical path and out of the
      // bundle entirely when credentials are absent.
      const appMod = await import('firebase/app');
      const authMod = await import('firebase/auth');

      const app = appMod.getApps().length
        ? appMod.getApp()
        : appMod.initializeApp(this.config as any);

      this.auth = authMod.getAuth(app);
      this.authMod = authMod;

      // Surface session restores as they happen.
      this.authMod.onAuthStateChanged(this.auth, (fbUser: any) => {
        if (fbUser) {
          this.persistSession(this.toAuthUser(fbUser, 'password'));
        } else if (this.state.status === 'signed_in') {
          this.clearSession();
        }
      });

      return this.auth;
    } catch (err) {
      console.warn('[Auth] Firebase SDK could not be loaded:', err);
      this.auth = null;
      return null;
    }
  }

  private authMod: any = null;

  private toAuthUser(fbUser: any, provider: AuthProvider): AuthUser {
    return {
      uid: String(fbUser.uid || ''),
      email: fbUser.email || null,
      displayName: fbUser.displayName || null,
      photoURL: fbUser.photoURL || null,
      provider,
      signedInAt: new Date().toISOString(),
    };
  }

  /**
   * Persist ONLY the non-sensitive identity.
   * Never tokens, never passwords, never credentials.
   */
  private persistSession(user: AuthUser): void {
    try {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(user));
    } catch {
      // ignore
    }
    this.state = { ...this.state, status: 'signed_in', user };
    this.emit();
  }

  private clearSession(): void {
    try {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // ignore
    }
    this.state = { ...this.state, status: 'signed_out', user: null };
    this.emit();
  }

  /**
   * Restore an existing session on startup.
   * NOTE: we only restore a locally-remembered identity marker; Firebase itself
   * re-validates the session on `ensureAuth()`.
   */
  private restoreSession(): void {
    if (!this.config) {
      // No provider configured: a returning guest may still enter directly.
      let guest = false;
      try {
        guest = !!localStorage.getItem(GUEST_SESSION_KEY);
      } catch {
        guest = false;
      }
      this.state.status = guest ? 'signed_in' : 'not_configured';
      if (guest) {
        this.state.user = {
          uid: 'guest-local',
          email: null,
          displayName: null,
          photoURL: null,
          provider: 'password',
          signedInAt: new Date().toISOString(),
        };
      }
      this.emit();
      return;
    }

    this.state.status = 'restoring';
    this.emit();

    try {
      const raw = localStorage.getItem(SESSION_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AuthUser;
        if (parsed && typeof parsed.uid === 'string') {
          this.state = { ...this.state, status: 'signed_in', user: parsed };
          this.emit();
          // Re-validate against Firebase in the background.
          this.ensureAuth();
          return;
        }
      }
    } catch {
      // ignore
    }

    this.state.status = 'signed_out';
    this.emit();
  }

  // -------------------------------------------------------------------------
  // Sign in / sign out
  // -------------------------------------------------------------------------

  /** Google Sign-In. */
  public async signInWithGoogle(): Promise<AuthResult> {
    if (!this.config) {
      return {
        success: false,
        code: 'not_configured',
        message: FIREBASE_SETUP_HINT,
      };
    }

    const auth = await this.ensureAuth();
    if (!auth || !this.authMod) {
      return {
        success: false,
        code: 'not_configured',
        message: FIREBASE_SETUP_HINT,
      };
    }

    try {
      const provider = new this.authMod.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const cred = await this.authMod.signInWithPopup(auth, provider);
      const user = this.toAuthUser(cred.user, 'google');
      this.persistSession(user);
      return { success: true, user, message: `Welcome, ${user.displayName || user.email || 'Hunter'}.` };
    } catch (err: any) {
      const fbCode = String(err?.code || '');
      if (fbCode.includes('popup-closed') || fbCode.includes('cancelled-popup')) {
        return { success: false, code: 'cancelled', message: 'Google sign-in was cancelled.' };
      }
      if (fbCode.includes('network') || fbCode.includes('unavailable')) {
        return { success: false, code: 'network', message: 'Network unavailable. Check your connection and retry.' };
      }
      if (fbCode.includes('invalid-credential') || fbCode.includes('wrong-password') || fbCode.includes('user-not-found')) {
        return { success: false, code: 'invalid_credentials', message: 'Those credentials were not accepted.' };
      }
      console.warn('[Auth] Google sign-in failed:', fbCode);
      return { success: false, code: 'unknown', message: 'Sign-in failed. Try again or use Guest mode.' };
    }
  }

  /** Email / password sign-in (or sign-up when `mode` is 'register'). */
  public async signInWithEmail(
    email: string,
    password: string,
    mode: 'login' | 'register' = 'login'
  ): Promise<AuthResult> {
    if (!this.config) {
      return { success: false, code: 'not_configured', message: FIREBASE_SETUP_HINT };
    }

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !password) {
      return { success: false, code: 'invalid_credentials', message: 'Identifier and cipher are both required.' };
    }
    // Never log the password. Validate shape only.
    if (password.length < 6) {
      return { success: false, code: 'invalid_credentials', message: 'Cipher must be at least 6 characters.' };
    }

    const auth = await this.ensureAuth();
    if (!auth || !this.authMod) {
      return { success: false, code: 'not_configured', message: FIREBASE_SETUP_HINT };
    }

    try {
      const cred =
        mode === 'register'
          ? await this.authMod.createUserWithEmailAndPassword(auth, trimmedEmail, password)
          : await this.authMod.signInWithEmailAndPassword(auth, trimmedEmail, password);

      const user = this.toAuthUser(cred.user, 'password');
      this.persistSession(user);
      return { success: true, user, message: `Vessel authorized. Welcome, ${user.email}.` };
    } catch (err: any) {
      const fbCode = String(err?.code || '');
      if (fbCode.includes('invalid-credential') || fbCode.includes('wrong-password') || fbCode.includes('user-not-found')) {
        return { success: false, code: 'invalid_credentials', message: 'Those credentials were not accepted.' };
      }
      if (fbCode.includes('email-already-in-use')) {
        return { success: false, code: 'invalid_credentials', message: 'That identifier is already registered. Sign in instead.' };
      }
      if (fbCode.includes('network') || fbCode.includes('unavailable')) {
        return { success: false, code: 'network', message: 'Network unavailable. Check your connection and retry.' };
      }
      if (fbCode.includes('weak-password')) {
        return { success: false, code: 'invalid_credentials', message: 'Cipher is too weak. Use at least 6 characters.' };
      }
      console.warn('[Auth] Email sign-in failed:', fbCode);
      return { success: false, code: 'unknown', message: 'Sign-in failed. Try again or use Guest mode.' };
    }
  }

  /** Password recovery. */
  public async sendPasswordReset(email: string): Promise<AuthResult> {
    if (!this.config) return { success: false, code: 'not_configured', message: FIREBASE_SETUP_HINT };

    const trimmed = email.trim().toLowerCase();
    if (!trimmed) return { success: false, code: 'invalid_credentials', message: 'Enter your identifier first.' };

    const auth = await this.ensureAuth();
    if (!auth || !this.authMod) return { success: false, code: 'not_configured', message: FIREBASE_SETUP_HINT };

    try {
      await this.authMod.sendPasswordResetEmail(auth, trimmed);
      return { success: true, message: `Recovery cipher dispatched to ${trimmed}.` };
    } catch (err: any) {
      const fbCode = String(err?.code || '');
      if (fbCode.includes('user-not-found') || fbCode.includes('invalid-credential')) {
        // Deliberately non-enumerating: do not confirm whether the account exists.
        return { success: true, message: `If ${trimmed} is registered, a recovery cipher is on its way.` };
      }
      if (fbCode.includes('network')) {
        return { success: false, code: 'network', message: 'Network unavailable. Check your connection and retry.' };
      }
      return { success: false, code: 'unknown', message: 'Could not dispatch the recovery cipher. Retry shortly.' };
    }
  }

  /**
   * Continue without a cloud identity.
   *
   * Records a local "guest session" marker so a returning player is not forced
   * through the gateway on every launch when no auth provider is configured.
   * Hunter data stays entirely local and is never touched by sign-out.
   */
  public continueAsGuest(): void {
    try {
      localStorage.setItem(GUEST_SESSION_KEY, new Date().toISOString());
    } catch {
      // ignore
    }
    this.state = {
      ...this.state,
      status: 'signed_in',
      user: {
        uid: 'guest-local',
        email: null,
        displayName: null,
        photoURL: null,
        provider: 'password',
        signedInAt: new Date().toISOString(),
      },
    };
    this.emit();
  }

  /** True when a cloud session OR a previously-confirmed guest session exists. */
  public hasLocalSession(): boolean {
    if (this.state.status === 'signed_in') return true;
    try {
      return !!localStorage.getItem(GUEST_SESSION_KEY);
    } catch {
      return false;
    }
  }

  /**
   * Sign out.
   *
   * Clears the auth session and stops transient work, but NEVER deletes the
   * local Hunter save — that is the player's data and belongs to them.
   */
  public async signOut(): Promise<void> {
    if (this.auth && this.authMod) {
      try {
        await this.authMod.signOut(this.auth);
      } catch (err) {
        console.warn('[Auth] Firebase signOut failed:', err);
      }
    }
    try {
      localStorage.removeItem(GUEST_SESSION_KEY);
    } catch {
      // ignore
    }
    this.clearSession();
  }
}

export const hunterAuth = HunterAuthService.getInstance();
