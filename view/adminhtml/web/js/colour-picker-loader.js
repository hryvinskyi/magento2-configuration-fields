/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The colour picker of a page's colour fields: the admin UI kit's standalone picker adapter, loaded by its address
 *
 * The adapter is an ES module that imports nothing and exports `createColourPicker(load, report)`; the picker it makes
 * answers `open(request)` with a promise that never rejects and resolves whether a picker was drawn, loads the picker
 * library through `load(attempt)` (`attempt` counts the loads that failed before) and reports every load or draw that
 * failed through `report`. That picker is made once, on the first open, and every later open of every field of the
 * page goes through it, so its count of failed loads is the page's.
 *
 * A browser keeps a module that failed to load in its module map, and an import of the same address fails again
 * without fetching. So the library is imported from its address on the first load and with `?retry=<attempt>` after
 * failed ones, and an adapter that could not be loaded is reported, draws nothing, and is imported with
 * `?retry=<failures>` on the next open.
 *
 * `create({importModule, adapterUrl, pickerUrl, report})`: `importModule(url)` is the page's module loader.
 */
define([], function () {
    'use strict';

    /**
     * The address of a module for a load after `attempt` failed ones: the address itself first, then one of its own
     *
     * @param {string} url
     * @param {number} attempt
     * @returns {string}
     */
    function addressFor(url, attempt) {
        return attempt === 0 ? url : url + '?retry=' + attempt;
    }

    /**
     * @param {{
     *     importModule: function(string): Promise<*>,
     *     adapterUrl: string,
     *     pickerUrl: string,
     *     report: function(*): void
     * }} options
     * @returns {{open: function(Object): Promise<boolean>}}
     */
    function create(options) {
        var failures = 0,
            picker = null;

        /**
         * The kit's picker, or null when its adapter could not be loaded (which is reported)
         *
         * @returns {Promise<?{open: function(Object): Promise<boolean>}>}
         */
        function kitPicker() {
            var attempt = failures;

            if (picker === null) {
                picker = new Promise(function (resolve) {
                    resolve(options.importModule(addressFor(options.adapterUrl, attempt)));
                }).then(function (adapter) {
                    return adapter.createColourPicker(function (libraryAttempt) {
                        return options.importModule(addressFor(options.pickerUrl, libraryAttempt));
                    }, options.report);
                }).catch(function (cause) {
                    failures += 1;
                    picker = null;
                    options.report(cause);

                    return null;
                });
            }

            return picker;
        }

        return Object.freeze({
            open: function (request) {
                return kitPicker().then(function (made) {
                    return made === null ? false : made.open(request);
                });
            }
        });
    }

    return Object.freeze({create: create});
});
