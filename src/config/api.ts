// ---------------------------------------------------------------------------
// API CONFIGURATION LAYER (V2)
//
// ROOT CAUSE OF THE "APK AI IS BROKEN" BUG
// ----------------------------------------
// The client called `fetch('/api/assistant/chat')` with a RELATIVE path.
//
//   - In `npm run dev` / `npm start` the Express server serves both the SPA
//     and /api on the same origin, so `/api/...` resolves correctly.
//   - In a Capacitor APK the bundle is served from `capacitor://localhost`
//     (or `https://localhost`). There is NO Express server on that origin, so
//     `/api/assistant/chat` resolves to `capacitor://localhost/api/...`,
//     which fails immediately. The assistant silently falls back to offline
//     NLU, which looks like "the AI does not work in the APK".
//
// FIX
// ---
// Every client fetch goes through `apiUrl(path)`, which prefixes an explicit
// API base:
//   - development: same-origin relative path (unchanged behaviour)
//   - production (APK / deployed): VITE_API_BASE_URL, falling back to APP_URL
//
// No secret is ever embedded here. GEMINI_API_KEY stays server-side only.
// ---------------------------------------------------------------------------

/** Logical environment, derived from the build target. */
export type ApiEnvironment = 'development' | 'production';

function readEnv(key: string): string | undefined {
  // Vite only inlines statically-referenceable VITE_* vars.
  try {
    const meta = import.meta as unknown as { env?: Record<string, string | undefined> };
    return meta.env?.[key];
  } catch {
    return undefined;
  }
}

/**
 * True when the app is running inside a native Capacitor shell rather than a
 * browser talking to the dev server.
 */
export function isNativeShell(): boolean {
  try {
    const win = window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } };
    return typeof win !== 'undefined' && !!win.Capacitor?.isNativePlatform?.();
  } catch {
    return false;
  }
}

export const API_ENVIRONMENT: ApiEnvironment =
  readEnv('MODE') === 'production' || isNativeShell() ? 'production' : 'development';

/**
 * Explicit production API base.
 *
 * CONFIGURE THIS AT BUILD TIME — one of:
 *   VITE_API_BASE_URL=https://your-deployed-backend.example.com
 *   APP_URL=https://your-deployed-backend.example.com
 *
 * DEV LOCAL DEFAULT (convenience only — not for production / APK):
 *   When neither variable is set, the app assumes the backend is next to the
 *   dev server and pins the AI base to the port the dev server is using locally.
 *   The dev server now runs on port 3000 by default, so the AI base defaults to
 *   http://localhost:3000 during local development. This is intended to let the
 *   local chat route resolve without manual env setup while the backend runs
 *   alongside the app.
 *
 * When unset in production, `apiUrl` falls back to same-origin relative paths,
 * which keeps the web build working but will NOT reach a backend from a native
 * APK.
 */
export const API_BASE_URL: string = (readEnv('VITE_API_BASE_URL') || readEnv('APP_URL') || '').replace(/\/+$/, '') ||
  (API_ENVIRONMENT === 'development' ? 'http://localhost:3000' : '');

/** Human-readable diagnosis surfaced in the AI unavailable state. */
export interface ApiStatus {
  environment: ApiEnvironment;
  isNative: boolean;
  baseUrl: string;
  /** False when a native shell has no configured backend to talk to. */
  reachable: boolean;
  /** Explanation for the user / developer when reachable === false. */
  detail: string;
}

export function getApiStatus(): ApiStatus {
  const isNative = isNativeShell();

  if (API_BASE_URL) {
    return {
      environment: API_ENVIRONMENT,
      isNative,
      baseUrl: API_BASE_URL,
      reachable: true,
      detail: `API base: ${API_BASE_URL}`,
    };
  }

  if (isNative) {
    return {
      environment: API_ENVIRONMENT,
      isNative,
      baseUrl: '',
      reachable: false,
      detail:
        'No backend URL configured for the native build. Set VITE_API_BASE_URL when building the APK. The assistant will run in offline mode.',
    };
  }

  return {
    environment: API_ENVIRONMENT,
    isNative,
    baseUrl: API_BASE_URL || '(same-origin)',
    reachable: true,
    detail: API_BASE_URL
      ? `Using explicit API base: ${API_BASE_URL}`
      : 'Using same-origin API (dev/production server).',
  };
}

/**
 * Resolve an API path against the configured base.
 * Always use this instead of a raw relative '/api/...' string.
 *
 *   fetch(apiUrl('/api/assistant/chat'), ...)
 */
export function apiUrl(path: string): string {
  const normalised = path.startsWith('/') ? path : `/${path}`;
  if (!API_BASE_URL) return normalised; // same-origin (web dev + single-server prod)
  return `${API_BASE_URL}${normalised}`;
}

/** Default request timeout for AI/backend calls. */
export const API_TIMEOUT_MS = Number(readEnv('VITE_API_TIMEOUT_MS')) || 30_000;

/**
 * `fetch` wrapper that applies the API base and a timeout.
 * Returns a normal Response; throws only what `fetch` itself would throw,
 * so existing catch-based fallbacks keep working.
 */
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), API_TIMEOUT_MS);

  // Honour a caller-supplied signal by chaining it.
  const external = init.signal;
  if (external) {
    if (external.aborted) controller.abort();
    else external.addEventListener('abort', () => controller.abort(), { once: true });
  }

  try {
    return await fetch(apiUrl(path), { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

/** Truncated, non-secret diagnostic for logs and the AI unavailable state. */
export function describeApiConfig(): string {
  const status = getApiStatus();
  return `[API] env=${status.environment} native=${status.isNative} base=${status.baseUrl || '(same-origin)'} reachable=${status.reachable}`;
}
