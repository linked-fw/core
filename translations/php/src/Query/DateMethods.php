<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Model\Operation;

/** @internal */
trait DateMethods
{
    public function year(): NumberExpression
    {
        return new NumberExpression($this->operation('YEAR', 'year'));
    }

    public function month(): NumberExpression
    {
        return new NumberExpression($this->operation('MONTH', 'month'));
    }

    public function day(): NumberExpression
    {
        return new NumberExpression($this->operation('DAY', 'day'));
    }

    public function hours(): NumberExpression
    {
        return new NumberExpression($this->operation('HOURS', 'hours'));
    }

    public function minutes(): NumberExpression
    {
        return new NumberExpression($this->operation('MINUTES', 'minutes'));
    }

    public function seconds(): NumberExpression
    {
        return new NumberExpression($this->operation('SECONDS', 'seconds'));
    }

    /** The offset from UTC as a duration: `PT2H`. */
    public function timezone(): StringExpression
    {
        return new StringExpression($this->operation('TIMEZONE', 'timezone'));
    }

    /** The offset from UTC as it is written: `+02:00`. */
    public function tz(): StringExpression
    {
        return new StringExpression($this->operation('TZ', 'tz'));
    }

    abstract protected function operation(string $operation, string $method, mixed ...$arguments): Operation;
}
