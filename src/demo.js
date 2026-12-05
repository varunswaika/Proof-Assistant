/**
 * The embedded demo: the app shown inside another page's frame (as on
 * varunswaika's site), or opened with ?embed in the address.
 *
 * Embedded, the app drops what a visitor has no use for (the dashboard and
 * logging in, which needs the back end) and opens on a real problem with its
 * first step already checked, so the page shows what the tool does before
 * anyone types. No Vue imports, so the tests can load it directly.
 */

/** True inside a frame, or with ?embed in the address. */
export function isEmbedded(win = globalThis.window) {
  if (!win) return false;
  try {
    if (new URLSearchParams(win.location.search).has('embed')) return true;
    return win.self !== win.top;
  } catch {
    // A cross-origin parent throws on access: that is a frame too.
    return true;
  }
}

/** The problem the demo opens on: x ∪ (x ∩ y) = x. */
export const DEMO_PROBLEM = '2.01';

/**
 * The demo's proof of x ∪ (x ∩ y) = x, one line per step with the law that
 * gives it. The page opens with the first step checked; the tests check
 * that every step is one the engine accepts.
 */
export const DEMO_PROOF = [
  { expression: '(x ∪ x) ∩ (x ∪ y)', law: 'dist_union_inter' },
  { expression: 'x ∩ (x ∪ y)', law: 'idem_union' },
  { expression: 'x', law: 'abs_inter' },
];

/** How many of DEMO_PROOF's steps the demo opens with. */
export const DEMO_OPEN_STEPS = 1;

/**
 * The opening steps for a problem, in the form the proof table keeps
 * ({expression, rule}), or [] when the problem is not the demo's.
 */
export function demoSteps(problem) {
  if (!problem || `${problem.week}.${String(problem.number).padStart(2, '0')}` !== DEMO_PROBLEM) {
    return [];
  }
  return DEMO_PROOF.slice(0, DEMO_OPEN_STEPS).map(({ expression, law }) => ({
    expression,
    rule: (problem.rules || []).find((r) => r.name === law),
  })).filter((s) => s.rule);
}
