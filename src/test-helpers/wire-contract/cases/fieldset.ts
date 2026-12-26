import {FieldSet} from '../../../queries/FieldSet';
import {SelectBuilder} from '../../../queries/QueryBuilder';
import {feature, refused, wire} from '../define';
import {Article, Dog, Employee, Person, Pet, Topic} from './common';

export const fieldSetFeatures = [
  feature('fieldset', 'Reusable selections (`FieldSet`)', [
    wire('labels', 'by label: `{shape, fields}`', () => FieldSet.for(Person, ['name', 'friends'])),
    wire('callback', 'by callback', () => FieldSet.for(Person, (p) => [p.name, p.friends.name])),
    wire('shape-iri', 'by shape IRI', () => FieldSet.for('https://linked.cm/shape/core/Person', ['name'])),
    wire('dotted', 'a dotted path', () => FieldSet.for(Person, ['name', 'friends.name', 'bestFriend.friends.hobby'])),
    wire('nested-object', 'an object of nested labels is written as dotted paths', () => FieldSet.for(Person, [{friends: ['name', 'hobby']}])),
    wire('nested-fieldset', 'a FieldSet under a relation', () => FieldSet.for(Person, [{bestFriend: FieldSet.for(Person, ['name', 'hobby'])}])),
    wire('fieldset-in-list', 'a FieldSet in the list', () => FieldSet.for(Person, [FieldSet.for(Person, ['name']) as any, 'hobby'])),
    wire('path-object', 'a path taken from another FieldSet', () =>
      FieldSet.for(Person, [FieldSet.for(Person, ['bestFriend.name']).paths()[0], 'hobby']),
    ),
    wire('type', 'the node types', () => FieldSet.for(Person, ['name', '$type', 'bestFriend.$type'])),
    wire('subselect', 'a sub-select in the callback', () => FieldSet.for(Person, (p) => ({friends: p.friends.select((f: any) => [f.name])}))),
    wire('computed', 'a computed field in the callback', () => FieldSet.for(Person, (p) => ({len: p.name.strlen()}))),
    wire('cast', 'a cast in the callback', () => FieldSet.for(Person, (p) => [p.pets.as(Dog).guardDogLevel])),
    refused('unknown-label', 'an unknown label', () => FieldSet.for(Person, ['nope'])),
    refused('unknown-nested', 'an unknown label further on', () => FieldSet.for(Person, ['friends.nope'])),
    refused('through-literal', 'a path through a literal', () => FieldSet.for(Person, ['name.length'])),
    refused('unknown-shape', 'an unknown shape', () => FieldSet.for('https://example.org/shape/Unknown', ['name'])),
  ]),
  feature('fieldset.all', 'Every property', [
    wire('all', 'of a shape', () => FieldSet.all(Person)),
    wire('subclass', 'of a sub-shape', () => FieldSet.all(Employee)),
    wire('depth-one', 'depth 1 is the same', () => FieldSet.all(Person, {depth: 1})),
    wire('depth-two', 'depth 2 adds the related shapes, each shape once per path', () => FieldSet.all(Article, {depth: 2})),
    wire('depth-self', 'a shape that relates to itself is not repeated', () => FieldSet.all(Pet, {depth: 3})),
    refused('depth-zero', 'depth 0', () => FieldSet.all(Person, {depth: 0})),
  ]),
  feature('fieldset.compose', 'Composing selections', [
    wire('add', '`add` leaves out what is there', () => FieldSet.for(Person, ['name']).add(['hobby', 'name', 'friends.name'])),
    wire('remove', '`remove`', () => FieldSet.for(Person, ['name', 'hobby', 'friends']).remove(['hobby'])),
    wire('remove-nested', '`remove` compares the last label of a path', () => FieldSet.for(Person, ['name', 'friends.name', 'hobby']).remove(['name'])),
    wire('pick', '`pick` keeps the order of the set', () => FieldSet.for(Person, ['name', 'hobby', 'friends']).pick(['friends', 'name'])),
    wire('set', '`set` replaces', () => FieldSet.for(Person, ['name', 'hobby']).set(['friends'])),
    wire('select', '`select` does too', () => FieldSet.for(Person, ['name', 'hobby']).select(['birthDate'])),
    wire('merge', '`merge` joins, each path once', () =>
      FieldSet.merge([FieldSet.for(Person, ['name', 'hobby']), FieldSet.for(Person, ['hobby', 'friends.name']), FieldSet.for(Person, ['name'])]),
    ),
    wire('merge-aggregate', 'a count and its path are different fields', () =>
      FieldSet.merge([FieldSet.for(Person, ['friends']), FieldSet.for(Person, (p) => [p.friends.size()])]),
    ),
    wire('merge-computed', 'two computed fields of one path', () =>
      FieldSet.merge([FieldSet.for(Person, (p) => ({upper: p.name.ucase()})), FieldSet.for(Person, (p) => ({lower: p.name.lcase()}))]),
    ),
    wire('merge-computed-same', 'the same computed field once', () =>
      FieldSet.merge([FieldSet.for(Person, (p) => ({upper: p.name.ucase()})), FieldSet.for(Person, (p) => ({upper: p.name.ucase()}))]),
    ),
    wire('merge-filtered', 'a path with a filter and without', () =>
      FieldSet.merge([FieldSet.for(Person, (p) => [p.friends.where((f) => f.name.equals('Moa')).name]), FieldSet.for(Person, ['friends.name'])]),
    ),
    wire('merge-named', 'a field with a name and without', () =>
      FieldSet.merge([FieldSet.for(Person, (p) => ({title: p.name})), FieldSet.for(Person, ['name'])]),
    ),
    wire('merge-nested', 'the fields of one relation come together', () =>
      FieldSet.merge([FieldSet.for(Person, (p) => [p.friends.select((f) => [f.name])]), FieldSet.for(Person, (p) => [p.friends.select((f) => [f.name, f.hobby])])]),
    ),
    wire('add-computed', '`add` keeps a computed field beside another', () =>
      FieldSet.for(Person, (p) => ({upper: p.name.ucase()})).add([FieldSet.for(Person, (p) => ({lower: p.name.lcase()})) as any]),
    ),
    wire('add-filtered', 'and a path with another filter', () =>
      FieldSet.for(Person, ['friends.name']).add([FieldSet.for(Person, (p) => [p.friends.where((f) => f.name.equals('Moa')).name]) as any]),
    ),
    wire('shared-nodes', 'paths that end at the same node', () =>
      FieldSet.for(Person, [{path: 'bestFriend.hobby', as: 'hobby'}, {path: 'hobby', as: 'hobby'}] as any),
    ),
    wire('in-select', 'used in a select', () =>
      SelectBuilder.from(Person).select(FieldSet.for(Person, ['name']).add(['hobby'])).limit(3),
    ),
    wire('empty', 'nothing left', () => FieldSet.for(Person, ['name']).remove(['name'])),
    refused('merge-none', 'merging nothing', () => FieldSet.merge([])),
    refused('merge-shapes', 'merging different shapes', () => FieldSet.merge([FieldSet.for(Person, ['name']), FieldSet.for(Topic, ['name'])])),
  ]),
];
