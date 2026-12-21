# Firebase Authentication Setup (V2)

The Hunter Authentication gateway supports **Google Sign-In** and **Email/Password**
via Firebase Authentication on the **no-cost Spark plan**. No paid custom
authentication server is required.

**No credentials are embedded in this repository or in the APK.** Everything below
is supplied by you at build time through environment variables. If they are
absent the app still runs: the gateway shows an explicit
`AUTH MODULE DORMANT` notice and offers **Proceed Offline as Guest**, so the
project never breaks because credentials are missing.

---

## 1. Create the Firebase project (once)

1. Go to <https://console.firebase.google.com/> and add a project (Spark plan).
2. **Authentication → Sign-in method →** enable **Google** and **Email/Password**.
3. **Authentication → Settings → Authorized domains** — add:
   - `localhost` (development)
   - your deployed web host, if any
4. **Project settings → General → Your apps → Add app → Web (</>)** and register
   the app. Copy the config values it prints.

---

## 2. Environment variables

Copy `.env.example` to `.env` and fill in the values from step 1:

```bash
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project
VITE_FIREBASE_APP_ID=1:000000000000:web:abcdef
# optional
VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=000000000000
VITE_FIREBASE_MEASUREMENT_ID=G-XXXXXXX
```

These are **client-side identifiers, not secrets** — Firebase security is
enforced by Security Rules, not by hiding the API key. Never put
`GEMINI_API_KEY` (or any server secret) in a `VITE_` variable.

### Reading the config

`src/services/auth/HunterAuth.ts` → `readFirebaseConfig()` returns `null` unless
**all four required** values (`apiKey`, `authDomain`, `projectId`, `appId`) are
present. Nothing is fabricated.

---

## 3. Android / Capacitor

Google Sign-In uses a popup flow. For the Android build:

1. **Project settings → General → Your apps → Android app** — add package name
   `com.thesystem.hunter` (from `capacitor.config.ts`).
2. Download `google-services.json` into `android/app/`.
3. Add the **SHA-1** fingerprint:
   ```bash
   cd android && ./gradlew signingReport
   ```
   Paste the SHA-1 into the Firebase console for that Android app.
4. Rebuild the web bundle and re-sync Capacitor:
   ```bash
   npm run build && npx cap sync android
   ```

> **Known limitation:** `signInWithPopup` on `capacitor://localhost` requires a
> custom URL scheme / `signInWithRedirect` flow. Until you complete the steps
> above, **email/password and Guest mode work; Google sign-in may not** in the
> native shell. This is a genuine external-infrastructure dependency, not a bug
> that can be fixed in code.

---

## 4. Production backend for the AI (separate concern)

Authentication and the AI backend are **different** things.

| Concern | Needs | Configured by |
|---|---|---|
| Sign-in | Firebase (free) | `VITE_FIREBASE_*` |
| AI (Gemini) | An HTTPS backend running `server.ts` | `VITE_API_BASE_URL` |

The APK cannot talk to your laptop. To enable AI in the native build, deploy
`server.ts` anywhere free-tier friendly (Cloud Run, Render, Fly.io, Railway,
a VPS) and set:

```bash
VITE_API_BASE_URL=https://your-deployed-backend.example.com
```

That value is read by `src/config/api.ts`. **`GEMINI_API_KEY` stays on the
server only** — it is read from the server's own `.env`, never bundled.

Without it, the assistant shows an explicit *offline mode* notice instead of
failing silently, and the local NLU fallback keeps basic commands working.

---

## 5. What is intentionally NOT done here

- **No credentials were invented.** Every value above must come from you.
- **No backend was deployed.** That requires an account only you can create.
- **No SHA-1 / `google-services.json` was generated** — those are per-machine
  artifacts.

Provide the values in step 2 (and step 3 for Android) and the gateway switches
from `AUTH MODULE DORMANT` to live Firebase sign-in on the next build.
