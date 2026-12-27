<?php

declare(strict_types=1);

namespace Linked\Text;

use Linked\Exception\TurtleException;
use pietercolpaert\hardf\TriGParser;

/**
 * Reads Turtle, and writes what it read as N-Triples.
 *
 * The reading is done by `pietercolpaert/hardf`, which only the sync of ontologies needs, so it is not installed with this
 * library. That parser lets some things pass that no store takes; they are refused here.
 *
 * @internal
 */
final class Turtle
{
    private const XSD_STRING = 'http://www.w3.org/2001/XMLSchema#string';
    private const IRI = '/^[A-Za-z][A-Za-z0-9+.-]*:[^\x00-\x20<>"{}|^`\\\\]*$/D';
    private const LITERAL = '/^"(.*)"(?:@([A-Za-z]+(?:-[A-Za-z0-9]+)*)|\^\^([^"]+))?$/sD';
    /** Half of a character, or one past the last: the parser would put something else there. */
    private const NO_CHARACTER = '/(?<!\\\\)(?:\\\\\\\\)*+\K\\\\(?:u[dD][89a-fA-F][0-9a-fA-F]{2}|U(?!0010|000[0-9a-fA-F])|U0000[dD][89a-fA-F])/';
    /** What a quote can be part of: a text, an IRI, a comment, or a name with an escape. A short text ends on its line. */
    private const WITH_QUOTES = '~"""(?:[^"\\\\]++|\\\\.|"(?!""))*+"""|\'\'\'(?:[^\'\\\\]++|\\\\.|\'(?!\'\'))*+\'\'\'|"(?:[^"\\\\\r\n]++|\\\\.)*+"|\'(?:[^\'\\\\\r\n]++|\\\\.)*+\'|<[^>\s]*+>|#[^\r\n]*+|\\\\.~s';
    private const BYTE_ORDER_MARK = "\u{FEFF}";
    private const CHUNK = 8192;

    /** Asks for the parser when it is not there. */
    public static function requireParser(): void
    {
        if (!class_exists(TriGParser::class)) {
            throw new \LogicException('To sync ontologies, their Turtle files have to be read, and the parser for that is not installed: composer require pietercolpaert/hardf');
        }
    }

    /**
     * @return list<array{string, string, string}> the triples in the order of the text, their terms as in N-Triples; blank nodes
     *                                             have names that hold within the text
     */
    public static function read(string $text): array
    {
        if (preg_match('//u', $text) !== 1) {
            throw new TurtleException('It is not UTF-8.');
        }
        if (preg_match(self::NO_CHARACTER, $text, $found) === 1) {
            throw new TurtleException(\sprintf('The escape %s… stands for no character.', $found[0]));
        }
        $rest = preg_replace(self::WITH_QUOTES, '', $text);
        if ($rest === null || strpbrk($rest, '"\'') !== false) {
            throw new TurtleException('It has a text in quotes that does not end, or not on its line.');
        }
        $triples = [];
        $add = static function (?\Throwable $error, ?array $quad) use (&$triples): void {
            if ($error !== null) {
                throw $error;
            }
            if ($quad !== null) {
                $triples[] = [self::term($quad['subject'] ?? null), self::term($quad['predicate'] ?? null), self::term($quad['object'] ?? null)];
            }
        };
        try {
            $parser = new TriGParser(['format' => 'turtle'], $add);
            // The time that it takes for one text grows with the square of the length.
            foreach (self::chunks(str_starts_with($text, self::BYTE_ORDER_MARK) ? substr($text, 3) : $text) as $chunk) {
                $parser->parseChunk($chunk);
            }
            $parser->end();
        } catch (TurtleException $error) {
            throw $error;
        } catch (\Exception $error) {
            throw new TurtleException(match (true) {
                $error->getMessage() === '' => 'It has an escape or a character that is not allowed there.',
                // Its words for everything that it cannot place, and for an empty IRI.
                preg_match('/^(\w+ on line \d+) can not be parsed without/', $error->getMessage(), $at) === 1 => "There is no $at[1], or it is an IRI that needs a @base.",
                default => $error->getMessage(),
            }, previous: $error);
        }

        return $triples;
    }

    /**
     * One graph of several texts: a triple that is there twice counts once, and a blank node is of its own text.
     *
     * @param list<list<array{string, string, string}>> $texts what {@see read()} gave for each
     */
    public static function toNTriples(array $texts): string
    {
        $lines = $names = [];
        foreach ($texts as $i => $triples) {
            foreach ($triples as $triple) {
                foreach ($triple as $at => $term) {
                    if (str_starts_with($term, '_:')) {
                        $triple[$at] = $names["$i $term"] ??= '_:b' . \count($names);
                    }
                }
                $lines[implode(' ', $triple) . " .\n"] = true;
            }
        }

        return implode('', array_keys($lines));
    }

    /** @return iterable<string> the text in pieces that end where a line does, for a name does not go on behind that */
    private static function chunks(string $text): iterable
    {
        for ($start = 0, $length = \strlen($text); $start < $length; $start = $end) {
            $break = $start + self::CHUNK < $length ? strpos($text, "\n", $start + self::CHUNK) : false;
            $end = $break === false ? $length : $break + 1;
            yield substr($text, $start, $end - $start);
        }
    }

    private static function term(mixed $term): string
    {
        if (!\is_string($term) || $term === '') {
            throw new TurtleException('It says something about a triple, which is not in Turtle 1.1, or has an empty name.');
        }
        if (str_starts_with($term, '_:')) {
            return $term;
        }
        if ($term[0] !== '"') {
            return self::iri($term);
        }
        if (preg_match(self::LITERAL, $term, $parts) !== 1) {
            throw new TurtleException(\sprintf('It has a literal that is not in Turtle 1.1: %s.', $term));
        }

        return '"' . self::escaped($parts[1]) . '"' . match (true) {
            isset($parts[3]) => $parts[3] === self::XSD_STRING ? '' : '^^' . self::iri($parts[3]),
            isset($parts[2]) => '@' . strtolower($parts[2]),
            default => '',
        };
    }

    private static function iri(string $iri): string
    {
        return preg_match(self::IRI, $iri) === 1 ? "<$iri>" : throw new TurtleException(\sprintf('<%s> is no absolute IRI.', $iri));
    }

    private static function escaped(string $text): string
    {
        return preg_replace_callback('/["\\\\\x00-\x1F\x7F]|\xEF\xBF[\xBE\xBF]/', static fn(array $found) => match ($found[0]) {
            '"' => '\"', '\\' => '\\\\', "\n" => '\n', "\r" => '\r', "\t" => '\t', "\x08" => '\b', "\f" => '\f',
            "\u{FFFE}" => '\uFFFE', "\u{FFFF}" => '\uFFFF',
            default => \sprintf('\u%04X', \ord($found[0])),
        }, $text) ?? throw new TurtleException('It has a text that is too long.');
    }
}
