/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {load} = require('./amd.cjs');

const ADAPTER = '/static/adminhtml/Hryvinskyi_AdminUi/js/admin-ui/colour-picker-adapter.js';
const PICKER = '/static/adminhtml/Hryvinskyi_AdminUi/js/admin-ui/vendor/blossom-color-picker.js';

/**
 * The page's module loader over a table of answers, recording every address it is asked for, and the kit's adapter
 * module, recording every picker it makes and every open of one
 *
 * @param {Array<*>} [adapterAnswers] What the adapter's imports answer in turn: an Error rejects, anything else is the
 *     adapter module; once the list is used up, the adapter module
 * @returns {Object}
 */
function setUp(adapterAnswers = []) {
    const imported = [];
    const made = [];
    const opened = [];
    const reports = [];
    const library = {BlossomColorPicker: function () {}};
    const adapter = {
        createColourPicker: (loadLibrary, report) => {
            made.push({loadLibrary, report});

            return {
                open: (request) => {
                    opened.push(request);

                    return Promise.resolve(true);
                }
            };
        }
    };
    const importModule = (url) => {
        imported.push(url);
        if (!url.startsWith(ADAPTER)) {
            return Promise.resolve(library);
        }
        const answer = adapterAnswers.length > 0 ? adapterAnswers.shift() : adapter;

        return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer);
    };
    const picker = load('Hryvinskyi_ConfigurationFields/js/colour-picker-loader').create({
        importModule,
        adapterUrl: ADAPTER,
        pickerUrl: PICKER,
        report: (cause) => reports.push(cause)
    });

    return {picker, imported, made, opened, reports, library};
}

/**
 * What a field asks the picker to open
 *
 * @returns {Object}
 */
const request = () => ({colour: null, signal: new AbortController().signal});

test('the library is loaded from its address first and from a fresh address after failed loads, and what the picker meets is reported on the page', async () => {
    const {picker, imported, made, reports, library} = setUp();
    const failure = new Error('the picker could not be drawn');

    await picker.open(request());

    assert.equal(await made[0].loadLibrary(0), library);
    await made[0].loadLibrary(2);
    made[0].report(failure);

    assert.deepEqual(imported, [ADAPTER, PICKER, `${PICKER}?retry=2`]);
    assert.deepEqual(reports, [failure]);
});

test('the kit\'s picker is made once for the page, so every field and every open shares its count of failed loads', async () => {
    const {picker, imported, made, opened} = setUp();
    const first = request();
    const second = request();

    await Promise.all([picker.open(first), picker.open(second)]);
    await picker.open(request());

    assert.deepEqual(imported, [ADAPTER]);
    assert.equal(made.length, 1);
    assert.equal(opened.length, 3);
    assert.equal(opened[0], first);
});

test('an adapter that cannot be loaded is reported, opens nothing, and the next open loads it from a fresh address', async () => {
    const failure = new Error('offline');
    const {picker, imported, made, opened, reports} = setUp([failure]);

    assert.equal(await picker.open(request()), false);
    assert.deepEqual(reports, [failure]);
    assert.equal(made.length, 0);

    assert.equal(await picker.open(request()), true);

    assert.deepEqual(imported, [ADAPTER, `${ADAPTER}?retry=1`]);
    assert.equal(opened.length, 1);
});
