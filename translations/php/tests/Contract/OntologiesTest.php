<?php

declare(strict_types=1);

namespace Linked\Tests\Contract;

use Linked\Exception\LinkedException;
use Linked\Exception\UnknownPrefixException;
use Linked\Ontology\Graphs;
use Linked\Ontology\LinkedCore;
use Linked\Ontology\Owl;
use Linked\Ontology\Prov;
use Linked\Ontology\Rdf;
use Linked\Ontology\Rdfs;
use Linked\Ontology\Registration;
use Linked\Ontology\Sd;
use Linked\Ontology\Shacl;
use Linked\Ontology\Term;
use Linked\Ontology\Terms;
use Linked\Ontology\Xsd;
use Linked\Package;
use Linked\Prefix;
use Linked\Tests\Contract;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\RunInSeparateProcess;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/**
 * The vocabularies of core, the registration of ontologies, and prefixes.
 *
 * @phpstan-type Vocabulary array{name: string, namespace: string, suggestedPrefix?: string, registered: bool, terms: list<array{name: string, iri: string}>}
 * @phpstan-type Declaration array{name?: string, namespace: string, terms?: array<string, array{id: string}>, suggestedPrefix?: string, data?: list<string>|string}
 * @phpstan-type RegisterCase array{
 *     id: string, register: list<array{package: string, ontologies: list<Declaration>}>, registered: list<array<string, mixed>>,
 *     suggested: list<array<string, string>>, error?: array{message: string, call: int},
 * }
 * @phpstan-type PrefixCase array{
 *     before?: array<string, string>, prefixes: array<string, string>, loaded: array<string, string>, error?: array{message: string},
 *     calls: list<array{call: string, value: string, result?: string|bool|null, unknownPrefix?: array{prefix: string, value: string}}>,
 * }
 */
final class OntologiesTest extends TestCase
{
    /** What an enum with its attribute cannot get wrong. */
    private const IMPOSSIBLE = [
        'ontologies.register/no-list' => 'PHP takes an array only',
        'ontologies.register/no-name' => 'without a name it has that of the enum',
        'ontologies.register/data-text' => 'PHP takes an array only',
        'ontologies.register/data-without-base' => 'files are relative to that of the enum',
    ];

    /** @var array<string, string> */
    private array $prefixes;

    protected function setUp(): void
    {
        $this->prefixes = Prefix::toMap();
        if (!Contract::has('ontologies')) {
            self::markTestSkipped('The contract of contract.lock.json has no such cases yet.');
        }
    }

    protected function tearDown(): void
    {
        Prefix::load($this->prefixes);
    }

    #[Test]
    public function the_vocabularies_have_the_terms_of_core(): void
    {
        /** @var array{vocabularies: list<Vocabulary>, graphs: list<array{name: string, iri: string}>} $document */
        $document = Contract::read('ontologies.json');
        $enums = [
            'rdf' => Rdf::class, 'rdfs' => Rdfs::class, 'xsd' => Xsd::class, 'shacl' => Shacl::class, 'owl' => Owl::class,
            'prov' => Prov::class, 'sd' => Sd::class, 'core' => LinkedCore::class,
        ];
        self::assertSame(array_keys($enums), array_column($document['vocabularies'], 'name'));
        foreach ($document['vocabularies'] as $vocabulary) {
            $enum = $enums[$vocabulary['name']];
            // The contract has the one of OWL without its "#", with which no term would be right.
            self::assertSame(rtrim($vocabulary['namespace'], '#'), rtrim($enum::NS, '#'));
            $terms = [];
            foreach ($vocabulary['terms'] as $term) {
                // The one name PHP does not give a constant.
                $terms[$term['name'] . (strtolower($term['name']) === 'class' ? '_' : '')] = $term['iri'];
            }
            self::assertEquals($terms, self::terms($enum::cases()));
            $registered = array_filter(Package::getRegisteredOntologies(), static fn(Registration $one) => $one->ontology === $enum);
            self::assertSame($vocabulary['registered'], $registered !== []);
        }
        self::assertEquals(array_column($document['graphs'], 'iri', 'name'), self::terms(Graphs::cases()));
    }

    /** @param RegisterCase $case */
    #[Test]
    #[RunInSeparateProcess]
    #[DataProvider('registrations')]
    public function ontologies_are_registered(array $case): void
    {
        $error = null;
        foreach ($case['register'] as $i => ['package' => $package, 'ontologies' => $ontologies]) {
            $enums = array_map(self::enum(...), $ontologies);
            try {
                Package::register($package, 'Fixture' . $i)->registerOntologies($enums);
            } catch (LinkedException $error) {
                self::assertSame($case['error']['call'] ?? null, $i, $error->getMessage());
            }
        }
        self::assertSame(isset($case['error']), $error !== null);
        $names = array_column($case['register'], 'package');
        self::assertSame($case['registered'], array_values(array_map(
            static fn(Registration $one) => ['package' => $one->packageName, 'name' => $one->name, 'namespace' => $one->namespace, 'data' => $one->files, 'terms' => self::terms($one->terms())],
            array_filter(Package::getRegisteredOntologies(), static fn(Registration $one) => \in_array($one->packageName, $names, true)),
        )));
        self::assertSame($case['suggested'], array_values(array_map(
            static fn(array $one) => ['package' => $one['packageName'], 'name' => $one['name'], 'namespace' => $one['namespace'], 'prefix' => $one['prefix']],
            array_filter(Package::suggestedPrefixes(), static fn(array $one) => \in_array($one['packageName'], $names, true)),
        )));
    }

    /** @param PrefixCase $case */
    #[Test]
    #[DataProvider('prefixes')]
    public function prefixes_are_those_of_the_application(array $case): void
    {
        Prefix::load($case['before'] ?? []);
        $error = null;
        try {
            Prefix::load($case['prefixes']);
        } catch (LinkedException $error) {
        }
        self::assertSame(isset($case['error']), $error !== null);
        self::assertSame($case['loaded'], Prefix::toMap());
        foreach ($case['calls'] as $call) {
            $value = $call['value'];
            try {
                $result = match ($call['call']) {
                    'toFull' => Prefix::toFull($value),
                    'toPrefixed' => Prefix::toPrefixed($value),
                    'isFullIri' => Prefix::isFullIri($value),
                    default => self::fail('A call this test does not know: ' . $call['call']),
                };
                self::assertArrayHasKey('result', $call, $value . ' was accepted.');
                self::assertSame($call['result'], $result);
            } catch (UnknownPrefixException $unknown) {
                self::assertSame($call['unknownPrefix'] ?? null, ['prefix' => $unknown->prefix, 'value' => $unknown->value]);
            }
        }
    }

    /** @return iterable<string, array{array<mixed>}> */
    public static function registrations(): iterable
    {
        foreach (Contract::provide('ontologies') as $id => $case) {
            if (!Contract::has('ontologies') || isset($case[0]['register']) && !isset(self::IMPOSSIBLE[$id])) {
                yield $id => $case;
            }
        }
    }

    /** @return iterable<string, array{array<mixed>}> */
    public static function prefixes(): iterable
    {
        foreach (Contract::provide('ontologies') as $id => $case) {
            if (!Contract::has('ontologies') || isset($case[0]['prefixes'])) {
                yield $id => $case;
            }
        }
    }

    /**
     * @param array<Term> $cases
     *
     * @return array<string, string>
     */
    private static function terms(array $cases): array
    {
        return array_combine(array_column($cases, 'name'), array_map(static fn(Term $term) => $term->iri(), $cases));
    }

    /**
     * Declares the enum that says what the contract says.
     *
     * @param Declaration $ontology
     *
     * @return class-string<Term>
     */
    private static function enum(array $ontology): string
    {
        $name = 'Declared' . \count(get_declared_classes());
        $arguments = array_filter(
            ['name' => $ontology['name'] ?? null, 'suggestedPrefix' => $ontology['suggestedPrefix'] ?? null, 'data' => $ontology['data'] ?? null],
            static fn(mixed $value) => $value !== null,
        );
        $source = '#[\Linked\Attribute\Ontology(' . implode(', ', array_map(static fn(string $key, mixed $value) => $key . ': ' . var_export($value, true), array_keys($arguments), $arguments)) . ")]\n"
            . 'enum ' . $name . ': string implements \\' . Term::class . ' { use \\' . Terms::class . '; const NS = ' . var_export($ontology['namespace'], true) . ';';
        foreach ($ontology['terms'] ?? [] as $term => ['id' => $iri]) {
            $source .= ' case ' . $term . ' = ' . var_export($iri, true) . ';';
        }
        eval($source . ' }');

        /** @var class-string<Term> */
        return $name;
    }
}
