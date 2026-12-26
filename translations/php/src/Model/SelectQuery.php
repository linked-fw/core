<?php

declare(strict_types=1);

namespace Linked\Model;

use Linked\Meta\NodeShape;
use Linked\Query\QueryContext;

/** A select as data. Builders change their own copy of it only. */
final class SelectQuery
{
    /** @var list<Field>|null */
    public ?array $fields = null;

    /** @var list<PathField> */
    public array $preloads = [];

    public ?int $limit = null;
    public ?int $offset = null;
    public NodeId|ContextId|null $subject = null;

    /** @var list<NodeId|ContextId>|null null is everyone, an empty list nobody; a context had no value when it was given */
    public ?array $subjects = null;

    public bool $isOne = false;

    /** Whether it was asked for a node that is not there. */
    public bool $isForNobody = false;

    public ?Condition $where = null;

    /** @var list<Value>|null */
    public ?array $orderBy = null;

    /** @var 'ASC'|'DESC' */
    public string $direction = 'ASC';

    /** @var list<NodeShape|Condition|list<Path>> */
    public array $minus = [];

    /** @var list<string> */
    public array $graphs = [];

    /** @var list<string>|null the names of the fields it is grouped by */
    public ?array $groupBy = null;

    public ?Condition $having = null;

    /** @var list<array{string, 'ASC'|'DESC'}> field and direction */
    public array $groupOrderBy = [];

    /** @var list<Scope> those that mean the node of the query: its own is the first, others come with field sets */
    public array $scopes;

    public function __construct(public readonly NodeShape $shape)
    {
        $this->scopes = [new Scope()];
    }

    /**
     * Whether there is no node to ask about: it was null, the list was empty, or it is a context without a value. The
     * answer is known then.
     */
    public function hasNoSubject(): bool
    {
        return $this->isForNobody || $this->subjects === [] || $this->subject instanceof ContextId && QueryContext::idOf($this->subject->name) === null;
    }
}
