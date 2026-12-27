<?php

declare(strict_types=1);

namespace Linked;

/**
 * What goes on, but not as one may expect.
 *
 * @internal
 */
final class Warnings
{
    /** A PHP warning. Many frameworks make an exception of one: that must not stop what is half done. */
    public static function say(string $warning): void
    {
        try {
            trigger_error($warning, \E_USER_WARNING);
        } catch (\Throwable) {
        }
    }
}
