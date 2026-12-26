<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedShape;
use Linked\Tests\Fixtures\FieldNotes\Section;

/** Is right itself, and states nothing about what it inherits. */
#[LinkedShape(package: '@example/Field_Notes')]
class PlainSection extends Section {}
