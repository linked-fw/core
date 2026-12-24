<?php

declare(strict_types=1);

namespace Linked\PHPStan;

use Linked\Query\Query;
use PhpParser\Node;
use PhpParser\Node\Expr\MethodCall;
use PhpParser\Node\Expr\StaticCall;
use PhpParser\Node\Stmt\Expression;
use PHPStan\Analyser\Scope;
use PHPStan\Rules\Rule;
use PHPStan\Rules\RuleErrorBuilder;
use PHPStan\Type\ObjectType;

/**
 * A query that is a statement of its own does nothing: `Book::update([…])->for($book);`.
 *
 * @implements Rule<Expression>
 */
final class UnsentQueryRule implements Rule
{
    public function getNodeType(): string
    {
        return Expression::class;
    }

    public function processNode(Node $node, Scope $scope): array
    {
        if (!$node->expr instanceof MethodCall && !$node->expr instanceof StaticCall) {
            return [];
        }
        $type = $scope->getType($node->expr);

        return $type->getObjectClassNames() === [] || !(new ObjectType(Query::class))->isSuperTypeOf($type)->yes() ? [] : [RuleErrorBuilder::message('This query is not sent. End it with ->exec().')->identifier('linked.unsentQuery')->build()];
    }
}
