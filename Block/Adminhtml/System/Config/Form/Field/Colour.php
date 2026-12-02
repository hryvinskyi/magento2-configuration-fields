<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\ConfigurationFields\Block\Adminhtml\System\Config\Form\Field;

use Hryvinskyi\ConfigurationFields\ViewModel\ColourField;
use Magento\Framework\Data\Form\Element\AbstractElement;
use Magento\Framework\Exception\LocalizedException;

/**
 * Colour configuration field
 *
 * A text input for `#` and six digits, with a swatch that shows the colour and opens the admin UI kit's colour
 * picker, and a button that clears an optional colour. Store it with the module's colour backend model.
 *
 * The view model and the label wrapper arrive as items of the block's `data` argument, declared for this type in the
 * module's adminhtml `di.xml`; Magento merges a type's arguments into its subclasses and virtual types, so a subclass
 * that declares its own constructor must forward `$data` to this one.
 */
class Colour extends AbstractWidgetField
{
    public const VIEW_MODEL = 'colour_view_model';

    /**
     * The colour widget
     *
     * @param AbstractElement $element
     * @return string
     * @throws LocalizedException When the block has no layout
     * @throws \LogicException When the view model is not configured
     */
    protected function widgetHtml(AbstractElement $element): string
    {
        return $this->renderWidget('Hryvinskyi_ConfigurationFields::system/config/colour.phtml', [
            'element' => $element,
            'view_model' => $this->requiredData(self::VIEW_MODEL, ColourField::class),
        ]);
    }
}
