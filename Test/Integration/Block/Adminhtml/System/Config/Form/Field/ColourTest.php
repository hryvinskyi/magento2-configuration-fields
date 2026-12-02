<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\ConfigurationFields\Test\Integration\Block\Adminhtml\System\Config\Form\Field;

use Hryvinskyi\ConfigurationFields\Block\Adminhtml\System\Config\Form\Field\Colour;
use Hryvinskyi\ConfigurationFields\ViewModel\ColourField;
use Magento\TestFramework\Fixture\AppArea;

/**
 * The colour field as the configuration page renders it through the real layout and container: the input that posts
 * the colour, the picker's controls with the swatch named for the field, and the config its script mounts with —
 * required or optional as the field's validation says, the picker's module, its adapter and its stylesheet at the
 * admin UI kit's static addresses, and the inherited state
 */
#[AppArea('adminhtml')]
class ColourTest extends FieldRenderTestCase
{
    public function testPrintsTheInputThatPostsTheColourAndTheConfigOfAnOptionalField(): void
    {
        $xpath = $this->dom($this->renderRow(Colour::class, ['value' => '#abcdef']));
        $rootId = $this->rootId();

        $root = $this->role($xpath, 'hcf-colour');
        self::assertContains('hui', $this->classes($root));
        self::assertSame($rootId, $root->getAttribute('id'));

        $input = $this->role($xpath, 'hcf-colour-value');
        self::assertSame('text', $input->getAttribute('type'));
        self::assertSame(self::HTML_ID, $input->getAttribute('id'));
        self::assertSame(self::NAME, $input->getAttribute('name'));
        self::assertSame('#abcdef', $input->getAttribute('value'));
        self::assertContains('hcf-colour', $this->classes($input));
        self::assertFalse($input->hasAttribute('disabled'));
        self::assertSame(
            'Pick a colour for Field',
            $this->role($xpath, 'hcf-colour-pick')->getAttribute('aria-label')
        );
        self::assertSame('Clear colour', trim($this->role($xpath, 'hcf-colour-clear')->textContent));
        $this->role($xpath, 'hcf-colour-picker');

        $config = $this->componentConfig($xpath, $rootId, ColourField::COMPONENT);
        self::assertFalse($config['required']);
        self::assertFalse($config['disabled']);
        self::assertSame(self::HTML_ID . '_inherit', $config['inheritId']);
        self::assertIsArray($config['wording']);
        self::assertSame('Use a six-digit colour such as #1a2b3c.', $config['wording']['invalid']);
        self::assertIsString($config['pickerUrl']);
        self::assertMatchesRegularExpression(
            '#/Hryvinskyi_AdminUi/js/admin-ui/vendor/blossom-color-picker(\.min)?\.js$#',
            $config['pickerUrl']
        );
        self::assertIsString($config['adapterUrl']);
        self::assertMatchesRegularExpression(
            '#/Hryvinskyi_AdminUi/js/admin-ui/colour-picker-adapter(\.min)?\.js$#',
            $config['adapterUrl']
        );
        self::assertIsString($config['stylesheetUrl']);
        self::assertMatchesRegularExpression(
            '#/Hryvinskyi_AdminUi/css/vendor/blossom-color-picker(\.min)?\.css$#',
            $config['stylesheetUrl']
        );
    }

    public function testAFieldValidatedAsRequiredIsRequiredAndItsInputKeepsTheValidation(): void
    {
        $xpath = $this->dom($this->renderRow(Colour::class, ['value' => '#abcdef', 'class' => 'required-entry']));

        $classes = $this->classes($this->role($xpath, 'hcf-colour-value'));
        self::assertContains('required-entry', $classes);
        self::assertContains('hcf-colour', $classes);
        self::assertTrue($this->componentConfig($xpath, $this->rootId(), ColourField::COMPONENT)['required']);
    }

    public function testAnInheritedFieldHasItsInputPickerAndClearButtonDisabled(): void
    {
        $xpath = $this->dom($this->renderRow(Colour::class, [
            'value' => '#abcdef',
            'inherit' => 1,
            'can_use_default_value' => true,
            'scope' => 'websites',
        ]));

        foreach (['hcf-colour-value', 'hcf-colour-pick', 'hcf-colour-clear'] as $role) {
            self::assertTrue($this->role($xpath, $role)->hasAttribute('disabled'), $role);
        }
        self::assertTrue($this->componentConfig($xpath, $this->rootId(), ColourField::COMPONENT)['disabled']);
    }
}
