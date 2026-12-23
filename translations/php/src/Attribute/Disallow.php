<?php

declare(strict_types=1);

namespace Linked\Attribute;

/** Redeclares an inherited property to forbid it: instances of this shape have no value for it. */
#[\Attribute(\Attribute::TARGET_PROPERTY)]
final readonly class Disallow {}
