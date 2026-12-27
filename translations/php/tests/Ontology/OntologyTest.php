<?php

declare(strict_types=1);

namespace Linked\Tests\Ontology;

use Linked\Exception\LinkedException;
use Linked\Exception\UnknownPrefixException;
use Linked\Node;
use Linked\Ontology\Graphs;
use Linked\Ontology\LinkedCore;
use Linked\Ontology\Owl;
use Linked\Ontology\Prov;
use Linked\Ontology\Rdf;
use Linked\Ontology\Rdfs;
use Linked\Ontology\Sd;
use Linked\Ontology\Shacl;
use Linked\Ontology\Term;
use Linked\Ontology\Xsd;
use Linked\Package;
use Linked\Prefix;
use Linked\Shape;
use Linked\Tests\Fixtures\Ontology\BadName;
use Linked\Tests\Fixtures\Ontology\BadPrefix;
use Linked\Tests\Fixtures\Ontology\Music;
use Linked\Tests\Fixtures\Ontology\MusicAgain;
use Linked\Tests\Fixtures\Ontology\NoData;
use Linked\Tests\Fixtures\Ontology\NoNamespace;
use Linked\Tests\Fixtures\People\Person;
use Linked\Tests\Fixtures\People\Types;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\RunInSeparateProcess;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

final class OntologyTest extends TestCase
{
    #[Test]
    public function a_term_is_a_node_everywhere(): void
    {
        self::assertSame(
            Person::select(static fn($p) => $p->name)->where(static fn($p) => $p->type()->equals(new Node('https://example.org/types/Dog')))->toJson(),
            Person::select(static fn($p) => $p->name)->where(static fn($p) => $p->type()->equals(Types::Dog))->toJson(),
        );
        self::assertSame(
            Person::create(['bestFriend' => new Node(Types::Dog->value)])->withId(Types::Pet->value)->toJson(),
            Person::create(['bestFriend' => Types::Dog])->withId(Types::Pet)->toJson(),
        );
        self::assertSame(Shape::delete(Types::Dog->value)->toJson(), Shape::delete(Types::Dog)->toJson());
        self::assertSame(
            Person::select(static fn($p) => $p->name)->forAll([Types::Dog->value])->from(Graphs::union->value)->toJson(),
            Person::select(static fn($p) => $p->name)->forAll([Types::Dog])->from(Graphs::union)->toJson(),
        );
    }

    #[Test]
    public function names_that_have_no_case_are_made_in_the_namespace(): void
    {
        self::assertEquals(new Node('https://example.org/types/Cat'), Types::ns('Cat'));
        self::assertEquals(new Node('https://x.org/a'), Node::createNameSpace('https://x.org/')('a'));
    }

    /**
     * @param class-string<Term> $ontology
     * @param non-empty-string   $namespace
     */
    #[Test]
    #[DataProvider('own')]
    public function every_term_is_named_as_it_is(string $ontology, string $namespace): void
    {
        foreach ($ontology::cases() as $term) {
            self::assertStringStartsWith($namespace, $term->iri());
            $name = substr($term->iri(), \strlen($namespace));
            self::assertSame(match (true) {
                strtolower($name) === 'class' => $name . '_',
                $ontology === Graphs::class => lcfirst(str_replace('-', '', ucwords($name, '-'))),
                default => $name,
            }, $term->name);
        }
    }

    /** @return iterable<string, array{class-string<Term>, non-empty-string}> */
    public static function own(): iterable
    {
        yield 'rdf' => [Rdf::class, 'http://www.w3.org/1999/02/22-rdf-syntax-ns#'];
        yield 'rdfs' => [Rdfs::class, 'http://www.w3.org/2000/01/rdf-schema#'];
        yield 'xsd' => [Xsd::class, 'http://www.w3.org/2001/XMLSchema#'];
        yield 'owl' => [Owl::class, 'http://www.w3.org/2002/07/owl#'];
        yield 'shacl' => [Shacl::class, 'http://www.w3.org/ns/shacl#'];
        yield 'prov' => [Prov::class, 'http://www.w3.org/ns/prov#'];
        yield 'sd' => [Sd::class, 'http://www.w3.org/ns/sparql-service-description#'];
        yield 'core' => [LinkedCore::class, 'https://linked.cm/ont/core/'];
        yield 'graphs' => [Graphs::class, 'https://linked.cm/pkg/core/graph/'];
    }

    #[Test]
    #[RunInSeparateProcess]
    public function a_package_registers_its_ontologies(): void
    {
        $package = Package::register('acme/music', 'Acme\Music')->registerOntologies([Music::class]);
        $package->registerOntologies([MusicAgain::class]);

        [$core, $music] = Package::getRegisteredOntologies();
        self::assertSame(['@_linked/core', 'core', LinkedCore::class], [$core->packageName, $core->name, $core->ontology]);
        self::assertSame(['acme/music', 'music', 'https://example.org/music#', MusicAgain::class], [$music->packageName, $music->name, $music->namespace, $music->ontology]);
        self::assertCount(2, Package::getRegisteredOntologies(), 'One of the same name takes the place of the first.');

        $package->registerOntologies([Music::class]);
        self::assertSame(['data/music.ttl' => "# Nothing yet.\n"], Package::getRegisteredOntologies()[1]->load());
        self::assertSame(Music::cases(), Package::getRegisteredOntologies()[1]->terms());
        self::assertSame([
            ['packageName' => '@_linked/core', 'name' => 'core', 'namespace' => LinkedCore::NS, 'prefix' => 'core'],
            ['packageName' => 'acme/music', 'name' => 'music', 'namespace' => Music::NS, 'prefix' => 'mo'],
        ], Package::suggestedPrefixes());

        $this->expectException(UnknownPrefixException::class);
        Node::of('mo:Album');
    }

    /** @param list<class-string<Term>> $ontologies */
    #[Test]
    #[DataProvider('wrong')]
    public function a_wrong_registration_is_refused_and_registers_nothing(array $ontologies, string $message): void
    {
        $before = \count(Package::getRegisteredOntologies());
        try {
            Package::named('acme/music')->registerOntologies($ontologies);
            self::fail('Nothing was thrown.');
        } catch (LinkedException $error) {
            self::assertStringContainsString($message, $error->getMessage());
        }
        self::assertCount($before, Package::getRegisteredOntologies());
    }

    /** @return iterable<string, array{list<class-string>, string}> */
    public static function wrong(): iterable
    {
        yield 'two of one name' => [[Music::class, MusicAgain::class], 'the ontology name "music" is given twice'];
        yield 'a name with a space' => [[Music::class, BadName::class], '"Bad name" is no name'];
        yield 'no namespace' => [[NoNamespace::class], 'has no namespace'];
        yield 'a prefix with a space' => [[BadPrefix::class], 'suggested prefix "a b"'];
        yield 'data without files' => [[NoData::class], 'names no files'];
        yield 'no ontology' => [[Person::class], 'is no ontology'];
    }

    #[Test]
    #[RunInSeparateProcess]
    public function a_suggested_prefix_is_not_a_loaded_one(): void
    {
        $suggested = array_column(Package::suggestedPrefixes(), 'namespace', 'prefix');
        self::assertArrayHasKey('core', $suggested);
        Prefix::clear();
        try {
            Prefix::toFull('core:Dataset');
            self::fail('It was loaded.');
        } catch (UnknownPrefixException $error) {
            self::assertStringContainsString("Prefix::add('core', '{$suggested['core']}')", $error->getMessage());
        }
        Prefix::load($suggested);
        self::assertSame($suggested['core'] . 'Dataset', Prefix::toFull('core:Dataset'));
    }

    #[Test]
    #[RunInSeparateProcess]
    public function prefixes_are_those_that_were_loaded(): void
    {
        Prefix::load(['a' => 'https://a.org/', 'also' => 'https://a.org/', '' => 'https://empty.org/']);

        self::assertSame(['a' => 'https://a.org/', 'also' => 'https://a.org/', '' => 'https://empty.org/'], Prefix::toMap());
        self::assertSame('https://a.org/x:y', Prefix::toFull('a:x:y'));
        self::assertSame('https://empty.org/x', Prefix::toFull(':x'));
        self::assertSame('also:x', Prefix::toPrefixed('https://a.org/x'));
        self::assertNull(Prefix::toPrefixed('https://a.org/x#y'));
        self::assertNull(Prefix::toPrefixed('https://b.org/x'));
        self::assertSame('https://b.org/x', Prefix::toPrefixedIfPossible('https://b.org/x'));

        Prefix::delete('a');
        try {
            Prefix::toFull('a:x');
            self::fail('Nothing was thrown.');
        } catch (UnknownPrefixException $error) {
            self::assertSame(['a', 'a:x'], [$error->prefix, $error->value]);
        }
        Prefix::load(['b' => 'https://b.org/']);
        self::assertSame(['b' => 'https://b.org/'], Prefix::toMap());

        foreach ([['a b' => 'https://a.org/'], ['a' => '']] as $wrong) {
            try {
                Prefix::load($wrong);
                self::fail('Nothing was thrown.');
            } catch (LinkedException) {
                self::assertSame(['b' => 'https://b.org/'], Prefix::toMap());
            }
        }
    }
}
