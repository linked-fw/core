<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
use Linked\Model\Chain;
use Linked\Model\Conditions;
use Linked\Model\Quantifier;

/** A condition on related nodes, alone or with others joined to it. */
final class QuantifierCondition implements Condition
{
    use ExplainsMistakes;

    /** @internal */
    public function __construct(private readonly Quantifier|Chain $condition) {}

    public function and(Condition $condition): self
    {
        return $this->join('and', $condition);
    }

    public function or(Condition $condition): self
    {
        return $this->join('or', $condition);
    }

    public function not(): self
    {
        return self::wrap(Conditions::not($this->condition));
    }

    /** @internal */
    public function toCondition(): \Linked\Model\Condition
    {
        return $this->condition;
    }

    public function __get(string $name): never
    {
        throw new QueryException(\sprintf('A condition has no property "%s".', $name));
    }

    /** @param 'and'|'or' $operator */
    private function join(string $operator, Condition $condition): self
    {
        Values::refuseNoCondition($condition, $operator . '() on ' . $this->describe(), isPart: true);
        $other = $condition->toCondition();

        return self::wrap(Conditions::join($operator, $this->condition, $other));
    }

    private static function wrap(\Linked\Model\Condition $condition): self
    {
        \assert($condition instanceof Quantifier || $condition instanceof Chain);

        return new self($condition);
    }

    protected function describe(): string
    {
        return 'a condition on related nodes';
    }
}
