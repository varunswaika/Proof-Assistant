/**
 * @fileoverview Meta-level transformation laws for mathematical proofs.
 *
 * This module provides advanced transformation capabilities based on meta-theorems
 * in mathematical logic and set theory. It implements:
 *
 * 1. Principle of Duality: Generates dual laws by swapping dual operators (∪↔∩, 0↔1)
 * 2. Self-Dual Transform: Applies complement to all variables
 * 3. Uniqueness of Complement: Derives complement relationships from proven laws
 *
 * These meta-laws allow users to generate new valid laws from proven laws without
 * explicit proof, based on fundamental mathematical principles.
 *
 * @module utils/proof/metaLaws
 */

import { AST } from './ast.js';
import { Parser } from './parser.js';

/**
 * Meta-level transformation laws for deriving new laws from proven laws.
 *
 * Provides static methods for applying meta-theorems like duality and complement
 * uniqueness to generate new valid laws without explicit proof.
 *
 * @class
 *
 * @example
 * // Generate dual of a proven law
 * const dualLaw = MetaLaws.generateDualCustomLaw(customLaw, theory, parser);
 *
 * // Generate self-dual transformation
 * const selfDualRule = MetaLaws.generateSelfDualRule('A ∪ B', theory, parser);
 */
export class MetaLaws {
    /**
     * Universal duality mappings for dual operators.
     *
     * These mappings are consistent across Boolean algebra, set theory, and propositional logic.
     * The complement operator (!) is self-dual and not included in the swaps.
     *
     * @static
     * @constant {Object<string, string>}
     * @property {string} | - Union/OR swaps with intersection/AND
     * @property {string} & - Intersection/AND swaps with union/OR
     * @property {string} 0 - Empty set/False swaps with universal set/True
     * @property {string} 1 - Universal set/True swaps with empty set/False
     */
    static DUALITY_SWAPS = {
        '|': '&',   // Union/OR ↔ Intersection/AND
        '&': '|',
        '0': '1',
        '1': '0'
    };

    /**
     * Applies the principle of duality to an AST.
     *
     * Swaps all dual operators according to DUALITY_SWAPS while leaving the
     * complement operator unchanged (since it is self-dual).
     *
     * @static
     * @param {Object} ast - AST node to transform
     * @param {string} ast.root - Operator or variable
     * @param {Array<Object>} ast.children - Child nodes
     * @returns {Object} Dual AST with swapped operators
     *
     * @example
     * // "A ∪ B" becomes "A ∩ B"
     * // "A ∩ B" becomes "A ∪ B"
     * // "Aᶜ ∪ B" becomes "Aᶜ ∩ B" (complement unchanged)
     */
    static applyDuality(ast) {
        if (!ast) return null;

        const dual = MetaLaws.DUALITY_SWAPS[ast.root];
        const newRoot = dual || ast.root;

        const newChildren = ast.children.map(child =>
            MetaLaws.applyDuality(child)
        );

        return {
            root: newRoot,
            children: newChildren
        };
    }

    /**
     * Generates the dual of a custom law using the principle of duality.
     *
     * By the duality principle, if a law is proven true, its dual is also true.
     * This allows automatic generation of new valid laws from proven ones.
     *
     * @static
     * @param {Object} customLaw - Custom law object
     * @param {string} customLaw.id - Unique identifier
     * @param {string} customLaw.name - Law name
     * @param {string} customLaw.LHS - Left-hand side expression
     * @param {string} customLaw.RHS - Right-hand side expression
     * @param {string} customLaw.theory - Theory ID
     * @param {number} [customLaw.level] - Law level
     * @param {Object} theory - Theory object containing symbol definitions
     * @param {Parser} parser - Parser instance
     * @returns {Object|null} Dual custom law object or null if generation fails
     *
     * @example
     * // Original law: "A ∪ (B ∩ C) = (A ∪ B) ∩ (A ∪ C)"
     * // Dual law:     "A ∩ (B ∪ C) = (A ∩ B) ∪ (A ∩ C)"
     */
    static generateDualCustomLaw(customLaw, theory, parser) {
        if (!customLaw || !theory || !parser) return null;

        const [lhsAST, lhsError] = parser.parse(customLaw.LHS, theory);
        const [rhsAST, rhsError] = parser.parse(customLaw.RHS, theory);

        if (lhsError || rhsError || !lhsAST || !rhsAST) {
            console.warn('[MetaLaws] Failed to parse custom law for duality:', lhsError || rhsError);
            return null;
        }

        const dualLHS = MetaLaws.applyDuality(lhsAST);
        const dualRHS = MetaLaws.applyDuality(rhsAST);

        const [dualLHSStr] = parser.unparse(dualLHS, theory, 'text');
        const [dualRHSStr] = parser.unparse(dualRHS, theory, 'text');

        return {
            id: `${customLaw.id}_dual`,
            name: `Dual: ${customLaw.name}`,
            LHS: dualLHSStr,
            RHS: dualRHSStr,
            theory: customLaw.theory,
            isDual: true,
            originalLawId: customLaw.id,
            level: customLaw.level || 0
        };
    }

    /**
     * Generates a self-dual transformation rule for an expression.
     *
     * Creates a rule that applies complement to all variables in the expression,
     * based on the self-duality property: f(A, B, C) = f(A', B', C').
     *
     * @static
     * @param {string} expression - Current expression string
     * @param {Object} theory - Theory object containing symbol definitions
     * @param {Parser} parser - Parser instance
     * @returns {Object|null} Self-dual rule object or null if not applicable
     * @returns {string} return.name - Rule identifier
     * @returns {string} return.text - Rule description
     * @returns {string} return.LHS - Left-hand side (original expression)
     * @returns {string} return.RHS - Right-hand side (complemented expression)
     * @returns {number} return.level - Rule level (0)
     * @returns {boolean} return.isSelfDual - Flag indicating self-dual rule
     * @returns {Array<string>} return.variables - Array of variables involved
     *
     * @example
     * // For expression "A ∪ B", generates:
     * // LHS: "A ∪ B"
     * // RHS: "Aᶜ ∪ Bᶜ"
     */
    static generateSelfDualRule(expression, theory, parser) {
        if (!expression || !theory || !parser) return null;

        const [ast, error] = parser.parse(expression, theory);
        if (error || !ast) {
            return null;
        }

        const variables = AST.getVariables(ast);

        if (variables.size === 0) {
            return null;
        }

        const complementedAST = MetaLaws.applyComplementToVariables(ast, variables);

        const [lhsStr] = parser.unparse(ast, theory, 'text');
        const [rhsStr] = parser.unparse(complementedAST, theory, 'text');

        if (lhsStr === rhsStr) {
            return null;
        }

        return {
            name: 'self_dual',
            text: 'Self-Dual (complement all variables)',
            LHS: lhsStr,
            RHS: rhsStr,
            level: 0,
            isSelfDual: true,
            variables: Array.from(variables)
        };
    }

    /**
     * Applies complement operator to all variables in an AST.
     *
     * Recursively traverses the AST and wraps each variable with the complement
     * operator. Handles double complements by unwrapping them.
     *
     * @static
     * @private
     * @param {Object} ast - AST node to transform
     * @param {Set<string>} variables - Set of variable names to complement
     * @returns {Object} AST with all variables complemented
     *
     * @example
     * // "A ∪ B" becomes "Aᶜ ∪ Bᶜ"
     * // "Aᶜ ∪ B" becomes "A ∪ Bᶜ" (double complement removed)
     */
    static applyComplementToVariables(ast, variables) {
        if (!ast) return null;

        if (AST.isLeaf(ast) && variables.has(ast.root)) {
            return AST.createUnary('!', AST.clone(ast));
        }

        if (AST.isUnary(ast) && ast.root === '!' &&
            AST.isLeaf(ast.children[0]) && variables.has(ast.children[0].root)) {
            return AST.clone(ast.children[0]);
        }

        return {
            root: ast.root,
            children: ast.children.map(child =>
                MetaLaws.applyComplementToVariables(child, variables)
            )
        };
    }

    /**
     * Checks if a theory supports duality transformations.
     *
     * A theory supports duality if it has all required dual operator pairs.
     *
     * @static
     * @param {Object} theory - Theory object
     * @param {Array<Object>} theory.symbols - Symbol definitions
     * @returns {boolean} True if theory supports duality
     */
    static supportsDuality(theory) {
        if (!theory || !theory.symbols) return false;

        const symbolIds = theory.symbols.map(s => s.id);
        const hasDualOps = ['|', '&'].every(op => symbolIds.includes(op));
        const hasDualConsts = ['0', '1'].every(c => symbolIds.includes(c));

        return hasDualOps && hasDualConsts;
    }

    /**
     * Checks if a theory supports self-dual transformations.
     *
     * A theory supports self-dual if it has the complement operator (!).
     *
     * @static
     * @param {Object} theory - Theory object
     * @param {Array<Object>} theory.symbols - Symbol definitions
     * @returns {boolean} True if theory supports self-dual transformations
     */
    static supportsSelfDual(theory) {
        if (!theory || !theory.symbols) return false;
        return theory.symbols.some(s => s.id === '!');
    }

    /**
     * Generates dual laws for all completed custom laws.
     *
     * Batch operation that generates duals for multiple laws at once.
     *
     * @static
     * @param {Array<Object>} customLaws - Array of custom law objects
     * @param {Object} theory - Theory object
     * @param {Parser} parser - Parser instance
     * @returns {Array<Object>} Array of dual custom law objects
     */
    static generateDualCustomLaws(customLaws, theory, parser) {
        if (!MetaLaws.supportsDuality(theory)) {
            return [];
        }

        return customLaws
            .filter(law => !law.isDual)
            .map(law => MetaLaws.generateDualCustomLaw(law, theory, parser))
            .filter(dualLaw => dualLaw !== null);
    }

    /**
     * Converts an AST back to string representation with proper display characters.
     *
     * @static
     * @deprecated Use parser.unparse() instead
     * @param {Object} ast - The AST node
     * @param {Object} theory - Theory object with symbol definitions
     * @returns {string} String representation
     */
    static astToString(ast, theory) {
        if (!ast || !theory) return '';

        const parser = new Parser();
        const [str] = parser.unparse(ast, theory, 'text');
        return str;
    }

    /**
     * Detects complement pairs from custom laws using the Uniqueness of Complement theorem.
     *
     * Uniqueness of Complement Theorem (Set Theory):
     * If A ∪ B = 𝒰 and A ∩ B = ∅, then B is the unique complement of A (B = Aᶜ)
     *
     * This method scans custom laws to find pairs that satisfy both conditions,
     * allowing automatic derivation of complement relationships.
     *
     * @static
     * @param {Array<Object>} customLaws - Array of completed custom law objects
     * @param {Object} theory - Theory object (must be set_theory)
     * @param {Parser} parser - Parser instance
     * @returns {Array<Object>} Array of complement pair objects
     * @returns {Object} return[].exprA - First expression AST
     * @returns {Object} return[].exprB - Second expression AST
     * @returns {string} return[].keyA - String representation of exprA
     * @returns {string} return[].keyB - String representation of exprB
     * @returns {Object} return[].unionLaw - Law proving A ∪ B = 𝒰
     * @returns {Object} return[].intersectionLaw - Law proving A ∩ B = ∅
     */
    static detectComplementPairs(customLaws, theory, parser) {
        if (!theory || theory.id !== 'set_theory') {
            console.log('[MetaLaws] Not set theory, skipping complement detection');
            return [];
        }

        console.log('[MetaLaws] Detecting complement pairs from', customLaws.length, 'custom laws');

        const pairs = [];
        const unionLaws = customLaws.filter(law => {
            const [lhsAST] = parser.parse(law.LHS, theory);
            const [rhsAST] = parser.parse(law.RHS, theory);

            if (!lhsAST || !rhsAST) return false;

            // Check if LHS is union and RHS is universal set (or vice versa)
            const matches = MetaLaws._isUnionEqualsUniversal(lhsAST, rhsAST) ||
                   MetaLaws._isUnionEqualsUniversal(rhsAST, lhsAST);

            if (matches) {
                console.log('[MetaLaws] Found union law:', law.name, law.LHS, '=', law.RHS);
            }
            return matches;
        });

        // Find all laws that match A ∩ B = ∅ pattern
        const intersectionLaws = customLaws.filter(law => {
            const [lhsAST] = parser.parse(law.LHS, theory);
            const [rhsAST] = parser.parse(law.RHS, theory);

            if (!lhsAST || !rhsAST) return false;

            // Check if LHS is intersection and RHS is empty set (or vice versa)
            const matches = MetaLaws._isIntersectionEqualsEmpty(lhsAST, rhsAST) ||
                   MetaLaws._isIntersectionEqualsEmpty(rhsAST, lhsAST);

            if (matches) {
                console.log('[MetaLaws] Found intersection law:', law.name, law.LHS, '=', law.RHS);
            }
            return matches;
        });

        console.log('[MetaLaws] Found', unionLaws.length, 'union laws and', intersectionLaws.length, 'intersection laws');

        // Match pairs: same variables in both union and intersection laws
        for (const unionLaw of unionLaws) {
            const [unionAST] = parser.parse(unionLaw.LHS, theory);
            const [rhsAST] = parser.parse(unionLaw.RHS, theory);

            const unionPair = MetaLaws._extractUnionVariables(unionAST, rhsAST);
            console.log('[MetaLaws] Union pair extracted:', unionPair);
            if (!unionPair) continue;

            for (const intersectLaw of intersectionLaws) {
                const [intAST] = parser.parse(intersectLaw.LHS, theory);
                const [intRhsAST] = parser.parse(intersectLaw.RHS, theory);

                const intPair = MetaLaws._extractIntersectionVariables(intAST, intRhsAST);
                console.log('[MetaLaws] Intersection pair extracted:', intPair);
                if (!intPair) continue;

                // Check if same variables (order doesn't matter)
                const isSame = MetaLaws._sameVariablePair(unionPair, intPair);
                console.log('[MetaLaws] Comparing pairs - same?', isSame);

                if (isSame) {
                    console.log('[MetaLaws] ✓ Found complement pair!');
                    pairs.push({
                        exprA: unionPair.exprA,
                        exprB: unionPair.exprB,
                        keyA: unionPair.keyA,
                        keyB: unionPair.keyB,
                        unionLaw: unionLaw,
                        intersectionLaw: intersectLaw
                    });
                }
            }
        }

        console.log('[MetaLaws] Total complement pairs found:', pairs.length);
        return pairs;
    }

    /**
     * Generates complement recognition laws from detected complement pairs.
     *
     * For each pair (A, B) where A ∪ B = 𝒰 and A ∩ B = ∅,
     * creates laws: B = Aᶜ and A = Bᶜ (by uniqueness of complement theorem).
     *
     * @static
     * @param {Array<Object>} complementPairs - Pairs from detectComplementPairs()
     * @param {Object} theory - Theory object
     * @param {Parser} parser - Parser instance
     * @returns {Array<Object>} Array of complement recognition law objects
     */
    static generateComplementLaws(complementPairs, theory, parser) {
        if (!parser) return [];

        return complementPairs.flatMap(pair => {
            // By uniqueness of complement: if A ∪ B = 𝒰 and A ∩ B = ∅, then B = Aᶜ
            // Generate both directions: B = Aᶜ and A = Bᶜ

            const exprAComplemented = AST.createUnary('!', pair.exprA);
            const exprBComplemented = AST.createUnary('!', pair.exprB);

            const [exprAStr] = parser.unparse(pair.exprA, theory, 'text');
            const [exprBStr] = parser.unparse(pair.exprB, theory, 'text');
            const [exprACompStr] = parser.unparse(exprAComplemented, theory, 'text');
            const [exprBCompStr] = parser.unparse(exprBComplemented, theory, 'text');

            return [
                {
                    id: `complement_${pair.keyA.replace(/[^a-zA-Z0-9]/g, '_')}_1`,
                    name: `Uniqueness of Complement`,
                    text: `From ${pair.unionLaw.name} and ${pair.intersectionLaw.name}`,
                    LHS: exprBStr,
                    RHS: exprACompStr,
                    level: 5,
                    isComplement: true,
                    derivedFrom: [pair.unionLaw.id, pair.intersectionLaw.id],
                    theory: theory.id
                },
                {
                    id: `complement_${pair.keyA.replace(/[^a-zA-Z0-9]/g, '_')}_2`,
                    name: `Uniqueness of Complement`,
                    text: `From ${pair.unionLaw.name} and ${pair.intersectionLaw.name}`,
                    LHS: exprAStr,
                    RHS: exprBCompStr,
                    level: 5,
                    isComplement: true,
                    derivedFrom: [pair.unionLaw.id, pair.intersectionLaw.id],
                    theory: theory.id
                }
            ];
        });
    }

    /**
     * Helper: Check if AST represents A ∪ B on left and U on right
     * @private
     */
    static _isUnionEqualsUniversal(lhs, rhs) {
        return lhs.root === '|' &&
               lhs.children.length === 2 &&
               rhs.root === '1' &&
               AST.isLeaf(rhs);
    }

    /**
     * Helper: Check if AST represents A ∩ B on left and ∅ on right
     * @private
     */
    static _isIntersectionEqualsEmpty(lhs, rhs) {
        return lhs.root === '&' &&
               lhs.children.length === 2 &&
               rhs.root === '0' &&
               AST.isLeaf(rhs);
    }

    /**
     * Helper: Extract operands from union expression A ∪ B = 𝒰
     * Returns both operands A and B (any expressions)
     * @private
     */
    static _extractUnionVariables(lhs, rhs) {
        if (!MetaLaws._isUnionEqualsUniversal(lhs, rhs)) return null;

        const left = lhs.children[0];
        const right = lhs.children[1];

        // Return both operands as expressions
        return {
            exprA: left,
            exprB: right,
            keyA: AST.toString(left),
            keyB: AST.toString(right)
        };
    }

    /**
     * Helper: Extract operands from intersection expression A ∩ B = ∅
     * Returns both operands A and B (any expressions)
     * @private
     */
    static _extractIntersectionVariables(lhs, rhs) {
        if (!MetaLaws._isIntersectionEqualsEmpty(lhs, rhs)) return null;

        const left = lhs.children[0];
        const right = lhs.children[1];

        // Return both operands as expressions
        return {
            exprA: left,
            exprB: right,
            keyA: AST.toString(left),
            keyB: AST.toString(right)
        };
    }

    /**
     * Helper: Check if expr2 is the complement of expr1
     * Handles cases like: B = A' or (b ∪ a)ᶜ is complement of (a ∪ b)
     * @private
     */
    static _isComplement(expr2, expr1) {
        // Check if expr2 is !expr1
        if (AST.isUnary(expr2) && expr2.root === '!') {
            const result = AST.equals(expr2.children[0], expr1);
            console.log('[MetaLaws] Checking complement:', AST.toString(expr2), 'vs', AST.toString(expr1), '→', result);
            return result;
        }
        console.log('[MetaLaws] Not a complement (not unary):', AST.toString(expr2));
        return false;
    }

    /**
     * Helper: Check if two expression pairs are the same (order doesn't matter)
     * Compares the keys (string representations) of the expressions
     * @private
     */
    static _sameVariablePair(pair1, pair2) {
        return (pair1.keyA === pair2.keyA && pair1.keyB === pair2.keyB) ||
               (pair1.keyA === pair2.keyB && pair1.keyB === pair2.keyA);
    }
}
