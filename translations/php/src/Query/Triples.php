<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Dataset;
use Linked\Exception\QueryException;
use Linked\Exception\ResultException;
use Linked\Json\JsonObject;
use Linked\Meta\Iri;
use Linked\Meta\NodeShape;
use Linked\Node;
use Linked\NodeReference;
use Linked\QueryFeature;
use Linked\Result\Triple;
use Linked\Transaction;

/**
 * Reads triples as they are, below any shape: `Triples::forNode($node)`.
 *
 * With a list in one place it asks which of those terms occur: {@see whichExist()}.
 */
final class Triples extends Query
{
    private ?string $subject = null;

    /** @var string|list<string>|null */
    private string|array|null $predicate = null;

    /** @var string|list<string>|null */
    private string|array|null $object = null;

    /** @var list<string> */
    private array $graphs = [];

    private ?int $limit = null;
    private ?NodeShape $recordShape = null;

    private function __construct() {}

    /** The triples about a node. Here a string is an IRI exactly as given; for a prefixed name, write `Node::of('ex:moa')`. */
    public static function forNode(NodeReference|string $subject): self
    {
        $query = new self();
        $query->subject = self::term($subject);

        return $query;
    }

    /**
     * The triples that point to a node, or to one of several.
     *
     * @param NodeReference|string|list<NodeReference|string> $object
     */
    public static function toNode(NodeReference|string|array $object): self
    {
        $query = new self();
        $query->object = self::terms($object);

        return $query;
    }

    /**
     * The triples with a predicate, or with one of several. Needs {@see from()}.
     *
     * @param NodeReference|string|list<NodeReference|string> $predicate
     */
    public static function forPredicate(NodeReference|string|array $predicate): self
    {
        return (new self())->withPredicate($predicate);
    }

    /** @internal */
    public static function ofGraph(NodeReference|string $graph, NodeShape $shape): self
    {
        $query = new self();
        $query->graphs = GraphNames::of([$graph]);
        $query->recordShape = $shape;

        return $query;
    }

    /** @param NodeReference|string|list<NodeReference|string> $predicate */
    public function withPredicate(NodeReference|string|array $predicate): self
    {
        $terms = self::terms($predicate);
        if (\is_array($terms) && \is_array($this->object)) {
            throw new QueryException('Only one place can have a list: the nodes pointed to, or the predicates.');
        }
        $next = clone $this;
        $next->predicate = $terms;

        return $next;
    }

    /** Only in these graphs. */
    public function from(NodeReference|string ...$graphs): self
    {
        if ($this->recordShape !== null) {
            throw new QueryException('readContent($graph) names its graph already; from() is for reads by node or predicate.');
        }
        $next = clone $this;
        $next->graphs = GraphNames::of($graphs);

        return $next;
    }

    public function limit(int $limit): self
    {
        if ($limit < 1) {
            throw new QueryException(\sprintf('A read of triples needs a limit of 1 or more, not %d.', $limit));
        }
        $next = clone $this;
        $next->limit = $limit;

        return $next;
    }

    /**
     * The answer: the triples.
     *
     * @return list<Triple>
     */
    public function exec(Dataset|Transaction|null $to = null): array
    {
        if ($this->isAboutTerms()) {
            throw new QueryException('A read with a list tells which of its terms occur: use whichExist(). For triples, name one term.');
        }

        return array_map(Triple::of(...), $this->rows($to));
    }

    /**
     * Which terms of the list occur, by their IRIs, in the order of the list.
     *
     * @return list<string>
     */
    public function whichExist(Dataset|Transaction|null $to = null): array
    {
        if (!$this->isAboutTerms()) {
            throw new QueryException('whichExist() needs a list: toNode([$a, $b]) or withPredicate([$a, $b]). For one term, use exists().');
        }

        return $this->existing($this->listed() === [] ? [] : $this->rows($to));
    }

    /** Whether there is any such triple. */
    public function exists(Dataset|Transaction|null $to = null): bool
    {
        return $this->isAboutTerms() ? $this->whichExist($to) !== [] : $this->limit(1)->rows($to) !== [];
    }

    /** The shape of the graph's record, for a read of its content; else null: the triples may be anywhere. */
    public function shape(): ?NodeShape
    {
        return $this->recordShape;
    }

    /**
     * @internal
     *
     * @return list<mixed>
     */
    public function sendTo(Dataset $dataset): array
    {
        $answer = $dataset->readQuery($this);

        return \is_array($answer) && array_is_list($answer) ? $answer : throw new ResultException(\sprintf('A read of triples is answered with a list. The dataset answered %s.', \is_array($answer) ? 'an object' : get_debug_type($answer)));
    }

    /** @internal */
    public function refuseTransaction(): never
    {
        throw new QueryException('A read of triples does not run in a transaction. Send it with exec() or exec($dataset).');
    }

    /**
     * What two datasets answered, together.
     *
     * @internal
     *
     * @param list<mixed> $found
     * @param list<mixed> $more
     *
     * @return list<mixed>
     */
    public function join(array $found, array $more): array
    {
        return \array_slice($this->isAboutTerms() ? $this->existing([...$found, ...$more]) : [...$found, ...$more], 0, $this->limit);
    }

    /**
     * Whether another dataset could add nothing.
     *
     * @internal
     *
     * @param list<mixed> $found
     */
    public function isComplete(array $found): bool
    {
        return \count($found) === ($this->isAboutTerms() ? \count($this->listed()) : $this->limit);
    }

    /** @return list<QueryFeature|string> */
    protected function needs(): array
    {
        return [
            $this->isAboutTerms() ? QueryFeature::TriplesTerms : QueryFeature::Triples,
            ...$this->predicate === null && $this->object === null ? [] : [QueryFeature::TriplesPattern],
        ];
    }

    /** @return list<mixed> */
    private function rows(Dataset|Transaction|null $to): array
    {
        $answer = $this->send($to);
        \assert(\is_array($answer) && array_is_list($answer));

        return $answer;
    }

    /** @return list<string> the terms that were asked about */
    private function listed(): array
    {
        return \is_array($this->predicate) ? $this->predicate : (array) $this->object;
    }

    /**
     * @param list<mixed> $found
     *
     * @return list<string>
     */
    private function existing(array $found): array
    {
        return array_values(array_filter($this->listed(), static fn(string $term) => \in_array($term, $found, true)));
    }

    /** @internal */
    protected function encode(): JsonObject
    {
        $isAboutTerms = $this->isAboutTerms();
        if ($this->graphs === [] && $this->subject === null && $this->object === null) {
            throw new QueryException('A read by predicate has to say in which graphs: ->from($graph).');
        }
        if ($this->subject !== null && $this->predicate !== null && $this->object !== null) {
            throw new QueryException('A read of triples has to leave something open.');
        }

        return JsonObject::ofPresent([
            'kind' => $isAboutTerms ? 'triples_terms' : 'triples',
            'subject' => $this->subject,
            'predicate' => \is_array($this->predicate) ? null : $this->predicate,
            'object' => \is_array($this->object) ? null : $this->object,
            'predicates' => \is_array($this->predicate) ? $this->predicate : null,
            'objects' => \is_array($this->object) ? $this->object : null,
            'graphs' => $this->graphs === [] ? null : $this->graphs,
            // Which terms occur is not cut off by a limit.
            'limit' => $isAboutTerms ? null : $this->limit,
            'recordClass' => $this->recordShape?->targetClass,
        ]);
    }

    public function isAboutTerms(): bool
    {
        return \is_array($this->predicate) || \is_array($this->object);
    }

    /**
     * @param NodeReference|string|list<NodeReference|string> $terms
     *
     * @return string|list<string>
     */
    private static function terms(NodeReference|string|array $terms): string|array
    {
        if (!\is_array($terms)) {
            return self::term($terms);
        }

        return array_values(array_unique(array_map(self::term(...), $terms)));
    }

    private static function term(NodeReference|string $term): string
    {
        $iri = \is_string($term) ? $term : $term->iri();

        return Iri::isAbsolute($iri) ? $iri : throw new QueryException(\sprintf('Triples are read by absolute IRIs; "%s" is none.', $iri));
    }
}
