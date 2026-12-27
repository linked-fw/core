<?php

declare(strict_types=1);

namespace Linked\Tests\Query;

use Linked\Query\Expr;
use Linked\Query\QueryContext;
use Linked\Testing\RecordingDataset;
use Linked\Tests\Fixtures\People\Metric;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/** A day is the day that was written down, wherever the program runs. */
final class DaysTest extends TestCase
{
    private string $zone;

    protected function setUp(): void
    {
        $this->zone = date_default_timezone_get();
    }

    protected function tearDown(): void
    {
        date_default_timezone_set($this->zone);
        QueryContext::clear();
    }

    /** @return iterable<string, array{string}> */
    public static function zones(): iterable
    {
        yield 'east' => ['Europe/Amsterdam'];
        yield 'west' => ['America/Los_Angeles'];
        yield 'far east' => ['Pacific/Kiritimati'];
    }

    #[Test]
    #[DataProvider('zones')]
    public function a_day_stays_that_day(string $zone): void
    {
        date_default_timezone_set($zone);
        $day = new \DateTime('2024-03-01');
        QueryContext::set('metric', 'urn:m', Metric::class);
        $queries = [
            Metric::create(['joinedOn' => $day]),
            Metric::update(['joinedOn' => $day])->for('urn:m'),
            Metric::update(fn($m) => ['joinedOn' => Expr::ifThen($m->count->gt(1), $day, $m->joinedOn->defaultTo($day))])->for('urn:m'),
            Metric::select(fn($m) => $m->joinedOn)->where(fn($m) => $m->joinedOn->equals($day)),
            Metric::select(fn($m) => $m->joinedOn)->where(fn($m) => $m->joinedOn->gt($day)->and($m->joinedOn->oneOf([$day]))),
            Metric::select(fn($m) => $m->joinedOn)->where(fn($m) => $m->joinedOn->notEquals($day)->or($m->joinedOn->notOneOf([$day]))),
            Metric::select(fn($m) => ['d' => Expr::firstDefined($m->joinedOn, $day)]),
            Metric::select(fn($m) => $m->joinedOn->where(fn($d) => $d->lt($day)->and($d->notEquals($day))->not())),
            Metric::select(fn($m) => $m->joinedOn)->where(fn() => QueryContext::get('metric', Metric::class)->joinedOn->equals($day)),
            Metric::select(fn($m) => ['n' => $m->count, 'last' => $m->joinedOn->max()])->groupBy('n')->having('last', fn($last) => $last->gte($day)),
            Metric::deleteWhere(fn($m) => $m->joinedOn->lt($day)),
        ];
        foreach ($queries as $query) {
            preg_match_all('/"@date":"([^"]+)"/', $query->toJson(), $dates);
            self::assertSame(['2024-03-01T00:00:00.000Z'], array_values(array_unique($dates[1])), $query->toJson());
        }
    }

    #[Test]
    #[DataProvider('zones')]
    public function it_is_read_as_that_day(string $zone): void
    {
        date_default_timezone_set($zone);
        foreach (['"2024-03-01"', '"2024-03-01+02:00"', '"2024-03-01Z"', '{"__dt":"2024-03-01T00:00:00.000Z"}', '"2024-03-01T00:00:00.000Z"'] as $answer) {
            $row = Metric::select(fn($m) => $m->joinedOn)->for('urn:m')->exec(new RecordingDataset('{"id":"urn:m","joinedOn":' . $answer . '}'));

            self::assertSame('2024-03-01 00:00 +00:00', $row?->joinedOn?->format('Y-m-d H:i P'), $answer);
            self::assertStringContainsString('"2024-03-01T00:00:00.000Z"', (string) json_encode($row), $answer);
        }
    }

    #[Test]
    public function the_time_of_day_is_kept_as_the_format_wants(): void
    {
        $query = Metric::create(['joinedOn' => new \DateTimeImmutable('2024-03-01T23:30:00-08:00')]);

        self::assertStringContainsString('{"@date":"2024-03-01T23:30:00.000Z"}', $query->toJson());
    }

    #[Test]
    public function dates_far_away_come_back(): void
    {
        foreach (['-000044-03-15T00:00:00.000Z' => -44, '+012024-03-01T00:00:00.000Z' => 12024, '0001-01-01T00:00:00.000Z' => 1] as $text => $year) {
            $row = Metric::select(fn($m) => $m->joinedOn)->for('urn:m')->exec(new RecordingDataset('{"id":"urn:m","joinedOn":{"__dt":"' . $text . '"}}'));

            self::assertSame($year, (int) $row?->joinedOn?->format('Y'), $text);
            self::assertStringContainsString('"' . $text . '"', (string) json_encode($row));
            self::assertStringContainsString('{"@date":"' . $text . '"}', Metric::create(['joinedOn' => $row?->joinedOn])->toJson());
        }
    }
}
