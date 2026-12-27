<?php

declare(strict_types=1);

namespace Linked\Tests\Types;

use Linked\PHPStan\UnsentQueryRule;
use PHPStan\Rules\Rule;
use PHPStan\Testing\RuleTestCase;
use PHPUnit\Framework\Attributes\Test;

/** @extends RuleTestCase<UnsentQueryRule> */
final class UnsentQueryRuleTest extends RuleTestCase
{
    #[Test]
    public function a_query_that_is_not_sent_is_an_error(): void
    {
        $message = 'This query is not sent. End it with ->exec().';

        $this->analyse([__DIR__ . '/data/unsent.php'], [[$message, 9], [$message, 10], [$message, 11]]);
    }

    protected function getRule(): Rule
    {
        return new UnsentQueryRule();
    }

    public static function getAdditionalConfigFiles(): array
    {
        return [__DIR__ . '/../../extension.neon'];
    }
}
