<?php

declare(strict_types=1);

namespace Linked\Result;

use Linked\Exception\ResultException;
use Linked\Json\JsonWriter;
use Linked\NodeReference;
use Linked\Shape;

/**
 * One node of an answer, with the fields that were selected: `$row->name`, `$row->bestFriend->name`.
 *
 * A field without a value is null, or an empty list when it can have several. A field that was not selected
 * throws. The row stands for its node, so it can be given to the next query: `Person::update([…])->for($row)`.
 *
 * @template-covariant TShape of Shape = Shape
 */
final readonly class Row implements NodeReference, \JsonSerializable
{
    /**
     * @internal
     *
     * @param array<array-key, mixed>  $values
     * @param array<array-key, string> $names  other names for some of them: that of the PHP property, or the one the query gave
     * @param list<string>             $unsaid fields of which the answer does not say what they have now
     */
    public function __construct(
        private string $shape,
        private array $values,
        private array $names = [],
        private array $unsaid = [],
    ) {}

    /** The IRI of the node. The rows of a grouped select have none, and so stand for no node. */
    public function iri(): string
    {
        $id = $this->values['id'] ?? null;

        return \is_string($id) ? $id : throw new ResultException(\sprintf('This row of %s is a group, and stands for no node.', $this->shape), 'id');
    }

    public function __get(string $name): mixed
    {
        $key = $this->key($name);
        if (\in_array($key, $this->unsaid, true)) {
            throw new ResultException(\sprintf('Values were added to or removed from "%s" of this %s, and the answer does not say which it has now. Read the node again.', $name, $this->shape), $name);
        }
        if (\array_key_exists($key, $this->values)) {
            return $this->values[$key];
        }

        throw new ResultException(\sprintf(
            'This row of %s has no "%s": the query did not select it. It has: %s.',
            $this->shape,
            $name,
            implode(', ', array_keys($this->values)),
        ), $name);
    }

    /** Whether it was selected and has a value. */
    public function __isset(string $name): bool
    {
        return isset($this->values[$this->key($name)]);
    }

    /** @return array<array-key, mixed> the fields by the names the answer has them under, with rows as arrays in turn */
    public function toArray(): array
    {
        return array_map(self::plain(...), $this->values);
    }

    /** @return array<array-key, mixed> as {@see toArray()}, with dates and terms as text */
    public function jsonSerialize(): array
    {
        $values = $this->toArray();
        array_walk_recursive($values, static function (mixed &$value): void {
            $value = match (true) {
                $value instanceof \DateTimeInterface => JsonWriter::date($value),
                $value instanceof NodeReference => ['id' => $value->iri()],
                default => $value,
            };
        });

        return $values;
    }

    private function key(string $name): string
    {
        return \array_key_exists($name, $this->values) ? $name : $this->names[$name] ?? $name;
    }

    private static function plain(mixed $value): mixed
    {
        return match (true) {
            $value instanceof self => $value->toArray(),
            \is_array($value) => array_map(self::plain(...), $value),
            default => $value,
        };
    }
}
