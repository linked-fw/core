<?php

declare(strict_types=1);

namespace Linked\Tests;

use Linked\Exception\LinkedException;
use Linked\Exception\QueryException;
use Linked\Exception\ShapeException;
use Linked\Meta\NodeShape;
use Linked\Node;
use Linked\Query\Create;
use Linked\Query\FieldSet;
use Linked\Query\Select;
use Linked\Result\Row;
use Linked\Shacl\ShapeHash;
use Linked\Shape;
use Linked\ShapeCatalog;
use Linked\Shapes;
use Linked\Testing\RecordingDataset;
use Linked\Tests\Fixtures\People\Person;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

final class ShapeCatalogTest extends TestCase
{
    private const TASK = 'https://acme.example/shape/Task';
    private const URGENT = 'https://acme.example/shape/UrgentTask';
    private const LITERAL = ['id' => 'http://www.w3.org/ns/shacl#Literal'];

    /** @return list<array<string, mixed>> */
    private static function shapes(): array
    {
        return [
            ['id' => self::URGENT, 'label' => 'UrgentTask', 'extends' => ['id' => self::TASK], 'propertyShapes' => [
                ['label' => 'deadline', 'path' => 'schema:deadline', 'maxCount' => 1, 'nodeKind' => self::LITERAL, 'datatype' => ['id' => 'http://www.w3.org/2001/XMLSchema#date']],
            ]],
            ['id' => self::TASK, 'label' => 'Task', 'targetClass' => ['id' => 'https://acme.example/Task'], 'propertyShapes' => [
                ['label' => 'title', 'path' => ['id' => 'https://acme.example/title'], 'minCount' => 1, 'maxCount' => 1, 'nodeKind' => self::LITERAL, 'maxLength' => 5, 'datatype' => ['id' => 'http://www.w3.org/2001/XMLSchema#string']],
                ['label' => 'next', 'path' => ['inv' => ['id' => 'https://acme.example/previous']], 'maxCount' => 1, 'valueShape' => ['id' => self::TASK]],
                ['label' => 'team', 'path' => ['id' => 'https://acme.example/team'], 'maxCount' => 1, 'valueShape' => ['id' => 'https://acme.example/shape/Unknown']],
            ]],
        ];
    }

    #[Test]
    public function queriesAreWrittenWithClosures(): void
    {
        $catalog = ShapeCatalog::from(self::shapes());
        [$task, $urgent] = [$catalog->get(self::TASK), $catalog->get(self::URGENT)];

        // Its properties are known when it runs, so an analyser cannot know them.
        $query = Select::of($task)
            // @phpstan-ignore property.notFound, property.notFound, property.notFound, property.nonObject, property.nonObject, method.nonObject, method.nonObject
            ->select(static fn($t) => [$t->title, $t->next->select(static fn($n) => [$n->title]), $t->next->as($urgent)->deadline])
            // @phpstan-ignore property.notFound, property.nonObject, method.nonObject, argument.type
            ->where(static fn($t) => $t->next->title->equals('a'));

        self::assertSame(
            '{"v":"1.11","shape":"https://acme.example/shape/Task","fields":["title",{"next":["title"]},"next.as(UrgentTask).deadline"],"where":{"next.title":"a"}}',
            $query->toJson(),
        );
    }

    #[Test]
    public function aClassStandsForTheShapeOfTheCatalogWithItsIri(): void
    {
        $catalog = ShapeCatalog::from([['id' => Shapes::iriOf(Person::class), 'label' => 'Person', 'propertyShapes' => [['label' => 'name', 'path' => 'schema:name', 'maxCount' => 1, 'nodeKind' => self::LITERAL]]]]);
        $person = $catalog->get(Person::class);

        self::assertNotSame(Shapes::of(Person::class), $person);
        self::assertSame(['name', 'label', 'type'], $person->labels());
        self::assertStringEndsWith('"fields":["name"]}', Select::of($person)->select(static fn($p) => $p->name)->toJson());
        $this->expectExceptionMessage('Person has no property "hobby". It has: name, label, type.');
        Select::of($person)->select(static fn($p) => $p->hobby);
    }

    #[Test]
    public function whatARelationNamesIsLookedUpInTheCatalog(): void
    {
        $task = ShapeCatalog::from(self::shapes(), 'draft')->get(self::TASK);

        // The one it names is not there, which matters when more is asked of it than the node.
        self::assertStringEndsWith('"fields":["team"]}', Select::of($task)->select(FieldSet::for($task, ['team']))->toJson());
        $this->expectException(LinkedException::class);
        $this->expectExceptionMessage('The catalog "draft" has no shape https://acme.example/shape/Unknown.');
        Create::of($task)->set(['title' => 'a', 'team' => ['name' => 'x']])->toJson();
    }

    #[Test]
    public function writesAreCheckedByItsRestrictions(): void
    {
        $catalog = ShapeCatalog::from(self::shapes());
        self::assertStringEndsWith(
            '"data":{"title":"a","next":{"__shape":"https://acme.example/shape/UrgentTask","title":"b"}}}',
            Create::of($catalog->get(self::TASK))->set(['title' => 'a', 'next' => ['shape' => $catalog->get(self::URGENT), 'title' => 'b']])->toJson(),
        );
        $this->expectExceptionMessage('title');
        Create::of($catalog->get(self::TASK))->set(['title' => 'too long'])->toJson();
    }

    #[Test]
    public function answersAreReadByItsShapes(): void
    {
        $urgent = ShapeCatalog::from(self::shapes())->get(self::URGENT);
        $rows = Select::of($urgent)->select(FieldSet::for($urgent, ['deadline', 'next' => ['title']]))
            ->exec(new RecordingDataset('[{"id":"urn:1","deadline":{"__dt":"2030-01-02T00:00:00.000Z"},"next":{"id":"urn:2","title":"b"}}]'));

        self::assertEquals(new \DateTimeImmutable('2030-01-02', new \DateTimeZone('UTC')), $rows[0]->deadline);
        self::assertInstanceOf(Row::class, $rows[0]->next);
        self::assertSame('b', $rows[0]->next->title);
    }

    #[Test]
    public function shapesOfTwoCatalogsDoNotMeetInOneQuery(): void
    {
        $task = ShapeCatalog::from(self::shapes(), 'one')->get(self::TASK);
        $other = ShapeCatalog::from(self::shapes(), 'two')->get(self::URGENT);

        $this->expectException(QueryException::class);
        $this->expectExceptionMessage('Task and UrgentTask are not of the same catalog');
        Select::of($task)->minus($other);
    }

    #[Test]
    public function itHoldsTheBuiltInShapesAndTheGivenOnesInTheirOrder(): void
    {
        $catalog = ShapeCatalog::from(self::shapes());

        self::assertCount(\count(Shapes::BUILT_IN) + 2, $catalog);
        self::assertSame([self::URGENT, self::TASK], array_map(static fn(NodeShape $shape) => $shape->id, \array_slice($catalog->all(), -2)));
        self::assertTrue($catalog->has(Shape::class));
        self::assertFalse($catalog->has(Person::class));
        self::assertSame([$catalog->get(self::TASK)], $catalog->describing(new Node('https://acme.example/Task')));
        self::assertSame([$catalog->get(self::URGENT)], Shapes::extending($catalog->get(self::TASK)));
        self::assertNull(Shapes::tryByIri(self::TASK));
    }

    #[Test]
    public function whatAShapeGivesAsDataMakesACatalog(): void
    {
        $data = array_map(static fn(NodeShape $shape) => $shape->toArray(), array_filter(Shapes::with(Fixtures::DSL, Shapes::all(...)), static fn(NodeShape $shape) => !\in_array($shape->id, array_map(Shapes::iriOf(...), Shapes::BUILT_IN), true)));
        $json = json_encode($data, \JSON_THROW_ON_ERROR);
        $decoded = json_decode($json, true, flags: \JSON_THROW_ON_ERROR);
        self::assertIsArray($decoded);
        $catalog = ShapeCatalog::from($decoded);

        foreach ($data as $shape) {
            $id = $shape['id'];
            self::assertIsString($id);
            self::assertJsonStringEqualsJsonString(json_encode($shape, \JSON_THROW_ON_ERROR), json_encode($catalog->get($id)->toArray(), \JSON_THROW_ON_ERROR));
        }
    }

    /** @return iterable<string, array{mixed, string}> */
    public static function wrong(): iterable
    {
        $property = static fn(array $property) => ['id' => self::TASK, 'propertyShapes' => [['label' => 'a', ...$property]]];
        $nested = 'ex:a';
        for ($i = 0; $i < 100_000; ++$i) {
            $nested = ['inv' => $nested];
        }

        yield 'no object' => ['Task', 'A shape as data is an object with an `id` and `propertyShapes`, not string.'];
        yield 'no IRI' => [['label' => 'Task'], 'A shape: `id` must be an absolute IRI.'];
        yield 'an IRI that is none' => [['id' => 'https://x/a> <b'], '`id` must be an absolute IRI'];
        yield 'properties by name' => [['id' => self::TASK, 'propertyShapes' => ['a' => []]], '`propertyShapes` must be a list'];
        yield 'a property without a label' => [['id' => self::TASK, 'propertyShapes' => [[]]], '`label` must be a text'];
        yield 'a count as text' => [$property(['maxCount' => '1']), 'The property "a" of the shape <https://acme.example/shape/Task>: `maxCount` must be a whole number, 0 or more.'];
        yield 'a count that is infinite' => [$property(['maxCount' => \INF]), '`maxCount` must be a whole number'];
        yield 'an unknown kind' => [$property(['nodeKind' => ['id' => 'urn:x']]), '`nodeKind` must be one of the six of SHACL'];
        yield 'a reference as text' => [$property(['valueShape' => 'urn:x']), '`valueShape` must be {id} with an absolute IRI'];
        yield 'a value that is a list' => [$property(['in' => [[1]]]), '`in` must be a list of literals and {id}'];
        yield 'a path that is more than one step' => [$property(['path' => 'rdf:type?o.?s?p?o']), '`path`: Invalid step'];
        yield 'an IRI that would end the path' => [$property(['path' => ['id' => 'urn:x> ?p']]), '`path`: Invalid step'];
        yield 'an unknown operator' => [$property(['path' => ['any' => []]]), '`path`: a path is a name, {id}, or one of'];
        yield 'an operator without steps' => [$property(['path' => ['seq' => []]]), '`path`: a path is a name, {id}, or one of'];
        yield 'a path without an end' => [$property(['path' => $nested]), 'nested too deep'];
        yield 'itself above it' => [['id' => self::TASK, 'extends' => ['id' => self::TASK]], 'The shape <https://acme.example/shape/Task> extends itself'];
    }

    #[Test]
    #[DataProvider('wrong')]
    public function whatIsWrongIsNamed(mixed $shape, string $message): void
    {
        $this->expectException(ShapeException::class);
        $this->expectExceptionMessage($message);

        ShapeCatalog::from([$shape]);
    }

    #[Test]
    public function aPropertyWithANameOfTheWireIsRefusedWhenItIsUsed(): void
    {
        $shape = ShapeCatalog::from([['id' => self::TASK, 'propertyShapes' => [['label' => 'and', 'path' => 'ex:and', 'maxCount' => 1, 'nodeKind' => self::LITERAL]]]])->get(self::TASK);

        $this->expectException(QueryException::class);
        $this->expectExceptionMessage('The property "and" of Task cannot be used in a query');
        FieldSet::for($shape, ['and']);
    }

    #[Test]
    public function itsShapesHaveNoHash(): void
    {
        $this->expectException(ShapeException::class);
        $this->expectExceptionMessage('Task is of a catalog, which keeps what queries need and not all that was given.');
        ShapeHash::of(ShapeCatalog::from(self::shapes())->get(self::TASK));
    }
}
