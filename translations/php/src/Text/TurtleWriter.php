<?php

declare(strict_types=1);

namespace Linked\Text;

use Linked\Exception\QueryException;
use Linked\Json\JsonWriter;
use Linked\Meta\Iri;
use Linked\Meta\PropertyShape;
use Linked\Model\ListValue;
use Linked\Model\Literal;
use Linked\Model\NodeData;
use Linked\Model\NodeId;
use Linked\Node;
use Linked\TypedLiteral;

/**
 * Writes nodes as Turtle in one fixed form: subjects, predicates and objects sorted, one statement on a line.
 *
 * @internal
 */
final class TurtleWriter
{
    private const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#';
    private const XSD = 'http://www.w3.org/2001/XMLSchema#';

    /** In every text, whether they are used or not. */
    private const PREFIXES = [
        'core' => 'https://linked.cm/ont/core/',
        'rdf' => self::RDF,
        'rdfs' => 'http://www.w3.org/2000/01/rdf-schema#',
        'sh' => 'http://www.w3.org/ns/shacl#',
        'xsd' => self::XSD,
    ];
    private const NUMERIC = ['integer', 'decimal', 'double', 'float', 'long', 'int', 'short', 'byte', 'nonNegativeInteger', 'positiveInteger', 'nonPositiveInteger', 'negativeInteger', 'unsignedLong', 'unsignedInt', 'unsignedShort', 'unsignedByte'];
    private const PREFIX_NAME = '/^[A-Za-z](?:[A-Za-z0-9_.-]*[A-Za-z0-9_-])?$/D';
    private const LOCAL_NAME = '/^(?:[A-Za-z0-9_:](?:[A-Za-z0-9_:.-]*[A-Za-z0-9_:-])?)?$/D';
    private const ESCAPES = ['\\' => '\\\\', '"' => '\"', "\n" => '\n', "\r" => '\r', "\t" => '\t', "\x08" => '\b', "\f" => '\f'];

    /** @var list<array{string, string}> names and namespaces, sorted by name */
    private array $prefixes;

    /** @var array<string, array<string, string>> per subject the statements, each with what it is sorted by as key */
    private array $statements = [];

    /** @param array<string, string> $prefixes */
    public function __construct(array $prefixes, ?string $ownNamespace)
    {
        $all = self::PREFIXES;
        foreach ($prefixes as $name => $namespace) {
            $name = (string) $name;
            if (preg_match(self::PREFIX_NAME, $name) !== 1) {
                throw new QueryException(\sprintf('"%s" is no name for a prefix in Turtle.', $name));
            }
            if (isset(self::PREFIXES[$name]) && self::PREFIXES[$name] !== $namespace) {
                throw new QueryException(\sprintf('The prefix "%s" always stands for <%s>. Give this namespace another one.', $name, self::PREFIXES[$name]));
            }
            $all[$name] = $namespace;
        }
        if ($ownNamespace !== null) {
            $all[''] = $ownNamespace;
        }
        foreach ($all as $name => $namespace) {
            self::utf8($namespace, 'A namespace');
            if (!Iri::isAbsolute($namespace)) {
                throw new QueryException(\sprintf('The namespace of the prefix "%s" is no absolute IRI: "%s".', $name, $namespace));
            }
        }
        $names = CodeUnits::sort(array_map(strval(...), array_keys($all)));
        $this->prefixes = array_map(static fn(string $name) => [$name, $all[$name]], $names);
    }

    /** A node with an IRI, and all that is described in it. */
    public function add(NodeData $node): void
    {
        $subject = $node->id ?? throw new \LogicException('A blank node is written where it is used.');
        if ($node->shape->targetClass !== null) {
            $this->state($subject, self::RDF . 'type', $this->iri($node->shape->targetClass));
        }
        foreach ($this->triples($node) as [$predicate, $object]) {
            $this->state($subject, $predicate, $object);
        }
    }

    public function link(string $subject, string $predicate, Node $object): void
    {
        $this->state($subject, $predicate, $this->iri($object->id));
    }

    public function write(): string
    {
        $text = '';
        foreach ($this->prefixes as [$name, $namespace]) {
            $text .= \sprintf("@prefix %s: <%s> .\n", $name, $namespace);
        }
        foreach (CodeUnits::sort(array_map(strval(...), array_keys($this->statements))) as $subject) {
            $text .= \sprintf("\n%s\n  %s .\n", $this->iri($subject), implode(" ;\n  ", self::sorted($this->statements[$subject])));
        }

        return $text;
    }

    private function state(string $subject, string $predicate, string $object): void
    {
        $this->statements[$subject][$this->sortKey($predicate, $object)] = $this->statement($predicate, $object);
    }

    /**
     * What a node says, with the objects as text. Nodes with an IRI that are described in it become subjects.
     *
     * @return list<array{string, string}> predicates and objects
     */
    private function triples(NodeData $node): array
    {
        $triples = [];
        foreach ($node->values as [$property, $value]) {
            $predicate = $property->path->term ?? throw new \LogicException($property->describe() . ' has no predicate.');
            if ($property->list !== null && $value instanceof ListValue) {
                $triples[] = [$predicate, $this->iri($this->cells($node->id . '.' . $property->label, $value, $property))];
                continue;
            }
            foreach ($value instanceof ListValue ? $value->items : [$value] as $item) {
                $triples[] = [$predicate, $this->object($item, $property)];
            }
        }

        return $triples;
    }

    /** Writes the cells of an ordered list as subjects, and gives the IRI of the first. */
    private function cells(string $base, ListValue $list, PropertyShape $property): string
    {
        $next = self::RDF . 'nil';
        foreach (array_reverse($list->items, true) as $index => $item) {
            $cell = $base . '.' . $index;
            $this->state($cell, self::RDF . 'type', $this->iri(self::RDF . 'List'));
            $this->state($cell, self::RDF . 'first', $this->object($item, $property));
            $this->state($cell, self::RDF . 'rest', $this->iri($next));
            $next = $cell;
        }

        return $next;
    }

    private function object(mixed $value, PropertyShape $property): string
    {
        if ($value instanceof NodeData && $value->id !== null) {
            $this->add($value);
        }

        return match (true) {
            $value instanceof NodeData => $value->id === null ? $this->blank($value) : $this->iri($value->id),
            $value instanceof NodeId => $this->iri($value->id),
            $value instanceof Literal => $this->literal($value->value, $property->datatype),
            default => throw new QueryException(\sprintf('%s has a value that Turtle cannot say: only literals and nodes.', $property->describe())),
        };
    }

    private function blank(NodeData $node): string
    {
        $items = $this->listItems($node);
        if ($items !== null) {
            return '( ' . implode(' ', $items) . ' )';
        }
        $statements = [];
        foreach ($this->triples($node) as [$predicate, $object]) {
            $statements[$this->sortKey($predicate, $object)] = $this->statement($predicate, $object);
        }

        return $statements === [] ? '[]' : '[ ' . implode(' ; ', self::sorted($statements)) . ' ]';
    }

    /** @return non-empty-list<string>|null the members, when the node is a whole list of blank cells */
    private function listItems(NodeData $node): ?array
    {
        $cell = [];
        foreach ($node->values as [$property, $value]) {
            $cell[$property->path->term ?? ''][] = [$property, $value];
        }
        $first = $cell[self::RDF . 'first'] ?? [];
        $rest = $cell[self::RDF . 'rest'][0][1] ?? null;
        if (\count($cell) !== 2 || \count($first) !== 1 || $first[0][1] instanceof ListValue) {
            return null;
        }
        $rest = match (true) {
            $rest instanceof NodeData && $rest->id === null => $this->listItems($rest),
            $rest instanceof NodeId && $rest->id === self::RDF . 'nil' => [],
            default => null,
        };

        return $rest === null ? null : [$this->object($first[0][1], $first[0][0]), ...$rest];
    }

    private function literal(string|int|float|bool|\DateTimeInterface|TypedLiteral $value, ?string $datatype): string
    {
        if (\is_string($value)) {
            return '"' . strtr(self::utf8($value, 'A string'), self::ESCAPES) . '"';
        }
        if ($value instanceof TypedLiteral) {
            return \sprintf('"%s"^^%s', strtr(self::utf8($value->value, 'A literal'), self::ESCAPES), $this->iri($value->datatype));
        }
        [$text, $type] = match (true) {
            \is_bool($value) => [$value ? 'true' : 'false', self::XSD . 'boolean'],
            $value instanceof \DateTimeInterface => [JsonWriter::date($value), self::XSD . 'dateTime'],
            default => [JsonWriter::write($value), match (true) {
                $datatype !== null && str_starts_with($datatype, self::XSD) && \in_array(substr($datatype, \strlen(self::XSD)), self::NUMERIC, true) => $datatype,
                \is_int($value) || floor($value) === $value => self::XSD . 'integer',
                default => self::XSD . 'double',
            }],
        };

        return \sprintf('"%s"^^%s', $text, $this->iri($type));
    }

    /** The text itself; other bytes would not make Turtle. */
    private static function utf8(string $text, string $what): string
    {
        return preg_match('//u', $text) === 1 ? $text : throw new QueryException(\sprintf('%s for Turtle is not valid UTF-8 (%s…).', $what, substr(json_encode($text, \JSON_INVALID_UTF8_SUBSTITUTE | \JSON_THROW_ON_ERROR), 0, 40)));
    }

    private function statement(string $predicate, string $object): string
    {
        return ($predicate === self::RDF . 'type' ? 'a' : $this->iri($predicate)) . ' ' . $object;
    }

    /** `a` first, then by the predicate in full, then by the text. */
    private function sortKey(string $predicate, string $object): string
    {
        return ($predicate === self::RDF . 'type' ? '' : $predicate) . "\0" . $object;
    }

    /**
     * @param array<string, string> $statements
     *
     * @return list<string>
     */
    private static function sorted(array $statements): array
    {
        uksort($statements, static fn(int|string $a, int|string $b) => CodeUnits::compare((string) $a, (string) $b));

        return array_values($statements);
    }

    /** Shortened with the longest namespace that leaves a name Turtle can write. */
    private function iri(string $iri): string
    {
        self::utf8($iri, 'An IRI');
        $best = null;
        foreach ($this->prefixes as [$name, $namespace]) {
            if (\strlen($namespace) > \strlen($best[1] ?? '') && str_starts_with($iri, $namespace) && preg_match(self::LOCAL_NAME, substr($iri, \strlen($namespace))) === 1) {
                $best = [$name, $namespace];
            }
        }
        if ($best !== null) {
            return $best[0] . ':' . substr($iri, \strlen($best[1]));
        }

        return Iri::isSafe($iri) ? '<' . $iri . '>' : throw new QueryException(\sprintf('<%s> cannot be written in Turtle: it has a space or another character that no IRI has.', $iri));
    }
}
