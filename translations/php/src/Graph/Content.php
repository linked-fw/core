<?php

declare(strict_types=1);

namespace Linked\Graph;

use Linked\Json\JsonObject;

/** The triples of a graph as text. */
final readonly class Content
{
    private function __construct(
        private string $mediaType,
        private string $text,
    ) {}

    public static function turtle(string $text): self
    {
        return new self('text/turtle', $text);
    }

    public static function nTriples(string $text): self
    {
        return new self('application/n-triples', $text);
    }

    /** @internal */
    public function toObject(): JsonObject
    {
        return new JsonObject(['mediaType' => $this->mediaType, 'text' => $this->text]);
    }
}
