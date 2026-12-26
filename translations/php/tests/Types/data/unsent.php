<?php

declare(strict_types=1);

use Linked\Query\CountQuery;
use Linked\Tests\Fixtures\People\Person;

// Each of these does nothing.
Person::update(['name' => 'Moa'])->for('urn:a');
Person::delete('urn:a');
Person::select(fn($p) => $p->name);

// These do something.
Person::update(['name' => 'Moa'])->for('urn:a')->exec();
Person::count();
$kept = Person::select(fn($p) => $p->name);
$given = static fn(): CountQuery => Person::select()->toCount();
