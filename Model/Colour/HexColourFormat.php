<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\ConfigurationFields\Model\Colour;

use Hryvinskyi\ConfigurationFields\Api\HexColourFormatInterface;

/**
 * Reads a colour as `#` and six hexadecimal digits, trimmed and lower-cased
 *
 * The trim removes exactly what a browser's `String.prototype.trim` removes, so the colour field's check in the
 * browser and this one agree on every value: tab, line feed, vertical tab, form feed, carriage return, the byte order
 * mark, the line and paragraph separators and every Unicode space separator (the space, the no-break space, the
 * ideographic space and their kind). A NUL byte or a next-line control is not white space there, so it is kept here.
 * Text that is not valid UTF-8 is read as it is, and holds no colour.
 */
class HexColourFormat implements HexColourFormatInterface
{
    private const SIX_DIGITS = '/^#[0-9a-f]{6}$/D';

    /**
     * White space at either end, as ECMAScript's WhiteSpace and LineTerminator productions define it
     */
    private const SURROUNDING_WHITE_SPACE
        = '/^[\x{0009}-\x{000D}\x{FEFF}\x{2028}\x{2029}\p{Zs}]+|[\x{0009}-\x{000D}\x{FEFF}\x{2028}\x{2029}\p{Zs}]+$/u';

    /**
     * @inheritDoc
     */
    public function normalize(string $value): ?string
    {
        $colour = strtolower($this->trim($value));

        return preg_match(self::SIX_DIGITS, $colour) === 1 ? $colour : null;
    }

    /**
     * @inheritDoc
     */
    public function isBlank(string $value): bool
    {
        return $this->trim($value) === '';
    }

    /**
     * The text without the white space around it; text that is not valid UTF-8 as it is
     *
     * @param string $value
     * @return string
     */
    private function trim(string $value): string
    {
        $trimmed = preg_replace(self::SURROUNDING_WHITE_SPACE, '', $value);

        return $trimmed ?? $value;
    }
}
