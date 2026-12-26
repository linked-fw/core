<?php

declare(strict_types=1);

namespace Linked\Text;

use Linked\Exception\ShapeException;

/**
 * A regular expression as JavaScript understands it, run by PCRE.
 *
 * JavaScript sees a text as UTF-16 units, so an emoji is two characters to it. PCRE is given the same: each
 * character from U+10000 on becomes two private ones, for its two units. With the flag `u` both see characters,
 * and JavaScript refuses what it otherwise takes for plain text.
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

    /** What `i` adds to the characters of `\w` when `u` is there too. */
    private const WORD_FOLDED = [[0x017F, 0x017F], [0x212A, 0x212A]];

    /**
     * Letters that PCRE takes for others with `i`, and JavaScript only does when `u` is there too. Those from
     * U+1F88 to U+1FAF whose number has the bit 8 are such letters as well, of the one 8 before them.
     */
    private const ALONE = [
        0x17F => [0x53, 0x73],
        0x3F4 => [0x398, 0x3B8, 0x3D1],
        0x1E9E => [0xDF],
        0x1FBC => [0x1FB3],
        0x1FCC => [0x1FC3],
        0x1FFC => [0x1FF3],
        0x2126 => [0x3A9, 0x3C9],
        0x212A => [0x4B, 0x6B],
        0x212B => [0xC5, 0xE5],
    ];

    /** The names of `\p{…}`: general categories, and some properties that PCRE knows too. */
    private const CATEGORIES = [
        'Letter' => 'L', 'Cased_Letter' => 'L&', 'LC' => 'L&', 'Uppercase_Letter' => 'Lu', 'Lowercase_Letter' => 'Ll', 'Titlecase_Letter' => 'Lt',
        'Modifier_Letter' => 'Lm', 'Other_Letter' => 'Lo', 'Mark' => 'M', 'Combining_Mark' => 'M', 'Nonspacing_Mark' => 'Mn', 'Spacing_Mark' => 'Mc',
        'Enclosing_Mark' => 'Me', 'Number' => 'N', 'Decimal_Number' => 'Nd', 'digit' => 'Nd', 'Letter_Number' => 'Nl', 'Other_Number' => 'No',
        'Punctuation' => 'P', 'punct' => 'P', 'Connector_Punctuation' => 'Pc', 'Dash_Punctuation' => 'Pd', 'Open_Punctuation' => 'Ps',
        'Close_Punctuation' => 'Pe', 'Initial_Punctuation' => 'Pi', 'Final_Punctuation' => 'Pf', 'Other_Punctuation' => 'Po', 'Symbol' => 'S',
        'Math_Symbol' => 'Sm', 'Currency_Symbol' => 'Sc', 'Modifier_Symbol' => 'Sk', 'Other_Symbol' => 'So', 'Separator' => 'Z',
        'Space_Separator' => 'Zs', 'Line_Separator' => 'Zl', 'Paragraph_Separator' => 'Zp', 'Other' => 'C', 'Control' => 'Cc', 'cntrl' => 'Cc',
        'Format' => 'Cf', 'Private_Use' => 'Co', 'Unassigned' => 'Cn',
    ];
    private const PROPERTIES = ['Any', 'ASCII', 'Alphabetic', 'Alpha', 'White_Space', 'Emoji', 'Emoji_Presentation', 'Extended_Pictographic', 'ID_Start', 'ID_Continue'];

    /** A pattern can come from the data of others, so it is not read without end. */
    private const MOST_CHARACTERS = 5000;
    private const DEEPEST = 100;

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
    private int $depth = 0;
    private bool $looksBehind = false;
    private readonly string $expression;
    private readonly bool $isUnicode;

    /** Whether case counts not, at the position. */
    private bool $isCaseless;

    private function __construct(private readonly string $source, string $flags)
    {
        $flags = self::flags($flags);
        if (\strlen($source) > 4 * self::MOST_CHARACTERS || preg_match_all('/./su', $source) > self::MOST_CHARACTERS) {
            throw new ShapeException(\sprintf('A pattern has %d characters at most; this one is longer.', self::MOST_CHARACTERS));
        }
        $this->isUnicode = str_contains($flags, 'u');
        $this->isCaseless = str_contains($flags, 'i');
        $characters = preg_split('//u', $source, -1, \PREG_SPLIT_NO_EMPTY);
        $this->characters = $characters === false ? throw new ShapeException('A pattern is not valid UTF-8.') : $characters;
        $this->findGroups();
        $this->expression = '/(*UTF)(*NO_JIT)' . (str_contains($flags, 'y') ? '\A(?:' : '(?:') . $this->alternatives($flags) . ')/' . (str_contains($flags, 'i') ? 'i' : '');
        if ($this->position < \count($this->characters)) {
            throw $this->error('a ")" closes nothing');
        }
        if (@preg_match($this->expression, '') === false && !$this->looksBehind) {
            throw $this->error('PCRE cannot read it');
        }
    }

    /** @param string $flags of JavaScript; `d` and `g` do not change what matches */
    public static function of(string $pattern, string $flags = ''): self
    {
        return self::$parsed[$flags . '/' . $pattern] ??= new self($pattern, $flags);
    }

    /** The flags in the order of JavaScript (`RegExp.flags`). */
    public static function flags(string $flags): string
    {
        $sorted = implode('', array_filter(['d', 'g', 'i', 'm', 's', 'u', 'y'], static fn(string $flag) => str_contains($flags, $flag)));

        return \strlen($sorted) === \strlen($flags) ? $sorted : throw new ShapeException(\sprintf('The flags of a pattern are d, g, i, m, s, u and y, each once; not "%s".', $flags));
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
        $units = $this->isUnicode ? $text : preg_replace_callback('/[\x{10000}-\x{10FFFF}]/u', static fn(array $match) => self::pair($match[0]), $text);
        // A text that is not UTF-8 is refused where it is written.
        $matched = $units === null || preg_match('//u', $units) !== 1 ? 1 : @preg_match($this->expression, $units);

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
        $this->isCaseless = str_contains($flags, 'i');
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
                '^' => str_contains($flags, 'm') ? '(?:(?<=' . $this->set(self::LINE_ENDS) . ')|\A)' : '\A',
                '$' => str_contains($flags, 'm') ? '(?=' . $this->set(self::LINE_ENDS) . '|\z)' : '\z',
                '.' => str_contains($flags, 's') ? '(?s:.)' : $this->set(self::LINE_ENDS, isNegated: true),
                '[' => $this->characterClass(),
                '(' => $this->group($flags, $canRepeat),
                '\\' => $this->escape($canRepeat),
                ']', '{', '}' => $this->isUnicode ? throw $this->error(\sprintf('with the flag u, a "%s" alone has to be escaped', $character)) : $this->literal([\ord($character)]),
                default => $this->literal($this->units($character)),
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
            $canRepeat = match ($matches[0]) {
                '?<=', '?<!' => false,
                '?=', '?!' => !$this->isUnicode,
                default => true,
            };
            if (($matches[1] ?? '') === '') {
                $opening .= $matches[0];
            }
            $flags = str_replace(str_split($matches[3] ?? ''), '', $flags . ($matches[2] ?? ''));
        }
        if (++$this->depth > self::DEEPEST) {
            throw $this->error(\sprintf('its groups are more than %d deep', self::DEEPEST));
        }
        $isCaseless = $this->isCaseless;
        $inside = $this->alternatives($flags);
        $this->isCaseless = $isCaseless;
        --$this->depth;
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
            $word = '(?-i:' . $this->set($this->word()) . ')';

            return $character === 'b'
                ? "(?:(?<={$word})(?!{$word})|(?<!{$word})(?={$word}))"
                : "(?:(?<={$word})(?={$word})|(?<!{$word})(?!{$word}))";
        }
        $set = $this->named($character);
        if ($set !== null) {
            return '(?-i:' . $this->set($set) . ')';
        }
        if ($this->isUnicode && ($character === 'p' || $character === 'P')) {
            return '[' . $this->property($character) . ']';
        }
        if ($character === 'k' && ($this->names !== [] || $this->isUnicode)) {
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

        return $this->literal($this->escaped($character, isInClass: false));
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
        if ($this->isUnicode) {
            return [$this->escapedStrictly($character, $isInClass)];
        }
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

        return isset(self::CONTROLS[$character]) ? [self::CONTROLS[$character]] : $this->units($character);
    }

    /** What an escape stands for with the flag `u`, where one that means nothing is a mistake. */
    private function escapedStrictly(string $character, bool $isInClass): int
    {
        $pattern = match ($character) {
            'x' => '/^([0-9A-Fa-f]{2})/',
            'u' => '/^(?:([Dd][89ABab][0-9A-Fa-f]{2})\\\\u([Dd][C-Fc-f][0-9A-Fa-f]{2})|([0-9A-Fa-f]{4})|\{([0-9A-Fa-f]+)\})/',
            'c' => '/^[A-Za-z]/',
            '0' => '/^(?!\d)/',
            default => null,
        };
        if ($pattern !== null && preg_match($pattern, $this->rest(), $matches) === 1) {
            $this->position += \strlen($matches[0]);
            $codes = array_map(hexdec(...), \array_slice($matches, 1));
            $code = match (true) {
                $character === '0' => 0,
                $character === 'c' => \ord($matches[0]) % 32,
                \count($codes) === 2 => 0x10000 + (((int) $codes[0] & 0x3FF) << 10) + ((int) $codes[1] & 0x3FF),
                default => end($codes),
            };
            if ($code <= 0x10FFFF) {
                return (int) $code;
            }
        }

        return match (true) {
            isset(self::CONTROLS[$character]) => self::CONTROLS[$character],
            str_contains('^$\\.*+?()[]{}|/', $character), $isInClass && $character === '-' => \ord($character),
            default => throw $this->error(\sprintf('with the flag u, "\\%s" means nothing', $character)),
        };
    }

    /** `\p{…}` and `\P{…}`, as PCRE writes them between brackets. */
    private function property(string $character): string
    {
        if (preg_match('/^\{(?:(General_Category|gc|Script|sc|Script_Extensions|scx)=)?([A-Za-z_]+)\}/', $this->rest(), $matches) !== 1) {
            throw $this->error(\sprintf('its "\\%s" names no property', $character));
        }
        $this->position += \strlen($matches[0]);
        [, $kind, $name] = $matches;
        $category = self::CATEGORIES[$name] ?? (\in_array($name, self::CATEGORIES, true) ? $name : null);
        $property = match (true) {
            str_starts_with(strtolower($kind), 'sc') => ctype_upper($name[0]) ? (\in_array($kind, ['scx', 'Script_Extensions'], true) ? 'scx:' : 'sc:') . $name : null,
            $category !== null => $category,
            $kind === '' && \in_array($name, self::PROPERTIES, true) => $name,
            default => null,
        };
        if ($property === null) {
            throw $this->error(\sprintf('"%s" is no property that is known here', $matches[0]));
        }
        if ($this->isCaseless && \in_array($property, ['Lu', 'Ll', 'Lt'], true)) {
            throw $this->error(\sprintf('with the flag i, "%s" says nothing', $matches[0]));
        }

        // As a range, so that `i` adds what it adds to a range.
        return $property === 'ASCII'
            ? ($character === 'p' ? '\x{0}-\x{7F}' : '\x{80}-\x{10FFFF}')
            : "\\{$character}{{$property}}";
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
                default => $this->units($character),
            });
        }

        $ranges = [];
        $properties = '';
        for ($i = 0; $i < \count($items); ++$i) {
            $from = $items[$i];
            if (\is_string($from) && $from !== '-') {
                $properties .= $from;
                $isRange = ($items[$i + 1] ?? null) === '-' && isset($items[$i + 2]);
                $isRange && throw $this->error('a range in it has no end');
                continue;
            }
            $to = $items[$i + 2] ?? null;
            if (($items[$i + 1] ?? null) === '-' && $to !== null) {
                $i += 2;
                if ($this->isUnicode && (\is_array($from) || \is_array($to) || \is_string($to) && $to !== '-')) {
                    throw $this->error('a range in it has no end');
                }
                if (!\is_array($from) && !\is_array($to)) {
                    $range = [\is_int($from) ? $from : 0x2D, \is_int($to) ? $to : 0x2D];
                    $ranges[] = $range[0] <= $range[1] ? $range : throw $this->error('a range in it is out of order');
                    continue;
                }
                // With a class at one end there is no range, and the hyphen is itself.
                array_push($ranges, ...self::rangesOf($from), ...self::rangesOf('-'), ...self::rangesOf($to));
                continue;
            }
            array_push($ranges, ...self::rangesOf($from));
        }

        return $this->folded($ranges, $isNegated, $properties);
    }

    /** @return list<int|string|list<array{int, int}>> */
    private function classEscape(): array
    {
        $character = $this->next() ?? throw $this->error('a "[" is not closed');

        $set = $this->named($character);

        return match (true) {
            $character === 'b' => [0x08],
            $set !== null => [$set],
            $this->isUnicode && ($character === 'p' || $character === 'P') => [$this->property($character)],
            default => $this->escaped($character, isInClass: true),
        };
    }

    /**
     * @param int|string|list<array{int, int}> $item a string is a hyphen
     *
     * @return list<array{int, int}>
     */
    private static function rangesOf(int|string|array $item): array
    {
        return \is_array($item) ? $item : (\is_int($item) ? [[$item, $item]] : [[0x2D, 0x2D]]);
    }

    /** @return list<array{int, int}>|null */
    private function named(string $character): ?array
    {
        return match ($character) {
            'd' => self::DIGIT,
            'D' => $this->allBut(self::DIGIT),
            'w' => $this->word(),
            'W' => $this->allBut($this->word()),
            's' => self::SPACE,
            'S' => $this->allBut(self::SPACE),
            default => null,
        };
    }

    /** @return list<array{int, int}> */
    private function word(): array
    {
        return $this->isUnicode && $this->isCaseless ? [...self::WORD, ...self::WORD_FOLDED] : self::WORD;
    }

    /**
     * @param list<array{int, int}> $ranges in order
     *
     * @return list<array{int, int}>
     */
    private function allBut(array $ranges): array
    {
        $others = [];
        $from = 0;
        foreach ($ranges as [$first, $last]) {
            if ($from < $first) {
                $others[] = [$from, $first - 1];
            }
            $from = $last + 1;
        }

        return $from <= $this->last() ? [...$others, [$from, $this->last()]] : $others;
    }

    private function last(): int
    {
        return $this->isUnicode ? 0x10FFFF : 0xFFFF;
    }

    /**
     * A set as `i` leaves it: PCRE takes some letters for the same that JavaScript does not.
     *
     * @param list<array{int, int}> $ranges
     */
    private function folded(array $ranges, bool $isNegated = false, string $properties = ''): string
    {
        $set = $this->set($ranges, $isNegated, $properties);
        if (!$this->isCaseless || $this->isUnicode) {
            return $set;
        }
        $has = static fn(int $letter): bool => array_filter($ranges, static fn(array $range) => $range[0] <= $letter && $letter <= $range[1]) !== [];
        $wrong = [];
        foreach (self::lettersAlone() as $alone => $others) {
            $isIn = $has($alone);
            if ($isIn !== (array_filter($others, $has) !== [])) {
                array_push($wrong, ...array_map(static fn(int $letter) => [$letter, $letter], $isIn ? $others : [$alone]));
            }
        }
        if ($wrong === []) {
            return $set;
        }
        $wrong = '(?-i:' . $this->set($wrong) . ')';

        return $isNegated ? "(?:{$set}|{$wrong})" : "(?:(?!{$wrong}){$set})";
    }

    /** @return array<int, array<int>> */
    private static function lettersAlone(): array
    {
        /** @var array<int, array<int>>|null $letters */
        static $letters = null;
        if ($letters === null) {
            $letters = self::ALONE;
            foreach ([0x1F88, 0x1F98, 0x1FA8] as $first) {
                for ($letter = $first; $letter < $first + 8; ++$letter) {
                    $letters[$letter] = [$letter - 8];
                }
            }
        }

        return $letters;
    }

    /** @param list<array{int, int}> $ranges of units, or of characters with the flag `u` */
    private function set(array $ranges, bool $isNegated = false, string $properties = ''): string
    {
        $set = $properties;
        foreach ($ranges as [$first, $last]) {
            // The halves of a pair stand apart from the other units in PCRE. No text has one for a character.
            foreach ($this->isUnicode ? [[0, 0xD7FF], [0xE000, 0x10FFFF]] : [[0, 0xD7FF], [0xD800, 0xDFFF], [0xE000, 0xFFFF]] as [$start, $end]) {
                $from = max($first, $start);
                $to = min($last, $end);
                if ($from <= $to) {
                    $set .= $this->hex($from) . ($from === $to ? '' : '-' . $this->hex($to));
                }
            }
        }

        return match (true) {
            $set !== '' => '[' . ($isNegated ? '^' : '') . $set . ']',
            $isNegated => '(?s:.)',
            default => '(?!)',
        };
    }

    /**
     * A character as it is, whatever it means to PCRE; one of two units can only be repeated by its second.
     *
     * @param list<int> $units
     */
    private function literal(array $units): string
    {
        return implode('', array_map(fn(int $unit) => $this->folded([[$unit, $unit]]), $units));
    }

    /** @return list<int> one or two units; one character with the flag `u` */
    private function units(string $character): array
    {
        return $this->isUnicode ? [self::codePoint($character)] : self::utf16($character);
    }

    private static function codePoint(string $character): int
    {
        $units = self::utf16($character);

        return \count($units) === 1 ? $units[0] : 0x10000 + (($units[0] & 0x3FF) << 10) + ($units[1] & 0x3FF);
    }

    /** @return non-empty-list<int> */
    private static function utf16(string $character): array
    {
        if (\strlen($character) === 1) {
            return [\ord($character)];
        }
        // JSON writes a character as its units.
        preg_match_all('/[0-9a-f]{4}/', json_encode($character, \JSON_THROW_ON_ERROR), $units);

        $units = array_map(static fn(string $unit) => (int) base_convert($unit, 16, 10), $units[0]);

        return $units === [] ? throw new \LogicException('A character has at least one unit.') : $units;
    }

    private function hex(int $unit): string
    {
        return \sprintf('\x{%X}', $this->isUnicode ? $unit : self::code($unit));
    }

    /** The two private characters that stand for one of two units. */
    private static function pair(string $character): string
    {
        return implode('', array_map(static function (int $unit): string {
            $code = self::code($unit);

            return \chr(0xF4) . \chr(0x80 | $code >> 12 & 0x3F) . \chr(0x80 | $code >> 6 & 0x3F) . \chr(0x80 | $code & 0x3F);
        }, self::utf16($character)));
    }

    private static function code(int $unit): int
    {
        return $unit >= 0xD800 && $unit <= 0xDFFF ? 0x100000 + $unit : $unit;
    }

    private function findGroups(): void
    {
        preg_match_all('/\\\\.|\[(?:\\\\.|[^\]\\\\])*+\]|\((?!\?)|\(\?<(?![=!])([^>]*)>/su', $this->source, $matches, \PREG_SET_ORDER);
        foreach ($matches as $match) {
            if ($match[0][0] !== '(') {
                continue;
            }
            ++$this->groups;
            if (isset($match[1])) {
                if (isset($this->names[$match[1]])) {
                    throw $this->error(\sprintf('two groups are called "%s"', $match[1]));
                }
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
