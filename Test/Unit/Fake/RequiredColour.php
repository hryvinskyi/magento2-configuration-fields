<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\ConfigurationFields\Test\Unit\Fake;

use Hryvinskyi\ConfigurationFields\Model\Config\Backend\Colour;

/**
 * A colour that must be set, as a module whose setting requires a colour declares it
 */
class RequiredColour extends Colour
{
    /**
     * An empty value is refused
     *
     * @return bool
     */
    protected function refusesEmpty(): bool
    {
        return true;
    }
}
