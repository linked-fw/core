<?php

declare(strict_types=1);

namespace Linked\Tests\Tool;

use Linked\Shapes;
use Linked\Tests\Fixtures\People\Dog;
use Linked\Tests\Fixtures\People\Person;
use Linked\Tool\IdeHelper;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

final class IdeHelperTest extends TestCase
{
    #[Test]
    public function it_lists_the_properties_of_every_shape(): void
    {
        $file = IdeHelper::render([Shapes::of(Person::class), Shapes::of(Dog::class)]);
        [, $one, $many, $context, , $row] = explode("\n/**\n", $file);

        self::assertStringContainsString(' * @property-read DateExpression $birthDate Person', $one);
        self::assertStringContainsString(' * @property-read Many<\Linked\Tests\Fixtures\People\Person> $friends Person', $one);
        self::assertStringContainsString('$label Person, Dog', $one);
        self::assertStringContainsString("\nclass One {}", $one);
        self::assertStringContainsString(' * @property-read LiteralSet<mixed, DateExpression> $birthDate Person', $many);
        self::assertStringContainsString(' * @property-read ContextNode<\Linked\Tests\Fixtures\People\Pet> $firstPet Person', $context);
        self::assertStringContainsString(' * @property-read \DateTimeImmutable|null $birthDate Person', $row);
        self::assertStringContainsString(' * @property-read list<Row<\Linked\Tests\Fixtures\People\Person>> $friends Person', $row);
        self::assertStringContainsString("\nclass Row {}", $row);
        self::assertNotSame([], \PhpToken::tokenize($file, \TOKEN_PARSE));
    }
}
