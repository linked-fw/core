<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Ontology\Term;
use Linked\Ontology\Terms;

/** The terms of the field notes. */
enum Field: string implements Term
{
    use Terms;

    public const NS = 'https://example.org/field/';

    case CC0 = self::NS . 'CC0';
    case CC_BY = self::NS . 'CC-BY';
    case FieldPress = self::NS . 'FieldPress';
    case Habitat = self::NS . 'Habitat';
    case Mark = self::NS . 'Mark';
    case a = self::NS . 'a';
    case a_b = self::NS . 'a/b';
    case about = self::NS . 'about';
    case active = self::NS . 'active';
    case alias = self::NS . 'alias';
    case amount = self::NS . 'amount';
    case author = self::NS . 'author';
    case b = self::NS . 'b';
    case binary = self::NS . 'binary';
    case blank = self::NS . 'blank';
    case broader = self::NS . 'broader';
    case c = self::NS . 'c';
    case code = self::NS . 'code';
    case contact = self::NS . 'contact';
    case contributor = self::NS . 'contributor';
    case createdAt = self::NS . 'createdAt';
    case dashed = self::NS . 'dashed';
    case day = self::NS . 'day';
    case defaults = self::NS . 'defaults';
    case digits = self::NS . 'digits';
    case edge = self::NS . 'edge';
    case embargo = self::NS . 'embargo';
    case empty = self::NS . 'empty';
    case ends_with_ = self::NS . 'ends-with.';
    case entry = self::NS . 'entry';
    case exact = self::NS . 'exact';
    case extra = self::NS . 'extra';
    case flag = self::NS . 'flag';
    case folded = self::NS . 'folded';
    case habitat = self::NS . 'habitat';
    case has = self::NS . 'has';
    case heading = self::NS . 'heading';
    case iri = self::NS . 'iri';
    case keyword = self::NS . 'keyword';
    case legacyId = self::NS . 'legacyId';
    case letter = self::NS . 'letter';
    case level = self::NS . 'level';
    case license = self::NS . 'license';
    case lid = self::NS . 'lid';
    case line = self::NS . 'line';
    case lineEndEscaped = self::NS . 'lineEndEscaped';
    case lineEnds = self::NS . 'lineEnds';
    case listed = self::NS . 'listed';
    case location = self::NS . 'location';
    case mainTopic = self::NS . 'mainTopic';
    case mark = self::NS . 'mark';
    case moment = self::NS . 'moment';
    case named = self::NS . 'named';
    case narrowed = self::NS . 'narrowed';
    case opensAt = self::NS . 'opensAt';
    case point = self::NS . 'point';
    case position = self::NS . 'position';
    case published = self::NS . 'published';
    case publishedOn = self::NS . 'publishedOn';
    case publisher = self::NS . 'publisher';
    case rating = self::NS . 'rating';
    case reference = self::NS . 'reference';
    case related = self::NS . 'related';
    case remark = self::NS . 'remark';
    case remarks = self::NS . 'remarks';
    case scope = self::NS . 'scope';
    case section = self::NS . 'section';
    case seenOn = self::NS . 'seenOn';
    case single = self::NS . 'single';
    case slash = self::NS . 'slash';
    case slashEscaped = self::NS . 'slashEscaped';
    case slashInClass = self::NS . 'slashInClass';
    case source = self::NS . 'source';
    case stage = self::NS . 'stage';
    case stated = self::NS . 'stated';
    case status = self::NS . 'status';
    case stop = self::NS . 'stop';
    case subsection = self::NS . 'subsection';
    case subtitle = self::NS . 'subtitle';
    case tag = self::NS . 'tag';
    case text = self::NS . 'text';
    case texts = self::NS . 'texts';
    case title = self::NS . 'title';
    case topic = self::NS . 'topic';
    case topicName = self::NS . 'topicName';
    case unit = self::NS . 'unit';
    case unlimited = self::NS . 'unlimited';
    case updatedAt = self::NS . 'updatedAt';
    case whole = self::NS . 'whole';
    case wholes = self::NS . 'wholes';
    case word = self::NS . 'word';
    case wordCount = self::NS . 'wordCount';
}
