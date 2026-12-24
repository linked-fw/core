<?php

declare(strict_types=1);

namespace Linked\Tests\Corpus;

use Linked\Meta\NodeShape as Known;
use Linked\Node;
use Linked\NodeDescription;
use Linked\RdfList;
use Linked\Shacl\NodeShape;
use Linked\Shapes;
use Linked\Tests\Fixtures\People\Person;

/** A node of the example data. */
function entity(string $name): Node
{
    return new Node('linked://tmp/entities/' . $name);
}

/** A name of the field notes. */
function field(string $name): Node
{
    return new Node('https://example.org/field/' . $name);
}

/**
 * The shape that the contract gives as data, `shapes-layer.json#data`: with what a declaration cannot say.
 *
 * @return NodeDescription<NodeShape>
 */
function extendedShape(): NodeDescription
{
    $iri = 'https://linked.cm/shape/field-notes/Extended';
    $notes = static fn(string $name) => new Node('https://linked.cm/shape/field-notes/' . $name);
    $shacl = static fn(string $name) => new Node('http://www.w3.org/ns/shacl#' . $name);

    return NodeShape::node([
        'id' => $iri,
        'targetClass' => field('Extended'),
        'extends' => $notes('Entry'),
        'dependent' => true,
        'sharedTargetClass' => true,
        'closed' => false,
        'name' => 'Extended entry',
        'targetSubjectsOf' => [field('extends'), field('code')],
        'deactivated' => false,
        'message' => ['Not an extended entry', 'Zie de "regels"'],
        'severity' => $shacl('Warning'),
        'andShapes' => RdfList::of([$notes('Topic'), $notes('Entry')], base: $iri . '.and'),
        'xoneShapes' => RdfList::of([$notes('Section')], base: $iri . '.xone'),
        'notShape' => $notes('Route'),
        'properties' => [
            [
                'id' => $iri . '.summary',
                'path' => field('summary'),
                'label' => 'summary',
                'nodeKind' => $shacl('Literal'),
                'minCount' => 0,
                'pattern' => '^\S',
                'flags' => 'i',
                'languageIn' => RdfList::of(['nl', 'en-GB'], base: $iri . '.summary.languageIn'),
                'uniqueLang' => true,
                'qualifiedMinCount' => 1,
                'deactivated' => true,
                'message' => ['No summary'],
                'severity' => $shacl('Info'),
                'properties' => [$notes('Entry.code')],
            ],
            [
                'id' => $iri . '.nothing',
                'path' => field('nothing'),
                'label' => 'nothing',
                'in' => [],
                'languageIn' => RdfList::of([]),
            ],
        ],
    ]);
}

/**
 * The other shape that the contract gives as data: with empty texts and lists, `false` and 0.
 *
 * @return NodeDescription<NodeShape>
 */
function sparseShape(): NodeDescription
{
    $iri = 'https://linked.cm/shape/field-notes/Sparse';

    return NodeShape::node([
        'id' => $iri,
        'targetClass' => field('Sparse'),
        'description' => '',
        'dependent' => false,
        'sharedTargetClass' => false,
        'closed' => false,
        'ignoredProperties' => [],
        'name' => '',
        'targetSubjectsOf' => [],
        'deactivated' => false,
        'message' => [],
        'andShapes' => RdfList::of([]),
        'xoneShapes' => RdfList::of([]),
        'properties' => [
            [
                'id' => $iri . '.texts',
                'path' => field('texts'),
                'label' => 'texts',
                'name' => '',
                'description' => '',
                'defaultValue' => '',
                'hasValue' => '',
                'pattern' => '',
                'flags' => '',
                'in' => [''],
                'languageIn' => RdfList::of([''], base: $iri . '.texts.languageIn'),
                'message' => [''],
            ],
            ['id' => $iri . '.lists', 'path' => field('lists'), 'label' => 'lists', 'in' => [], 'languageIn' => RdfList::of([]), 'message' => [], 'properties' => []],
            [
                'id' => $iri . '.marks',
                'path' => field('marks'),
                'label' => 'marks',
                'displayHidden' => false,
                'contains' => false,
                'uniqueLang' => false,
                'deactivated' => false,
                'defaultValue' => false,
                'hasValue' => false,
            ],
            [
                'id' => $iri . '.counts',
                'path' => field('counts'),
                'label' => 'counts',
                'minCount' => 0,
                'maxCount' => 0,
                'order' => 0,
                'displayRank' => 0,
                'minLength' => 0,
                'maxLength' => 0,
                'minInclusive' => 0,
                'maxInclusive' => 0,
                'qualifiedMinCount' => 0,
                'defaultValue' => 0,
            ],
        ],
    ]);
}

/** @return Known<Person> a shape found by its IRI, of which the test knows the class */
function personByIri(): Known
{
    $shape = Shapes::byIri('https://linked.cm/shape/core/Person');
    \assert($shape->class === Person::class);

    return $shape;
}
