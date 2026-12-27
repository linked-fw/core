<?php

declare(strict_types=1);

namespace Linked\Tests\Contract;

use Linked\DatasetWithRoot;

final class RoutedStoreWithRoot extends RoutedStoreOfAll implements DatasetWithRoot
{
    public string $root = '';

    public function dataRoot(): string
    {
        return $this->root;
    }
}
