<?php

declare(strict_types=1);

namespace Linked\Tests;

use Linked\Exception\GraphQueryException;
use Linked\Exception\ResultException;
use Linked\Exception\ShapeException;
use Linked\GraphTargets;
use Linked\RemoteDataset;
use Linked\Shacl\ShapeGraphs;
use Linked\Shacl\ShapeSync;
use Linked\Shapes;
use Linked\Tests\Fixtures\FieldNotes\Topic;
use Linked\Tests\Http\Server;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/** What this library refuses or explains of the syncs of shapes, beside what the contract says. */
final class ShapeGraphsTest extends TestCase
{
    private const KEEP_INCOMING = ['status' => 400, 'body' => '{"error":"keepIncoming is not accepted by the generic query endpoints"}'];

    protected function tearDown(): void
    {
        GraphTargets::set(null);
        putenv('LINKED_SHAPE_GRAPH');
    }

    #[Test]
    public function aPackageWithoutShapesIsRefusedBeforeAnythingIsSent(): void
    {
        $server = new Server();
        try {
            Shapes::with([Topic::class], static fn() => ShapeGraphs::sync(new RemoteDataset($server->url()), packages: ['@example/Feild_Notes']));
            self::fail('It was not refused.');
        } catch (ShapeException $error) {
            self::assertStringContainsString('of the package @example/Feild_Notes. Those that have shapes are: @_linked/core, @example/Field_Notes.', $error->getMessage());
        }
        self::assertSame([], $server->requests());
    }

    #[Test]
    public function aProgramWithoutShapesOfItsOwnDropsNothing(): void
    {
        $this->expectExceptionMessage('would drop those of every other package');

        Shapes::with([], static fn() => ShapeGraphs::sync(new RemoteDataset('http://127.0.0.1:1'), dropOrphans: true));
    }

    #[Test]
    public function aDataServerThatTakesNoSingleShapesIsNamed(): void
    {
        $server = new Server();
        $server->answer(['status' => 200, 'body' => '[]'], self::KEEP_INCOMING);
        try {
            Shapes::with([Topic::class], static fn() => ShapeSync::one(Topic::class, new RemoteDataset($server->url())));
            self::fail('It was not refused.');
        } catch (ShapeException $error) {
            self::assertStringContainsString('ShapeGraphs::sync() writes shapes through a data server', $error->getMessage());
            self::assertStringContainsString('keepIncoming is not accepted', $error->getMessage());
        }
        self::assertCount(2, $server->requests(), 'Nothing was made after the refusal.');
    }

    #[Test]
    public function anAnswerThatIsNoRecordIsRefusedAndNothingIsWritten(): void
    {
        $server = new Server();
        $server->answer(['status' => 200, 'body' => '{"rows":[]}']);
        try {
            Shapes::with([Topic::class], static fn() => ShapeGraphs::sync(new RemoteDataset($server->url())));
            self::fail('It was not refused.');
        } catch (ResultException) {
        }
        self::assertCount(1, $server->requests());
    }

    #[Test]
    public function aGraphThatIsNotRoutedIsARefusalOfTheGraph(): void
    {
        $server = new Server();
        $server->answer(['status' => 200, 'body' => '[]'], ['status' => 400, 'body' => '{"error":"not here","code":"graph-not-routed"}']);
        try {
            Shapes::with([Topic::class], static fn() => ShapeGraphs::sync(new RemoteDataset($server->url()), packages: ['@example/Field_Notes']));
            self::fail('It was not refused.');
        } catch (GraphQueryException $error) {
            self::assertSame(['graph-not-routed', 'https://linked.cm/pkg/field-notes/graph/shapes'], [$error->errorCode, $error->graph]);
        }
    }

    #[Test]
    public function theEnvironmentCountsUntilItIsSaidInCode(): void
    {
        putenv('LINKED_SHAPE_GRAPH=urn:graph:shapes');
        self::assertSame('urn:graph:shapes', GraphTargets::get()->shapeGraph);

        GraphTargets::set(new GraphTargets());
        self::assertSame(GraphTargets::PACKAGE, GraphTargets::get()->shapeGraph);
    }

    #[Test]
    public function aWrongSettingFailsTheWholeSync(): void
    {
        putenv('LINKED_SHAPE_GRAPH=shared');
        $this->expectExceptionMessage('Invalid shapeGraph "shared" (from env LINKED_SHAPE_GRAPH)');

        ShapeGraphs::syncRouted(prune: false);
    }
}
