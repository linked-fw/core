<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Model\Condition;
use Linked\Model\ContextId;
use Linked\Model\Literal;
use Linked\Model\Operation;
use Linked\Model\Path;
use Linked\Model\Value;
use Linked\Ontology\Xsd;

/**
 * Dates for properties with the datatype `xsd:date`. JSON has them as an instant in UTC. A PHP date has a time zone,
 * often that of the server: there `2024-03-01` starts on 29 February in UTC. What is written is therefore the date
 * and time that the clock of the given zone shows.
 *
 * @internal
 */
final class Days
{
    /** @param string|null $datatype of the property; with another one an instant stays what it is */
    public static function utc(\DateTimeInterface $date, ?string $datatype = Xsd::date->value): \DateTimeImmutable
    {
        $date = \DateTimeImmutable::createFromInterface($date);

        return $datatype === Xsd::date->value
            ? $date->setTimezone(new \DateTimeZone('UTC'))->modify(\sprintf('%+d seconds', $date->getOffset()))
            : $date;
    }

    /** A value for a property of days. */
    public static function in(Value $value): Value
    {
        return match (true) {
            $value instanceof Literal && $value->value instanceof \DateTimeImmutable => new Literal(self::utc($value->value)),
            $value instanceof Operation && \in_array($value->name, ['IF', 'COALESCE'], true) => new Operation($value->name, array_map(self::in(...), $value->arguments)),
            default => $value,
        };
    }

    /**
     * What a value is compared or combined with, when one of them is a day.
     *
     * @param list<Value> $values
     *
     * @return list<Value>
     */
    public static function together(array $values): array
    {
        return array_filter($values, self::isDay(...)) === [] ? $values : array_map(self::in(...), $values);
    }

    /** The condition of a filter on a property of days, in which a path without steps is the day. */
    public static function filter(Condition $condition): Condition
    {
        $filter = static function (Value $value) use (&$filter): Value {
            /** @var \Closure(Value): Value $filter */
            if (!$value instanceof Operation) {
                return $value;
            }
            $arguments = array_map($filter, $value->arguments);
            $isOfDay = array_filter($arguments, static fn(Value $argument) => $argument instanceof Path && $argument->segments === []) !== [];

            return new Operation($value->name, $isOfDay ? array_map(self::in(...), $arguments) : $arguments);
        };

        return $condition instanceof Operation ? $filter($condition) : $condition;
    }

    private static function isDay(Value $value): bool
    {
        return match (true) {
            $value instanceof Path => $value->last()?->datatype === Xsd::date->value,
            $value instanceof ContextId => $value->property?->datatype === Xsd::date->value,
            $value instanceof Operation => \in_array($value->name, ['min', 'max', 'IF', 'COALESCE'], true) && array_filter($value->arguments, self::isDay(...)) !== [],
            default => false,
        };
    }
}
