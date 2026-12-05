// Checks the embedded demo: it opens on a real problem with a checked step,
// every step of its proof is one the engine accepts, and the Playground
// opens on a proof in progress.
// Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Parser, PatternMatcher } from '../src/utils/proof/index.js';
import {
  isEmbedded, demoSteps, DEMO_PROBLEM, DEMO_PROOF, DEMO_OPEN_STEPS,
  DEMO_PLAYGROUND, DEMO_PLAYGROUND_PROOF, DEMO_PLAYGROUND_OPEN_STEPS, demoPlaygroundSteps,
} from '../src/demo.js';

const load = (name) => JSON.parse(readFileSync(new URL(`../public/${name}`, import.meta.url)));
const theories = load('theories.json');
const { problems } = load('problems.json');
const config = load('config.json');

const parser = new Parser();
const matcher = new PatternMatcher();
const [week, number] = DEMO_PROBLEM.split('.').map(Number);
const problem = problems.find((p) => p.week === week && p.number === number);
const theory = theories.find((t) => t.id === problem?.theory);
const parse = (text) => {
  const [ast, error] = parser.parse(text, theory);
  assert.equal(error, '', `parse error for ${text}: ${error}`);
  return ast;
};

test('the demo problem is one of the problems', () => {
  assert.ok(problem, `no problem ${DEMO_PROBLEM}`);
  assert.ok(theory, `no theory ${problem.theory}`);
});

test('each step of the demo proof is accepted, and it ends on the right-hand side', () => {
  const strict = config.proof?.strict ?? true;
  let from = problem.LHS;
  for (const { expression, law } of DEMO_PROOF) {
    const rule = problem.rules.find((r) => r.name === law);
    assert.ok(rule, `the problem has no law ${law}`);
    const result = matcher.validateTransformation(parse(from), parse(expression), rule, theory, strict);
    assert.equal(result.success, true, `${from} to ${expression} by ${law}: ${result.error}`);
    from = expression;
  }
  assert.ok(matcher.equals(parse(from), parse(problem.RHS)));
});

test('the demo opens with its first steps checked, and other problems open empty', () => {
  const steps = demoSteps(problem);
  assert.ok(DEMO_OPEN_STEPS > 0 && DEMO_OPEN_STEPS < DEMO_PROOF.length);
  assert.equal(steps.length, DEMO_OPEN_STEPS);
  for (const [i, step] of steps.entries()) {
    assert.equal(step.expression, DEMO_PROOF[i].expression);
    assert.equal(step.rule.name, DEMO_PROOF[i].law);
  }
  const other = problems.find((p) => p !== problem);
  assert.deepEqual(demoSteps(other), []);
});

test('the app counts as embedded in a frame or with ?embed', () => {
  const win = (search, framed) => {
    const w = { location: { search } };
    w.self = w;
    w.top = framed ? {} : w;
    return w;
  };
  assert.equal(isEmbedded(win('', false)), false);
  assert.equal(isEmbedded(win('', true)), true);
  assert.equal(isEmbedded(win('?embed', false)), true);
  assert.equal(isEmbedded(undefined), false);
});

test('the Playground opens on an equation that is not a default law, with a valid proof in progress', () => {
  const pgTheory = theories.find((t) => t.id === DEMO_PLAYGROUND.theory);
  const rules = load('default-rules.json')[DEMO_PLAYGROUND.theory];
  assert.ok(pgTheory, `no theory ${DEMO_PLAYGROUND.theory}`);
  assert.ok(rules?.length, `no default laws for ${DEMO_PLAYGROUND.theory}`);
  assert.notEqual(DEMO_PLAYGROUND.theory, problem.theory, 'the two tabs open on different theories');

  const pgParse = (text) => {
    const [ast, error] = parser.parse(text, pgTheory);
    assert.equal(error, '', `parse error for ${text}: ${error}`);
    return ast;
  };
  const lhs = pgParse(DEMO_PLAYGROUND.LHS);
  const rhs = pgParse(DEMO_PLAYGROUND.RHS);
  for (const rule of rules) {
    const one = matcher.validateTransformation(lhs, rhs, rule, pgTheory, true);
    assert.notEqual(one.success, true, `the goal is one step by ${rule.name}`);
  }

  const strict = config.proof?.strict ?? true;
  let from = DEMO_PLAYGROUND.LHS;
  for (const { expression, law } of DEMO_PLAYGROUND_PROOF) {
    const rule = rules.find((r) => r.name === law);
    assert.ok(rule, `no default law ${law}`);
    const result = matcher.validateTransformation(pgParse(from), pgParse(expression), rule, pgTheory, strict);
    assert.equal(result.success, true, `${from} to ${expression} by ${law}: ${result.error}`);
    from = expression;
  }
  assert.ok(matcher.equals(pgParse(from), rhs));

  const steps = demoPlaygroundSteps(rules);
  assert.ok(DEMO_PLAYGROUND_OPEN_STEPS > 0 && DEMO_PLAYGROUND_OPEN_STEPS < DEMO_PLAYGROUND_PROOF.length);
  assert.equal(steps.length, DEMO_PLAYGROUND_OPEN_STEPS);
  for (const [i, step] of steps.entries()) {
    assert.equal(step.expression, DEMO_PLAYGROUND_PROOF[i].expression);
    assert.equal(step.rule.name, DEMO_PLAYGROUND_PROOF[i].law);
  }
});
