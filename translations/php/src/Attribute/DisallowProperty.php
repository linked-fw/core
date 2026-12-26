<?php

declare(strict_types=1);

namespace Linked\Attribute;

/**
 * Redeclares an inherited property to forbid it: the shape says that its nodes have at most 0 values for it,
 * and a query that gives one is refused.
 */
#[\Attribute(\Attribute::TARGET_PROPERTY)]
final readonly class DisallowProperty {}
