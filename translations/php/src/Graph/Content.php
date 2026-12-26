<?php

declare(strict_types=1);

namespace Linked\Graph;

use Linked\Exception\QueryException;
use Linked\Json\JsonObject;

/** The triples of a graph as text. */
final readonly class Content
{
    private const MEDIA_TYPES = ['text/turtle', 'application/n-triples'];

    private function __construct(
        private string $mediaType,
        private string $text,
        private bool $isTextFirst = false,
    ) {}

    public static function turtle(string $text): self
    {
        return new self('text/turtle', $text);
    }

    public static function nTriples(string $text): self
    {
        return new self('application/n-triples', $text);
    }

    /**
     * Content that is an array already, like what was read from JSON. Its two keys are written in the order they have.
     *
     * @param array{mediaType: string, text: string} $content
     */
    public static function of(array $content): self
    {
        $keys = array_keys($content);
        sort($keys);
        // @phpstan-ignore function.alreadyNarrowedType (for who does not analyse)
        if ($keys !== ['mediaType', 'text'] || !\is_string($content['text']) || !\in_array($content['mediaType'], self::MEDIA_TYPES, true)) {
            throw new QueryException('The content of a graph is [\'mediaType\' => …, \'text\' => …], where the type is text/turtle or application/n-triples.');
        }

        return new self($content['mediaType'], $content['text'], array_key_first($content) === 'text');
    }

    /** @internal */
    public function toObject(): JsonObject
    {
        return new JsonObject($this->isTextFirst
            ? ['text' => $this->text, 'mediaType' => $this->mediaType]
            : ['mediaType' => $this->mediaType, 'text' => $this->text]);
    }
}
