// ---------------------------------------------------------------------------
// Asset stub loader for Node-based tests.
//
// The app imports .jpg/.png/.svg assets through Vite, which understands them.
// Node does not, so running the adversarial tests under `tsx` would fail on
// `characterProgression.ts`. This hook maps asset URLs to a trivial string
// module, letting the real logic (stage metadata, unlock rules) execute
// unmodified under Node.
// ---------------------------------------------------------------------------

const ASSET_RE = /\.(jpg|jpeg|png|gif|webp|avif|svg|css)$/i;

export async function load(url, context, nextLoad) {
  if (ASSET_RE.test(url)) {
    return {
      format: 'module',
      shortCircuit: true,
      source: 'export default "";',
    };
  }
  return nextLoad(url, context);
}
