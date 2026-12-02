/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The page's loader of ES modules: `importModule(url)` imports the module at that address and resolves to its
 * namespace, or rejects when it cannot be loaded. It is a module of its own so that a widget which imports by address
 * takes its loader as a dependency, which a test replaces with a loader of its own.
 */
define([], function () {
    'use strict';

    /**
     * @param {string} url
     * @returns {Promise<Object>}
     */
    return function importModule(url) {
        return import(url);
    };
});
