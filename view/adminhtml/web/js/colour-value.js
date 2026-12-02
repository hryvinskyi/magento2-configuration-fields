/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * A colour as a colour field holds it, with no DOM and no wording
 *
 * - A colour is `#` and six hexadecimal digits, read without the spaces around it and in lower case (`#1a2b3c`).
 *   The three-digit shorthand, eight digits with alpha, colour names and digits without the `#` are no colour.
 * - A field may hold a colour or nothing: text that is blank once trimmed holds nothing, which a field accepts (an
 *   optional one keeps it, a required one is refused by its own required rule).
 *
 * The check is feedback in the browser; the server reads a saved value the same way and keeps what it stores.
 */
define([], function () {
    'use strict';

    var SIX_DIGITS = /^#[0-9a-f]{6}$/;

    /**
     * The colour a text holds, or null
     *
     * @param {string} text
     * @returns {?string} `#` and six lower-case digits
     */
    function parse(text) {
        var colour = String(text).trim().toLowerCase();

        return SIX_DIGITS.test(colour) ? colour : null;
    }

    /**
     * Whether a text holds nothing once trimmed
     *
     * @param {string} text
     * @returns {boolean}
     */
    function isEmpty(text) {
        return String(text).trim() === '';
    }

    /**
     * Whether a field may hold the text: nothing, or a colour
     *
     * @param {string} text
     * @returns {boolean}
     */
    function isAcceptable(text) {
        return isEmpty(text) || parse(text) !== null;
    }

    return Object.freeze({parse: parse, isEmpty: isEmpty, isAcceptable: isAcceptable});
});
