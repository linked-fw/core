<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
use Linked\Model\Count;
use Linked\Model\PathField;
use Linked\Model\Quantifier;
use Linked\Model\SelectQuery;

/**
 * What a select can ask and its JSON does not say: core leaves it out, and the answer is to another question.
 *
 * @internal
 */
final class Unsaid
{
    public static function refuse(SelectQuery $query): void
    {
        /** @var list<mixed> $open */
        $open = [$query];
        while ($open !== []) {
            $next = array_pop($open);
            if (\is_array($next)) {
                array_push($open, ...array_values($next));
            } elseif ($next instanceof Quantifier && $next->outer !== null) {
                throw new QueryException(\sprintf(
                    'This condition on related nodes uses "%s" of the node outside it. Its JSON does not say so: it would be read as "%1$s" of the related node. The query was not sent. Read that value first, and compare with it.',
                    $next->outer->labels(),
                ));
            } elseif (($next instanceof Count || $next instanceof PathField && $next->isCount) && $next->path->filter !== null) {
                throw new QueryException(\sprintf(
                    'This query counts "%s" where a condition holds. Its JSON leaves out the condition, so all would be counted. The query was not sent. Select the nodes with ->where(…) and count() the list.',
                    $next->path->labels(),
                ));
            } elseif (\is_object($next) && str_starts_with($next::class, 'Linked\Model\\')) {
                $open[] = get_object_vars($next);
            }
        }
    }
}
