// Checks the proof engine: parsing, and which steps each law accepts.
// Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Parser, PatternMatcher } from '../src/utils/proof/index.js';

const load = (name) => JSON.parse(readFileSync(new URL(`../public/${name}`, import.meta.url)));
const theories = load('theories.json');
const rules = load('default-rules.json');

const parser = new Parser();
const matcher = new PatternMatcher();
const theory = (id) => theories.find((t) => t.id === id);
const rule = (id, name) => rules[id].find((r) => r.name === name);
const parse = (text, t) => {
  const [ast, error] = parser.parse(text, t);
  assert.equal(error, '', `parse error for ${text}: ${error}`);
  return ast;
};
const step = (from, to, ruleName, id = 'set_theory') => {
  const t = theory(id);
  return matcher.validateTransformation(parse(from, t), parse(to, t), rule(id, ruleName), t);
};

test('parses and prints an expression back', () => {
  const t = theory('set_theory');
  assert.equal(parser.unparse(parse('(A ∪ B) ∩ C', t), t)[0], '(A ∪ B) ∩ C');
});

test('reports unmatched brackets', () => {
  const [ast, error] = parser.parse('A ∪ (B', theory('set_theory'));
  assert.equal(ast, null);
  assert.match(error, /Unmatched/);
});

test('accepts a correct step', () => {
  assert.equal(step('A ∪ B', 'B ∪ A', 'comm_union').success, true);
  assert.equal(step('A ∩ (B ∪ C)', '(A ∩ B) ∪ (A ∩ C)', 'dist_inter_union').success, true);
});

test('accepts a law used right to left', () => {
  assert.equal(step('(A ∩ B) ∪ (A ∩ C)', 'A ∩ (B ∪ C)', 'dist_inter_union').success, true);
});

test('rejects a step the law does not give', () => {
  const result = step('A ∪ B', 'A ∩ B', 'comm_union');
  assert.equal(result.success, false);
  assert.ok(result.error);
});

test('rejects the right law applied to the wrong operator', () => {
  assert.equal(step('A ∩ B', 'B ∩ A', 'comm_union').success, false);
});

test('every default law turns its left side into its right side', () => {
  for (const [id, list] of Object.entries(rules)) {
    const t = theory(id);
    assert.ok(t, `no theory ${id}`);
    for (const r of list) {
      const result = matcher.validateTransformation(parse(r.LHS, t), parse(r.RHS, t), r, t);
      assert.equal(result.success, true, `${id} ${r.name}: ${result.error}`);
    }
  }
});
