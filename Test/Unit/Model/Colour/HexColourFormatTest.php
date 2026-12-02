<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\ConfigurationFields\Test\Unit\Model\Colour;

use Hryvinskyi\ConfigurationFields\Model\Colour\HexColourFormat;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * The one form a colour is kept in: `#` and six lower-case hexadecimal digits
 */
class HexColourFormatTest extends TestCase
{
    /**
     * @param string $text
     * @param string|null $colour
     */
    #[DataProvider('texts')]
    public function testReadsATextAsSixLowerCaseDigitsAfterAHashOrAsNoColour(string $text, ?string $colour): void
    {
        self::assertSame($colour, (new HexColourFormat())->normalize($text));
    }

    /**
     * @return array<string, array{string, string|null}>
     */
    public static function texts(): array
    {
        return [
            'six lower-case digits are kept' => ['#1a2b3c', '#1a2b3c'],
            'upper-case digits are lowered' => ['#ABCDEF', '#abcdef'],
            'spaces around a colour are trimmed' => [" \t#abcdef\n", '#abcdef'],
            'non-breaking spaces are trimmed, as a browser trims them' => ["\u{00A0}#abcdef\u{00A0}", '#abcdef'],
            'a byte order mark before a colour is trimmed, as a browser trims it' => ["\u{FEFF}#ABCDEF", '#abcdef'],
            'a NUL byte after a colour is not trimmed, as a browser keeps it' => ["#abcdef\0", null],
            'empty text is no colour' => ['', null],
            'the three-digit shorthand is no colour' => ['#abc', null],
            'eight digits with alpha are no colour' => ['#abcdef12', null],
            'six digits without the hash are no colour' => ['abcdef', null],
            'a digit that is not hexadecimal is no colour' => ['#12345g', null],
        ];
    }
}
