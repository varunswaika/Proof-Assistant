/**
 * @fileoverview Pattern matching engine for rule validation.
 *
 * This module provides the PatternMatcher class which validates whether a transformation
 * from one expression to another follows a given law or rule. It uses pattern matching
 * to bind variables in rule templates to concrete expressions and verify the transformation.
 *
 * Pattern matching algorithm:
 * 1. Parse both the rule's LHS/RHS and the from/to expressions into ASTs
 * 2. Try matching in both directions (LHS→RHS and RHS→LHS)
 * 3. Bind pattern variables (single letters) to concrete subexpressions
 * 4. Instantiate the target pattern with the bindings
 * 5. Check if the result equals the expected expression
 *
 * Special handling for level 0 rules (Givens):
 * - Single letters are treated as literals, not pattern variables
 * - Ensures givens apply only to specific variables, not as general laws
 *
 * @module utils/proof/PatternMatcher
 */

import { AST } from './ast.js';
import { Parser } from './Parser.js';

/**
 * Pattern matcher for validating rule-based transformations.
 *
 * Determines whether a transformation from one expression to another is valid
 * according to a given rule by using pattern matching with variable substitution.
 *
 * @class
 *
 * @example
 * const matcher = new PatternMatcher();
 * const commutativityRule = { LHS: 'x ∪ y', RHS: 'y ∪ x', level: 1 };
 * const result = matcher.validateTransformation(
 *   fromAST,  // A ∪ B
 *   toAST,    // B ∪ A
 *   commutativityRule,
 *   setTheory
 * );
 * console.log(result.success); // true
 */
export class PatternMatcher {
    /**
     * Creates a new PatternMatcher instance.
     */
    constructor() {
        this.parser = new Parser();
    }

    /**
     * Validates that a transformation from one expression to another follows a given rule.
     *
     * Attempts to match the rule's pattern in both directions (LHS→RHS and RHS→LHS)
     * and checks if the transformation is valid. For level 0 rules (Givens), pattern
     * matching is disabled to ensure exact literal matching.
     *
     * @param {Object} fromAST - Starting expression AST
     * @param {Object} toAST - Target expression AST
     * @param {Object} rule - Rule object with LHS, RHS, and level
     * @param {string} rule.LHS - Left-hand side pattern of the rule
     * @param {string} rule.RHS - Right-hand side pattern of the rule
     * @param {number} rule.level - Rule level (0=Given, 1+=Law)
     * @param {Object} theory - Theory object for parsing patterns
     * @param {boolean} [strict=true] - If true, only allow one application; if false, allow multiple
     * @returns {Object} Result object with success and error properties
     * @returns {boolean} return.success - Whether the transformation is valid
     * @returns {string|null} return.error - Error message if transformation is invalid
     *
     * @example
     * const result = matcher.validateTransformation(
     *   fromAST,
     *   toAST,
     *   { LHS: 'x ∪ y', RHS: 'y ∪ x', level: 1 },
     *   theory
     * );
     */
    validateTransformation(fromAST, toAST, rule, theory, strict = true) {
        console.log('[PatternMatcher] validateTransformation called!', rule);

        if (!rule || !rule.LHS || !rule.RHS) {
            return { success: false, error: 'Invalid rule provided' };
        }

        if (this.equals(fromAST, toAST)) {
            return { success: false, error: 'No rule has been applied' };
        }

        console.log('[PatternMatcher] Rule info:', {
            ruleName: rule.name,
            ruleLevel: rule.level,
            ruleLevelType: typeof rule.level,
            ruleLHS: rule.LHS,
            ruleRHS: rule.RHS,
            fullRule: rule
        });

        const usePatternMatching = rule.level !== 0;

        console.log('[PatternMatcher] usePatternMatching:', usePatternMatching);

        const [lhsPattern] = this.parser.parse(rule.LHS, theory);
        const [rhsPattern] = this.parser.parse(rule.RHS, theory);

        if (!lhsPattern || !rhsPattern) {
            return { success: false, error: 'Failed to parse rule patterns' };
        }

        const forwardResult = this.tryApplyInDirection(fromAST, toAST, lhsPattern, rhsPattern, usePatternMatching);
        if (forwardResult === 'Success') {
            return { success: true, error: null };
        }

        const reverseResult = this.tryApplyInDirection(fromAST, toAST, rhsPattern, lhsPattern, usePatternMatching);
        if (reverseResult === 'Success') {
            return { success: true, error: null };
        }

        const diffCount = this.countDifferences(fromAST, toAST);
        if (diffCount === 0) {
            return { success: false, error: 'No rule has been applied' };
        }
        if (strict && diffCount > 1) {
            return { success: false, error: 'Too many changes have been made. Please only apply the rule in one place' };
        }

        return { success: false, error: 'The chosen rule does not apply' };
    }

    /**
     * Attempts to apply a rule in one direction (LHS → RHS or RHS → LHS).
     *
     * First tries matching at the root level, then recursively in subexpressions
     * if the root-level match fails.
     *
     * @private
     * @param {Object} fromAST - Starting expression AST
     * @param {Object} toAST - Target expression AST
     * @param {Object} lhsPattern - Left-hand side pattern AST to match
     * @param {Object} rhsPattern - Right-hand side pattern AST to instantiate
     * @param {boolean} [usePatternMatching=true] - If false, single letters are literals (for level 0 rules)
     * @returns {string} 'Success' if transformation is valid, otherwise error message
     */
    tryApplyInDirection(fromAST, toAST, lhsPattern, rhsPattern, usePatternMatching = true) {
        const bindings1 = {};
        if (this.matchPattern(lhsPattern, fromAST, bindings1, usePatternMatching)) {
            const transformed = this.instantiatePattern(rhsPattern, bindings1, usePatternMatching);
            if (this.equals(transformed, toAST)) {
                return 'Success';
            }
        }

        const bindings2 = {};
        if (this.matchPattern(rhsPattern, toAST, bindings2, usePatternMatching)) {
            const transformed = this.instantiatePattern(lhsPattern, bindings2, usePatternMatching);
            if (this.equals(transformed, fromAST)) {
                return 'Success';
            }
        }

        if (fromAST.root !== toAST.root || fromAST.children.length !== toAST.children.length) {
            return 'The chosen rule does not apply';
        }

        const diffChildren = fromAST.children.filter((child, i) =>
            !this.equals(child, toAST.children[i])
        );

        if (diffChildren.length === 0) {
            return 'No rule has been applied';
        }
        if (diffChildren.length > 1) {
            return 'The chosen rule does not apply';
        }

        const diffIndex = fromAST.children.findIndex((child, i) =>
            !this.equals(child, toAST.children[i])
        );

        return this.tryApplyInDirection(
            fromAST.children[diffIndex],
            toAST.children[diffIndex],
            lhsPattern,
            rhsPattern,
            usePatternMatching
        );
    }

    /**
     * Matches a pattern AST against a concrete expression AST.
     *
     * Pattern variables (single letters) can match any subexpression. Once a variable
     * is bound to a subexpression, subsequent occurrences must match the same subexpression.
     *
     * @private
     * @param {Object} pattern - Pattern AST with potential variables (single letters)
     * @param {Object} concrete - Concrete expression AST to match against
     * @param {Object} [bindings={}] - Variable bindings object (modified in place)
     * @param {boolean} [usePatternMatching=true] - If false, single letters are treated as literals
     * @returns {boolean} True if pattern matches the concrete expression
     *
     * @example
     * // With pattern matching enabled (level 1+ rules):
     * matchPattern(parseAST('x ∪ y'), parseAST('A ∪ B'), bindings);
     * // bindings = { x: AST(A), y: AST(B) }, returns true
     *
     * // With pattern matching disabled (level 0 rules/Givens):
     * matchPattern(parseAST('A ∩ B'), parseAST('A ∩ B'), bindings, false);
     * // returns true (exact match)
     * matchPattern(parseAST('A ∩ B'), parseAST('x ∩ y'), bindings, false);
     * // returns false (different literals)
     */
    matchPattern(pattern, concrete, bindings = {}, usePatternMatching = true) {
        if (!pattern || !concrete) return false;
        if (usePatternMatching && this.isPatternVariable(pattern)) {
            const varName = pattern.root;
            if (bindings[varName]) {
                return this.equals(bindings[varName], concrete);
            }
            bindings[varName] = AST.clone(concrete);
            return true;
        }

        if (pattern.root !== concrete.root) return false;
        if (pattern.children.length !== concrete.children.length) return false;

        return pattern.children.every((child, i) =>
            this.matchPattern(child, concrete.children[i], bindings, usePatternMatching)
        );
    }

    /**
     * Instantiates a pattern by replacing variables with their bound values.
     *
     * Takes a pattern AST and a bindings object and produces a new AST where
     * all pattern variables have been replaced with their corresponding concrete values.
     *
     * @private
     * @param {Object} pattern - Pattern AST with variables
     * @param {Object} bindings - Variable bindings mapping variable names to ASTs
     * @param {boolean} [usePatternMatching=true] - If false, single letters are not replaced
     * @returns {Object} Instantiated AST with all variables replaced
     *
     * @example
     * // Pattern: "y ∪ x", Bindings: { x: AST(A), y: AST(B) }
     * instantiatePattern(parseAST('y ∪ x'), { x: astA, y: astB });
     * // Returns: AST representing "B ∪ A"
     */
    instantiatePattern(pattern, bindings, usePatternMatching = true) {
        if (!pattern) return null;

        if (usePatternMatching && this.isPatternVariable(pattern)) {
            return bindings[pattern.root] ? AST.clone(bindings[pattern.root]) : pattern;
        }

        return {
            root: pattern.root,
            children: pattern.children.map(child => this.instantiatePattern(child, bindings, usePatternMatching))
        };
    }

    /**
     * Checks if an AST node represents a pattern variable.
     *
     * Pattern variables are single letters (a-z, A-Z) with no children.
     *
     * @private
     * @param {Object} node - AST node to check
     * @returns {boolean} True if node is a pattern variable
     */
    isPatternVariable(node) {
        return node.children.length === 0 && /^[a-zA-Z]$/.test(node.root);
    }

    /**
     * Counts the number of structural differences between two ASTs.
     *
     * @private
     * @param {Object} ast1 - First AST
     * @param {Object} ast2 - Second AST
     * @returns {number} Number of differences
     */
    countDifferences(ast1, ast2) {
        if (this.equals(ast1, ast2)) return 0;

        if (ast1.root !== ast2.root || ast1.children.length !== ast2.children.length) {
            return 1;
        }

        return ast1.children.reduce((count, child, i) =>
            count + this.countDifferences(child, ast2.children[i]), 0
        );
    }

    /**
     * Checks if two ASTs are structurally equal.
     *
     * Delegates to the AST utility's equals method.
     *
     * @private
     * @param {Object} ast1 - First AST
     * @param {Object} ast2 - Second AST
     * @returns {boolean} True if ASTs are equal
     */
    equals(ast1, ast2) {
        return AST.equals(ast1, ast2);
    }
}
