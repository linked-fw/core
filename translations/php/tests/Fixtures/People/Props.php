<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\People;

use Linked\Ontology\Term;
use Linked\Ontology\Terms;

/** The properties of the people shapes. */
enum Props: string implements Term
{
    use Terms;

    public const NS = 'https://example.org/props/';

    case bestFriend = self::NS . 'bestFriend';
    case birthDate = self::NS . 'birthDate';
    case employeeDepartment = self::NS . 'employeeDepartment';
    case guardDogLevel = self::NS . 'guardDogLevel';
    case hasFriend = self::NS . 'hasFriend';
    case hasPet = self::NS . 'hasPet';
    case hobby = self::NS . 'hobby';
    case isRealPerson = self::NS . 'isRealPerson';
    case metricCount = self::NS . 'metricCount';
    case metricJoinedOn = self::NS . 'metricJoinedOn';
    case metricRating = self::NS . 'metricRating';
    case metricScore = self::NS . 'metricScore';
    case metricScores = self::NS . 'metricScores';
    case metricViews = self::NS . 'metricViews';
    case name = self::NS . 'name';
    case nickName = self::NS . 'nickName';
    case pluralTestProp = self::NS . 'pluralTestProp';
}
