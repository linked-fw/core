<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
use Linked\Model\Chain;
use Linked\Model\ComputedField;
use Linked\Model\Condition;
use Linked\Model\Count;
use Linked\Model\Field;
use Linked\Model\Operation;
use Linked\Model\Path;
use Linked\Model\PathField;
use Linked\Model\Quantifier;

/**
 * Paths of another node inside a condition on related values, like `$p` in
 * `$p->friends->some(fn ($f) => $f->name->equals($p->name))`.
 *
 * On the wire every path in such a condition starts at the member, so `$p->name` reads as `$f->name`.
 *
 * @internal
 */
final class OuterPaths
{
    /**
     * The first of them. Another node as a value is refused, as core does.
     *
     * @param bool $mayCountAll whether `Expr::count()` can be in it
     */
    public static function find(Condition $condition, Path $member, string $method, bool $mayCountAll = false): ?Path
    {
        $outer = null;
        $open = [$condition];
        while ($open !== []) {
            $next = array_pop($open);
            if ($next instanceof Operation) {
                foreach ($next->arguments as $index => $argument) {
                    if ($mayCountAll && $next->name === 'count' && $argument instanceof Path && $argument->segments === []) {
                        // Expr::count() starts at no node in particular.
                        continue;
                    }
                    if ($index > 0 && $argument instanceof Path && $argument->member !== $member->member) {
                        self::refuseNode($argument, $method);
                    }
                    $open[] = $argument;
                }
            } elseif ($next instanceof Chain) {
                array_push($open, $next->first, ...array_column($next->links, 'condition'));
            } elseif ($next instanceof Quantifier) {
                $outer ??= $next->outer;
                $open[] = $next->path;
            } elseif ($next instanceof Count) {
                $open[] = $next->path;
            } elseif ($next instanceof Path && $next->member !== $member->member) {
                $outer ??= $next;
            }
        }

        return $outer;
    }

    /** For a filter, a selection or an order of related nodes. */
    public static function refuseIn(Condition|Field $what, Path $member, string $method): void
    {
        $outer = match (true) {
            $what instanceof Condition => self::find($what, $member, $method),
            $what instanceof ComputedField => self::find($what->value, $member, $method, mayCountAll: true),
            $what instanceof PathField && $what->path->member !== $member->member => $what->path,
            default => null,
        };
        if ($outer !== null) {
            throw new QueryException(\sprintf(
                '%s cannot use %s: in a query on the wire, what is asked of related nodes only knows those nodes.',
                $method,
                self::name($outer),
            ));
        }
    }

    private static function name(Path $path): string
    {
        return $path->segments === [] ? 'the node outside it' : \sprintf('"%s" of the node outside it', $path->labels());
    }

    public static function refuseNode(Path $path, string $method): void
    {
        if ($path->last()?->isRelation() !== false) {
            throw new QueryException(\sprintf(
                '%s cannot compare with %s: in a query on the wire, a condition on related nodes only knows those nodes.',
                $method,
                self::name($path),
            ));
        }
    }

    /** For a condition that says which nodes to change: core would change others than are asked for. */
    public static function refuse(Condition $condition): Condition
    {
        $open = [$condition];
        while ($open !== []) {
            $next = array_pop($open);
            if ($next instanceof Chain) {
                array_push($open, $next->first, ...array_column($next->links, 'condition'));
            } elseif ($next instanceof Quantifier && $next->outer !== null) {
                throw new QueryException(\sprintf(
                    'This condition on related nodes uses "%s" of the node outside it. On the wire it would be read as "%1$s" of the related node, and other nodes would be changed. Select the nodes first, then name them.',
                    $next->outer->labels(),
                ));
            }
        }

        return $condition;
    }
}
