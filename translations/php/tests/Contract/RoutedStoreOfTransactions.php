<?php

declare(strict_types=1);

namespace Linked\Tests\Contract;

use Linked\TransactionDataset;

class RoutedStoreOfTransactions extends RoutedStore implements TransactionDataset
{
    public function init(): void {}

    public function beginTransaction(): string
    {
        $id = $this->exchanges->ask($this->name, 'beginTransaction');

        return \is_string($id) ? $id : throw new \UnexpectedValueException('No id');
    }

    public function commit(string $transaction): void
    {
        $this->exchanges->ask($this->name, 'commit', transaction: $transaction);
    }

    public function rollback(string $transaction): void
    {
        $this->exchanges->ask($this->name, 'rollback', transaction: $transaction);
    }
}
