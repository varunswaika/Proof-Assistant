/**
 * @fileoverview LaTeX rendering utilities using KaTeX.
 *
 * This module provides functions to convert mathematical expressions with Unicode
 * symbols into properly formatted LaTeX code and render them using KaTeX. It works
 * in conjunction with the Parser module to convert theory-specific symbols into
 * their LaTeX equivalents.
 *
 * The rendering process:
 * 1. Parse the expression string into an AST using the Parser
 * 2. Unparse the AST into LaTeX format using theory symbol mappings
 * 3. Render the LaTeX string to HTML using KaTeX
 *
 * @module utils/latex
 *
 * @example
 * // In a Vue component
 * <template>
 *   <div v-html="renderLatex(expression, theory)"></div>
 * </template>
 *
 * <script setup>
 * import { renderLatex } from '@/utils/latex';
 *
 * const expression = 'A ∪ B';
 * const theory = configStore.theories.find(t => t.id === 'set_theory');
 * const rendered = renderLatex(expression, theory);
 * </script>
 */

import katex from 'katex';
import { Parser } from './proof/parser.js';

/**
 * Singleton parser instance for converting expressions.
 * @private
 * @type {Parser}
 */
const parser = new Parser();

/**
 * Converts an expression with Unicode symbols to LaTeX format.
 *
 * Uses the parser to convert the expression into an AST and then unparses it
 * into LaTeX format using the theory's symbol mappings.
 *
 * @private
 * @param {string} expression - Expression with Unicode symbols (e.g., "A ∪ B")
 * @param {Object} theory - Theory object containing symbol definitions
 * @returns {string} LaTeX string (e.g., "A \\cup B")
 *
 * @example
 * expressionToLatex('A ∪ B', setTheory); // Returns "A \\cup B"
 */
function expressionToLatex(expression, theory) {
  if (!expression || !theory) return expression || '';

  const [ast, error] = parser.parse(expression, theory);
  if (error || !ast) {
    console.warn('[LaTeX] Failed to parse expression:', error);
    return expression;
  }

  const [latexStr] = parser.unparse(ast, theory, 'latex');
  return latexStr;
}

/**
 * Renders a mathematical equation with left-hand side, equivalence symbol, and right-hand side.
 *
 * Converts both sides of the equation to LaTeX and renders them with the
 * specified equivalence symbol (defaults to '=').
 *
 * @param {string} lhs - Left-hand side expression with Unicode symbols
 * @param {string} [equiv='='] - Equivalence symbol (Unicode or LaTeX)
 * @param {string} rhs - Right-hand side expression with Unicode symbols
 * @param {Object} theory - Theory object containing symbol definitions
 * @param {Object} [options={}] - KaTeX rendering options
 * @param {boolean} [options.throwOnError=false] - Whether to throw on LaTeX errors
 * @param {boolean} [options.displayMode=false] - Whether to use display mode (centered, larger)
 * @returns {string} Rendered HTML string
 *
 * @example
 * renderEquation('A ∪ B', '=', 'B ∪ A', setTheory);
 * renderEquation('p ∧ q', '⟺', 'q ∧ p', propLogic, { displayMode: true });
 */
export function renderEquation(lhs, equiv = '=', rhs, theory, options = {}) {
  if (!theory) {
    console.warn('[LaTeX] No theory provided to renderEquation');
    return `<span class="katex-error">${lhs} ${equiv} ${rhs}</span>`;
  }

  const lhsLatex = expressionToLatex(lhs, theory);
  const rhsLatex = expressionToLatex(rhs, theory);

  const equivLatex = theory.equality?.latex || equiv;

  const latexString = `${lhsLatex} ${equivLatex} ${rhsLatex}`;

  const defaultOptions = {
    throwOnError: false,
    displayMode: false,
    ...options
  };

  try {
    return katex.renderToString(latexString, defaultOptions);
  } catch (error) {
    console.error('[LaTeX] Failed to render equation:', error);
    return `<span class="katex-error">${lhs} ${equiv} ${rhs}</span>`;
  }
}

/**
 * Renders a standalone mathematical expression to HTML.
 *
 * Converts the expression to LaTeX format and renders it using KaTeX.
 * This is the primary function for rendering single expressions.
 *
 * @param {string} expression - Expression string with Unicode symbols
 * @param {Object} theory - Theory object containing symbol definitions
 * @param {Object} [options={}] - KaTeX rendering options
 * @param {boolean} [options.throwOnError=false] - Whether to throw on LaTeX errors
 * @param {boolean} [options.displayMode=false] - Whether to use display mode
 * @returns {string} Rendered HTML string
 *
 * @example
 * renderLatex('A ∪ B', setTheory);
 * renderLatex('(A ∩ B)ᶜ', setTheory, { displayMode: true });
 */
export function renderLatex(expression, theory, options = {}) {
  if (!theory) {
    console.warn('[LaTeX] No theory provided to renderLatex');
    return `<span class="katex-error">${expression}</span>`;
  }

  const latex = expressionToLatex(expression, theory);

  const defaultOptions = {
    throwOnError: false,
    displayMode: false,
    ...options
  };

  try {
    return katex.renderToString(latex, defaultOptions);
  } catch (error) {
    console.error('[LaTeX] Failed to render:', error);
    return `<span class="katex-error">${expression}</span>`;
  }
}

/**
 * Renders a mathematical expression in display mode (centered, larger font).
 *
 * Convenience wrapper around renderLatex that sets displayMode to true.
 *
 * @param {string} expression - Expression string with Unicode symbols
 * @param {Object} theory - Theory object containing symbol definitions
 * @param {Object} [options={}] - KaTeX rendering options
 * @returns {string} Rendered HTML string in display mode
 *
 * @example
 * renderLatexDisplay('∑_{i=1}^{n} x_i', mathTheory);
 */
export function renderLatexDisplay(expression, theory, options = {}) {
  return renderLatex(expression, theory, { ...options, displayMode: true });
}

/**
 * Renders raw LaTeX code directly without parsing or conversion.
 *
 * Use this function when you already have LaTeX code and want to render it
 * without going through the expression parser. Useful for rendering individual
 * LaTeX symbols or pre-formatted LaTeX strings.
 *
 * @param {string} latexCode - Raw LaTeX code (e.g., "\\cup", "\\cap", "^c")
 * @param {Object} [options={}] - KaTeX rendering options
 * @param {boolean} [options.throwOnError=false] - Whether to throw on LaTeX errors
 * @param {boolean} [options.displayMode=false] - Whether to use display mode
 * @returns {string} Rendered HTML string
 *
 * @example
 * renderRawLatex('\\cup'); // Renders union symbol
 * renderRawLatex('x^2 + y^2 = r^2'); // Renders equation
 */
export function renderRawLatex(latexCode, options = {}) {
  const defaultOptions = {
    throwOnError: false,
    displayMode: false,
    ...options
  };

  try {
    return katex.renderToString(latexCode, defaultOptions);
  } catch (error) {
    console.error('[LaTeX] Failed to render raw LaTeX:', error);
    return `<span class="katex-error">${latexCode}</span>`;
  }
}

/**
 * Common equivalence and relation symbols in LaTeX format.
 *
 * Provides a convenient mapping of common mathematical relation symbols
 * for use in equations and expressions.
 *
 * @constant {Object<string, string>}
 * @property {string} EQUALS - Equals sign (=)
 * @property {string} EQUIV - Equivalence (≡)
 * @property {string} IFF - If and only if (⟺)
 * @property {string} IMPLIES - Implies (⟹)
 * @property {string} APPROX - Approximately equal (≈)
 * @property {string} NEQ - Not equal (≠)
 * @property {string} LEQ - Less than or equal (≤)
 * @property {string} GEQ - Greater than or equal (≥)
 *
 * @example
 * renderEquation(lhs, EQUIV_SYMBOLS.IFF, rhs, theory);
 */
export const EQUIV_SYMBOLS = {
  EQUALS: '=',
  EQUIV: '\\equiv',
  IFF: '\\iff',
  IMPLIES: '\\implies',
  APPROX: '\\approx',
  NEQ: '\\neq',
  LEQ: '\\leq',
  GEQ: '\\geq'
};
