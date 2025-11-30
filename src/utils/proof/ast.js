/**
 * @fileoverview Abstract Syntax Tree (AST) utilities for mathematical expressions.
 *
 * This module provides a comprehensive set of utilities for creating, manipulating,
 * and analyzing Abstract Syntax Trees that represent mathematical expressions.
 *
 * AST Node Structure:
 * Each node in the tree has two properties:
 * - root: string - The operator, symbol, or variable (e.g., '&', '|', '!', 'A', '0')
 * - children: Array<Object> - Child nodes (empty array for leaf nodes like variables)
 *
 * Tree Classification:
 * - Leaf nodes: No children (variables or constants)
 * - Unary nodes: One child (prefix or postfix operators)
 * - Binary nodes: Two children (infix operators)
 *
 * @module utils/proof/ast
 *
 * @example
 * // "A ∪ B" becomes:
 * {
 *   root: '|',
 *   children: [
 *     { root: 'A', children: [] },
 *     { root: 'B', children: [] }
 *   ]
 * }
 */

/**
 * Abstract Syntax Tree utilities for mathematical expressions.
 *
 * Provides static methods for creating, manipulating, and analyzing AST nodes.
 *
 * @class
 */
export class AST {
    /**
     * Create AST node with given root and children
     * @param {string} root - The operator, symbol, or variable
     * @param {Array} children - Child nodes (default: empty array)
     * @returns {Object} AST node { root, children }
     */
    static createNode(root, children = []) {
        return { root, children };
    }

    /**
     * Create leaf node (variable or constant)
     * @param {string} symbol - Variable name (e.g., 'A', 'x') or constant (e.g., '0', '1')
     * @returns {Object} Leaf node with no children
     */
    static createLeaf(symbol) {
        return AST.createNode(symbol, []);
    }

    /**
     * Create unary operation node (e.g., complement, negation)
     * @param {string} operator - Unary operator (e.g., '!' for complement)
     * @param {Object} operand - The child node
     * @returns {Object} Unary AST node
     */
    static createUnary(operator, operand) {
        return AST.createNode(operator, [operand]);
    }

    /**
     * Create binary operation node (e.g., union, intersection, AND, OR)
     * @param {string} operator - Binary operator (e.g., '|', '&')
     * @param {Object} left - Left child node
     * @param {Object} right - Right child node
     * @returns {Object} Binary AST node
     */
    static createBinary(operator, left, right) {
        return AST.createNode(operator, [left, right]);
    }

    /**
     * Check if two AST nodes are structurally equal (same operators and structure)
     * @param {Object} t1 - First AST node
     * @param {Object} t2 - Second AST node
     * @returns {boolean} True if trees are identical
     */
    static equals(t1, t2) {
        if (!t1 || !t2) return false;
        if (t1.root !== t2.root) return false;
        if (t1.children.length !== t2.children.length) return false;

        for (let i = 0; i < t1.children.length; i++) {
            if (!AST.equals(t1.children[i], t2.children[i])) return false;
        }
        return true;
    }

    /**
     * Deep clone AST node (creates a complete copy)
     * @param {Object} node - AST node to clone
     * @returns {Object} Cloned AST node
     */
    static clone(node) {
        if (!node) return null;
        return AST.createNode(node.root, node.children.map(child => AST.clone(child)));
    }

    /**
     * Check if node is a leaf (variable or constant with no children)
     * @param {Object} node - AST node
     * @returns {boolean} True if node has no children
     */
    static isLeaf(node) {
        return node.children.length === 0;
    }

    /**
     * Check if node is unary (has exactly one child)
     * @param {Object} node - AST node
     * @returns {boolean} True if node has one child
     */
    static isUnary(node) {
        return node.children.length === 1;
    }

    /**
     * Check if node is binary (has exactly two children)
     * @param {Object} node - AST node
     * @returns {boolean} True if node has two children
     */
    static isBinary(node) {
        return node.children.length === 2;
    }

    /**
     * Get tree height (depth from this node to deepest leaf)
     * @param {Object} node - AST node
     * @returns {number} Height (0 for leaves)
     */
    static getHeight(node) {
        if (AST.isLeaf(node)) return 0;
        return 1 + Math.max(...node.children.map(child => AST.getHeight(child)));
    }

    /**
     * Count total nodes in tree
     * @param {Object} node - AST node
     * @returns {number} Total node count including this node
     */
    static getNodeCount(node) {
        return 1 + node.children.reduce((sum, child) => sum + AST.getNodeCount(child), 0);
    }

    /**
     * Get all variables in tree (single letters A-Z, a-z)
     * @param {Object} node - AST node
     * @returns {Set} Set of variable names
     */
    static getVariables(node) {
        const variables = new Set();

        if (AST.isLeaf(node) && /^[a-zA-Z]$/.test(node.root)) {
            variables.add(node.root);
        }

        node.children.forEach(child => {
            AST.getVariables(child).forEach(v => variables.add(v));
        });

        return variables;
    }

    /**
     * Replace all occurrences of target subtree with replacement
     * @param {Object} node - AST node to search
     * @param {Object} target - Subtree to find
     * @param {Object} replacement - Subtree to replace with
     * @returns {Object} New AST with replacements
     */
    static replace(node, target, replacement) {
        if (AST.equals(node, target)) {
            return AST.clone(replacement);
        }

        return AST.createNode(
            node.root,
            node.children.map(child => AST.replace(child, target, replacement))
        );
    }

    /**
     * Convert AST to string (for debugging)
     * @param {Object} node - AST node
     * @returns {string} String representation
     */
    static toString(node) {
        if (AST.isLeaf(node)) return node.root;
        if (AST.isUnary(node)) return node.root + "(" + AST.toString(node.children[0]) + ")";
        if (AST.isBinary(node)) {
            return "(" + AST.toString(node.children[0]) + " " + node.root + " " + AST.toString(node.children[1]) + ")";
        }

        // N-ary operations
        const childStrings = node.children.map(child => AST.toString(child));
        return node.root + "(" + childStrings.join(", ") + ")";
    }

    /**
     * Validate that object is a proper AST node
     * @param {Object} node - Object to validate
     * @returns {boolean} True if valid AST structure
     */
    static isValidNode(node) {
        if (!node || typeof node !== 'object') return false;
        if (typeof node.root !== 'string') return false;
        if (!Array.isArray(node.children)) return false;
        return node.children.every(child => AST.isValidNode(child));
    }
}
