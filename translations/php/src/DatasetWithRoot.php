<?php

declare(strict_types=1);

namespace Linked;

/** A dataset that knows under which IRI its data lives, such as `https://data.bookshop.example/`. Without this it is https://linked.cm/. */
interface DatasetWithRoot extends Dataset
{
    public function dataRoot(): string;
}
