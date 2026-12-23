<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedShape;
use Linked\Shape;

/** Its IRI is that of a constraint that is made for `Section`. For the cases about that only. */
#[LinkedShape(targetClass: 'field:Clash', name: 'Section.subsections.singleOwner')]
final class Clash extends Shape {}
