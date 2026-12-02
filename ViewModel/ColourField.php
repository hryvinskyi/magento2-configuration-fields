<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\ConfigurationFields\ViewModel;

use Hryvinskyi\AdminUi\Api\Page\IslandPageInterface;
use Hryvinskyi\ConfigurationFields\Model\Field\ElementIdentity;
use Hryvinskyi\ConfigurationFields\Model\Field\StoredValue;
use Hryvinskyi\ConfigurationFields\Model\Field\WidgetMount;
use Magento\Framework\Data\Form\Element\AbstractElement;
use Magento\Framework\Exception\LocalizedException;
use Magento\Framework\View\Asset\Repository;
use Magento\Framework\View\Element\Block\ArgumentInterface;

/**
 * What the colour template prints for one field, and the config its script mounts with
 *
 * Stateless: one instance serves every colour field of a page, so nothing about a field is kept between calls. The
 * text input posts the field's value: it carries the element's id, name and classes (among them those of the
 * field's `<validate>`, so every rule the field declares applies to it) and the class of the script's colour rule.
 * A field whose validation holds `required-entry` is required; any other is optional, and may be cleared. The input
 * is disabled while the value is inherited or locked, as Magento marks the element.
 *
 * The picker is the admin UI kit's: the kit's standalone picker adapter (an ES module that imports nothing), the
 * picker library it draws with, and the library's stylesheet are handed to the script as the addresses the asset
 * repository gives their files for the request's area, theme and locale, so static content signing and minification
 * apply to them as to every other file of the page.
 *
 * The swatch's accessible name names the field by its label ("Pick a colour for Banner Background"), as the kit's
 * own colour input does, so the colour fields of one page are told apart; a field without a label gets the picker's
 * name alone.
 */
class ColourField implements ArgumentInterface
{
    public const COMPONENT = 'Hryvinskyi_ConfigurationFields/js/colour-field';

    /**
     * The class of the form-validation rule the script registers for a colour
     */
    private const VALIDATION_CLASS = 'hcf-colour';

    /**
     * The validation class that makes a field required
     */
    private const REQUIRED_CLASS = 'required-entry';

    /**
     * The picker's stylesheet, which the configuration page does not link until a picker opens
     */
    private const PICKER_STYLESHEET = 'Hryvinskyi_AdminUi::css/vendor/blossom-color-picker.css';

    /**
     * @param ElementIdentity $identity
     * @param StoredValue $storedValue
     * @param WidgetMount $widgetMount
     * @param Repository $assetRepository Resolves a file id for the request's area, theme and locale
     */
    public function __construct(
        private readonly ElementIdentity $identity,
        private readonly StoredValue $storedValue,
        private readonly WidgetMount $widgetMount,
        private readonly Repository $assetRepository
    ) {
    }

    /**
     * The template's data for one colour field
     *
     * @param AbstractElement $element The field's form element
     * @return array{
     *     mount: array{
     *         rootId: non-empty-string,
     *         init: array<non-empty-string, array<string, array<string, mixed>>>,
     *         initJson: string
     *     },
     *     inputId: string,
     *     inputName: string,
     *     inputClass: string,
     *     disabled: bool,
     *     required: bool,
     *     value: string,
     *     wording: array{pick: string, clear: string}
     * }
     * @throws LocalizedException When the picker's files cannot be resolved
     */
    public function config(AbstractElement $element): array
    {
        $inputId = $this->identity->htmlId($element);
        $disabled = (bool) $element->getData('disabled');
        $classes = $this->elementClasses($element);
        $required = in_array(self::REQUIRED_CLASS, $classes, true);

        return [
            'mount' => $this->widgetMount->mount($element, self::COMPONENT, [
                'inputId' => $inputId,
                'inheritId' => $this->identity->inheritCheckboxId($element),
                'disabled' => $disabled,
                'required' => $required,
                'pickerUrl' => $this->assetRepository->getUrl(
                    IslandPageInterface::KIT_IMPORTS[IslandPageInterface::COLOUR_PICKER_SPECIFIER]
                ),
                'adapterUrl' => $this->assetRepository->getUrl(IslandPageInterface::COLOUR_PICKER_ADAPTER),
                'stylesheetUrl' => $this->assetRepository->getUrl(self::PICKER_STYLESHEET),
                'wording' => [
                    'invalid' => (string) __('Use a six-digit colour such as #1a2b3c.'),
                ],
            ]),
            'inputId' => $inputId,
            'inputName' => $this->identity->name($element),
            'inputClass' => implode(' ', array_unique([self::VALIDATION_CLASS, ...$classes])),
            'disabled' => $disabled,
            'required' => $required,
            'value' => $this->storedValue->text($element),
            'wording' => [
                'pick' => $this->pickName($element),
                'clear' => (string) __('Clear colour'),
            ],
        ];
    }

    /**
     * The swatch's accessible name: the picker's, naming the field when it has a label
     *
     * @param AbstractElement $element
     * @return string
     */
    private function pickName(AbstractElement $element): string
    {
        $label = $element->getData('label');
        $label = is_string($label) || $label instanceof \Stringable ? trim((string) $label) : '';

        return $label === '' ? (string) __('Pick a colour') : (string) __('Pick a colour for %1', $label);
    }

    /**
     * The classes Magento gives the element, the field's validation among them
     *
     * @param AbstractElement $element
     * @return list<string>
     */
    private function elementClasses(AbstractElement $element): array
    {
        $class = $element->getData('class');
        $classes = is_string($class) ? preg_split('/\s+/', $class, -1, PREG_SPLIT_NO_EMPTY) : [];

        return $classes !== false ? $classes : [];
    }
}
