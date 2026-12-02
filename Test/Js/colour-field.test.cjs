/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {load} = require('./amd.cjs');
const {el, fire, documentOf} = require('./fake-dom.cjs');

const WORDING = {invalid: 'Use a six-digit colour such as #1a2b3c.'};
const STYLESHEET = '/static/adminhtml/vendor/blossom-color-picker.css';
const ADAPTER = '/static/adminhtml/admin-ui/colour-picker-adapter.js';
const PICKER = '/static/adminhtml/vendor/blossom-color-picker.js';

/**
 * The field module over a fake jQuery whose validator records the rules registered with it, and over the page's
 * module loader the test gives
 *
 * @param {function(string): Promise<*>} [importModule] Answers the field's imports by address; by default none arrives
 * @returns {{colourField: Function, rules: Array<{name: string, method: Function, message: string}>}}
 */
function fieldModule(importModule = () => new Promise(() => undefined)) {
    const rules = [];
    const colourField = load('Hryvinskyi_ConfigurationFields/js/colour-field', {
        jquery: {validator: {addMethod: (name, method, message) => rules.push({name, method, message})}},
        'jquery/validate': {},
        'Hryvinskyi_ConfigurationFields/js/module-import': importModule
    });

    return {colourField, rules};
}

/**
 * One colour field as the template prints it, with its "Use system value" checkbox
 *
 * @param {string} key Makes the ids unique when a page holds several fields
 * @param {{stored?: string, disabled?: boolean, inherited?: boolean}} [options]
 * @returns {Object} The field's parts
 */
function field(key, {stored = '', disabled = false, inherited = false} = {}) {
    const lock = disabled ? {disabled: ''} : {};
    const swatch = el('button', {
        type: 'button',
        class: 'hui-colour__swatch',
        'data-role': 'hcf-colour-pick',
        'data-empty': 'true',
        'aria-expanded': 'false',
        ...lock
    });
    const box = {left: 100, top: 200, width: 22, height: 22};

    swatch.getBoundingClientRect = () => ({...box});
    const input = el('input', {
        type: 'text',
        id: `colour_${key}`,
        name: `groups[g][fields][${key}][value]`,
        class: 'hui-input hui-input--mono hui-colour__input hcf-colour',
        'data-role': 'hcf-colour-value',
        value: stored,
        ...lock
    });
    const clear = el('button', {
        type: 'button',
        class: 'hui-button hui-button--link',
        'data-role': 'hcf-colour-clear',
        hidden: '',
        ...lock
    });
    const host = el('div', {class: 'hui-colour__picker', 'data-role': 'hcf-colour-picker'});
    const root = el('div', {id: `hcf-${key}`, class: 'hui hcf-colour-field', 'data-role': 'hcf-colour'}, [
        el('div', {class: 'hui-colour'}, [el('div', {class: 'hui-input-row'}, [swatch, input, clear]), host])
    ]);
    const inherit = el('input', {type: 'checkbox', id: `colour_${key}_inherit`, ...(inherited ? {checked: ''} : {})});

    return {root, swatch, input, clear, host, inherit, key, box};
}

/**
 * The page the fields sit on: a document whose window builds events, watches attributes, hears scrolls and resizes the
 * way a browser does, and is 1024 by 768 pixels; an element scrolls what overflows it when its inline style says so
 *
 * @param {Array<Object>} fields
 * @returns {{document: Object, view: Object, setDisabled: function(Object, boolean): void, observers: Array<Object>}}
 */
function page(fields) {
    const observers = [];

    /** Records what it watches; the page tells it of a change another script makes */
    class MutationObserver {
        constructor(callback) {
            this.callback = callback;
            this.target = null;
            observers.push(this);
        }

        observe(target) {
            this.target = target;
        }

        disconnect() {
            this.target = null;
        }
    }

    /** An event as a script builds one */
    class Event {
        constructor(type, init = {}) {
            this.type = type;
            this.bubbles = Boolean(init.bubbles);
        }
    }

    const view = Object.assign(el('window'), {
        Event,
        MutationObserver,
        innerWidth: 1024,
        innerHeight: 768,
        getComputedStyle: (element) => ({
            overflowX: element.style.overflowX || 'visible',
            overflowY: element.style.overflowY || 'visible'
        })
    });
    const document = documentOf(fields.flatMap((parts) => [parts.root, parts.inherit]), view);

    /**
     * Another script on the page disables or enables an element
     *
     * @param {Object} target
     * @param {boolean} value
     */
    const setDisabled = (target, value) => {
        target.disabled = value;
        observers.filter((observer) => observer.target === target)
            .forEach((observer) => observer.callback([{type: 'attributes', attributeName: 'disabled', target}]));
    };

    return {document, view, setDisabled, observers};
}

/**
 * What a field mounts with, the picker a fake that records every open and answers as the test says
 *
 * @param {Object} parts
 * @param {Object} [overrides]
 * @returns {{environment: Object, opens: Array<Object>, answers: Array<Promise<boolean>>}} `answers` are what the
 *     opens resolve to in turn; once they are used up, an open resolves true
 */
function setUp(parts, overrides = {}) {
    const opens = [];
    const answers = [];

    return {
        opens,
        answers,
        environment: {
            required: false,
            disabled: false,
            inherit: parts.inherit,
            stylesheetUrl: STYLESHEET,
            picker: {
                open: (request) => {
                    opens.push(request);

                    return answers.length > 0 ? answers.shift() : Promise.resolve(true);
                }
            },
            ...overrides
        }
    };
}

/**
 * Let every pending promise settle
 *
 * @returns {Promise<void>}
 */
const settle = () => new Promise((resolve) => setImmediate(resolve));

/**
 * Type into the field's input
 *
 * @param {Object} parts
 * @param {string} text
 */
function type(parts, text) {
    parts.input.value = text;
    fire(parts.input, 'input');
}

/**
 * Every input and change event an ancestor of the field hears, with whether the field's input sent it
 *
 * @param {Object} parts
 * @returns {Array<Array<string|boolean>>}
 */
function listen(parts) {
    const heard = [];
    const record = (event) => heard.push([event.type, event.target === parts.input]);
    const form = el('form', {}, [parts.root]);

    form.addEventListener('input', record);
    form.addEventListener('change', record);

    return heard;
}

/**
 * The swatch as the person sees it: the colour it shows, or "empty"
 *
 * @param {Object} parts
 * @returns {string}
 */
const swatchShows = (parts) => (parts.swatch.getAttribute('data-empty') === 'true'
    ? 'empty'
    : parts.swatch.style.backgroundColor);

/**
 * Whether the person can use each control of the field
 *
 * @param {Object} parts
 * @returns {{input: boolean, picker: boolean, clear: boolean}}
 */
const enabled = (parts) => ({input: !parts.input.disabled, picker: !parts.swatch.disabled, clear: !parts.clear.disabled});

test('a colour picked writes into the posted input, tells the page, and the swatch shows it', async () => {
    const {colourField} = fieldModule();
    const parts = field('a');
    const {environment, opens} = setUp(parts);

    page([parts]);
    colourField.mount(parts.root, environment);
    const heard = listen(parts);

    fire(parts.swatch, 'click');
    await settle();
    opens[0].onPick('#1a2b3c');

    assert.equal(opens[0].host, parts.host);
    assert.equal(parts.input.value, '#1a2b3c');
    assert.deepEqual(heard, [['input', true], ['change', true]]);
    assert.equal(swatchShows(parts), '#1a2b3c');
});

test('the picker opens on the field\'s colour in its kept form, and on no colour when the field holds none', async () => {
    const {colourField} = fieldModule();
    const held = field('a', {stored: ' #ABCDEF '});
    const empty = field('b', {stored: '#abc'});
    const first = setUp(held);
    const second = setUp(empty);

    page([held, empty]);
    colourField.mount(held.root, first.environment);
    colourField.mount(empty.root, second.environment);

    fire(held.swatch, 'click');
    fire(empty.swatch, 'click');

    assert.equal(first.opens[0].colour, '#abcdef');
    assert.equal(second.opens[0].colour, null);
});

test('an open picker sits on the centre of the swatch and follows it while the page scrolls or resizes, until it closes', async () => {
    const {colourField} = fieldModule();
    const parts = field('a');
    const {view} = page([parts]);
    const {environment} = setUp(parts);
    const placed = () => [parts.host.style.left, parts.host.style.top];

    colourField.mount(parts.root, environment);
    fire(parts.swatch, 'click');
    assert.deepEqual(placed(), ['111px', '211px']);

    parts.box.top = 150;
    fire(view, 'scroll');
    assert.deepEqual(placed(), ['111px', '161px']);

    parts.box.left = 40;
    fire(view, 'resize');
    assert.deepEqual(placed(), ['51px', '161px']);

    fire(parts.swatch, 'click');
    parts.box.top = 0;
    fire(view, 'scroll');
    assert.deepEqual(placed(), ['51px', '161px']);
});

test('an open picker closes once its swatch is scrolled out of sight of a scrolling panel around it or of the viewport', async () => {
    const {colourField} = fieldModule();
    const inPanel = field('a');
    const onPage = field('b');
    const panel = el('div', {}, [inPanel.root]);
    const {view} = page([inPanel, onPage]);
    const first = setUp(inPanel);
    const second = setUp(onPage);

    panel.style.overflowY = 'auto';
    panel.getBoundingClientRect = () => ({left: 0, top: 100, width: 500, height: 300});
    colourField.mount(inPanel.root, first.environment);
    colourField.mount(onPage.root, second.environment);
    fire(inPanel.swatch, 'click');
    fire(onPage.swatch, 'click');

    inPanel.box.top = 79;
    fire(view, 'scroll');
    assert.equal(first.opens[0].signal.aborted, false, 'one pixel of the swatch still shows in the panel');
    assert.equal(inPanel.host.style.top, '90px');

    inPanel.box.top = 78;
    fire(view, 'scroll');
    assert.equal(first.opens[0].signal.aborted, true, 'the swatch ends at the panel\'s top edge');
    assert.equal(inPanel.swatch.getAttribute('aria-expanded'), 'false');

    onPage.box.left = 1024;
    fire(view, 'resize');
    assert.equal(second.opens[0].signal.aborted, true, 'the swatch starts at the viewport\'s right edge');
    assert.equal(onPage.swatch.getAttribute('aria-expanded'), 'false');
});

test('Escape on the swatch of an open picker closes it and goes no further; with the picker closed it reaches the page', async () => {
    const {colourField} = fieldModule();
    const parts = field('a');
    const {environment, opens} = setUp(parts);
    const heard = [];

    page([parts]);
    el('form', {}, [parts.root]).addEventListener('keydown', (event) => heard.push(event.key));
    colourField.mount(parts.root, environment);

    fire(parts.swatch, 'keydown', {key: 'Escape'});
    assert.deepEqual(heard, ['Escape']);

    fire(parts.swatch, 'click');
    await settle();
    const escape = fire(parts.swatch, 'keydown', {key: 'Escape'});

    assert.equal(opens[0].signal.aborted, true);
    assert.equal(parts.swatch.getAttribute('aria-expanded'), 'false');
    assert.equal(escape.defaultPrevented, true);
    assert.deepEqual(heard, ['Escape']);
});

test('the swatch shows the stored colour, follows a typed colour, and shows empty for text that is not one', () => {
    const {colourField} = fieldModule();
    const parts = field('a', {stored: '#123456'});

    page([parts]);
    colourField.mount(parts.root, setUp(parts).environment);
    assert.equal(swatchShows(parts), '#123456');

    type(parts, '#ABCDEF');
    assert.equal(swatchShows(parts), '#abcdef');

    type(parts, '#abcde');
    assert.equal(swatchShows(parts), 'empty');
});

test('an optional field shows a clear button while it holds text, which empties the input and tells the page', () => {
    const {colourField} = fieldModule();
    const parts = field('a', {stored: '#abcdef'});

    page([parts]);
    colourField.mount(parts.root, setUp(parts).environment);
    const heard = listen(parts);
    assert.equal(parts.clear.hasAttribute('hidden'), false);

    fire(parts.clear, 'click');

    assert.equal(parts.input.value, '');
    assert.deepEqual(heard, [['input', true], ['change', true]]);
    assert.equal(swatchShows(parts), 'empty');
    assert.equal(parts.clear.hasAttribute('hidden'), true);
});

test('a required field never shows the clear button', () => {
    const {colourField} = fieldModule();
    const parts = field('a', {stored: '#abcdef'});

    page([parts]);
    colourField.mount(parts.root, setUp(parts, {required: true}).environment);
    assert.equal(parts.clear.hasAttribute('hidden'), true);

    type(parts, '#123456');
    assert.equal(parts.clear.hasAttribute('hidden'), true);
});

test('"Use system value" disables the input, the picker and the clear button, and unchecking it gives back what the field allows', () => {
    const {colourField} = fieldModule();
    const optional = field('a', {stored: '#abcdef', disabled: true, inherited: true});
    const required = field('b', {stored: '#abcdef', disabled: true, inherited: true});
    const first = setUp(optional, {disabled: true});

    page([optional, required]);
    colourField.mount(optional.root, first.environment);
    colourField.mount(required.root, setUp(required, {disabled: true, required: true}).environment);
    assert.deepEqual(enabled(optional), {input: false, picker: false, clear: false});

    [optional, required].forEach((parts) => {
        // Magento's own handler on the checkbox enables every input and button of the field's cell first
        [parts.input, parts.swatch, parts.clear].forEach((control) => {
            control.disabled = false;
        });
        parts.inherit.checked = false;
        fire(parts.inherit, 'change');
    });

    assert.deepEqual(enabled(optional), {input: true, picker: true, clear: true});
    assert.equal(optional.clear.hasAttribute('hidden'), false);
    assert.equal(required.clear.hasAttribute('hidden'), true);

    optional.inherit.checked = true;
    fire(optional.inherit, 'change');
    fire(optional.swatch, 'click');

    assert.deepEqual(enabled(optional), {input: false, picker: false, clear: false});
    assert.equal(first.opens.length, 0);
});

test('a locked field stays disabled whatever the checkbox does', () => {
    const {colourField} = fieldModule();
    const parts = field('a', {stored: '#abcdef', disabled: true});

    page([parts]);
    colourField.mount(parts.root, setUp(parts, {disabled: true}).environment);
    fire(parts.inherit, 'change');

    assert.deepEqual(enabled(parts), {input: false, picker: false, clear: false});
});

test('an input another script disables takes the picker and the clear button with it, and closes an open picker', async () => {
    const {colourField} = fieldModule();
    const parts = field('a', {stored: '#abcdef'});
    const {setDisabled} = page([parts]);
    const {environment, opens} = setUp(parts);

    colourField.mount(parts.root, environment);
    fire(parts.swatch, 'click');
    await settle();

    setDisabled(parts.input, true);

    assert.deepEqual(enabled(parts), {input: false, picker: false, clear: false});
    assert.equal(opens[0].signal.aborted, true);
    fire(parts.swatch, 'click');
    assert.equal(opens.length, 1);

    setDisabled(parts.input, false);

    assert.deepEqual(enabled(parts), {input: true, picker: true, clear: true});
});

test('nothing is opened or linked before the first press, which links the picker\'s stylesheet and opens the picker', async () => {
    const {colourField} = fieldModule();
    const parts = field('a');
    const {document} = page([parts]);
    const {environment, opens} = setUp(parts);
    const links = () => document.head.querySelectorAll('link').map((link) => link.getAttribute('href'));

    colourField.mount(parts.root, environment);
    assert.equal(opens.length, 0);
    assert.deepEqual(links(), []);

    fire(parts.swatch, 'click');
    await settle();

    assert.equal(opens.length, 1);
    assert.deepEqual(links(), [STYLESHEET]);
    assert.equal(parts.swatch.getAttribute('aria-expanded'), 'true');
});

test('a picker that could not be loaded or drawn leaves the field closed and usable, and the next press opens it again', async () => {
    const {colourField} = fieldModule();
    const parts = field('a');
    const {environment, opens, answers} = setUp(parts);

    answers.push(Promise.resolve(false));
    page([parts]);
    colourField.mount(parts.root, environment);

    fire(parts.swatch, 'click');
    await settle();

    assert.equal(parts.swatch.getAttribute('aria-expanded'), 'false');
    assert.deepEqual(enabled(parts), {input: true, picker: true, clear: true});

    fire(parts.swatch, 'click');
    await settle();

    assert.equal(opens.length, 2);
    assert.equal(parts.swatch.getAttribute('aria-expanded'), 'true');
});

test('a picker still on its way when the field is torn down or disabled is told to draw nothing', () => {
    const outcomes = [
        ['torn down', (parts, setDisabled, teardown) => teardown()],
        ['disabled', (parts, setDisabled) => setDisabled(parts.input, true)]
    ];

    for (const [row, interrupt] of outcomes) {
        const {colourField} = fieldModule();
        const parts = field('a');
        const {environment, opens, answers} = setUp(parts);
        const {setDisabled} = page([parts]);
        const teardown = colourField.mount(parts.root, environment);

        answers.push(new Promise(() => undefined));
        fire(parts.swatch, 'click');
        interrupt(parts, setDisabled, teardown);

        assert.equal(opens[0].signal.aborted, true, row);
    }
});

test('pressing the swatch of an open picker closes it, and a picker closed inside gives the focus back to the swatch', async () => {
    const {colourField} = fieldModule();
    const parts = field('a');
    const {environment, opens} = setUp(parts);

    page([parts]);
    colourField.mount(parts.root, environment);

    fire(parts.swatch, 'click');
    await settle();
    fire(parts.swatch, 'click');

    assert.equal(opens[0].signal.aborted, true);
    assert.equal(parts.swatch.getAttribute('aria-expanded'), 'false');

    fire(parts.swatch, 'click');
    await settle();
    opens[1].onClose();

    assert.equal(opens[1].signal.aborted, true);
    assert.equal(parts.swatch.getAttribute('aria-expanded'), 'false');
    assert.equal(parts.swatch.focused, 1);
});

test('mounting twice adds one set of listeners, and the teardown removes them, stops watching the input and closes the picker', async () => {
    const {colourField} = fieldModule();
    const parts = field('a');
    const {observers} = page([parts]);
    const {environment, opens} = setUp(parts);
    const watching = () => observers.filter((observer) => observer.target === parts.input).length;
    const counts = () => ['click', 'input', 'change'].map((kind) => parts.root.listenerCount(kind))
        .concat(parts.inherit.listenerCount('change'), watching());
    const teardown = colourField.mount(parts.root, environment);

    colourField.mount(parts.root, environment);
    assert.deepEqual(counts(), [1, 1, 1, 1, 1]);

    fire(parts.swatch, 'click');
    await settle();
    teardown();

    assert.deepEqual(counts(), [0, 0, 0, 0, 0]);
    assert.equal(opens[0].signal.aborted, true);
});

/**
 * The config the server prints for a field
 *
 * @param {Object} parts
 * @param {Object} [overrides]
 * @returns {Object}
 */
function config(parts, overrides = {}) {
    return {
        inputId: `colour_${parts.key}`,
        inheritId: `colour_${parts.key}_inherit`,
        disabled: false,
        required: false,
        pickerUrl: PICKER,
        adapterUrl: ADAPTER,
        stylesheetUrl: STYLESHEET,
        wording: WORDING,
        ...overrides
    };
}

test('the form rule is registered once with the message from config, and passes an empty value and refuses one that is not a colour', () => {
    const {colourField, rules} = fieldModule();
    const first = field('a');
    const second = field('b');

    page([first, second]);
    colourField(config(first), first.root);
    colourField(config(second), second.root);

    assert.equal(rules.length, 1);
    assert.equal(rules[0].name, 'hcf-colour');
    assert.equal(rules[0].message, WORDING.invalid);
    assert.equal(rules[0].method('', first.input), true);
    assert.equal(rules[0].method('#abc', first.input), false);
});

test('a field mounted from its config follows its checkbox and is required as the config says', () => {
    const {colourField} = fieldModule();
    const optional = field('a', {stored: '#abcdef', disabled: true, inherited: true});
    const required = field('b', {stored: '#abcdef'});

    page([optional, required]);
    colourField(config(optional, {disabled: true}), optional.root);
    colourField(config(required, {required: true}), required.root);

    optional.inherit.checked = false;
    fire(optional.inherit, 'change');

    assert.deepEqual(enabled(optional), {input: true, picker: true, clear: true});
    assert.equal(swatchShows(optional), '#abcdef');
    assert.equal(required.clear.hasAttribute('hidden'), true);
});

test('a configuration that is not the expected shape mounts nothing and registers no rule', () => {
    [
        ['no object', () => null],
        ['checkbox id', (parts) => config(parts, {inheritId: null})],
        ['disabled flag', (parts) => config(parts, {disabled: 'no'})],
        ['required flag', (parts) => config(parts, {required: 'yes'})],
        ['picker address', (parts) => config(parts, {pickerUrl: 5})],
        ['adapter address', (parts) => config(parts, {adapterUrl: ''})],
        ['stylesheet address', (parts) => config(parts, {stylesheetUrl: ''})],
        ['refusal message', (parts) => config(parts, {wording: {}})]
    ].forEach(([row, broken]) => {
        const {colourField, rules} = fieldModule();
        const parts = field('a', {stored: '#abcdef'});

        page([parts]);
        colourField(broken(parts), parts.root);

        assert.equal(parts.root.listenerCount('click'), 0, row);
        assert.equal(swatchShows(parts), 'empty', row);
        assert.equal(rules.length, 0, row);
    });
});

test('the colour fields of a page share one picker: its adapter is imported once, and a field opened after a failed library load asks for a fresh address', async () => {
    const imported = [];
    const reported = [];
    // The adapter's contract: each picker it makes counts its own failed loads and hands the count to the loader
    const adapter = {
        createColourPicker: (loadLibrary, report) => {
            let failures = 0;

            return {
                open: () => loadLibrary(failures).then(() => true, (cause) => {
                    failures += 1;
                    report(cause);

                    return false;
                })
            };
        }
    };
    const {colourField} = fieldModule((url) => {
        imported.push(url);

        return url === ADAPTER ? Promise.resolve(adapter) : Promise.reject(new Error('offline'));
    });
    const first = field('a');
    const second = field('b');
    const {view} = page([first, second]);

    view.console = {error: (...line) => reported.push(line)};
    colourField(config(first), first.root);
    colourField(config(second), second.root);

    fire(first.swatch, 'click');
    await settle();
    fire(second.swatch, 'click');
    await settle();

    assert.deepEqual(imported, [ADAPTER, PICKER, `${PICKER}?retry=1`]);
    assert.equal(reported.length, 2);
});
