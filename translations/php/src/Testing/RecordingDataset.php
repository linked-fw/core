<?php

declare(strict_types=1);

namespace Linked\Testing;

use Linked\Dataset;

/** Keeps the queries it is sent, and gives the answers it was given. For tests. */
final class RecordingDataset implements Dataset
{
    /** @var list<string> the queries as JSON, in the order they came */
    public array $sent = [];

    /** @var list<string> */
    private array $answers;

    /** @param string ...$answers JSON, one for each query; when they run out, `null` */
    public function __construct(string ...$answers)
    {
        $this->answers = array_values($answers);
    }

    public function send(string $query): string
    {
        $this->sent[] = $query;

        return array_shift($this->answers) ?? 'null';
    }
}
