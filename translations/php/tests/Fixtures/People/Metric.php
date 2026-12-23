<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\People;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Datatype;
use Linked\Node;
use Linked\Shape;

#[LinkedShape(targetClass: Vocabulary::TYPES . 'Metric')]
final class Metric extends Shape
{
    #[Property(path: new Node(Vocabulary::PROPS . 'metricScore'), datatype: Datatype::Decimal)]
    public ?float $score;

    #[Property(path: new Node(Vocabulary::PROPS . 'metricRating'))]
    public ?float $rating;

    #[Property(path: new Node(Vocabulary::PROPS . 'metricViews'), datatype: Datatype::Long)]
    public ?int $views;

    #[Property(path: new Node(Vocabulary::PROPS . 'metricCount'))]
    public ?int $count;

    #[Property(path: new Node(Vocabulary::PROPS . 'metricJoinedOn'), datatype: Datatype::Date)]
    public ?\DateTimeImmutable $joinedOn;

    /** @var list<float> */
    #[Property(path: new Node(Vocabulary::PROPS . 'metricScores'), datatype: Datatype::Decimal)]
    public array $scores;
}
