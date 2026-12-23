<?php

declare(strict_types=1);

namespace Linked;

/** Where queries go: a store, a server that has one, or a recording for tests. */
interface Dataset
{
    /**
     * @param string $query one query as JSON
     *
     * @return string the answer as JSON
     */
    public function send(string $query): string;
}
