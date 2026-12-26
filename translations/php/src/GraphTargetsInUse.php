<?php

declare(strict_types=1);

namespace Linked;

/** @internal the setting of the process; {@see GraphTargets} itself is a value */
final class GraphTargetsInUse
{
    public static ?GraphTargets $targets = null;
}
