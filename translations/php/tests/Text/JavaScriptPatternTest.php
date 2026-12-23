<?php

declare(strict_types=1);

namespace Linked\Tests\Text;

use Linked\Exception\ShapeException;
use Linked\Text\JavaScriptPattern;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/** Patterns mean what they mean in JavaScript; the expected values are those of Node. */
final class JavaScriptPatternTest extends TestCase
{
    #[Test]
    #[DataProvider('patterns')]
    public function it_matches_as_in_javascript(string $pattern, string $text, bool $matches, string $flags = ''): void
    {
        self::assertSame($matches, JavaScriptPattern::of($pattern, $flags)->matches($text));
    }

    /** @return iterable<string, array{0: string, 1: string, 2: bool, 3?: string}> */
    public static function patterns(): iterable
    {
        yield '\s has the no-break space' => ['^\s$', "\u{A0}", true];
        yield '\s has the byte order mark' => ['^\s$', "\u{FEFF}", true];
        yield '\s has not U+0085' => ['^\s$', "\u{85}", false];
        yield '\S is the rest' => ['^\S$', "\u{A0}", false];
        yield '\d is 0 to 9' => ['^\d$', "\u{663}", false];
        yield '\w is ASCII' => ['^\w$', 'é', false];
        yield '\b goes by ASCII' => ['\bb', 'éb', true];
        yield 'a dot is no line separator' => ['^.$', "\u{2028}", false];
        yield 'a dot is no carriage return' => ['^.$', "\r", false];
        yield 'a dot is with s' => ['^.$', "\n", true, 's'];
        yield 'a dot is one unit' => ['^.$', '😀', false];
        yield 'an emoji is two' => ['^.{2}$', '😀', true];
        yield 'half an emoji' => ['^\uD83D', '😀', true];
        yield '$ is only the end' => ['^a$', "a\n", false];
        yield '$ is each line with m' => ['^b$', "a\u{2028}b\nc", true, 'm'];
        yield 'a class escape before a dash' => ['^[\d-x]+$', '1-x', true];
        yield 'that is no range' => ['^[\d-x]+$', 'a', false];
        yield 'an empty class' => ['[]', 'a', false];
        yield 'a class of everything' => ['^[^]$', "\n", true];
        yield 'an open bracket in a class' => ['^[[]$', '[', true];
        yield 'no names of classes' => ['^[[:alpha:]]$', 'a]', true];
        yield 'a brace alone' => ['^a{$', 'a{', true];
        yield 'a letter that means nothing' => ['^\a\e\Q$', 'aeQ', true];
        yield '\h is an h' => ['^\h$', 'h', true];
        yield '\A is an A' => ['\Ab', 'Ab', true];
        yield 'a group that did not match' => ['^(a)?\1b$', 'b', true];
        yield 'a group further on' => ['^\1(a)$', 'a', true];
        yield 'an octal' => ['^\101$', 'A', true];
        yield 'case' => ['^é$', 'É', true, 'i'];
        yield 'a slash' => ['^a/b$', 'a/b', true];
        yield 'a hash' => ['^#(?!x)$', '#', true];
        yield 'looking back' => ['(?<=a)b', 'ab', true];
        yield 'a named group' => ['^(?<x>a)\k<x>$', 'aa', true];
    }

    #[Test]
    #[DataProvider('mistakes')]
    public function what_javascript_cannot_read_is_an_error(string $pattern, string $flags = ''): void
    {
        $this->expectException(ShapeException::class);
        JavaScriptPattern::of($pattern, $flags);
    }

    /** @return iterable<array{0: string, 1?: string}> */
    public static function mistakes(): iterable
    {
        yield ['a('];
        yield ['a)'];
        yield ['[b-a]'];
        yield ['*a'];
        yield ['a**'];
        yield ['a++'];
        yield ['(?>a)'];
        yield ['[a'];
        yield ['a\\'];
        yield ['a{2,1}'];
        yield ["\xff"];
        yield ['a', 'x'];
    }

    #[Test]
    #[DataProvider('sources')]
    public function it_is_stored_as_the_source_of_a_regexp(string $pattern, string $source): void
    {
        self::assertSame($source, JavaScriptPattern::source($pattern));
        self::assertSame($source, JavaScriptPattern::source($source));
    }

    /** @return iterable<array{string, string}> */
    public static function sources(): iterable
    {
        yield ['a/b', 'a\/b'];
        yield ['a\/b', 'a\/b'];
        yield ['[/]/', '[/]\/'];
        yield ["a\nb", 'a\nb'];
        yield ["\u{2028}", '\u2028'];
        yield ['', '(?:)'];
    }
}
