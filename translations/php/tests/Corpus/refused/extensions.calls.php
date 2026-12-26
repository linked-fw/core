<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\FieldNotes\Booking;

return [
    'set-method' => fn() => Booking::select(fn($b) => ['x' => $b->breaks->measure()]),
];
