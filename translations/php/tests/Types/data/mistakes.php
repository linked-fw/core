<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\People\Person;

use function PHPStan\Testing\assertType;

// What is not there has no type, and is an error in the program of whoever writes it.
Person::select(function ($p) {
    assertType('*ERROR*', $p->nope);
    assertType('*ERROR*', $p->birthDate->plus(1));
    assertType('*ERROR*', $p->friends->guardDogLevel);

    return $p->name;
});

Article::select(function ($a) {
    assertType('*ERROR*', $a->topics->name);
    assertType('*ERROR*', $a->keywords->equals('x'));

    return $a->title;
});
