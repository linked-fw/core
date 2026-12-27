<?php

declare(strict_types=1);

namespace Linked\Tests\Query;

use Linked\Exception\QueryException;
use Linked\Meta\NodeShape;
use Linked\Query\Expr;
use Linked\Query\FieldSet;
use Linked\Query\Many;
use Linked\Query\Query;
use Linked\Query\Select;
use Linked\ShapeCatalog;
use Linked\Shapes;
use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\People\Employee;
use Linked\Tests\Fixtures\People\Person;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/** Nodes of a shape that no relation leads to. The common cases are in the corpus. */
final class MatchTest extends TestCase
{
    /** @return iterable<string, array{Query|FieldSet<Person>, string}> */
    public static function queries(): iterable
    {
        $names = Person::select(static fn($p) => $p->name);

        yield 'made in the closure around the one it is used in' => [$names->where(static function ($p) {
            $byThem = Article::match(static fn($a) => $a->author->equals($p));

            return $p->friends->some(static fn($f) => $byThem->some(static fn($a) => $a->title->equals($f->name)));
        }), '"where":{"friends.some":{"^.match(Article).some":{"author":{"@path":"^.^"},"title":{"@path":"^.name"}}}}'];
        yield 'as an argument' => [
            $names->where(static fn($p) => $p->friends->equals(Article::match()->author)),
            '"where":{"friends.some":{"":{"@path":"^.match(Article).author"}}}',
        ];
        yield 'read as another shape' => [
            $names->where(static fn($p) => Person::match(static fn($q) => $q->name->equals($p->name))->as(Employee::class)->some(static fn($e) => $e->department->equals('Birds'))),
            '"where":{"match(Person).as(Employee).some":{"as(Person).name":{"@path":"^.name"},"department":"Birds"}}',
        ];
        yield 'one in another' => [
            $names->where(static fn($p) => Article::match(static fn($a) => Article::match(static fn($b) => $b->title->equals($a->title)->and($b->author->equals($p)))->some())->some()),
            '"match(Article).some":{"and":[{"match(Article).some":{"and":[{"title":{"@path":"^.title"},"author":{"@path":"^.^"}},["BOUND",{"@path":""}]]}},["BOUND",{"@path":""}]]}',
        ];
        yield 'in a field set' => [
            FieldSet::for(Person::class, static fn($p) => ['n' => Article::match(static fn($a) => $a->author->equals($p))->size()]),
            '"fields":[{"match(Article)":{"aggregation":"count","customKey":"n","where":{"author":{"@path":"^"}},"whereIndex":0}}]',
        ];
        yield 'in the data of an update' => [
            Person::update(static fn($p) => ['hobby' => Article::match()->title->min()])->forAll(),
            '"data":{"hobby":["min",{"@path":"match(Article).title"}]}',
        ];
    }

    /** @param Query|FieldSet<Person> $query */
    #[Test]
    #[DataProvider('queries')]
    public function it_starts_at_the_shape(Query|FieldSet $query, string $json): void
    {
        self::assertStringContainsString($json, $query->toJson());
    }

    #[Test]
    public function a_shape_that_is_data_is_given_to_many(): void
    {
        $catalog = ShapeCatalog::from([Shapes::of(Person::class)->toArray(), ['id' => 'https://example.org/Note', 'label' => 'Note', 'propertyShapes' => [['label' => 'title', 'path' => ['id' => 'https://example.org/title'], 'maxCount' => 1, 'nodeKind' => ['id' => 'http://www.w3.org/ns/shacl#Literal']]]]]);
        $query = static fn(NodeShape $shape) => Select::of($catalog->get(Shapes::of(Person::class)->id))
            ->select(static fn($p) => ['titles' => Many::match($shape, static fn($a) => Expr::concat($a, 'x')->equals($p))->__get('title')]);

        self::assertStringContainsString(
            '"fields":[{"match(Note).title":{"customKey":"titles","where":["=",["CONCAT",{"@path":""},"x"],{"@path":"^"}],"whereIndex":0}}]',
            $query($catalog->get('https://example.org/Note'))->toJson(),
        );

        $this->expectException(QueryException::class);
        $this->expectExceptionMessage('not of the same catalog');
        $query(Shapes::of(Article::class));
    }

    #[Test]
    public function it_is_refused_where_no_node_is_around_it(): void
    {
        $refused = static function (\Closure $match): string {
            try {
                $match();
            } catch (QueryException $e) {
                return $e->getMessage();
            }
            self::fail('It is not refused.');
        };
        self::assertStringContainsString('Article::match() is a set inside the closure of another query', $refused(Article::match(...)));
        self::assertStringContainsString('cannot choose groups', $refused(static fn() => Person::select(static fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()])
            ->groupBy('hobby')->having('n', static fn($n) => $n->gt(Article::match()->size()))));

        // A closure that fails is over too.
        self::assertStringContainsString('no property "nome"', $refused(static fn() => Person::select(static fn($p) => $p->__get('nome'))));
        self::assertStringContainsString('inside the closure of another query', $refused(Article::match(...)));
    }
}
