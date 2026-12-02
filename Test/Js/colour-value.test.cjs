/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {load} = require('./amd.cjs');

const colourValue = load('Hryvinskyi_ConfigurationFields/js/colour-value');

test('a typed colour is read as # and six lower-case digits, and anything else as no colour', () => {
    [
        ['#1a2b3c', '#1a2b3c', 'six lower-case digits are kept'],
        ['#ABCDEF', '#abcdef', 'upper-case digits are lowered'],
        [' \t#abcdef\n', '#abcdef', 'spaces around a colour are trimmed'],
        ['', null, 'empty text is no colour'],
        ['#abc', null, 'the three-digit shorthand is no colour'],
        ['#abcdef12', null, 'eight digits with alpha are no colour'],
        ['abcdef', null, 'six digits without the hash are no colour'],
        ['#12345g', null, 'a digit that is not hexadecimal is no colour']
    ].forEach(([typed, expected, row]) => {
        assert.equal(colourValue.parse(typed), expected, row);
    });
});

test('a field may hold a colour or nothing, and nothing else', () => {
    [
        ['  ', true, 'blank text holds no colour, which a field may'],
        ['#ABCDEF', true, 'a colour in any case'],
        ['#abc', false, 'text that is not a colour']
    ].forEach(([typed, expected, row]) => {
        assert.equal(colourValue.isAcceptable(typed), expected, row);
    });
});
