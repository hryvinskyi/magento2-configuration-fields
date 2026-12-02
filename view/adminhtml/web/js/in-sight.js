/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Whether an element can still be seen: some part of it lies inside the viewport and inside every ancestor that
 * scrolls what overflows it (`overflow` `auto`, `scroll` or `overlay` on either axis). An element whose edge only
 * touches the edge of one of them is out of sight.
 *
 * `watch(element)` finds the ancestors that scroll once, when it is called, and returns a check that measures the
 * element, the viewport and those ancestors each time it runs.
 */
define([], function () {
    'use strict';

    var SCROLLS = /^(auto|scroll|overlay)$/;

    /**
     * @param {HTMLElement} element
     * @param {Window} view
     * @returns {Array<HTMLElement>}
     */
    function scrollingAncestors(element, view) {
        var found = [],
            node,
            style;

        for (node = element.parentElement; node; node = node.parentElement) {
            style = view.getComputedStyle(node);
            if (SCROLLS.test(style.overflowX) || SCROLLS.test(style.overflowY)) {
                found.push(node);
            }
        }

        return found;
    }

    /**
     * @param {{left: number, top: number, width: number, height: number}} box
     * @param {{left: number, top: number, width: number, height: number}} frame
     * @returns {boolean} Whether the two share an area
     */
    function overlaps(box, frame) {
        return box.left < frame.left + frame.width
            && frame.left < box.left + box.width
            && box.top < frame.top + frame.height
            && frame.top < box.top + box.height;
    }

    /**
     * @param {HTMLElement} element
     * @returns {function(): boolean} Whether the element is in sight now
     */
    function watch(element) {
        var view = element.ownerDocument.defaultView,
            ancestors = scrollingAncestors(element, view);

        return function inSight() {
            var box = element.getBoundingClientRect();

            return overlaps(box, {left: 0, top: 0, width: view.innerWidth, height: view.innerHeight})
                && ancestors.every(function (ancestor) {
                    return overlaps(box, ancestor.getBoundingClientRect());
                });
        };
    }

    return Object.freeze({watch: watch});
});
