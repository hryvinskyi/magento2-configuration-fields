<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\ConfigurationFields\Model\Config\Backend;

use Hryvinskyi\ConfigurationFields\Api\HexColourFormatInterface;
use Hryvinskyi\ConfigurationFields\Model\Field\SavedFieldName;
use Magento\Framework\App\Cache\TypeListInterface;
use Magento\Framework\App\Config\ScopeConfigInterface;
use Magento\Framework\App\Config\Value;
use Magento\Framework\Data\Collection\AbstractDb;
use Magento\Framework\Exception\ValidatorException;
use Magento\Framework\Model\Context;
use Magento\Framework\Model\ResourceModel\AbstractResource;
use Magento\Framework\Registry;

/**
 * Backend model for a colour field: stores a colour as `#` and six lower-case digits, or nothing
 *
 * The colour field checks the colour in the browser; this model checks it again on every save, the command line
 * included, through the module's colour format, which trims what the browser trims. A value that is blank once
 * trimmed is stored as an empty string: the setting then holds no colour. A colour is stored in the kept form, so
 * `#ABCDEF` is stored `#abcdef`. Anything else stops the save of its section with one message, naming the field (its
 * label, or its path when the save carries none) and the value as posted.
 *
 * Whether an empty value is refused is a protected method (here it is not), so a setting that must hold a colour
 * extends this model instead of copying it. A refused empty value gets the same message as any other refused value:
 * the browser's own check shows one fixed message for a value that is not a colour, so the server's words match it
 * for every setting.
 *
 * Usage in system.xml:
 * <backend_model>Hryvinskyi\ConfigurationFields\Model\Config\Backend\Colour</backend_model>
 *
 * @api
 */
class Colour extends Value
{
    /**
     * @param Context $context
     * @param Registry $registry
     * @param ScopeConfigInterface $config
     * @param TypeListInterface $cacheTypeList
     * @param HexColourFormatInterface $colourFormat
     * @param SavedFieldName $fieldName
     * @param AbstractResource|null $resource
     * @param AbstractDb|null $resourceCollection
     * @param array<string,mixed> $data
     */
    public function __construct(
        Context $context,
        Registry $registry,
        ScopeConfigInterface $config,
        TypeListInterface $cacheTypeList,
        private readonly HexColourFormatInterface $colourFormat,
        private readonly SavedFieldName $fieldName,
        ?AbstractResource $resource = null,
        ?AbstractDb $resourceCollection = null,
        array $data = []
    ) {
        parent::__construct($context, $registry, $config, $cacheTypeList, $resource, $resourceCollection, $data);
    }

    /**
     * Keep the colour in its stored form, keep an empty value empty, and refuse anything else
     *
     * @return $this
     * @throws ValidatorException When the value is not a colour, or is empty and this setting refuses that
     */
    public function beforeSave(): self
    {
        $text = (string) $this->getValue();

        if ($this->colourFormat->isBlank($text) && !$this->refusesEmpty()) {
            $this->setValue('');

            return parent::beforeSave();
        }

        $colour = $this->colourFormat->normalize($text);
        if ($colour === null) {
            throw new ValidatorException(__(
                'The field "%1" cannot be saved: "%2" is not a six-digit colour such as #1a2b3c.',
                $this->fieldName->of($this),
                $text
            ));
        }
        $this->setValue($colour);

        return parent::beforeSave();
    }

    /**
     * Whether an empty value is refused rather than stored; a setting that must hold a colour answers true
     *
     * @return bool
     */
    protected function refusesEmpty(): bool
    {
        return false;
    }
}
