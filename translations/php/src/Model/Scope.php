<?php

declare(strict_types=1);

namespace Linked\Model;

/**
 * Whose node a path starts at: that of the query, or the member that a closure on related nodes is given. It is
 * nothing but itself: a path of another scope is told from the others by which object this is.
 */
final class Scope
{
    /**
     * Each once. They all mean the same node then: that of fields or conditions which were put together.
     *
     * @param list<self> ...$scopes
     *
     * @return list<self>
     */
    public static function union(array ...$scopes): array
    {
        $each = [];
        foreach (array_merge(...array_values($scopes)) as $scope) {
            $each[spl_object_id($scope)] = $scope;
        }

        return array_values($each);
    }
}
