<?php

declare(strict_types=1);

namespace Linked\Tests;

use Linked\Exception\GraphQueryException;
use Linked\Exception\RemoteDatasetException;
use Linked\Exception\ShapeException;
use Linked\Graph\ClassAxioms;
use Linked\GraphTargets;
use Linked\LinkedStorage;
use Linked\Ontology\OntologyGraphs;
use Linked\Package;
use Linked\RemoteDataset;
use Linked\Shapes;
use Linked\Tests\Http\Server;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/** What this library refuses or explains of the sync of ontologies, beside what the contract says. */
final class OntologyGraphsTest extends TestCase
{
    private const NOTHING = ['status' => 200, 'body' => '[]'];
    private const DONE = ['status' => 200, 'body' => '{"graph":"urn:g","changed":true}'];
    private const NULL = ['status' => 200, 'body' => 'null'];
    private const TRUE = ['status' => 200, 'body' => 'true'];
    private const BROKEN = ['status' => 500, 'body' => '{"error":"out of order"}'];
    private const BIRDS = ['@example/birds', 'birds', 'https://example.org/ont/birds/', ['../data/birds.ttl' => '<urn:a> <urn:b> <urn:c> .']];

    /** @var list<string> */
    private array $warnings = [];

    protected function setUp(): void
    {
        set_error_handler(function (int $level, string $message): bool {
            $this->warnings[] = $message;

            return true;
        }, \E_USER_WARNING);
    }

    protected function tearDown(): void
    {
        restore_error_handler();
        GraphTargets::set(null);
        LinkedStorage::reset();
    }

    #[Test]
    public function theOntologyOfLinkedItselfIsThatOfTheContract(): void
    {
        $core = Package::getRegisteredOntologies()[0];

        self::assertSame(['../../data/core.ttl' => file_get_contents(Contract::directory() . '/data/core.ttl')], $core->load());
    }

    #[Test]
    public function aStoreThatIsNotTriedYetIsTriedOnceAndAgainAfterAFailure(): void
    {
        $server = new Server();
        $dataset = new RemoteDataset($server->url());
        LinkedStorage::setDefaultDataset($dataset);
        $sync = static fn(?RemoteDataset $to) => Ontologies::with([self::BIRDS], static fn() => OntologyGraphs::sync($to, force: true));

        // The two reads, that of what is left behind, then the first graph of the trial fails and both are removed.
        $server->answer(self::NOTHING, self::NOTHING, self::NOTHING, self::BROKEN, self::DONE, self::DONE, self::DONE);
        self::assertSame(['@example/birds'], $sync(null)->written);
        self::assertCount(7, $server->requests());
        self::assertStringContainsString('out of order. The ontologies are written all the same.', implode("\n", $this->warnings));

        $server->answer(self::NOTHING, self::NOTHING, self::NOTHING, self::DONE, self::DONE, self::TRUE, self::DONE, self::DONE, self::DONE);
        $sync($dataset);
        self::assertCount(9, $server->requests());

        $server->answer(self::NOTHING, self::NOTHING, self::DONE);
        $sync(null);
        self::assertCount(3, $server->requests());
        self::assertCount(1, $this->warnings);
    }

    #[Test]
    public function aFailureToTidyUpAfterTheTrialStopsNothing(): void
    {
        $server = new Server();
        $false = ['status' => 200, 'body' => 'false'];
        // The class in the default graph cannot be removed, so the graphs stay, by which it is found later.
        $server->answer(self::NOTHING, self::NOTHING, self::NOTHING, self::DONE, self::DONE, $false, self::NULL, self::TRUE, self::BROKEN, self::DONE);
        $result = Ontologies::with([self::BIRDS], static fn() => OntologyGraphs::sync(new RemoteDataset($server->url())));

        self::assertSame(['@example/birds'], $result->written);
        self::assertCount(10, $server->requests());
        self::assertStringContainsString('but from the default graph', $this->warnings[0]);
    }

    #[Test]
    public function theGraphsOfTheTrialGoWhenItsUpdateIsRefused(): void
    {
        $false = ['status' => 200, 'body' => 'false'];
        // Refused, nothing is in the default graph. After a gateway that gave up something may be, and it is removed first.
        foreach ([[self::BROKEN, []], [['status' => 504, 'body' => ''], [self::NULL]]] as [$failure, $takenBack]) {
            $server = new Server();
            $server->answer(self::NOTHING, self::NOTHING, self::NOTHING, self::DONE, self::DONE, $false, $failure, ...[...$takenBack, self::DONE, self::DONE, self::DONE]);
            $result = Ontologies::with([self::BIRDS], static fn() => OntologyGraphs::sync(new RemoteDataset($server->url())));

            self::assertSame(['@example/birds'], $result->written);
            $after = \array_slice($server->requests(), 7);
            self::assertCount(\count($takenBack) + 3, $after);
            foreach ($takenBack as $number => $_) {
                self::assertStringContainsString('"@remove"', $after[$number]['body']);
            }
            self::assertMatchesRegularExpression('~graph_drop.*/linked-inference-probe-[a-z0-9]+"~', $after[\count($takenBack)]['body']);
            self::assertMatchesRegularExpression('~graph_drop.*/linked-inference-probe-[a-z0-9]+-data"~', $after[\count($takenBack) + 1]['body']);
        }
    }

    #[Test]
    public function aFileThatIsNoTurtleIsNamed(): void
    {
        $server = new Server();
        $server->answer(self::NOTHING, self::NOTHING);
        $result = Ontologies::with(
            [['acme/wrong', 'wrong', 'https://acme.example/', ['../data/wrong.ttl' => "\n<urn:a> birds ."]]],
            static fn() => OntologyGraphs::sync(new RemoteDataset($server->url())),
        );

        self::assertSame(['acme/wrong'], $result->skipped);
        self::assertMatchesRegularExpression('~^The ontologies of acme/wrong are not synced, for they cannot be read: \.\./data/wrong\.ttl of "wrong" is no Turtle: .* line 2~', $this->warnings[0]);
    }

    #[Test]
    public function theDefaultGraphIsRefusedAlsoAlongTheRouting(): void
    {
        GraphTargets::set(new GraphTargets(ontologyGraph: 'default'));

        $this->expectException(ShapeException::class);
        $this->expectExceptionMessage('Give each package a graph');
        OntologyGraphs::syncRouted();
    }

    #[Test]
    public function aProgramWithoutOntologiesOfItsOwnDropsNothing(): void
    {
        $this->expectExceptionMessage('would drop those of every other package');

        Ontologies::with([], static fn() => OntologyGraphs::sync(new RemoteDataset('http://127.0.0.1:1'), dropOrphans: true));
    }

    #[Test]
    public function aServerWithoutQueriesOnGraphsIsNamed(): void
    {
        $server = new Server();
        $server->answer(self::NOTHING, self::NOTHING, self::NOTHING, ['status' => 404, 'body' => '{"error":"no such method"}'], ['status' => 404, 'body' => ''], ['status' => 404, 'body' => '']);
        try {
            Ontologies::with([self::BIRDS], static fn() => OntologyGraphs::sync(new RemoteDataset($server->url())));
            self::fail('It was not refused.');
        } catch (GraphQueryException $error) {
            self::assertStringContainsString($server->url() . ' takes no queries on those', $error->getMessage());
        }
    }

    #[Test]
    public function aFailureOfTheSyncItselfIsThrown(): void
    {
        $server = new Server();
        $server->answer(self::BROKEN);

        $this->expectException(RemoteDatasetException::class);
        Ontologies::with([self::BIRDS], static fn() => OntologyGraphs::sync(new RemoteDataset($server->url())));
    }

    #[Test]
    public function theShapeOfTheTrialIsNotListed(): void
    {
        Shapes::of(ClassAxioms::class);

        self::assertArrayNotHasKey('https://linked.cm/shape/core/ClassAxioms', Shapes::all());
    }
}
