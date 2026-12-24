<?php

declare(strict_types=1);

namespace Linked\Attribute;

/**
 * Redeclares an inherited property to forbid it: instances of this shape have no value for it.
 *
 * That works when the nearest parent that declares the property states how many values it may have at most:
 * with a `maxCount`, or by a PHP type of one value (`string`, `?Person`). Otherwise the property stays as it
 * is, as in the other Linked libraries. To forbid it there too, redeclare it with
 * `#[LiteralProperty(maxCount: 0)]` or `#[ObjectProperty(maxCount: 0)]`.
 */
#[\Attribute(\Attribute::TARGET_PROPERTY)]
final readonly class DisallowProperty {}
