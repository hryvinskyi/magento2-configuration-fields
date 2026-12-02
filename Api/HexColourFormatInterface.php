<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\ConfigurationFields\Api;

/**
 * The one form a colour setting is kept and read in: `#` and six lower-case hexadecimal digits (`#1a2b3c`)
 *
 * The colour field's backend model stores what this returns, and a module that reads a stored colour reads it through
 * the same method, so a value written by hand, an import or the command line is read the way a save would keep it.
 *
 * @api
 */
interface HexColourFormatInterface
{
    /**
     * The colour a text holds, in the kept form; null when the text holds no colour
     *
     * White space around the text is ignored, the white space a browser trims from a typed value (spaces, tabs, line
     * breaks, no-break and other Unicode spaces, the byte order mark), and the digits may be in either case. Empty
     * text, the three-digit shorthand, eight digits with alpha, a colour name, digits without the `#` and anything
     * that is not hexadecimal hold no colour.
     *
     * @param string $value
     * @return non-empty-string|null
     */
    public function normalize(string $value): ?string;

    /**
     * Whether a text holds nothing once the white space around it is ignored, as `normalize()` ignores it
     *
     * @param string $value
     * @return bool
     */
    public function isBlank(string $value): bool;
}
