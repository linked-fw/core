<?php

declare(strict_types=1);

namespace Linked\Tests\Shape;

use Linked\Exception\QueryException;
use Linked\Exception\ShapeException;
use Linked\NodeKind;
use Linked\Package;
use Linked\Prefixes;
use Linked\Shacl\ShapeTurtle;
use Linked\Shapes;
use Linked\Tests\Fixtures\Declared;
use Linked\Tests\Fixtures\DeclaredAgain;
use Linked\Tests\Fixtures\DeclaredClosed;
use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\People\Dog;
use Linked\Tests\Fixtures\People\Person;
use Linked\Tests\Fixtures\PlainString;
use Linked\Tests\Fixtures\PropertyOnMethod;
use Linked\Tests\Fixtures\Refused;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/** What a shape takes from the PHP it is written in, and where it is found. */
final class DeclarationTest extends TestCase
{
    #[Test]
    #[DataProvider('types')]
    public function the_type_of_a_property_says_what_its_values_are(string $label, ?int $min, ?int $max, ?string $datatype, NodeKind $kind): void
    {
        $property = Shapes::of(Declared::class)->member($label);

        self::assertNotNull($property);
        self::assertSame([$min, $max, $datatype, $kind], [$property->minCount, $property->maxCount, $property->datatype, $property->nodeKind]);
    }

    /** @return iterable<string, array{string, ?int, ?int, ?string, NodeKind}> */
    public static function types(): iterable
    {
        $xsd = 'http://www.w3.org/2001/XMLSchema#';
        yield 'string, as in core' => ['string', 1, 1, null, NodeKind::Literal];
        yield 'int' => ['integer', null, 1, $xsd . 'integer', NodeKind::Literal];
        yield 'float' => ['double', null, 1, $xsd . 'double', NodeKind::Literal];
        yield 'another datatype' => ['decimal', null, 1, $xsd . 'decimal', NodeKind::Literal];
        yield 'bool' => ['boolean', null, 1, $xsd . 'boolean', NodeKind::Literal];
        yield 'date' => ['when', null, 1, $xsd . 'dateTime', NodeKind::Literal];
        yield 'enum' => ['colour', null, 1, null, NodeKind::Literal];
        yield 'self' => ['self', null, 1, null, NodeKind::Iri];
        yield 'Node' => ['node', null, 1, null, NodeKind::Iri];
        yield 'array' => ['tags', 1, null, $xsd . 'string', NodeKind::Literal];
        yield 'another name' => ['and-more', null, 1, null, NodeKind::Literal];
    }

    #[Test]
    public function constraints_hold_where_they_are_written(): void
    {
        $code = Shapes::of(DeclaredAgain::class)->property('code');
        $colour = Shapes::of(DeclaredAgain::class)->property('colour');

        self::assertNotNull($code);
        self::assertSame(['ex:code', 1, 'narrowed'], [$code->path?->term, $code->maxCount, $code->description]);
        self::assertSame([null, null], [$code->pattern, $code->maxLength]);
        self::assertSame(['red', 'blue'], $colour?->in, 'The type is written again, and says it.');
    }

    #[Test]
    public function disallow_needs_a_number_to_replace(): void
    {
        $maxCount = static fn(string $label) => Shapes::of(DeclaredClosed::class)->property($label)?->maxCount;

        self::assertSame([0, 0, null], [$maxCount('integer'), $maxCount('boolean'), $maxCount('tags')]);
    }

    #[Test]
    public function two_properties_cannot_have_one_name_on_the_wire(): void
    {
        foreach ([Refused\TwinLabels::class => ['$title', '$heading'], Refused\TwinOfParent::class => ['$name', '$fullName']] as $class => [$one, $other]) {
            try {
                Shapes::of($class);
                self::fail('Nothing was thrown.');
            } catch (ShapeException $error) {
                self::assertStringContainsString("$one and $other of $class", $error->getMessage());
            }
        }
    }

    #[Test]
    public function only_properties_with_the_attribute_count(): void
    {
        self::assertNull(Shapes::of(Declared::class)->member('plain'));
        self::assertSame(Declared::class, Shapes::of(Declared::class)->member('self')?->valueNodeShape()->class);
    }

    #[Test]
    public function shapes_are_found_by_iri_and_by_class(): void
    {
        $person = Shapes::of(Person::class);

        self::assertSame($person, Shapes::byIri($person->id));
        self::assertSame([$person], Shapes::describing((string) $person->targetClass));
        self::assertNull(Shapes::tryByIri('https://example.org/none'));
        self::assertContains(Shapes::of(Dog::class), Shapes::all());

        $this->expectException(ShapeException::class);
        Shapes::byIri('https://example.org/none');
    }

    #[Test]
    public function a_package_gives_its_shapes_their_iris(): void
    {
        $package = Package::register('@acme/Field Work', namespace: 'Acme\Nothing\Here', baseUri: 'https://acme.example');

        self::assertSame('https://acme.example/shape/field-work/Tent', $package->shapeIri('Tent'));
        self::assertSame('https://acme.example/pkg/field-work/graph/shapes', $package->shapesGraph());
        self::assertSame('https://linked.cm/shape/acme-declared/Declared', Shapes::iriOf(Declared::class));
    }

    #[Test]
    public function prefixes_are_expanded_and_iris_are_not(): void
    {
        self::assertSame('https://data.example.org/a:b', Prefixes::resolve('ex:a:b'));
        self::assertSame('urn:x:y', Prefixes::resolve('urn:x:y'));
        self::assertSame('https://x.org/a', Prefixes::resolve('https://x.org/a'));

        $this->expectException(QueryException::class);
        $this->expectExceptionMessage("Prefixes::add('none', ");
        Prefixes::resolve('none:x');
    }

    #[Test]
    public function an_attribute_on_a_method_is_an_error(): void
    {
        $this->expectException(ShapeException::class);
        $this->expectExceptionMessage('PropertyOnMethod::name has #[Property] or #[Disallow], and is no property');
        Shapes::of(PropertyOnMethod::class);
    }

    #[Test]
    public function a_string_has_the_datatype_it_is_given(): void
    {
        self::assertSame('http://www.w3.org/2001/XMLSchema#string', Shapes::of(Article::class)->member('title')?->datatype);
        self::assertStringNotContainsString('string', ShapeTurtle::of([PlainString::class]));
    }
}
