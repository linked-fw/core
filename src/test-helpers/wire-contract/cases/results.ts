/** The `results` layer: what a server answers, and the value a library makes of it. */
import {Metric, Person, Pet} from '../../query-fixtures';
import {Article} from '../shapes';
import {type DataFeature, dataFeature} from '../define';
import type {ResultCaseDefinition} from '../results';
import {Dog, entity, field, Topic} from './common';

const at = (id: string) => entity(id).id;

/** The data every case reads. No node has a class that is a subclass of another shape asked for: stores differ in whether they find it. */
const seed: (() => {toJSON(): unknown})[] = [
  () => Dog.create({id: at('d1'), guardDogLevel: 3, bestFriend: entity('d2')} as any),
  () => Pet.create({id: at('d2')} as any),
  () =>
    Person.create({
      id: at('p1'),
      name: 'Semmy',
      hobby: 'Chess',
      nickNames: ['Sem', 'S'],
      birthDate: new Date('1990-05-17T08:30:00.250Z'),
      isRealPerson: true,
      bestFriend: entity('p2'),
      friends: [entity('p2'), entity('p3')],
      pets: [entity('d1')],
    } as any),
  () => Person.create({id: at('p2'), name: 'Moa', hobby: 'Jogging', isRealPerson: false, bestFriend: entity('p3'), friends: [entity('p3')], pets: [entity('d2')]} as any),
  () => Person.create({id: at('p3'), name: 'Jinx', hobby: 'Chess', birthDate: new Date('1985-01-01T00:00:00Z')} as any),
  () => Person.create({id: at('p4'), name: 'Zoë "Q" 😀'} as any),
  () =>
    Metric.create({
      id: at('m1'),
      score: 4.5,
      rating: 1.5e-7,
      views: 9007199254740991,
      count: 12,
      joinedOn: new Date('2024-02-29'),
      scores: [1, 2.5, -0.25],
    } as any),
  () => Metric.create({id: at('m2'), score: 10, rating: 1e21, count: 0} as any),
  () => Topic.create({id: at('t1'), name: 'Birds'} as any),
  () =>
    Article.create({
      id: at('a1'),
      code: 'NL-12',
      title: 'Birds of the delta',
      status: 'draft',
      rating: 4,
      wordCount: 1200,
      tags: ['delta', 'birds'],
      published: false,
      publishedOn: new Date('2024-03-01'),
      embargo: '14:30:00.250Z',
      author: entity('p1'),
      topics: [entity('t1')],
      license: field('CC0'),
      publisher: field('FieldPress'),
      keywords: ['b', 'a', 'b'],
      contributors: [entity('p2'), entity('p1')],
      references: ['Atlas', entity('p1'), 'Atlas'],
      related: [entity('a2')],
    } as any),
  () => Article.create({id: at('a2'), code: 'NL-13', title: 'Dikes', publisher: field('FieldPress')} as any),
];

export const seedQueries = (): string[] => seed.map((build) => JSON.stringify(build().toJSON()));

const result = (id: string, title: string, query: string, note?: string): ResultCaseDefinition => ({id, title, query, note});

/** An answer core's stores do not give. Either `value` or `misfit` says what a library makes of it. */
const madeUp = (
  id: string,
  title: string,
  query: string,
  authored: ResultCaseDefinition['authored'],
  note?: string,
): ResultCaseDefinition => ({id, title, query, authored, note});

const NAME_LOST = 'The name in the query is not in the answer: core names a relation by its property.';
const LIBRARY_RULE = 'A rule of the libraries. Core hands the answer on as it is.';

const row = (id: string, fields: object) => ({id: at(id), ...fields});

export const resultFeatures: DataFeature<ResultCaseDefinition>[] = [
  dataFeature('results.fields', 'Selected fields', [
    result('nothing', 'no field: the ids', 'select.fields/none'),
    result('one', 'one text', 'select.fields/literal'),
    result('several', 'texts, a date and a boolean, some missing', 'select.fields/literals'),
    result('multi-valued', 'a multi-valued property is a list, empty without values', 'select.fields/literal-set'),
    result('relation', 'a relation to one node is `{id}`, or `null`', 'select.fields/relation'),
    result('relation-set', 'a relation to several nodes', 'select.fields/relation-set'),
    result('every-datatype', 'decimal, double, long, integer, date, and a list of decimals', 'select.fields/every-datatype'),
    result('all', 'every property', 'select.all/shape'),
    result('all-datatypes', 'every property of the shape with all datatypes', 'select.all/builder'),
    result('list', 'a list property keeps its order and repeats', 'select.fields/list'),
    result('type', 'the types of a node', 'select.type/subject'),
    result('subject', 'the node itself as a field', 'select.object/subject'),
  ]),
  dataFeature('results.labels', 'The keys of a row', [
    result('names', 'a name replaces the label', 'select.object/names'),
    result('order', 'the keys keep the order of the fields', 'select.object/key-order'),
    result('unusual', 'spaces, quotes and letters of any script', 'select.object/unusual-keys', 'Of a name with a dot core keeps the part after the last one: `a.b` answers as `b`.'),
    result('relation', 'a name on a relation that is selected itself', 'select.object/relation'),
    result('path', 'a name on a path names its last step', 'select.object/nested'),
    result('subselect', 'a name on a sub-select', 'select.subselect/named', NAME_LOST),
    result('filtered', 'a name on a filtered relation', 'select.inline-filter/named', NAME_LOST),
    result('computed', 'a computed field without a name is `expr`', 'expr.fields/unnamed'),
    result('computed-named', 'a computed field with a name', 'expr.fields/named'),
    result('size', 'a number of values without a name has the label of the property', 'select.size/two'),
    result('size-named', 'a number of values with a name', 'select.size/named'),
  ]),
  dataFeature('results.nested', 'Paths and sub-selects', [
    result('path', 'a path gives a row in a row', 'select.fields/nested'),
    result('path-set', 'a path through several nodes gives a list of rows', 'select.fields/nested-set'),
    result('deep', 'three relations', 'select.fields/deep'),
    result('mixed', 'the same relation as a field and as a path', 'select.fields/mixed', 'Fields of the subject come before nested rows, whatever the order in the query.'),
    result('subselect', 'a sub-select', 'select.subselect/list'),
    result('subselect-single', 'a sub-select of a relation to one node', 'select.subselect/single-valued'),
    result('subselect-deep', 'sub-selects in sub-selects', 'select.subselect/nested'),
    result('subselect-dates', 'a date in a nested row', 'select.combinations/subselect-three'),
    result('subselect-one', 'one row with a sub-select', 'select.combinations/subselect-one'),
    result('siblings', 'two sub-selects next to a field', 'select.subselect/siblings'),
    result('empty', 'a sub-select without fields: the ids', 'select.subselect/empty'),
    result('filtered', 'a filter leaves an empty list', 'select.inline-filter/subselect'),
    result('filtered-text', 'a filter on a text leaves `null`', 'select.inline-filter/literal'),
    result('cast', 'a cast adds the fields of the subclass', 'select.cast/subselect'),
    result('size', 'a number of values in a sub-select', 'select.size/subselect'),
    result('list', 'a list property of a nested row', 'select.fields/list-nested'),
    result('computed', 'a computed field stands on its member', 'expr.fields/subselect'),
    result('computed-path', 'a computed field over a relation that is missing is `null`', 'expr.fields/nested-path'),
    result('size-filtered', 'the number of values a filter keeps', 'select.inline-filter/count'),
    result('size-filtered-beside', 'beside the number of all of them', 'select.inline-filter/count-named'),
    result('size-filtered-subselect', 'in a sub-select', 'select.inline-filter/count-subselect'),
  ]),
  dataFeature('results.conditions', 'What a missing value and a count mean in a condition', [
    result('not', 'a comparison with a missing value is false, so `not` holds', 'where.logic/not-and'),
    result('not-or', 'also around an `or`', 'where.logic/not-or'),
    result('every', '`every` fails for a member without the value, and holds without members', 'where.quantifiers/filtered-every'),
    result('every-members', 'without a filter', 'where.quantifiers/every'),
    result('or', 'an `or` finds a node that has only one of the values', 'where.logic/boolean-property-nested'),
    result('size', 'a count beside another condition', 'where.size/second'),
    result('size-not', 'negated: a node without values has the count 0', 'where.size/not'),
    result('size-argument', 'a property compared with a count', 'where.size/argument'),
    result('size-minus', 'left out by a count', 'select.minus/size'),
    result('where-twice', 'several `where` calls all hold', 'select.builder/where-quantifier'),
  ]),
  dataFeature('results.rows', 'One row, some rows, none', [
    result('for', '`.for` gives a row and not a list', 'select.target/reference'),
    result('for-no-match', '`.for` without a match is `null`', 'select.target/string'),
    result('for-all', 'several subjects', 'select.target/several'),
    result('for-all-no-match', 'a subject that is not there has no row', 'select.target/several-strings'),
    result('one', '`.one` of a sorted select', 'select.target/one-filtered'),
    result('none', 'no match is an empty list', 'select.combinations/named-where-mixed'),
    result('sorted', 'sorted rows keep the order of the answer', 'select.sort/descending'),
  ]),
  dataFeature('results.grouped', 'Grouped rows', [
    result('count', 'no `id`; a key without a value is `null`', 'group-by/count'),
    result('two-keys', 'two keys', 'group-by/two-keys'),
    result('relation-key', 'a node as key is `{id}`', 'group-by/relation-key'),
    result('dates', 'the first and the last date', 'group-by/min-max'),
    result('ordered', 'in the order that was asked', 'group-by/order'),
    result('number-key', 'a number as key', 'group-by/cast-key'),
    result('computed', 'a computed number', 'group-by/arithmetic'),
    result('key-only', 'keys alone', 'group-by/key-only'),
    result('nested-key', 'a key of another node', 'group-by/nested-key'),
    result('set-key', 'a multi-valued key: a member counts in each of its groups', 'group-by/set-key'),
    result('subject-key', 'the node itself as key', 'group-by/subject-key'),
    result('size', 'a number of values', 'group-by/size'),
    result('max', 'the last date alone', 'group-by/max'),
    result('having', 'a condition on the groups', 'group-by/having'),
    result('having-none', 'no group left', 'group-by/having-date'),
    result('list', 'sorted by several fields', 'group-by/order-list'),
  ]),
  dataFeature('results.min-max', 'The smallest and the largest value of a node', [
    result('texts', 'of texts; `null` without values', 'expr.aggregates/min'),
    result('numbers', 'of decimals', 'expr.aggregates/min-max'),
    result('largest', 'the largest alone', 'expr.aggregates/max'),
    result('single', 'of a property with one value', 'expr.aggregates/min-single'),
    result('where', 'in a condition', 'expr.aggregates/where'),
  ]),
  dataFeature('results.scalars', 'Count and ask', [
    result('count', 'a count is a number', 'count/shape'),
    result('count-none', 'nothing to count', 'count/graphs'),
    result('ask', 'an ask is a boolean', 'ask/by-id'),
    result('ask-no', 'a node that is not there', 'ask/by-string'),
    result('ask-shapeless', 'without a shape', 'ask/shapeless'),
    result('computed', 'a computed number, here a double', 'expr.arithmetic/other-property'),
    result('computed-year', 'a computed value without its input is `null`', 'expr.date/year'),
    result('computed-boolean', 'computed booleans', 'expr.type/is-iri'),
  ]),
  dataFeature('results.writes', 'What a write answers', [
    result('create', 'the new node: its id and the fields as they were given', 'create/with-id'),
    result('create-prefixed', 'nested nodes, and ids as they were written', 'create/prefixed-ids'),
    result('update', 'the fields that were given', 'update/several'),
    result('update-date', 'a date comes back as it was given', 'update/date'),
    result('update-unset', 'a field that was cleared is `null`', 'update/unset-null'),
    result('update-replace', 'a list that was replaced', 'update/replace-set'),
    result('update-replace-texts', 'a list of texts that was replaced', 'update/replace-literals'),
    result('update-empty', 'a list that was emptied', 'update/replace-empty'),
    result('update-add-remove', 'members that were added and removed: both, always as lists', 'update.set-change/both'),
    result('update-computed', 'a computed field is `null`: the new value is not read back', 'update.expression/mixed'),
    result('update-no-match', 'a node that is not there: the same answer, nothing is written', 'update/string-id'),
    result('update-all', 'an update of every match has the empty id', 'update.bulk/all'),
    result('update-list', 'an ordered list', 'mutation.lists/mixed'),
    result('upsert', 'an upsert answers like an update', 'upsert/one'),
    result('delete', 'the ids that were given', 'delete/several'),
    result('delete-no-match', 'also those that are not there', 'delete/string'),
    result('delete-all', 'a delete of every node counts nothing', 'delete/all'),
    result('delete-where', 'nor does one with a condition', 'delete/where'),
    result('delete-shapeless', 'without a shape', 'delete.shapeless/several'),
  ]),
  dataFeature('results.lenient', 'Answers in another form that are read as well', [
    madeUp('date-as-text', 'a date as its text, as `JSON.stringify` writes it', 'select.fields/literals', {
      answer: [row('p1', {hobby: null, name: 'Semmy', birthDate: '1990-05-17T08:30:00.250Z', isRealPerson: true})],
      value: [row('p1', {hobby: null, name: 'Semmy', birthDate: {'@type': 'xsd:dateTime', '@value': '1990-05-17T08:30:00.250Z'}, isRealPerson: true})],
    }, LIBRARY_RULE),
    madeUp('day-as-text', 'a day as its text', 'select.fields/every-datatype', {
      answer: [row('m1', {score: 4.5, rating: null, views: null, count: null, joinedOn: '2024-02-29', scores: []})],
      value: [row('m1', {score: {'@type': 'xsd:decimal', '@value': '4.5'}, rating: null, views: null, count: null, joinedOn: {'@type': 'xsd:date', '@value': '2024-02-29'}, scores: []})],
    }, LIBRARY_RULE),
    madeUp('extra-key', 'a key nobody asked for is ignored', 'select.fields/literal', {
      answer: [row('p1', {name: 'Semmy', added: 1})],
      value: [row('p1', {name: 'Semmy'})],
    }, LIBRARY_RULE),
    madeUp('missing-key', 'a key that is missing is no value', 'select.fields/literals', {
      answer: [row('p1', {name: 'Semmy'})],
      value: [row('p1', {hobby: null, name: 'Semmy', birthDate: null, isRealPerson: null})],
    }, LIBRARY_RULE),
  ]),
  dataFeature('results.misfits', 'Answers that do not fit the query', [
    madeUp('text-for-number', 'a text where the property holds an integer', 'select.fields/every-datatype', {answer: [row('m1', {count: 'twelve'})], misfit: 'count'}, LIBRARY_RULE),
    madeUp('fraction-for-integer', 'a fraction where the property holds an integer', 'select.fields/every-datatype', {answer: [row('m1', {count: 1.5})], misfit: 'count'}, LIBRARY_RULE),
    madeUp('number-for-text', 'a number where the property holds a text', 'select.fields/every-datatype', {answer: [row('m1', {joinedOn: 20240229})], misfit: 'joinedOn'}, LIBRARY_RULE),
    madeUp('no-date', 'a text that is no date', 'select.fields/literals', {answer: [row('p1', {birthDate: {__dt: 'yesterday'}})], misfit: 'birthDate'}, LIBRARY_RULE),
    madeUp('text-for-boolean', 'a text where the property holds a boolean', 'select.fields/literals', {answer: [row('p1', {isRealPerson: 'true'})], misfit: 'isRealPerson'}, LIBRARY_RULE),
    madeUp('one-for-list', 'one value where a list belongs', 'select.fields/literal-set', {answer: [row('p1', {nickNames: 'Sem'})], misfit: 'nickNames'}, LIBRARY_RULE),
    madeUp('list-for-one', 'a list where one value belongs', 'select.fields/literal', {answer: [row('p1', {name: ['Semmy']})], misfit: 'name'}, LIBRARY_RULE),
    madeUp('text-for-node', 'a text where a node belongs', 'select.fields/relation', {answer: [row('p1', {bestFriend: 'Moa'})], misfit: 'bestFriend'}, LIBRARY_RULE),
    madeUp('nested', 'in a nested row', 'select.combinations/subselect-three', {answer: [row('p1', {friends: [row('p2', {name: 'Moa', hobby: null, birthDate: 5})]})], misfit: 'birthDate'}, LIBRARY_RULE),
    madeUp('object-for-list', 'an object where a list belongs', 'select.fields/literal-set', {answer: [row('p1', {nickNames: {}})], misfit: 'nickNames'}, LIBRARY_RULE),
    madeUp('object-for-rows', 'an object where the rows belong', 'select.fields/literal', {answer: {}, misfit: ''}, LIBRARY_RULE),
    madeUp('too-large', 'a number no double can hold', 'select.fields/every-datatype', {text: `[{"id":"${at('m1')}","rating":1e400}]`, misfit: 'rating'}, `${LIBRARY_RULE} JavaScript reads it as infinity.`),
    madeUp('no-count', 'a grouped row without its count', 'group-by/count', {answer: [{hobby: 'Chess'}], misfit: 'n'}, `${LIBRARY_RULE} A count is never missing, unlike a property (\`results.lenient/missing-key\`).`),
    madeUp('null-count', 'nor is it `null`', 'group-by/count', {answer: [{hobby: 'Chess', n: null}], misfit: 'n'}, LIBRARY_RULE),
    madeUp('null-delete', 'no answer to a delete by id', 'delete/several', {answer: null, misfit: ''}, `${LIBRARY_RULE} A server says which nodes it deleted; \`null\` leaves open whether it did anything.`),
    madeUp('no-id', 'a row without an id', 'select.fields/literal', {answer: [{name: 'Semmy'}], misfit: 'id'}, LIBRARY_RULE),
  ]),
];
