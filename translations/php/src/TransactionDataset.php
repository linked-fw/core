<?php

declare(strict_types=1);

namespace Linked;

/**
 * A dataset that may hold transactions. It does when {@see supports()} names {@see QueryFeature::Transactions};
 * then the queries of one come with its id in their JSON, as `txId`.
 */
interface TransactionDataset extends Dataset
{
    /** Finds out what it supports, if it has to ask. Called before its first query in a transaction; it may be called again. */
    public function init(): void;

    /** Opens a transaction, and gives its id. */
    public function beginTransaction(): string;

    public function commit(string $transaction): void;

    public function rollback(string $transaction): void;
}
