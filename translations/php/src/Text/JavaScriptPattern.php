<?php

declare(strict_types=1);

namespace Linked\Text;

use Linked\Exception\ShapeException;

/**
 * A regular expression as JavaScript understands it, run by PCRE.
 *
 * JavaScript sees a text as UTF-16 units, so an emoji is two characters to it. PCRE is given the same: each
 * character from U+10000 on becomes two private ones, for its two units.
 *
 * @internal
 */
final class JavaScriptPattern
{
    private const DIGIT = [[0x30, 0x39]];
    private const WORD = [[0x30, 0x39], [0x41, 0x5A], [0x5F, 0x5F], [0x61, 0x7A]];
    private const SPACE = [[0x09, 0x0D], [0x20, 0x20], [0xA0, 0xA0], [0x1680, 0x1680], [0x2000, 0x200A], [0x2028, 0x2029], [0x202F, 0x202F], [0x205F, 0x205F], [0x3000, 0x3000], [0xFEFF, 0xFEFF]];
    private const LINE_ENDS = [[0x0A, 0x0A], [0x0D, 0x0D], [0x2028, 0x2029]];
    private const CONTROLS = ['t' => 0x09, 'n' => 0x0A, 'v' => 0x0B, 'f' => 0x0C, 'r' => 0x0D];
    private const ESCAPED_LINE_ENDS = ["\n" => '\n', "\r" => '\r', "\u{2028}" => '\u2028', "\u{2029}" => '\u2029'];

    /** The most PCRE can repeat. */
    private const MOST_REPEATS = 65535;

    /** @var array<string, self> */
    private static array $parsed = [];

    /** @var list<string> the characters still to read, and those read */
    private readonly array $characters;

    private int $position = 0;

    /** @var array<string, int> the numbers of the groups that have a name */
    private array $names = [];

    private int $groups = 0;
    private bool $looksBehind = false;
    private readonly string $expression;

    private function __construct(private readonly string $source, string $flags)
    {
        if (preg_match('/^[ims]*$/D', $flags) !== 1) {
            throw new ShapeException(\sprintf('The flags of a pattern are i, m and s; not "%s".', $flags));
        }
        $characters = preg_split('//u', $source, -1, \PREG_SPLIT_NO_EMPTY);
        $this->characters = $characters === false ? throw new ShapeException('A pattern is not valid UTF-8.') : $characters;
        $this->findGroups();
        $this->expression = '/(*UTF)(*NO_JIT)' . $this->alternatives($flags) . '/' . (str_contains($flags, 'i') ? 'i' : '');
        if ($this->position < \count($this->characters)) {
            throw $this->error('a ")" closes nothing');
        }
        if (@preg_match($this->expression, '') === false && !$this->looksBehind) {
            throw $this->error('PCRE cannot read it');
        }
    }

    /** @param string $flags of `i`, `m`, `s` */
    public static function of(string $pattern, string $flags = ''): self
    {
        return self::$parsed[$flags . '/' . $pattern] ??= new self($pattern, $flags);
    }

    /**
     * The text of a pattern as JavaScript gives it back (`RegExp.source`): with `/` and line ends escaped.
     * Doing it again changes nothing.
     */
    public static function source(string $pattern): string
    {
        $source = '';
        $isInClass = false;
        foreach (preg_match_all('/\\\\.|./su', $pattern, $matches) > 0 ? $matches[0] : [] as $part) {
            $isEscaped = \strlen($part) > 1 && $part[0] === '\\';
            $lineEnd = self::ESCAPED_LINE_ENDS[$isEscaped ? substr($part, 1) : $part] ?? null;
            $isInClass = match ($part) {
                '[' => true,
                ']' => false,
                default => $isInClass,
            };
            $source .= $lineEnd ?? ($part === '/' && !$isInClass ? '\/' : $part);
        }

        return $source === '' ? '(?:)' : $source;
    }

    public function matches(string $text): bool
    {
        $units = preg_replace_callback('/[\x{10000}-\x{10FFFF}]/u', static fn(array $match) => self::pair($match[0]), $text);
        // A text that is not UTF-8 is refused where it is written.
        $matched = $units === null ? 1 : @preg_match($this->expression, $units);

        return match (true) {
            $matched !== false => $matched === 1,
            // JavaScript takes a look behind of any length, and PCRE does not: such a pattern is not checked.
            preg_last_error() === \PREG_INTERNAL_ERROR && $this->looksBehind => true,
            default => throw $this->error('it takes PCRE too many steps for this text'),
        };
    }

    private function alternatives(string $flags): string
    {
        $result = '';
        $canRepeat = false;
        while (($character = $this->peek()) !== null && $character !== ')') {
            ++$this->position;
            if ($this->isQuantifier($character)) {
                $result .= $canRepeat ? $this->quantifier($character) : throw $this->error(\sprintf('"%s" has nothing to repeat', $character));
                $canRepeat = false;
                continue;
            }
            $canRepeat = !\in_array($character, ['|', '^', '$'], true);
            $result .= match ($character) {
                '|' => '|',
                '^' => str_contains($flags, 'm') ? '(?:(?<=' . self::set(self::LINE_ENDS) . ')|\A)' : '\A',
                '$' => str_contains($flags, 'm') ? '(?=' . self::set(self::LINE_ENDS) . '|\z)' : '\z',
                '.' => str_contains($flags, 's') ? '(?s:.)' : self::set(self::LINE_ENDS, isNegated: true),
                '[' => $this->characterClass(),
                '(' => $this->group($flags, $canRepeat),
                '\\' => $this->escape($canRepeat),
                default => self::literal($character),
            };
        }

        return $result;
    }

    private function isQuantifier(string $character): bool
    {
        return \in_array($character, ['*', '+', '?'], true) || $character === '{' && preg_match('/^\d+(,\d*)?}/', $this->rest()) === 1;
    }

    private function quantifier(string $character): string
    {
        if ($character === '{') {
            preg_match('/^(\d+)(,?)(\d*)}/', $this->rest(), $matches);
            [$whole, $least, $comma, $most] = $matches + ['', '0', '', ''];
            $this->position += \strlen($whole);
            if ($most !== '' && (float) $most < (float) $least) {
                throw $this->error(\sprintf('{%s is out of order', $whole));
            }
            $most = (float) $most > self::MOST_REPEATS ? '' : $most;
            $character = '{' . $least . $comma . $most . '}';
        }
        if ($this->peek() === '?') {
            ++$this->position;
            $character .= '?';
        }

        return $character;
    }

    private function group(string $flags, bool &$canRepeat): string
    {
        $opening = '(';
        if ($this->peek() === '?') {
            if (preg_match('/^\?(?:[:=!]|<[=!]|<([\p{L}\p{Nl}$_][\p{L}\p{Nl}\p{Mn}\p{Mc}\p{Nd}\p{Pc}$]*)>|([ims]*)(?:-([ims]*))?:)/u', $this->rest(), $matches) !== 1) {
                throw $this->error('it has a "(?" that means nothing');
            }
            $this->position += (int) preg_match_all('/./su', $matches[0]);
            $this->looksBehind = $this->looksBehind || $matches[0] === '?<=' || $matches[0] === '?<!';
            $canRepeat = !str_starts_with($matches[0], '?<') || ($matches[1] ?? '') !== '';
            if (($matches[1] ?? '') === '') {
                $opening .= $matches[0];
            }
            $flags = str_replace(str_split($matches[3] ?? ''), '', $flags . ($matches[2] ?? ''));
        }
        $inside = $this->alternatives($flags);
        if ($this->peek() !== ')') {
            throw $this->error('a "(" is not closed');
        }
        ++$this->position;

        return $opening . $inside . ')';
    }

    private function escape(bool &$canRepeat): string
    {
        $character = $this->next() ?? throw $this->error('it ends in a backslash');
        if ($character === 'b' || $character === 'B') {
            $canRepeat = false;
            $word = '(?-i:' . self::set(self::WORD) . ')';

            return $character === 'b'
                ? "(?:(?<={$word})(?!{$word})|(?<!{$word})(?={$word}))"
                : "(?:(?<={$word})(?={$word})|(?<!{$word})(?!{$word}))";
        }
        $set = self::named($character);
        if ($set !== null) {
            return '(?-i:' . self::set($set) . ')';
        }
        if ($character === 'k' && $this->names !== []) {
            if (preg_match('/^<([^>]+)>/', $this->rest(), $matches) !== 1 || !isset($this->names[$matches[1]])) {
                throw $this->error('its "\k" names no group');
            }
            $this->position += (int) preg_match_all('/./su', $matches[0]);

            return $this->reference($this->names[$matches[1]]);
        }
        if ($character >= '1' && $character <= '9' && preg_match('/^\d*/', $this->rest(), $matches) === 1 && (float) ($character . $matches[0]) <= $this->groups) {
            $this->position += \strlen($matches[0]);

            return $this->reference((int) ($character . $matches[0]));
        }

        return implode('', array_map(self::hex(...), $this->escaped($character, isInClass: false)));
    }

    /** What a group matched; nothing, when it has not. */
    private function reference(int $group): string
    {
        return "(?:(?({$group})\\g{{$group}}))";
    }

    /**
     * What an escape stands for. A letter that means nothing is itself, and so is any other character.
     *
     * @return list<int> one or two units
     */
    private function escaped(string $character, bool $isInClass): array
    {
        $rest = $this->rest();
        [$pattern, $base, $skipped] = match ($character) {
            'x' => ['/^[0-9A-Fa-f]{2}/', 16, ''],
            'u' => ['/^[0-9A-Fa-f]{4}/', 16, ''],
            '0', '1', '2', '3' => ['/^[0-7]{0,2}/', 8, $character],
            '4', '5', '6', '7' => ['/^[0-7]?/', 8, $character],
            default => [null, 0, ''],
        };
        if ($pattern !== null && preg_match($pattern, $rest, $matches) === 1) {
            $this->position += \strlen($matches[0]);

            return [(int) base_convert($skipped . $matches[0], $base, 10)];
        }
        if ($character === 'c') {
            if (preg_match($isInClass ? '/^\w/' : '/^[A-Za-z]/', $rest) === 1) {
                return [\ord((string) $this->next()) % 32];
            }
            // The backslash itself, and the `c` is read again.
            --$this->position;

            return [0x5C];
        }

        return isset(self::CONTROLS[$character]) ? [self::CONTROLS[$character]] : self::units($character);
    }

    private function characterClass(): string
    {
        $isNegated = $this->peek() === '^';
        $this->position += $isNegated ? 1 : 0;
        $items = [];
        while (($character = $this->next()) !== ']') {
            array_push($items, ...match (true) {
                $character === null => throw $this->error('a "[" is not closed'),
                $character === '\\' => $this->classEscape(),
                $character === '-' => ['-'],
                default => self::units($character),
            });
        }

        $ranges = [];
        for ($i = 0; $i < \count($items); ++$i) {
            $from = $items[$i];
            $to = $items[$i + 2] ?? null;
            if (($items[$i + 1] ?? null) === '-' && $to !== null) {
                $i += 2;
                if (!\is_array($from) && !\is_array($to)) {
                    $range = [$from === '-' ? 0x2D : $from, $to === '-' ? 0x2D : $to];
                    $ranges[] = $range[0] <= $range[1] ? $range : throw $this->error('a range in it is out of order');
                    continue;
                }
                // With a class at one end there is no range, and the hyphen is itself.
                array_push($ranges, ...self::rangesOf($from), ...self::rangesOf('-'), ...self::rangesOf($to));
                continue;
            }
            array_push($ranges, ...self::rangesOf($from));
        }

        return match (true) {
            $ranges !== [] => self::set($ranges, $isNegated),
            $isNegated => '(?s:.)',
            default => '(?!)',
        };
    }

    /** @return list<int|list<array{int, int}>> */
    private function classEscape(): array
    {
        $character = $this->next() ?? throw $this->error('a "[" is not closed');

        $set = self::named($character);

        return match (true) {
            $character === 'b' => [0x08],
            $set !== null => [$set],
            default => $this->escaped($character, isInClass: true),
        };
    }

    /**
     * @param int|'-'|list<array{int, int}> $item
     *
     * @return list<array{int, int}>
     */
    private static function rangesOf(int|string|array $item): array
    {
        return \is_array($item) ? $item : ($item === '-' ? [[0x2D, 0x2D]] : [[$item, $item]]);
    }

    /** @return list<array{int, int}>|null */
    private static function named(string $character): ?array
    {
        return match ($character) {
            'd' => self::DIGIT,
            'D' => self::allBut(self::DIGIT),
            'w' => self::WORD,
            'W' => self::allBut(self::WORD),
            's' => self::SPACE,
            'S' => self::allBut(self::SPACE),
            default => null,
        };
    }

    /**
     * @param list<array{int, int}> $ranges in order
     *
     * @return list<array{int, int}>
     */
    private static function allBut(array $ranges): array
    {
        $others = [];
        $from = 0;
        foreach ($ranges as [$first, $last]) {
            if ($from < $first) {
                $others[] = [$from, $first - 1];
            }
            $from = $last + 1;
        }

        return $from <= 0xFFFF ? [...$others, [$from, 0xFFFF]] : $others;
    }

    /** @param list<array{int, int}> $ranges of units; at least one */
    private static function set(array $ranges, bool $isNegated = false): string
    {
        $set = '';
        foreach ($ranges as [$first, $last]) {
            // The halves of a pair stand apart from the other units in PCRE.
            foreach ([[0, 0xD7FF], [0xD800, 0xDFFF], [0xE000, 0xFFFF]] as [$start, $end]) {
                $from = max($first, $start);
                $to = min($last, $end);
                if ($from <= $to) {
                    $set .= self::hex($from) . ($from === $to ? '' : '-' . self::hex($to));
                }
            }
        }

        return '[' . ($isNegated ? '^' : '') . $set . ']';
    }

    /** A character as it is, whatever it means to PCRE; one of two units can only be repeated by its second. */
    private static function literal(string $character): string
    {
        return implode('', array_map(self::hex(...), self::units($character)));
    }

    /** @return list<int> one or two */
    private static function units(string $character): array
    {
        if (\strlen($character) === 1) {
            return [\ord($character)];
        }
        // JSON writes a character as its units.
        preg_match_all('/[0-9a-f]{4}/', json_encode($character, \JSON_THROW_ON_ERROR), $units);

        return array_map(static fn(string $unit) => (int) base_convert($unit, 16, 10), $units[0]);
    }

    private static function hex(int $unit): string
    {
        return \sprintf('\x{%X}', self::code($unit));
    }

    /** The two private characters that stand for one of two units. */
    private static function pair(string $character): string
    {
        return implode('', array_map(static function (int $unit): string {
            $code = self::code($unit);

            return \chr(0xF4) . \chr(0x80 | $code >> 12 & 0x3F) . \chr(0x80 | $code >> 6 & 0x3F) . \chr(0x80 | $code & 0x3F);
        }, self::units($character)));
    }

    private static function code(int $unit): int
    {
        return $unit >= 0xD800 && $unit <= 0xDFFF ? 0x100000 + $unit : $unit;
    }

    private function findGroups(): void
    {
        preg_match_all('/\\\\.|\[(?:\\\\.|[^\]\\\\])*\]|\((?!\?)|\(\?<(?![=!])([^>]*)>/su', $this->source, $matches, \PREG_SET_ORDER);
        foreach ($matches as $match) {
            if ($match[0][0] !== '(') {
                continue;
            }
            ++$this->groups;
            if (isset($match[1])) {
                $this->names[$match[1]] = $this->groups;
            }
        }
    }

    private function peek(): ?string
    {
        return $this->characters[$this->position] ?? null;
    }

    private function next(): ?string
    {
        return $this->characters[$this->position++] ?? null;
    }

    private function rest(): string
    {
        return implode('', \array_slice($this->characters, $this->position, 200));
    }

    private function error(string $problem): ShapeException
    {
        return new ShapeException(\sprintf('/%s/ cannot be used as a pattern: %s.', self::source($this->source), $problem));
    }
}
