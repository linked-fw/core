<?php

declare(strict_types=1);

namespace Linked\Tests\Text;

use Linked\Exception\TurtleException;
use Linked\Text\Turtle;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/** What is refused of a Turtle file beside what the contract says, and what its cases have nothing about. */
final class TurtleTest extends TestCase
{
    /** @return iterable<string, array{string, string}> */
    public static function wrong(): iterable
    {
        yield 'a name without a base' => ['<a> <urn:b> <urn:c> .', '<a> is no absolute IRI'];
        yield 'an empty name' => ['<urn:a> <urn:b> <> .', 'There is no object on line 1, or it is an IRI that needs a @base.'];
        yield 'an IRI that would end early' => ['<urn:a> <urn:b> <urn:c\u003E> .', 'Unexpected'];
        yield 'half a character' => ['<urn:a> <urn:b> "\uD800" .', 'The escape \uD800… stands for no character'];
        yield 'past the last character' => ['<urn:a> <urn:b> "\\\\\U00110000" .', 'The escape \U… stands for no character'];
        yield 'other bytes than UTF-8' => ["<urn:a> <urn:b> \"\xE9\" .", 'It is not UTF-8'];
        yield 'a text over two lines' => ["<urn:a> <urn:b> \"c\nd\" .", 'does not end, or not on its line'];
        yield 'a text without an end' => ["<urn:a> <urn:b> \"\"\"c\nd .", 'does not end'];
        yield 'an unknown escape' => ['<urn:a> <urn:b> "\q" .', 'an escape or a character that is not allowed'];
        yield 'a statement that is broken off' => ['<urn:a> <urn:b> [ <urn:c> <urn:d>', 'on line 1'];
        yield 'a triple about a triple' => ['<< <urn:a> <urn:b> <urn:c> >> <urn:d> <urn:e> .', 'not in Turtle 1.1'];
        yield 'a direction' => ['<urn:a> <urn:b> "c"@en--ltr .', 'a literal that is not in Turtle 1.1'];
        yield 'a text as subject' => ['"a" <urn:b> <urn:c> .', 'on line 1'];
    }

    #[Test]
    #[DataProvider('wrong')]
    public function whatIsNoTurtleIsRefused(string $text, string $message): void
    {
        $this->expectException(TurtleException::class);
        $this->expectExceptionMessage($message);

        Turtle::read($text);
    }

    #[Test]
    public function quotesStandWhereTheyMay(): void
    {
        $text = "# it's\n@prefix e: <http://e.example/it's/> .\ne:it\\'s e:p '\"', '''it's''', \"\"\"\"a\" \"\"\" . # \"";

        self::assertSame(
            ['"\""', '"it\'s"', '"\"a\" "'],
            array_column(Turtle::read($text), 2),
        );
        self::assertSame("<http://e.example/it's/it's>", Turtle::read($text)[0][0]);
    }

    #[Test]
    public function aMarkAtTheBeginningIsNoPartOfTheText(): void
    {
        self::assertCount(1, Turtle::read("\u{FEFF}<urn:a> <urn:b> <urn:c> ."));
    }

    #[Test]
    public function blankNodesOfTwoTextsAreNotTheSame(): void
    {
        $text = Turtle::read('_:b1 <urn:p> _:b0 .');

        self::assertSame("_:b0 <urn:p> _:b1 .\n_:b2 <urn:p> _:b3 .\n", Turtle::toNTriples([$text, $text]));
    }

    #[Test]
    public function aLongFileIsReadInPieces(): void
    {
        $lines = [];
        for ($i = 0; $i < 6000; ++$i) {
            $lines[] = "<urn:s:$i> <urn:p> \"\"\"$i\n\r\n\"é\" 😀\"\"\"@en ,\n $i.5 ; a <urn:T> .\n";
        }
        $start = microtime(true);
        $triples = Turtle::read(implode('', $lines));

        self::assertCount(18000, $triples);
        self::assertSame('"5999\n\r\n\"é\" 😀"@en', $triples[17997][2]);
        self::assertLessThan(20, microtime(true) - $start);
    }

    #[Test]
    public function deepNestingIsNoProblem(): void
    {
        self::assertCount(20001, Turtle::read('<urn:a> <urn:b> ' . str_repeat('[ <urn:b> ', 20000) . '1' . str_repeat(']', 20000) . ' .'));
    }

    #[Test]
    public function withoutTheParserItIsSaidWhatToInstall(): void
    {
        $program = <<<'PHP'
            spl_autoload_register(static function (string $class): void {
                if (str_starts_with($class, 'Linked\\')) {
                    require $_SERVER['argv'][1] . strtr(substr($class, 6), '\\', '/') . '.php';
                }
            });
            try {
                Linked\Ontology\OntologyGraphs::sync();
            } catch (LogicException $error) {
                echo $error->getMessage();
            }
            PHP;
        exec(implode(' ', array_map(escapeshellarg(...), [\PHP_BINARY, '-r', $program, '--', \dirname(__DIR__, 2) . '/src'])) . ' 2>&1', $output);

        self::assertSame(['To sync ontologies, their Turtle files have to be read, and the parser for that is not installed: composer require pietercolpaert/hardf'], $output);
    }
}
