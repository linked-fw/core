<?php

declare(strict_types=1);

namespace Linked\Tests;

use Linked\Shape;
use Linked\Shapes;
use Linked\Tests\Fixtures\FieldNotes;
use Linked\Tests\Fixtures\Inventory;
use Linked\Tests\Fixtures\People;

/** The shapes that the contract has cases about, in the order the cases register them. */
final class Fixtures
{
    /** @var list<class-string<Shape>> those of the cases about queries */
    public const DSL = [
        People\Person::class,
        People\Employee::class,
        People\Pet::class,
        People\Dog::class,
        People\Metric::class,
        People\PathNode::class,
        FieldNotes\Topic::class,
        FieldNotes\Section::class,
        FieldNotes\Entry::class,
        FieldNotes\Article::class,
        FieldNotes\PressReleaseShape::class,
        FieldNotes\Route::class,
        Inventory\Part::class,
        FieldNotes\Notice::class,
        FieldNotes\Booking::class,
    ];

    /** @var list<class-string<Shape>> those of the cases about shapes; the IRI of `PathNode` is that of the built-in shape there */
    public const SHAPES = [
        People\Person::class,
        People\Employee::class,
        People\Pet::class,
        People\Dog::class,
        People\Metric::class,
        FieldNotes\Topic::class,
        FieldNotes\Section::class,
        FieldNotes\Entry::class,
        FieldNotes\Article::class,
        FieldNotes\PressReleaseShape::class,
        FieldNotes\Route::class,
        Inventory\Part::class,
        FieldNotes\SubTopic::class,
        FieldNotes\IndexCard::class,
        FieldNotes\Trail::class,
        FieldNotes\Specimen::class,
        Inventory\Crate::class,
    ];

    /** @var list<class-string<Shape>> those that only the cases that name them have */
    public const SEPARATE = [
        FieldNotes\Clash::class,
        FieldNotes\Patterns::class,
        FieldNotes\Unsealed::class,
        FieldNotes\HalfSealed::class,
        FieldNotes\Sealed::class,
        FieldNotes\Restated::class,
        FieldNotes\Resealed::class,
        FieldNotes\Reopened::class,
        FieldNotes\Dormant::class,
        FieldNotes\Awake::class,
        FieldNotes\Blank::class,
        FieldNotes\Translated::class,
        FieldNotes\NativeTypes::class,
    ];

    /** @return class-string<Shape> a fixture by the name the contract has for it */
    public static function named(string $name): string
    {
        foreach ([...self::SHAPES, ...self::SEPARATE] as $class) {
            if (str_ends_with(Shapes::iriOf($class), '/' . $name)) {
                return $class;
            }
        }

        throw new \OutOfBoundsException('No fixture is called ' . $name);
    }
}
