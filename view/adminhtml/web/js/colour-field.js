/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The colour field: a text input that posts the colour, a swatch that shows it and opens a colour picker, and a
 * button that clears an optional colour
 *
 * The root `[data-role="hcf-colour"]` holds the swatch button `[data-role="hcf-colour-pick"]`, the text input
 * `[data-role="hcf-colour-value"]` (the element the form posts, holding the stored value), the clear button
 * `[data-role="hcf-colour-clear"]` and the element the picker is drawn into `[data-role="hcf-colour-picker"]`.
 *
 * - The swatch shows the input's colour (the rules are in `colour-value`), and the hatched empty look
 *   (`data-empty="true"`) while the input holds no colour; it follows what is typed.
 * - Picking a colour writes it into the input as `#` and six lower-case digits and fires `input` and `change` on the
 *   input, so the form, the page's own handlers and other scripts see it as if it were typed. The clear button does
 *   the same with an empty value. The clear button shows only for an optional field that holds text; a required
 *   field has none.
 * - The picker opens and closes on the swatch, and closes when the person closes it inside (focus then returns to the
 *   swatch). Escape on the swatch closes an open picker too: focus stays on the swatch, and that Escape goes no further
 *   (a dialog around the field stays open); with the picker closed, Escape on the swatch is left to the page. It is the
 *   picker the field is mounted with (`colour-picker-loader`), asked to open on the field's colour and handed a signal
 *   the field aborts to close it; its stylesheet is linked into the page on the first open, once per page. A picker that could not be loaded or drawn leaves the field closed, with the input as the way to enter
 *   a colour, and the next press opens it again.
 * - An open picker's element sits on the centre of the swatch, in the viewport's coordinates, and follows the swatch
 *   while the page scrolls or resizes: the admin UI kit fixes that element to the viewport and centres it there, so
 *   no scrolling panel around the field cuts the picker. The picker keeps its bloom inside the viewport when it opens,
 *   not while it follows the swatch; so once a scroll or a resize takes the swatch out of sight (`in-sight`: out of
 *   the viewport, or out of a panel around it that scrolls), the picker closes, and focus is left where it is, since
 *   moving it to the swatch would scroll the page back. It stops following when the picker closes.
 * - The swatch and the clear button are disabled whenever the input is, and an open picker closes. The input is
 *   disabled while the value is inherited ("Use system value" checked) or locked. The widget follows the checkbox
 *   through its `change` event, which comes after the page's own handler on the checkbox has enabled or disabled every
 *   control of the field's cell, and then puts its own state back (a required or empty field keeps its clear button
 *   hidden). It follows the input's `disabled` attribute too, which another script may set.
 * - The form rule `hcf-colour` is registered once, on the first mount: an empty value passes, anything else must be a
 *   colour; its message is the config's `wording.invalid`.
 *
 * Mounted through x-magento-init on the root with `{inputId, inheritId, disabled, required, adapterUrl, pickerUrl,
 * stylesheetUrl, wording: {invalid}}`, where `adapterUrl` is the admin UI kit's standalone picker adapter, `pickerUrl`
 * the picker library's ES module and `stylesheetUrl` its stylesheet; the adapter and the library are imported through
 * `module-import`. Every field of a page with the same two modules shares one picker, so the adapter is imported once
 * and the count of failed loads is the page's; a failure is reported on the console. A configuration that is not that shape mounts nothing,
 * and the input stays a plain text input. `mount(root, environment)` is the same with the picker passed in; it mounts
 * once per root and returns a teardown that removes every listener, stops watching the input and closes the picker.
 */
define([
    'jquery',
    'Hryvinskyi_ConfigurationFields/js/colour-value',
    'Hryvinskyi_ConfigurationFields/js/colour-picker-loader',
    'Hryvinskyi_ConfigurationFields/js/stylesheet-link',
    'Hryvinskyi_ConfigurationFields/js/in-sight',
    'Hryvinskyi_ConfigurationFields/js/module-import',
    'jquery/validate'
], function ($, colourValue, colourPickerLoader, stylesheetLink, sight, importModule) {
    'use strict';

    var VALUE = '[data-role="hcf-colour-value"]',
        PICK = '[data-role="hcf-colour-pick"]',
        CLEAR = '[data-role="hcf-colour-clear"]',
        PICKER = '[data-role="hcf-colour-picker"]',
        RULE = 'hcf-colour',
        ANNOUNCED = Object.freeze(['input', 'change']),
        mounted = new WeakSet(),
        ruleRegisteredOn = new WeakSet(),
        pagePickers = new Map();

    /**
     * The teardown of a root that was not mounted
     */
    function noTeardown() {
        return undefined;
    }

    /**
     * @param {HTMLElement} root
     * @param {{
     *     required: boolean,
     *     disabled: boolean,
     *     inherit: ?HTMLInputElement,
     *     stylesheetUrl: string,
     *     picker: {open: function(Object): Promise<boolean>}
     * }} environment
     * @returns {function(): void} Teardown
     */
    function mount(root, environment) {
        var input = root.querySelector(VALUE),
            swatch = root.querySelector(PICK),
            clear = root.querySelector(CLEAR),
            host = root.querySelector(PICKER),
            document = root.ownerDocument,
            view = document.defaultView,
            inherit = environment.inherit,
            locked = environment.disabled && !(inherit && inherit.checked),
            controller,
            options,
            observer = null,
            session = null;

        if (mounted.has(root) || !input || !swatch || !clear || !host) {
            return noTeardown;
        }
        mounted.add(root);
        controller = new AbortController();
        options = {signal: controller.signal};

        /**
         * End the open picker, if any
         */
        function closePicker() {
            if (session) {
                session.abort();
                session = null;
            }
            swatch.setAttribute('aria-expanded', 'false');
        }

        /**
         * Show the input's colour in the swatch, and bring the swatch and the clear button into line with the input
         */
        function render() {
            var colour = colourValue.parse(input.value),
                off = input.disabled;

            swatch.setAttribute('data-empty', colour === null ? 'true' : 'false');
            swatch.style.backgroundColor = colour === null ? '' : colour;
            swatch.disabled = off;
            clear.disabled = off;
            if (environment.required || colourValue.isEmpty(input.value)) {
                clear.setAttribute('hidden', '');
            } else {
                clear.removeAttribute('hidden');
            }
            if (off) {
                closePicker();
            }
        }

        /**
         * Put a value into the input and tell the page, as typing does
         *
         * @param {string} value
         */
        function write(value) {
            input.value = value;
            ANNOUNCED.forEach(function (type) {
                input.dispatchEvent(new view.Event(type, {bubbles: true}));
            });
        }

        /**
         * The person closed the picker inside it: focus goes back to the swatch rather than to the page
         */
        function closedByPerson() {
            var focused = document.activeElement,
                focusInside = !focused || focused === document.body || host.contains(focused);

            closePicker();
            if (focusInside) {
                swatch.focus();
            }
        }

        /**
         * Put the picker's element on the centre of the swatch, in the viewport's coordinates
         */
        function placePicker() {
            var box = swatch.getBoundingClientRect();

            host.style.left = (box.left + box.width / 2) + 'px';
            host.style.top = (box.top + box.height / 2) + 'px';
        }

        /**
         * Open the picker on the input's colour
         */
        function openPicker() {
            var opening = new AbortController(),
                following = {capture: true, passive: true, signal: opening.signal},
                inSight;

            if (input.disabled) {
                return;
            }
            session = opening;
            swatch.setAttribute('aria-expanded', 'true');
            stylesheetLink.addOnce(document, environment.stylesheetUrl);
            placePicker();
            inSight = sight.watch(swatch);

            /**
             * Keep the picker on the swatch while the swatch is in sight, and close it once it is not
             */
            function follow() {
                if (inSight()) {
                    placePicker();
                } else {
                    closePicker();
                }
            }

            view.addEventListener('scroll', follow, following);
            view.addEventListener('resize', follow, {passive: true, signal: opening.signal});
            environment.picker.open({
                host: host,
                colour: colourValue.parse(input.value),
                onPick: write,
                onClose: closedByPerson,
                signal: opening.signal
            }).then(function (drawn) {
                if (!drawn && session === opening) {
                    closePicker();
                }
            });
        }

        /**
         * Disable the input while the value is inherited or locked, enable it otherwise
         */
        function applyInheritance() {
            input.disabled = locked || Boolean(inherit && inherit.checked);
            render();
        }

        /**
         * @param {MouseEvent} event
         */
        function onClick(event) {
            if (swatch.contains(event.target)) {
                if (session) {
                    closePicker();
                } else {
                    openPicker();
                }

                return;
            }
            if (clear.contains(event.target) && !clear.disabled) {
                write('');
            }
        }

        /**
         * A press on the swatch of an open picker closes it through the swatch's click, not as a press outside it
         *
         * @param {PointerEvent} event
         */
        function onPointerDown(event) {
            if (session && swatch.contains(event.target)) {
                event.stopPropagation();
            }
        }

        /**
         * Escape on the swatch closes an open picker, and goes no further than the field
         *
         * @param {KeyboardEvent} event
         */
        function onKeyDown(event) {
            if (session && event.key === 'Escape' && swatch.contains(event.target)) {
                event.preventDefault();
                event.stopPropagation();
                closePicker();
            }
        }

        /**
         * @param {Event} event
         */
        function onValue(event) {
            if (event.target === input) {
                render();
            }
        }

        render();
        root.addEventListener('click', onClick, options);
        root.addEventListener('pointerdown', onPointerDown, options);
        root.addEventListener('keydown', onKeyDown, options);
        root.addEventListener('input', onValue, options);
        root.addEventListener('change', onValue, options);
        if (inherit) {
            inherit.addEventListener('change', applyInheritance, options);
        }
        if (view && typeof view.MutationObserver === 'function') {
            observer = new view.MutationObserver(render);
            observer.observe(input, {attributes: true, attributeFilter: ['disabled']});
        }

        return function teardown() {
            controller.abort();
            closePicker();
            if (observer) {
                observer.disconnect();
            }
            mounted.delete(root);
        };
    }

    /**
     * Register the form rule with a validator, once per validator
     *
     * @param {*} validator jQuery's `$.validator`
     * @param {string} message
     */
    function registerRule(validator, message) {
        if (!validator || typeof validator.addMethod !== 'function' || ruleRegisteredOn.has(validator)) {
            return;
        }
        ruleRegisteredOn.add(validator);
        validator.addMethod(RULE, function (value) {
            return colourValue.isAcceptable(typeof value === 'string' ? value : '');
        }, message);
    }

    /**
     * @param {*} value
     * @returns {boolean}
     */
    function isFilled(value) {
        return typeof value === 'string' && value !== '';
    }

    /**
     * The configuration, or null when it is not the expected shape
     *
     * @param {*} config
     * @returns {?{
     *     inheritId: string,
     *     disabled: boolean,
     *     required: boolean,
     *     adapterUrl: string,
     *     pickerUrl: string,
     *     stylesheetUrl: string,
     *     invalid: string
     * }}
     */
    function parseConfig(config) {
        if (!config || typeof config !== 'object'
            || typeof config.inheritId !== 'string'
            || typeof config.disabled !== 'boolean'
            || typeof config.required !== 'boolean'
            || !isFilled(config.adapterUrl)
            || !isFilled(config.pickerUrl)
            || !isFilled(config.stylesheetUrl)
            || !config.wording || typeof config.wording !== 'object'
            || !isFilled(config.wording.invalid)
        ) {
            return null;
        }

        return Object.freeze({
            inheritId: config.inheritId,
            disabled: config.disabled,
            required: config.required,
            adapterUrl: config.adapterUrl,
            pickerUrl: config.pickerUrl,
            stylesheetUrl: config.stylesheetUrl,
            invalid: config.wording.invalid
        });
    }

    /**
     * The picker every field of the page with these two modules shares
     *
     * @param {{adapterUrl: string, pickerUrl: string}} parsed
     * @param {Window} view
     * @returns {{open: function(Object): Promise<boolean>}}
     */
    function pagePicker(parsed, view) {
        var key = parsed.adapterUrl + ' ' + parsed.pickerUrl;

        if (!pagePickers.has(key)) {
            pagePickers.set(key, colourPickerLoader.create({
                importModule: importModule,
                adapterUrl: parsed.adapterUrl,
                pickerUrl: parsed.pickerUrl,
                report: function (cause) {
                    view.console.error('The colour picker could not be opened; the colour can still be typed.', cause);
                }
            }));
        }

        return pagePickers.get(key);
    }

    /**
     * The x-magento-init entry; a configuration that is not the expected shape mounts nothing, and the input stays a
     * plain text input
     *
     * @param {*} config
     * @param {HTMLElement} element
     */
    function entry(config, element) {
        var parsed = parseConfig(config),
            document = element.ownerDocument,
            view = document.defaultView;

        if (!parsed) {
            return;
        }

        registerRule($.validator, parsed.invalid);
        mount(element, {
            required: parsed.required,
            disabled: parsed.disabled,
            inherit: parsed.inheritId !== '' ? document.getElementById(parsed.inheritId) : null,
            stylesheetUrl: parsed.stylesheetUrl,
            picker: pagePicker(parsed, view)
        });
    }

    entry.mount = mount;

    return entry;
});
