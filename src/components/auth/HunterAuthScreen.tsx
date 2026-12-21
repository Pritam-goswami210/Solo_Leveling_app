// ---------------------------------------------------------------------------
// HUNTER AUTHENTICATION GATEWAY (V2)
//
// Visual source of truth: the supplied "[PROTOCOL // HUNTER AUTHENTICATION]"
// HTML package. The System-flavoured wording from the supplied design is
// preserved verbatim; only the wiring is ours.
//
// This is a secure System gateway, not a generic Firebase screen.
// ---------------------------------------------------------------------------

import React, { useEffect, useState } from 'react';
import { playSound } from '../../utils/sound';
import { hunterAuth, AuthState, AuthResult } from '../../services/auth/HunterAuth';

interface HunterAuthScreenProps {
  /** Called once authentication succeeds (or guest mode is chosen). */
  onAuthenticated: () => void;
}

type Mode = 'login' | 'register';

export const HunterAuthScreen: React.FC<HunterAuthScreenProps> = ({ onAuthenticated }) => {
  const [authState, setAuthState] = useState<AuthState>(() => hunterAuth.getState());
  const [mode, setMode] = useState<Mode>('login');
  const [identifier, setIdentifier] = useState('');
  const [cipher, setCipher] = useState('');
  const [showCipher, setShowCipher] = useState(false);
  const [busy, setBusy] = useState<'password' | null>(null);
  const [message, setMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [recovering, setRecovering] = useState(false);

  useEffect(() => hunterAuth.subscribe(setAuthState), []);

  // When the session becomes active, advance out of the gateway.
  useEffect(() => {
    if (authState.status === 'signed_in') {
      const t = setTimeout(() => onAuthenticated(), 450);
      return () => clearTimeout(t);
    }
  }, [authState.status, onAuthenticated]);

  const report = (result: AuthResult) => {
    setBusy(null);
    setMessage({
      kind: result.success ? 'ok' : 'err',
      text: result.message,
    });
    if (result.success) playSound.questComplete();
    else playSound.error();
  };

  const handlePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('password');
    setMessage(null);
    playSound.tap();
    report(await hunterAuth.signInWithEmail(identifier, cipher, mode));
  };

  const handleRecover = async () => {
    setBusy('password');
    setMessage(null);
    playSound.tap();
    const result = await hunterAuth.sendPasswordReset(identifier);
    setRecovering(false);
    report(result);
  };

  const configured = authState.configured;

  return (
    <main className="flex-1 flex flex-col relative w-full bg-[#121318] min-h-screen pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]">
      <div className="flex flex-col w-full px-4 pb-9 relative overflow-hidden select-none">
        {/* Ambient Mana Cones / Background Radials */}
        <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-96 h-96 bg-[#F2CA50]/10 rounded-full blur-[100px] pointer-events-none" />
        <div className="absolute top-1/2 -right-32 w-64 h-64 bg-[#38BDF8]/5 rounded-full blur-[80px] pointer-events-none" />

        {/* Header & System Coordinates */}
        <header className="flex flex-col items-center text-center mt-4 mb-6 relative z-10">
          <div className="flex items-center justify-between w-full max-w-sm mb-2">
            <span className="text-[11px] leading-4 font-mono tracking-widest text-[#F2CA50] bg-[#292A2F]/80 px-2 py-0.5">
              [PROTOCOL // HUNTER AUTHENTICATION]
            </span>
            <span className="text-[11px] leading-4 font-mono tracking-wider flex items-center gap-1 text-[#E3C46B]">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#F2CA50] animate-ping" />
              SECURE GATEWAY v4.12
            </span>
          </div>

          {/* Sacred Sigil Crest */}
          <div className="relative my-2 flex items-center justify-center">
            <div className="absolute inset-0 bg-[#F2CA50]/20 blur-xl rounded-full scale-125" />
            <div className="relative w-28 h-28 flex items-center justify-center bg-[#0D0E13]/80 rounded-xl shadow-xl shadow-[#F2CA50]/10">
              <SacredSigil />
            </div>
          </div>

          <h1 className="text-[28px] leading-9 font-serif tracking-[0.12em] text-[#F2CA50] uppercase mt-1 drop-shadow-[0_2px_12px_rgba(212,175,55,0.35)]">
            THE SYSTEM
          </h1>
          <div className="font-mono text-[13px] leading-[18px] tracking-wider uppercase text-[#FFE088] opacity-90 mt-0.5">
            ACCESS PORTAL // VERIFY CONSCIOUSNESS
          </div>
          <p className="text-[13px] leading-[18px] text-[#D0C5AF] max-w-xs mt-1 leading-relaxed">
            Authenticate your mortal vessel to sync your trials, stat allocations, and Hunter rank across the dimensional network.
          </p>
        </header>

        {/* Primary System Interface Card */}
        <section className="w-full max-w-sm mx-auto bg-[#1E1F25]/85 backdrop-blur-md rounded-xl p-4 relative shadow-2xl z-10">
          {/* Corner Laser Notches */}
          <div className="absolute top-2 left-2 w-1.5 h-1.5 bg-[#F2CA50] rounded-full shadow-[0_0_8px_#f2ca50]" />
          <div className="absolute top-2 right-2 w-1.5 h-1.5 bg-[#F2CA50] rounded-full shadow-[0_0_8px_#f2ca50]" />
          <div className="absolute bottom-2 left-2 w-1.5 h-1.5 bg-[#F2CA50] rounded-full shadow-[0_0_8px_#f2ca50]" />
          <div className="absolute bottom-2 right-2 w-1.5 h-1.5 bg-[#F2CA50] rounded-full shadow-[0_0_8px_#f2ca50]" />

          {/* Covenant Status Strip */}
          <div className="flex items-center justify-between pb-2 mb-2 bg-[#1A1B21]/60 -mx-4 px-4 -mt-4 pt-2 rounded-t-xl">
            <div className="flex items-center space-x-1.5">
              <span className="inline-block w-2 h-2 rounded-full bg-[#F2CA50] animate-pulse" />
              <span className="text-[11px] leading-4 font-mono tracking-wider text-[#F2CA50] uppercase font-semibold">
                [COVENANT SYNCHRONIZATION]
              </span>
            </div>
            <LockGlyph />
          </div>

          {/* Configuration notice — honest, never fakes availability */}
          {!configured && (
            <div
              role="status"
              className="mb-3 rounded-lg border border-[#F2CA50]/30 bg-[#F2CA50]/10 px-3 py-2"
            >
              <p className="text-[11px] leading-4 font-mono text-[#F2CA50] uppercase tracking-wider">
                AUTH MODULE DORMANT
              </p>
              <p className="text-[12px] leading-[18px] text-[#D0C5AF] mt-1">
                Firebase credentials are not configured, so cloud sign-in is unavailable on this build.
                You may continue as Guest — your Hunter profile still saves locally.
                See <span className="font-mono text-[#F2CA50]">FIREBASE_SETUP.md</span> to enable it.
              </p>
            </div>
          )}

          {/* Or Divider */}
          <div className="relative flex items-center justify-center my-2">
            <div className="w-full h-px bg-[#34343A]" />
            <span className="text-[11px] leading-4 font-mono text-[#4D4635] bg-[#1E1F25] px-2 tracking-widest uppercase">
              — OR ENTER RUNIC CREDENTIALS —
            </span>
            <div className="w-full h-px bg-[#34343A]" />
          </div>

          {/* Credentials Form */}
          <form className="flex flex-col gap-2 mt-1" onSubmit={handlePassword}>
            {/* Identifier */}
            <div className="flex flex-col space-y-1">
              <label
                className="text-[11px] leading-4 font-mono text-[#D0C5AF] flex items-center justify-between"
                htmlFor="hunterId"
              >
                <span>HUNTER IDENTIFIER / EMAIL</span>
                <span className="text-[#E3C46B] opacity-70">[GRID-ID]</span>
              </label>
              <div className="relative flex items-center bg-[#0D0E13] rounded-md">
                <AtGlyph />
                <input
                  id="hunterId"
                  type="email"
                  autoComplete="username"
                  required
                  value={identifier}
                  onChange={e => setIdentifier(e.target.value)}
                  placeholder="hunter@system-domain.org"
                  className="w-full bg-transparent pl-10 pr-3 py-2.5 font-mono text-[11px] leading-4 text-[#E3E1E9] placeholder:text-[#99907C]/50 focus:outline-none focus:bg-[#1A1B21] rounded-md transition-colors"
                />
              </div>
            </div>

            {/* Access Cipher */}
            <div className="flex flex-col space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-[11px] leading-4 font-mono text-[#D0C5AF]" htmlFor="hunterCipher">
                  ACCESS CIPHER / PASSWORD
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setRecovering(true);
                    playSound.tap();
                  }}
                  className="text-[11px] leading-4 font-mono text-[#F2CA50] hover:text-[#FFE088] transition-colors underline-offset-2 hover:underline"
                >
                  RECOVER CIPHER
                </button>
              </div>
              <div className="relative flex items-center bg-[#0D0E13] rounded-md">
                <KeyGlyph />
                <input
                  id="hunterCipher"
                  type={showCipher ? 'text' : 'password'}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  required
                  value={cipher}
                  onChange={e => setCipher(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full bg-transparent pl-10 pr-10 py-2.5 font-mono text-[11px] leading-4 text-[#E3E1E9] placeholder:text-[#99907C]/50 focus:outline-none focus:bg-[#1A1B21] rounded-md transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowCipher(v => !v)}
                  aria-label={showCipher ? 'Hide cipher' : 'Show cipher'}
                  className="absolute right-3 text-[#99907C] hover:text-[#E3E1E9] p-1 flex items-center justify-center transition-colors"
                >
                  <EyeGlyph visible={showCipher} />
                </button>
              </div>
            </div>

            {/* Recovery flow */}
            {recovering && (
              <div className="rounded-lg border border-[#F2CA50]/30 bg-[#1A1B21] px-3 py-2">
                <p className="text-[12px] leading-[18px] text-[#D0C5AF]">
                  Enter your identifier above, then dispatch a recovery cipher.
                </p>
                <button
                  type="button"
                  onClick={handleRecover}
                  disabled={busy !== null || !identifier.trim()}
                  className="mt-2 w-full py-2 rounded-md bg-[#292A2F] hover:bg-[#38393F] text-[#F2CA50] font-mono text-[11px] uppercase tracking-widest disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Dispatch Recovery Cipher
                </button>
              </div>
            )}

            {/* Submit Action */}
            <button
              type="submit"
              disabled={busy !== null || !configured}
              className="w-full py-3 mt-2 bg-[#F2CA50] hover:bg-[#E3C46B] active:scale-[0.98] transition-all rounded-md shadow-[0_0_16px_rgba(212,175,55,0.3)] flex items-center justify-center space-x-2 group cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-[#F2CA50]"
            >
              <span className="font-serif text-sm text-[#3C2F00] font-bold uppercase tracking-widest">
                {busy === 'password' ? 'SYNCING SOUL…' : mode === 'register' ? 'INITIALIZE REGISTRATION' : 'INITIALIZE AUTHENTICATION'}
              </span>
              <LoginGlyph />
            </button>

            {/* Mode switch */}
            <button
              type="button"
              onClick={() => {
                setMode(m => (m === 'login' ? 'register' : 'login'));
                setMessage(null);
                playSound.tap();
              }}
              className="mt-1 text-[11px] leading-4 font-mono text-[#99907C] hover:text-[#F2CA50] transition-colors"
            >
              {mode === 'login' ? 'No covenant yet? COMMENCE REGISTRATION' : 'Already bound? RETURN TO AUTHENTICATION'}
            </button>
          </form>

          {/* Result message — domain verdict, not a silent failure */}
          {message && (
            <p
              role={message.kind === 'err' ? 'alert' : 'status'}
              className={`mt-3 text-[12px] leading-[18px] font-mono ${
                message.kind === 'err' ? 'text-[#FFB4AB]' : 'text-[#93D7FF]'
              }`}
            >
              {message.text}
            </p>
          )}
        </section>

        {/* Alternative Option & New Hunter Ceremony */}
        <footer className="flex flex-col items-center text-center mt-6 relative z-10 max-w-sm mx-auto w-full">
          <div className="bg-[#1A1B21]/70 py-2 px-4 rounded-full flex items-center space-x-2 shadow-inner">
            <span className="text-[13px] leading-[18px] text-[#D0C5AF]">Unregistered Soul?</span>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setMessage(null);
                playSound.tap();
                // Unconfigured build: registration falls through to guest entry
                // so the gateway never becomes a dead end.
                if (!configured) {
                  hunterAuth.continueAsGuest();
                  onAuthenticated();
                }
              }}
              className="text-[11px] leading-4 font-mono text-[#F2CA50] hover:text-[#FFE088] transition-colors font-semibold flex items-center space-x-0.5"
            >
              <span>COMMENCE AWAKENING</span>
              <ArrowGlyph />
            </button>
          </div>

          {/* Security Footnote */}
          <div className="flex items-center space-x-1.5 mt-4 opacity-60 text-[#99907C]">
            <ShieldGlyph />
            <p className="font-mono text-[10px] uppercase tracking-wider text-center">
              PROTECTED BY MONARCH-CLASS CRYPTOGRAPHIC SEAL • 256-BIT MANA ENCRYPTION
            </p>
          </div>            {/* Guest entry — offline/local profiles must still be reachable */}
            <button
              type="button"
              onClick={() => {
                playSound.tap();
                hunterAuth.continueAsGuest();
                onAuthenticated();
              }}
              className="mt-4 text-[11px] leading-4 font-mono text-[#99907C] hover:text-[#F2CA50] transition-colors uppercase tracking-widest"
            >
              Proceed Offline as Guest →
            </button>
        </footer>
      </div>
    </main>
  );
};

// ---------------------------------------------------------------------------
// Inline glyphs (kept local so the asset set stays untouched)
// ---------------------------------------------------------------------------

const SacredSigil: React.FC = () => (
  <svg className="w-24 h-24 text-[#F2CA50]" fill="none" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    {/* Diamond Outer Boundary */}
    <polygon opacity="0.9" points="50,4 96,50 50,96 4,50" stroke="currentColor" strokeWidth="1.5" />
    <polygon opacity="0.6" points="50,9 91,50 50,91 9,50" stroke="currentColor" strokeDasharray="2 2" strokeWidth="0.8" />
    {/* Crossed Daggers */}
    <line stroke="currentColor" strokeLinecap="round" strokeWidth="2" x1="30" y1="30" x2="70" y2="70" />
    <line stroke="currentColor" strokeLinecap="round" strokeWidth="2.5" x1="28" y1="34" x2="34" y2="28" />
    <line stroke="currentColor" strokeLinecap="round" strokeWidth="2" x1="70" y1="30" x2="30" y2="70" />
    <line stroke="currentColor" strokeLinecap="round" strokeWidth="2.5" x1="66" y1="28" x2="72" y2="34" />
    {/* Sacred Butterfly Eye */}
    <path d="M42 38 C40 33, 34 32, 33 36 C32 41, 40 44, 48 42" fill="none" stroke="currentColor" strokeWidth="1.2" />
    <path d="M58 38 C60 33, 66 32, 67 36 C68 41, 60 44, 52 42" fill="none" stroke="currentColor" strokeWidth="1.2" />
    <circle cx="50" cy="40" r="2.5" fill="currentColor" />
    <circle cx="50" cy="40" r="5" opacity="0.8" stroke="currentColor" strokeWidth="0.8" fill="none" />
    {/* Runic Anchors */}
    <circle cx="50" cy="20" r="1.5" fill="currentColor" />
    <circle cx="50" cy="80" r="1.5" fill="currentColor" />
    <circle cx="20" cy="50" r="1.5" fill="currentColor" />
    <circle cx="80" cy="50" r="1.5" fill="currentColor" />
    <path d="M50 72 L47 78 L53 78 Z" fill="currentColor" opacity="0.7" />
    <line stroke="currentColor" strokeWidth="1" x1="45" y1="62" x2="55" y2="62" />
  </svg>
);

const LockGlyph: React.FC = () => (
  <svg className="w-3.5 h-3.5 text-[#99907C]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <rect x="3" y="11" width="18" height="11" rx="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);

const AtGlyph: React.FC = () => (
  <svg className="absolute left-3 w-5 h-5 text-[#99907C]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <circle cx="12" cy="12" r="4" />
    <path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-3.92 7.94" />
  </svg>
);

const KeyGlyph: React.FC = () => (
  <svg className="absolute left-3 w-5 h-5 text-[#99907C]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4" />
  </svg>
);

const EyeGlyph: React.FC<{ visible: boolean }> = ({ visible }) => (
  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    {visible ? (
      <>
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
        <circle cx="12" cy="12" r="3" />
      </>
    ) : (
      <>
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
        <path d="M1 1l22 22" />
      </>
    )}
  </svg>
);

const LoginGlyph: React.FC = () => (
  <svg className="w-4 h-4 text-[#3C2F00] transform group-hover:translate-x-1 transition-transform" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
    <path d="M10 17l5-5-5-5" />
    <path d="M15 12H3" />
  </svg>
);

const ArrowGlyph: React.FC = () => (
  <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M5 12h14M12 5l7 7-7 7" />
  </svg>
);

const ShieldGlyph: React.FC = () => (
  <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
  </svg>
);

export default HunterAuthScreen;
