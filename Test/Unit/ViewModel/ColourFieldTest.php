<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\ConfigurationFields\Test\Unit\ViewModel;

use Hryvinskyi\ConfigurationFields\Model\Field\ElementIdentity;
use Hryvinskyi\ConfigurationFields\Model\Field\StoredValue;
use Hryvinskyi\ConfigurationFields\Model\Field\WidgetMount;
use Hryvinskyi\ConfigurationFields\Test\Unit\Fake\FormElementTestCase;
use Hryvinskyi\ConfigurationFields\ViewModel\ColourField;
use Magento\Framework\Serialize\Serializer\JsonHexTag;
use Magento\Framework\View\Asset\Repository;

/**
 * The colour field's swatch names the field it picks a colour for, so the colour fields of one page are told apart
 */
class ColourFieldTest extends FormElementTestCase
{
    public function testTheSwatchIsNamedForTheFieldsLabel(): void
    {
        $config = $this->viewModel()->config($this->element(['html_id' => 'colour', 'label' => 'Banner Background']));

        self::assertSame('Pick a colour for Banner Background', $config['wording']['pick']);
    }

    public function testTheSwatchOfAFieldWithoutALabelIsNamedForThePickerAlone(): void
    {
        $config = $this->viewModel()->config($this->element(['html_id' => 'colour', 'label' => ' ']));

        self::assertSame('Pick a colour', $config['wording']['pick']);
    }

    /**
     * @return ColourField
     */
    private function viewModel(): ColourField
    {
        $identity = new ElementIdentity();

        return new ColourField(
            $identity,
            new StoredValue(),
            new WidgetMount($identity, new JsonHexTag()),
            $this->createStub(Repository::class)
        );
    }
}
