<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\People;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Ontology\Xsd;
use Linked\Shape;

#[LinkedShape(targetClass: Types::Metric)]
final class Metric extends Shape
{
    #[LiteralProperty(path: Props::metricScore, datatype: Xsd::decimal)]
    public ?float $score;

    #[LiteralProperty(path: Props::metricRating)]
    public ?float $rating;

    #[LiteralProperty(path: Props::metricViews, datatype: Xsd::long)]
    public ?int $views;

    #[LiteralProperty(path: Props::metricCount)]
    public ?int $count;

    #[LiteralProperty(path: Props::metricJoinedOn, datatype: Xsd::date)]
    public ?\DateTimeImmutable $joinedOn;

    /** @var list<float> */
    #[LiteralProperty(path: Props::metricScores, datatype: Xsd::decimal)]
    public array $scores;
}
