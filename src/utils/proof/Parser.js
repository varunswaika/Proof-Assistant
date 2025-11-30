/**
 * @fileoverview Mathematical expression parser for converting strings to AST.
 *
 * This module provides the Parser class which converts mathematical expressions
 * written with Unicode symbols into Abstract Syntax Trees (AST) and vice versa.
 * It supports theory-specific symbols and operators defined in theories.json.
 *
 * The parser handles:
 * - Character validation against theory symbols
 * - Symbol conversion (Unicode display → ASCII internal IDs)
 * - Parentheses balancing
 * - Operator precedence and associativity
 * - Both prefix and postfix unary operators
 * - Binary operators
 *
 * @module utils/proof/Parser
 */

import { AST } from './ast.js';

/**
 * Parser for mathematical expressions.
 *
 * Converts string expressions to Abstract Syntax Trees (AST) based on theory-specific
 * symbol definitions, and can unparse AST back to string format (text or LaTeX).
 *
 * @class
 *
 * @example
 * const parser = new Parser();
 * const [ast, error] = parser.parse('A ∪ B', setTheory);
 * if (!error) {
 *   const [text] = parser.unparse(ast, setTheory, 'text');
 *   const [latex] = parser.unparse(ast, setTheory, 'latex');
 * }
 */
export class Parser {
    /**
     * Parses an expression string into an Abstract Syntax Tree.
     *
     * Validates the expression against the theory's symbols, converts display symbols
     * to internal IDs, checks parentheses balance, and recursively builds the AST.
     *
     * @param {string} expression - Mathematical expression with Unicode symbols (e.g., "A ∪ B")
     * @param {Object} theory - Theory object containing symbol definitions
     * @param {Array<Object>} theory.symbols - Array of symbol objects with id, display, latex, arity
     * @returns {[Object|null, string]} Tuple of [ast, error]. On success: [ast, ""]. On failure: [null, errorMessage]
     *
     * @example
     * const [ast, error] = parser.parse('A ∪ B', setTheory);
     * if (error) {
     *   console.error('Parse error:', error);
     * } else {
     *   console.log('AST:', ast);
     * }
     */
    parse(expression, theory) {
        if (!theory || !theory.symbols) {
            return [null, "Invalid theory provided"];
        }

        if (typeof expression !== "string") {
            return [null, "Expression must be a string"];
        }

        const invalidChars = this.checkChars(expression, theory.symbols);
        if (invalidChars) {
            return [null, `Unexpected characters: ${invalidChars}`];
        }

        const sanitized = this.toASCII(expression, theory.symbols);

        const parenBalance = this.checkParens(sanitized);
        if (parenBalance !== 0) {
            return [null, `Unmatched '${parenBalance > 0 ? '(' : ')'}'`];
        }

        const ast = this.parseExpression(sanitized, 0, sanitized.length, theory.symbols);
        return [ast, ast ? "" : "Unable to parse expression"];
    }

    /**
     * Converts an AST back to string representation.
     *
     * Supports multiple output formats for different use cases. The precedence
     * level is used internally to determine when parentheses are needed.
     *
     * @param {Object} ast - AST node to convert
     * @param {string} ast.root - Operator or variable
     * @param {Array<Object>} ast.children - Child nodes
     * @param {Object} theory - Theory object with symbol definitions
     * @param {string} [format='text'] - Output format: 'text' (Unicode) or 'latex' (LaTeX code)
     * @returns {[string, number]} Tuple of [formatted string, precedence level]
     *
     * @example
     * const [text, _] = parser.unparse(ast, setTheory, 'text');     // "A ∪ B"
     * const [latex, _] = parser.unparse(ast, setTheory, 'latex');   // "A \\cup B"
     */
    unparse(ast, theory, format = "text") {
        if (!ast || !theory) return ["", 0];

        let result;
        switch (ast.children.length) {
            case 0:
                if (/[A-Za-z]/.test(ast.root)) {
                    return [ast.root, 0];
                }
                return [this.getSymbolDisplay(ast.root, theory.symbols, format), 0];

            case 1:
                const [childText, childPrec] = this.unparse(ast.children[0], theory, format);
                const text = childPrec === 2 ? `(${childText})` : childText;
                const symbolText = this.getSymbolDisplay(ast.root, theory.symbols, format);

                const isPostfix = this.getSymbolArity(ast.root, theory.symbols) < 0;

                if (format === 'latex') {
                    result = isPostfix ?
                        [text + " " + symbolText + " ", 1] :
                        [" " + symbolText + " " + text, 1];
                } else {
                    result = isPostfix ?
                        [text + symbolText, 1] :
                        [symbolText + text, 1];
                }
                break;

            case 2:
                const [leftText, leftPrec] = this.unparse(ast.children[0], theory, format);
                const [rightText, rightPrec] = this.unparse(ast.children[1], theory, format);
                const left = leftPrec === 2 ? `(${leftText})` : leftText;
                const right = rightPrec === 2 ? `(${rightText})` : rightText;
                const operator = this.getSymbolDisplay(ast.root, theory.symbols, format);

                if (format === 'latex') {
                    result = [left + " " + operator + " " + right, 2];
                } else {
                    result = [left + " " + operator + " " + right, 2];
                }
                break;

            default:
                return ["", 0];
        }

        if (format === 'latex' && result) {
            result[0] = this.collapseLatexSuperscripts(result[0]);
        }

        return result || ["", 0];
    }

    /**
     * Collapses consecutive superscripts in LaTeX strings.
     *
     * Converts patterns like ^{e1}^{e2} to ^{e1 e2}. Repeats until no more
     * consecutive superscripts are found.
     *
     * @private
     * @param {string} latex - LaTeX string potentially containing consecutive superscripts
     * @returns {string} LaTeX string with collapsed superscripts
     *
     * @example
     * collapseLatexSuperscripts('A^{c}^{c}'); // Returns 'A^{c c}'
     */
    collapseLatexSuperscripts(latex) {
        let result = latex;
        let changed = true;

        while (changed) {
            const before = result;
            result = result.replace(/\^\{([^}]*)\}\s*\^\{([^}]*)\}/g, '^{$1 $2}');
            changed = (result !== before);
        }

        return result;
    }

    /**
     * Checks for invalid characters not defined in the theory.
     *
     * @private
     * @param {string} str - Expression string to validate
     * @param {Array<Object>} symbols - Theory symbols array
     * @returns {string} Invalid characters found, or empty string if all valid
     */
    checkChars(str, symbols) {
        const symbolTexts = symbols.map(s => this.escapeRegex(s.display)).join('|');
        const validPattern = new RegExp(`${symbolTexts}|[A-Za-z()]`, 'g');
        const sanitized = str.replace(/\s/g, '');
        return sanitized.replace(validPattern, '');
    }

    /**
     * Converts Unicode display symbols to ASCII internal IDs.
     *
     * Wraps the expression in parentheses and replaces all display symbols
     * with their corresponding internal IDs for easier parsing.
     *
     * @private
     * @param {string} str - Expression with Unicode symbols
     * @param {Array<Object>} symbols - Theory symbols array
     * @returns {string} Expression with ASCII IDs
     *
     * @example
     * toASCII('A ∪ B', symbols); // Returns '(A|B)'
     */
    toASCII(str, symbols) {
        const sanitized = `(${str.replace(/\s/g, '')})`;

        return symbols.reduce((result, symbol) => {
            const regex = new RegExp(this.escapeRegex(symbol.display), 'g');
            return result.replace(regex, symbol.id);
        }, sanitized);
    }

    /**
     * Checks if parentheses are balanced in the expression.
     *
     * @private
     * @param {string} str - Expression string to check
     * @returns {number} 0 if balanced, positive if too many '(', negative if too many ')'
     */
    checkParens(str) {
        let count = 0;
        for (let i = 0; i < str.length && count >= 0; i++) {
            if (str[i] === '(') count++;
            else if (str[i] === ')') count--;
        }
        return count;
    }

    /**
     * Recursively parses an expression segment into an AST.
     *
     * This is the core parsing algorithm that handles operator precedence,
     * unary/binary operators, and parentheses grouping.
     *
     * @private
     * @param {string} str - Full sanitized expression string
     * @param {number} start - Start index of segment to parse
     * @param {number} end - End index of segment to parse (exclusive)
     * @param {Array<Object>} symbols - Theory symbols array
     * @returns {Object|null} AST node or null if parsing fails
     */
    parseExpression(str, start, end, symbols) {
        while (start < end && str[start] === '(' && str[end-1] === ')') {
            let count = 1, i = start + 1;
            while (i < end - 1 && count > 0) {
                if (str[i] === '(') count++;
                else if (str[i] === ')') count--;
                i++;
            }
            if (count !== 1) break;
            start++;
            end--;
        }

        if (start >= end) return null;

        if (end - start === 1) {
            const char = str[start];
            if (/[A-Za-z]/.test(char) || this.isConstant(char, symbols)) {
                return AST.createLeaf(char);
            }
            return null;
        }

        const binaryOps = symbols.filter(s => s.arity === 2);
        let depth = 0;
        let operatorsAtDepthZero = [];

        for (let i = start; i < end; i++) {
            if (str[i] === '(') depth++;
            else if (str[i] === ')') depth--;
            else if (depth === 0) {
                const op = binaryOps.find(s => s.id === str[i]);
                if (op) {
                    operatorsAtDepthZero.push({pos: i, op});
                }
            }
        }

        if (operatorsAtDepthZero.length === 1) {
            const {pos, op} = operatorsAtDepthZero[0];
            const left = this.parseExpression(str, start, pos, symbols);
            const right = this.parseExpression(str, pos + 1, end, symbols);
            if (left && right) {
                return AST.createBinary(op.id, left, right);
            }
        }

        const unaryOps = symbols.filter(s => Math.abs(s.arity) === 1);
        for (const op of unaryOps) {
            if (op.arity < 0 && str[end-1] === op.id && operatorsAtDepthZero.length === 0) {
                const operand = this.parseExpression(str, start, end-1, symbols);
                if (operand) {
                    return AST.createUnary(op.id, operand);
                }
            }
            else if (op.arity > 0 && str[start] === op.id) {
                const operand = this.parseExpression(str, start+1, end, symbols);
                if (operand) {
                    return AST.createUnary(op.id, operand);
                }
            }
        }

        return null;
    }

    /**
     * Gets the display representation of a symbol by its internal ID.
     *
     * @private
     * @param {string} id - Internal symbol ID
     * @param {Array<Object>} symbols - Theory symbols array
     * @param {string} format - Output format: 'text' or 'latex'
     * @returns {string} Display representation of the symbol
     */
    getSymbolDisplay(id, symbols, format) {
        const symbol = symbols.find(s => s.id === id);
        if (!symbol) return id;

        switch(format) {
            case 'latex': return symbol.latex || symbol.display || id;
            default: return symbol.display || id;
        }
    }

    /**
     * Gets the arity of a symbol by its internal ID.
     *
     * @private
     * @param {string} id - Internal symbol ID
     * @param {Array<Object>} symbols - Theory symbols array
     * @returns {number} Arity (0=constant, 1=prefix unary, -1=postfix unary, 2=binary)
     */
    getSymbolArity(id, symbols) {
        const symbol = symbols.find(s => s.id === id);
        return symbol ? symbol.arity : 0;
    }

    /**
     * Checks if a character is a constant symbol.
     *
     * @private
     * @param {string} char - Character to check
     * @param {Array<Object>} symbols - Theory symbols array
     * @returns {boolean} True if the character is a constant (arity 0)
     */
    isConstant(char, symbols) {
        return symbols.some(s => s.id === char && s.arity === 0);
    }

    /**
     * Escapes special regex characters in a string.
     *
     * @private
     * @param {string} str - String to escape
     * @returns {string} Escaped string safe for use in regex
     */
    escapeRegex(str) {
        return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
}
