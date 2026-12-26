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
        yield 'no long s for an s' => ['^s$', "\u{17F}", false, 'i'];
        yield 'no Kelvin sign for a k in a range' => ['^[a-z]$', "\u{212A}", false, 'i'];
        yield 'nor the other way' => ['^\u212a$', 'k', false, 'i'];
        yield 'not even when it is excluded' => ['^[^k]$', "\u{212A}", true, 'i'];
        yield 'an emoji is one with u' => ['^.$', '😀', true, 'u'];
        yield 'also in a class' => ['^[😀-😂]$', '😁', true, 'u'];
        yield 'as a number' => ['^\u{1F600}\uD83D\uDE00$', '😀😀', true, 'u'];
        yield 'the long s is an s with u' => ['^s$', "\u{17F}", true, 'iu'];
        yield 'and a word' => ['^\w$', "\u{17F}", true, 'iu'];
        yield 'a property' => ['^\p{Lu}[\p{L}-]+$', 'Émile', true, 'u'];
        yield 'not that property' => ['^\P{Letter}$', 'é', false, 'u'];
        yield 'ASCII, and what is the same without case' => ['^\p{ASCII}[\p{ASCII}]$', "\u{17F}\u{212A}", true, 'iu'];
        yield 'a script' => ['^\p{Script=Greek}$', 'π', true, 'u'];
        yield '\p is a p without u' => ['^\p{2}$', 'pp', true];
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
        yield ['a', 'ii'];
        yield ['(?<a>x)(?<a>y)'];
        yield ['\a', 'u'];
        yield ['a{', 'u'];
        yield [']', 'u'];
        yield ['[\d-x]', 'u'];
        yield ['(?=a)*', 'u'];
        yield ['(a)\2', 'u'];
        yield ['\p{Nothing}', 'u'];
        yield ['\u{110000}', 'u'];
    }

    /** Shapes at run time come from data, so their patterns can be anything. */
    #[Test]
    public function a_pattern_that_is_too_much_is_refused_at_once(): void
    {
        $started = microtime(true);
        foreach ([str_repeat('a', 5_000_000), str_repeat('(', 2000) . str_repeat(')', 2000), str_repeat('(?:', 1600), '((((a{1000}){1000}){1000}){1000}){1000}', str_repeat('[', 5000)] as $pattern) {
            try {
                JavaScriptPattern::of($pattern);
                self::fail('It was read: ' . substr($pattern, 0, 20));
            } catch (ShapeException) {
            }
        }
        try {
            JavaScriptPattern::of('^(a+)+$')->matches(str_repeat('a', 5000) . '!');
            self::fail('It was matched.');
        } catch (ShapeException $error) {
            self::assertStringContainsString('too many steps', $error->getMessage());
        }
        self::assertLessThan(5.0, microtime(true) - $started);
    }

    #[Test]
    public function long_and_nested_patterns_still_work(): void
    {
        self::assertTrue(JavaScriptPattern::of('^(a)[' . str_repeat('bc', 2400) . ']\1$')->matches('aba'));
        self::assertTrue(JavaScriptPattern::of('^' . str_repeat('(', 100) . 'a' . str_repeat(')', 100) . '$')->matches('a'));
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

    #[Test]
    public function flags_are_stored_in_the_order_of_javascript(): void
    {
        self::assertSame('imsu', JavaScriptPattern::flags('usmi'));
    }
}
