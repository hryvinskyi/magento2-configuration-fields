<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\ConfigurationFields\Test\Unit\Model\Config\Backend;

use Hryvinskyi\ConfigurationFields\Model\Colour\HexColourFormat;
use Hryvinskyi\ConfigurationFields\Model\Config\Backend\Colour;
use Hryvinskyi\ConfigurationFields\Model\Field\SavedFieldName;
use Hryvinskyi\ConfigurationFields\Test\Unit\Fake\RequiredColour;
use Magento\Framework\App\Cache\TypeListInterface;
use Magento\Framework\App\Config\ScopeConfigInterface;
use Magento\Framework\Event\ManagerInterface;
use Magento\Framework\Exception\ValidatorException;
use Magento\Framework\Model\Context;
use Magento\Framework\Registry;
use PHPUnit\Framework\TestCase;

/**
 * What a colour field stores: the colour in lower case, an empty value as empty, and nothing that is not a colour;
 * a refusal names the field and the value
 */
class ColourTest extends TestCase
{
    public function testStoresAColourInLowerCase(): void
    {
        $backend = $this->backend(Colour::class, '#ABCDEF');

        $backend->beforeSave();

        self::assertSame('#abcdef', $backend->getValue());
    }

    public function testStoresAValueThatIsBlankToABrowserAsEmpty(): void
    {
        $backend = $this->backend(Colour::class, " \u{00A0}\u{FEFF} ");

        $backend->beforeSave();

        self::assertSame('', $backend->getValue());
    }

    public function testRefusesTextThatIsNotASixDigitColourNamingTheFieldAndTheValue(): void
    {
        $this->expectException(ValidatorException::class);
        $this->expectExceptionMessage(
            'The field "Banner Background" cannot be saved: "#abc" is not a six-digit colour such as #1a2b3c.'
        );

        $this->backend(Colour::class, '#abc')->beforeSave();
    }

    public function testASubclassThatRefusesEmptyRefusesItWithTheSameMessage(): void
    {
        $this->expectException(ValidatorException::class);
        $this->expectExceptionMessage(
            'The field "Banner Background" cannot be saved: "" is not a six-digit colour such as #1a2b3c.'
        );

        $this->backend(RequiredColour::class, '')->beforeSave();
    }

    /**
     * A colour backend holding the value posted for the "Banner Background" field, built over the real format and
     * a context whose events go nowhere
     *
     * @template T of Colour
     * @param class-string<T> $type
     * @param string $value
     * @return T
     */
    private function backend(string $type, string $value): Colour
    {
        $context = $this->createStub(Context::class);
        $context->method('getEventDispatcher')->willReturn($this->createStub(ManagerInterface::class));

        $backend = new $type(
            $context,
            $this->createStub(Registry::class),
            $this->createStub(ScopeConfigInterface::class),
            $this->createStub(TypeListInterface::class),
            new HexColourFormat(),
            fieldName: new SavedFieldName()
        );
        $backend->setValue($value);
        $backend->setData('field_config', ['label' => 'Banner Background']);

        return $backend;
    }
}
