import {Expr} from '../../../expressions/Expr';
import {CreateBuilder} from '../../../queries/CreateBuilder';
import {DeleteBuilder} from '../../../queries/DeleteBuilder';
import {getQueryContext} from '../../../queries/QueryContext';
import {UpdateBuilder} from '../../../queries/UpdateBuilder';
import {rdfList} from '../../../shapes/List';
import {Shape} from '../../../shapes/Shape';
import {feature, refused, wire} from '../define';
import {Article, Dog, Employee, Entry, entity, field, Metric, Notice, Person, PressReleaseShape, RESULTING_QUERY, Section, Topic} from './common';

export const mutationFeatures = [
  feature('create', 'Creating nodes', [
    wire('literals', 'literals, in the order they are written', () => Person.create({name: 'Test Create', hobby: 'Chess'})),
    wire('order', 'the payload order is kept, not the shape order', () => Person.create({hobby: 'Chess', name: 'Test Create'})),
    wire('every-kind', 'every kind of literal', () =>
      Person.create({name: 'Moa', birthDate: new Date('1990-05-17T00:00:00Z'), isRealPerson: true, nickNames: ['Mo', 'M']}),
    ),
    wire('reference', 'a reference to an existing node', () => Person.create({name: 'Moa', bestFriend: entity('p2')})),
    wire('references', 'a list of references', () => Person.create({friends: [entity('p2'), entity('p3')]})),
    wire('single-in-list', 'one value for a multi-valued property is written as given', () =>
      CreateBuilder.from(Person).set({nickNames: 'Mo' as never}),
    ),
    wire('empty-list', 'an empty list', () => Person.create({name: 'Moa', friends: []})),
    wire('nothing', 'no properties', () => Person.create({})),
    wire('id', 'an id chosen by the caller: `__id` comes first', () => Person.create({name: 'Moa', id: 'https://data.example.org/moa'} as any)),
    wire('id-reserved-key', 'the same with the reserved key', () => Person.create({name: 'Moa', __id: 'https://data.example.org/moa'} as any)),
    wire('with-id', 'the same with `.withId`', () => CreateBuilder.from(Person).set({name: 'Moa'}).withId('https://data.example.org/moa')),
    wire('prefixed-ids', 'ids in data are written as given: a prefix is not expanded', () =>
      Person.create({id: 'ex:moa', name: 'Moa', bestFriend: {id: 'ex:jinx'}, friends: [{id: 'ex:quinn', name: 'Quinn'}]}),
    ),
    wire('with-prefixed-id', 'so is the id of `.withId`', () => CreateBuilder.from(Person).set({name: 'Moa'}).withId('ex:moa')),
    wire('undefined', 'an undefined value is an unset marker', () => Person.create({name: 'Moa', hobby: undefined})),
    wire('null', 'so is null', () => Person.create({name: 'Moa', hobby: null})),
    wire('expression', 'a computed value is written, though no store runs it', () => Person.create({name: 'Moa', birthDate: Expr.now() as any}), 'A store refuses to run it: only an update has a stored value to compute from.'),
    wire('inherited', 'inherited properties', () => Employee.create({name: 'Moa', department: 'Sales'})),
    wire('constrained', 'a shape with many constraints', () =>
      Article.create({
        code: 'NL-12',
        title: 'Birds of the delta',
        status: 'draft',
        rating: 4.5,
        wordCount: 1200,
        tags: ['birds', 'delta'],
        published: false,
        publishedOn: new Date('2024-03-01'),
        topics: [field('Topic1')] as any,
        license: field('CC0') as any,
        sources: ['field notes', entity('s1')],
      }),
    ),
    wire('builder-iri', 'the shape by IRI', () => CreateBuilder.from<Person>('https://linked.cm/shape/core/Person').set({name: 'Moa'})),
    wire('last-set-wins', 'a second `set` replaces the first', () => CreateBuilder.from(Person).set({name: 'Moa'}).set({hobby: 'Go'})),
    refused('no-data', 'without data', () => CreateBuilder.from(Person)),
    refused('unknown-property', 'an unknown property', () => Person.create({nope: 1} as any)),
    refused('into', 'a write into one graph has no JSON form', () => Person.create({name: 'Moa'}).into('urn:graph:a')),
    refused('into-empty', 'an empty graph name', () => Person.create({name: 'Moa'}).into('')),
  ]),

  feature('create.nested', 'Creating nodes inside nodes', [
    wire('object', 'a nested description', () => Person.create({name: 'Moa', bestFriend: {name: 'Jinx'}})),
    wire('list', 'references and descriptions in one list', () => Person.create({friends: [entity('p2'), {name: 'New Friend'}]})),
    wire('deep', 'three levels', () =>
      Person.create({name: 'A', bestFriend: {name: 'B', bestFriend: {name: 'C', friends: [{name: 'D'}]}}}),
    ),
    wire('id', 'a nested node with a chosen id', () =>
      Person.create({name: 'Moa', bestFriend: {id: 'https://data.example.org/jinx', name: 'Jinx'}}),
    ),
    wire('id-reserved-key', 'the same with the reserved key', () =>
      Person.create({name: 'Moa', bestFriend: {__id: 'https://data.example.org/jinx', name: 'Jinx'} as any}),
    ),
    wire('id-only', 'only an id: a reference', () => Person.create({name: 'Moa', bestFriend: {id: 'https://data.example.org/jinx'}})),
    wire('subclass', 'a nested node of a sub-shape: `shape` names it, `__shape` writes it', () =>
      Person.create({name: 'Moa', pets: [{shape: Dog, guardDogLevel: 3} as any]}),
    ),
    wire('subclass-with-id', '`__id`, then `__shape`, then the properties', () =>
      Person.create({name: 'Moa', firstPet: {guardDogLevel: 3, shape: Dog, id: 'https://data.example.org/rex'} as any}),
    ),
    wire('same-shape', 'naming the declared shape writes nothing', () =>
      Person.create({name: 'Moa', bestFriend: {shape: Person, name: 'Jinx'} as any}),
    ),
    wire('shape-for-unshaped', 'a relation that declares no shape needs one', () =>
      Article.update({mainTopic: {shape: Topic, name: 'Birds'} as any}).for(entity('a1')),
    ),
    wire('owned', 'owned structure', () =>
      Article.update({sections: [{heading: 'One', position: 1, subsections: [{heading: 'One.a', position: 1}]}]}).for(entity('a1')),
    ),
    refused('unshaped', 'a description for a relation without a shape', () => Article.update({mainTopic: {name: 'Birds'} as any}).for(entity('a1'))),
    refused('foreign-shape', 'a shape that is not a sub-shape of the declared one', () =>
      Person.create({name: 'Moa', firstPet: {shape: Metric, count: 1} as any}),
    ),
    refused('unknown-nested', 'an unknown property of a nested node', () => Person.create({bestFriend: {nope: 1} as any})),
    refused('nested-list', 'a list inside a list', () => Person.create({friends: [[entity('p2')]] as any})),
  ]),

  feature('mutation.lists', 'List properties', [
    wire('literals', 'an ordered list of literals', () => Article.update({keywords: ['b', 'a', 'b']}).for(entity('a1'))),
    wire('nodes', 'an ordered list of nodes', () => Article.update({contributors: [entity('p2'), entity('p1')]}).for(entity('a1'))),
    wire('mixed', 'literals and nodes', () => Article.update({references: ['Atlas', entity('p1')]}).for(entity('a1'))),
    wire('numbers', 'numbers and booleans keep their type', () => Article.update({references: [1, 2.5, true] as any}).for(entity('a1'))),
    wire('empty', 'an empty list', () => Article.update({keywords: []}).for(entity('a1'))),
    wire('unset', 'no list', () => Article.update({keywords: undefined}).for(entity('a1'))),
    wire('chain', '`rdfList` spells out the cells of a list', () => Article.update({extra: rdfList(['a', entity('p1')])}).for(entity('a1'))),
    wire('chain-base', 'with ids of their own', () =>
      Article.update({extra: rdfList(['a', 'b'], {base: 'https://data.example.org/list'})}).for(entity('a1')),
    ),
    wire('chain-empty', 'the empty list is rdf:nil', () => Article.update({extra: rdfList([])}).for(entity('a1'))),
    refused('not-a-list', 'one value where a list belongs', () => Article.update({keywords: 'a' as any}).for(entity('a1'))),
    refused('add', 'a list is replaced, never added to', () => Article.update({keywords: {add: ['a']} as any}).for(entity('a1'))),
    refused('node-in-literals', 'a node in a list of literals', () => Article.update({keywords: [entity('p1')] as any}).for(entity('a1'))),
    refused('literal-in-nodes', 'a literal in a list of nodes', () => Article.update({contributors: ['p1'] as any}).for(entity('a1'))),
    wire('any-literal', 'members are literals or nodes, as the list says; nothing else about them is checked', () => Article.update({keywords: ['', 5, true] as any}).for(entity('a1'))),
    wire('date-member', 'dates too', () => Article.update({references: [new Date('2020-01-01')] as any}).for(entity('a1'))),
  ]),

  feature('update', 'Updating nodes', [
    wire('one', 'one node', () => Person.update({hobby: 'Chess'}).for(entity('p1'))),
    wire('string-id', 'the node as a string', () => Person.update({hobby: 'Chess'}).for('https://data.example.org/p1')),
    wire('prefixed-id', 'a prefixed name is expanded', () => Person.update({hobby: 'Chess'}).for('ex:p1')),
    wire('blank-id', 'a blank node label stays as it is', () => Person.update({hobby: 'Chess'}).for('_:b1')),
    wire('plain-id', 'an id without a colon too', () => Person.update({hobby: 'Chess'}).for('p1')),
    wire('several', 'several properties', () => Person.update({hobby: 'Chess', name: 'Moa', isRealPerson: false}).for(entity('p1'))),
    wire('unset-undefined', 'undefined removes the values', () => Person.update({hobby: undefined}).for(entity('p1'))),
    wire('unset-null', 'so does null', () => Person.update({hobby: null}).for(entity('p1'))),
    wire('unset-set', 'also of a multi-valued property', () => Person.update({friends: undefined}).for(entity('p1'))),
    wire('replace-set', 'a list replaces all values', () => Person.update({friends: [entity('p2')]}).for(entity('p1'))),
    wire('replace-empty', 'an empty list too', () => Person.update({friends: []}).for(entity('p1'))),
    wire('replace-literals', 'a list of literals', () => Person.update({nickNames: ['Mo', 'M']}).for(entity('p1'))),
    wire('nested', 'a nested description', () => Person.update({bestFriend: {name: 'Bestie'}}).for(entity('p1'))),
    wire('nested-id', 'with a chosen id', () =>
      Person.update({bestFriend: {id: 'https://data.example.org/bestie', name: 'Bestie'}}).for(entity('p1')),
    ),
    wire('reference', 'a reference', () => Person.update({bestFriend: entity('p2')}).for(entity('p1'))),
    wire('date', 'a date', () => Person.update({birthDate: new Date('2020-01-01')}).for(entity('p1'))),
    wire('nothing', 'an empty change', () => Person.update({}).for(entity('p1'))),
    wire('partial', 'required properties may be absent: an update is checked as a part', () =>
      Article.update({status: 'published'}).for(entity('a1')),
    ),
    wire('builder', 'on the builder, target first', () => UpdateBuilder.from(Person).for(entity('p1')).set({hobby: 'Chess'})),
    wire('last-target-wins', 'the last target wins', () => Person.update({hobby: 'Chess'}).for(entity('p1')).for(entity('p2'))),
    refused('no-target', 'without a target', () => Person.update({hobby: 'Chess'})),
    refused('no-data', 'without data', () => UpdateBuilder.from(Person).for(entity('p1'))),
    refused('top-level-id', 'an id in the payload', () => Person.update({id: 'https://data.example.org/p1', hobby: 'Chess'} as any).for(entity('p1'))),
    wire('prefixed-references', 'a target or value given as `{id}` is not expanded', () =>
      Person.update({bestFriend: {id: 'ex:p2'}, friends: {add: [{id: 'ex:p3'}], remove: [{id: 'ex:p4'}]}}).for({id: 'ex:p1'}),
    ),
    refused('unknown-prefix', 'an unknown prefix', () => Person.update({hobby: 'Chess'}).for('nope:p1')),
    refused('for-list', 'a list of targets: one update for each', () => Person.update({hobby: 'Chess'}).for([entity('p1'), entity('p2')] as any)),
    refused('into', 'a write into one graph has no JSON form', () => Person.update({hobby: 'Chess'}).for(entity('p1')).into('urn:graph:a')),
  ]),

  feature('update.set-change', 'Adding to and removing from a multi-valued property', [
    wire('add', 'add', () => Person.update({friends: {add: [entity('p2')]}}).for(entity('p1'))),
    wire('remove', 'remove', () => Person.update({friends: {remove: [entity('p2')]}}).for(entity('p1'))),
    wire('both', 'both: `@add` comes first', () => Person.update({friends: {remove: [entity('p3')], add: [entity('p2')]}}).for(entity('p1'))),
    wire('single-add', 'one value is written as a list', () => Person.update({friends: {add: entity('p2')}}).for(entity('p1'))),
    wire('single-remove', 'also when removed', () => Person.update({friends: {remove: entity('p2')}}).for(entity('p1'))),
    wire('add-nested', 'add a new node', () => Person.update({friends: {add: [{name: 'New'}, entity('p2')]}}).for(entity('p1'))),
    wire('add-subclass', 'add a node of a sub-shape', () => Person.update({pets: {add: [{shape: Dog, guardDogLevel: 1} as any]}}).for(entity('p1'))),
    refused('add-literals', 'add literals: only the values of a relation with a value shape can be added to', () => Person.update({nickNames: {add: ['Mo']} as any}).for(entity('p1'))),
    refused('remove-literals', 'remove literals', () => Person.update({nickNames: {remove: ['Mo']} as any}).for(entity('p1'))),
    refused('other-key', 'another key beside `add`', () => Person.update({friends: {add: [entity('p2')], other: 1} as any}).for(entity('p1'))),
  ]),

  feature('update.expression', 'Values computed from the stored ones', [
    wire('callback', 'a callback reads the current values', () => Dog.update((d) => ({guardDogLevel: d.guardDogLevel.plus(1)})).for(entity('d1'))),
    wire('mixed', 'constants and computed values', () =>
      Person.update((p) => ({name: 'Bob', hobby: p.hobby.ucase()})).for(entity('p1')),
    ),
    wire('nested-path', 'a property of a related node', () => Person.update((p) => ({hobby: p.bestFriend.name.ucase()})).for(entity('p1'))),
    wire('two-fields', 'two fields through one relation', () =>
      Person.update((p) => ({name: p.bestFriend.name.ucase(), hobby: p.bestFriend.hobby.lcase()})).for(entity('p1')),
    ),
    wire('now', '`Expr.now()` needs no callback', () => Person.update({birthDate: Expr.now() as any}).for(entity('p1'))),
    refused('property', 'a property as it is', () => Person.update((p) => ({hobby: p.name as any})).for(entity('p1')), 'Its text, `p.name.str()`, is a computed value.'),
    wire('if-then', 'a conditional', () =>
      Metric.update((m) => ({count: Expr.ifThen(m.count.gt(10), 10, m.count.plus(1))})).for(entity('m1')),
    ),
    wire('for-all', 'on every instance', () => Metric.update((m) => ({count: m.count.plus(1)})).forAll()),
    wire('where', 'on those that match', () => Metric.update((m) => ({count: m.count.plus(1)})).where((m) => m.count.lt(10))),
    wire('dates', 'a date function', () => Metric.update((m) => ({count: m.joinedOn.year()})).for(entity('m1'))),
    wire('aggregate', 'an aggregate is written here; core refuses it when it runs the update', () => Metric.update({count: Expr.count() as any}).for(entity('m1'))),
    wire('size', 'a count as the argument: written too, and refused likewise when it runs', () => Metric.update((m) => ({count: m.count.plus((m.scores as any).size())})).for(entity('m1'))),
  ]),

  feature('update.bulk', 'Updating many nodes', [
    wire('all', 'every instance', () => Person.update({hobby: 'Chess'}).forAll()),
    refused('all-list', '`forAll` takes no list: it would write every instance', () => (Person.update({hobby: 'Chess'}) as any).forAll([entity('p1')])),
    refused('all-empty-list', 'nor an empty one, which is nobody on a read', () => (Person.update({hobby: 'Chess'}) as any).forAll([])),
    wire('where', 'those that match', () => Person.update({hobby: 'Archived'}).where((p) => p.hobby.equals('Chess'))),
    wire('where-and', 'two conditions', () =>
      Person.update({hobby: 'Archived'}).where((p) => p.hobby.equals('Chess').and(p.isRealPerson.equals(false))),
    ),
    wire('where-quantifier', 'a quantifier', () => Person.update({hobby: 'Social'}).where((p) => p.friends.some((f) => f.name.equals('Moa')))),
    wire('where-computed', 'a computed condition', () => Person.update({hobby: 'Archived'}).where((p) => p.name.strlen().gt(3))),
    wire('one-after-one', 'the last `for` wins', () => Person.update({hobby: 'Chess'}).for(entity('p1')).for(entity('p2'))),
    wire('all-after-one', '`forAll` replaces `for`', () => Person.update({hobby: 'Chess'}).for(entity('p1')).forAll(), RESULTING_QUERY),
    refused('one-after-where', 'a target after a filter', () => Person.update({hobby: 'Chess'}).where((p) => p.name.equals('Moa')).for(entity('p1'))),
    refused('where-after-one', 'a filter after a target', () => Person.update({hobby: 'Chess'}).for(entity('p1')).where((p) => p.name.equals('Moa'))),
    refused('all-after-where', '`forAll` after a filter', () => Person.update({hobby: 'Chess'}).where((p) => p.name.equals('Moa')).forAll()),
    wire('where-after-all', 'a filter after `forAll` is that filter', () => Person.update({hobby: 'Chess'}).forAll().where((p) => p.name.equals('Moa'))),
    wire('where-twice', 'a second `where` adds its condition', () =>
      Person.update({hobby: 'Chess'}).where((p) => p.name.equals('Moa')).where((p) => p.hobby.equals('Go')),
    ),
    wire('where-node', 'one node, only when a condition holds', () =>
      Person.update({hobby: 'Chess'}).where((p) => p.equals(entity('p1')).and(p.name.equals('Moa'))),
    ),
  ]),

  feature('upsert', 'Create or update a node with a known id', [
    wire('one', 'the same envelope as an update, with `op: "upsert"`', () => Person.upsert({name: 'Moa'}).for(entity('p1'))),
    wire('nested', 'with nested nodes', () => Person.upsert({name: 'Moa', bestFriend: {name: 'Jinx'}}).for(entity('p1'))),
    wire('set-change', 'with a set change', () => Person.upsert({friends: {add: [entity('p2')]}}).for(entity('p1'))),
    wire('builder', 'on the builder', () => UpdateBuilder.upsertFrom(Person).set({name: 'Moa'}).for('ex:p1')),
    wire('expression', 'a computed value is written, though no store runs it', () => Person.upsert({name: 'Moa', birthDate: Expr.now() as any}).for(entity('p1')), 'A store refuses to run it: only an update has a stored value to compute from.'),
    refused('no-target', 'without a target', () => Person.upsert({name: 'Moa'})),
    refused('for-all', 'on every instance', () => Person.upsert({name: 'Moa'}).forAll()),
    refused('for-list', 'a list of targets', () => Person.upsert({name: 'Moa'}).for([entity('p1')] as any)),
    refused('where', 'on those that match', () => Person.upsert({name: 'Moa'}).where((p) => p.name.equals('Moa'))),
    refused('top-level-id', 'an id in the payload', () => Person.upsert({id: 'https://data.example.org/p1', name: 'Moa'} as any).for(entity('p1'))),
  ]),

  feature('delete', 'Deleting nodes', [
    wire('one', 'one node: `ids` is a list', () => Person.delete(entity('p1'))),
    wire('several', 'several nodes', () => Person.delete([entity('p1'), entity('p2')])),
    wire('strings', 'ids as strings, prefixes expanded', () => Person.delete(['ex:p1', 'https://data.example.org/p2'])),
    wire('string', 'one string', () => Person.delete('ex:p1')),
    wire('prefixed-reference', 'an `{id}` is taken as it is', () => Person.delete({id: 'ex:p1'})),
    wire('duplicate', 'repeats are kept', () => Person.delete([entity('p1'), entity('p1')])),
    wire('all', 'every instance', () => Person.deleteAll()),
    wire('all-builder', 'the same on the builder', () => DeleteBuilder.from(Person).all()),
    refused('all-list', '`deleteAll` takes no list: it would delete every instance', () => (Person as any).deleteAll([entity('p1')])),
    refused('all-builder-list', 'nor does the builder', () => (DeleteBuilder.from(Person) as any).all([])),
    wire('where', 'those that match', () => Person.deleteWhere((p) => p.hobby.equals('Chess'))),
    wire('where-builder', 'the same on the builder', () => DeleteBuilder.from(Person).where((p) => p.name.strlen().gt(3))),
    wire('where-quantifier', 'with a quantifier', () => Person.deleteWhere((p) => p.friends.none((f) => f.name.isDefined()))),
    wire('builder-ids', 'ids on the builder', () => DeleteBuilder.from(Person, [entity('p1')])),
    refused('none', 'an empty list', () => Person.delete([])),
    refused('no-mode', 'neither ids, all nor where', () => DeleteBuilder.from(Person)),
    refused('into', 'a delete from one graph has no JSON form', () => Person.delete(entity('p1')).into('urn:graph:a')),
    wire('where-twice', 'a second `where` adds its condition', () =>
      DeleteBuilder.from(Person).where((p) => p.name.equals('Moa')).where((p) => p.hobby.equals('Go')),
    ),
    wire('where-after-all', 'a filter after `all` is that filter', () => DeleteBuilder.from(Person).all().where((p) => p.name.equals('Moa'))),
    refused('where-after-ids', 'a filter after ids', () => DeleteBuilder.from(Person, [entity('p1')]).where((p) => p.name.equals('Moa'))),
    refused('all-after-where', '`all` after a filter', () => DeleteBuilder.from(Person).where((p) => p.name.equals('Moa')).all()),
  ]),

  feature('delete.shapeless', 'Deleting nodes of unknown type', [
    wire('one', 'on the root shape: no `shape`', () => Shape.delete(entity('p1'))),
    wire('several', 'several nodes', () => Shape.delete([entity('p1'), entity('p2')])),
    wire('builder', 'on the builder', () => DeleteBuilder.forNodes(['ex:p1'])),
    refused('none', 'an empty list', () => Shape.delete([])),
    refused('where', 'a condition has nothing to read', () => Shape.delete(entity('p1')).where((p) => p.isIri())),
    refused('all', 'everything', () => Shape.delete(entity('p1')).all()),
    refused('into', 'one graph', () => Shape.delete(entity('p1')).into('urn:graph:a')),
  ]),

  feature('validation', 'Data that does not fit its shape is refused when it is serialized', [
    refused('missing-required', 'a create without a required property', () => Section.create({position: 1})),
    refused('nested-required', 'a nested node of a create may not', () =>
      Article.create({code: 'NL-1', title: 'x', sections: [{position: 1}]}),
    ),
    refused('deep', 'at any depth: here the twelfth level', () => {
      let person: any = {isRealPerson: 'true'};
      for (let level = 0; level < 11; level++) person = {bestFriend: person};
      return Person.create(person);
    }),
    refused('null-required', 'clearing a required property with null', () => Section.update({heading: null}).for(entity('s1'))),
    wire('nested-required-update', 'a nested node of an update may lack a required property', () => Article.update({sections: [{position: 1}]}).for(entity('a1'))),
    refused('too-many', 'two values where one is allowed', () => Person.create({name: ['a', 'b'] as any})),
    refused('disallowed', 'a property the sub-shape disallows', () =>
      PressReleaseShape.update({legacyId: 'x'}).for(entity('r1')),
    ),
    refused('disallowed-computed', 'nor a computed value', () =>
      PressReleaseShape.update(() => ({legacyId: Expr.now()})).for(entity('r1')),
    ),
    refused('disallowed-context', 'nor a query context', () =>
      PressReleaseShape.update({legacyId: getQueryContext('user') as any}).for(entity('r1')),
    ),
    refused('literal-for-relation', 'a literal where a node belongs', () => Person.create({bestFriend: 'Moa' as any})),
    refused('node-for-literal', 'a node where a literal belongs', () => Person.create({name: entity('p1') as any})),
    refused('string-for-integer', 'a string for an integer', () => Metric.create({count: '1' as any})),
    refused('fraction-for-integer', 'a fraction for an integer', () => Metric.create({count: 1.5})),
    refused('fraction-for-long', 'a fraction for a long', () => Metric.create({views: 1.5})),
    refused('string-for-date', 'a string for a date', () => Person.create({birthDate: '2020-01-01' as any})),
    refused('string-for-boolean', 'a string for a boolean', () => Person.create({isRealPerson: 'true' as any})),
    refused('number-for-string', 'a number for an xsd:string', () => Article.update({title: 1 as any}).for(entity('a1'))),
    refused('nan', 'NaN', () => Metric.create({score: NaN})),
    refused('infinity', 'infinity', () => Metric.create({rating: Infinity})),
    refused('bad-time', 'a time out of range', () => Article.update({embargo: '25:00:00'}).for(entity('a1'))),
    refused('min-inclusive', 'below the minimum', () => Article.update({rating: -1}).for(entity('a1'))),
    refused('max-inclusive', 'above the maximum', () => Article.update({rating: 5.1}).for(entity('a1'))),
    refused('min-exclusive', 'at an exclusive minimum', () => Article.update({wordCount: 0}).for(entity('a1'))),
    refused('max-exclusive', 'at an exclusive maximum', () => Article.update({wordCount: 1000000}).for(entity('a1'))),
    refused('min-length', 'too short', () => Article.update({title: ''}).for(entity('a1'))),
    refused('max-length', 'too long', () => PressReleaseShape.update({title: 'x'.repeat(81)}).for(entity('r1'))),
    refused('pattern', 'no match for the pattern', () => Entry.update({code: 'NL12'}).for(entity('e1'))),
    refused('in', 'not one of the allowed values', () => Article.update({status: 'lost'}).for(entity('a1'))),
    refused('in-node', 'not one of the allowed nodes', () => Article.update({license: field('GPL') as any}).for(entity('a1'))),
    refused('added-value', 'an added value is checked too', () => Person.update({nickNames: {add: [entity('p1')]} as any}).for(entity('p1'))),
    wire('bounds', 'values at their inclusive bounds', () => Article.update({rating: 5, wordCount: 1}).for(entity('a1'))),
    wire('pattern-flags', 'the flags of a pattern count', () => Entry.update({code: 'nl-12'}).for(entity('e1'))),
    wire('deactivated', 'a deactivated property is not checked', () => Article.update({remarks: [entity('p1')] as any}).for(entity('a1'))),
    wire('undefined-required', 'undefined for a required property is accepted: only null is a violation', () =>
      Section.update({heading: undefined}).for(entity('s1')),
    ),
    wire('undefined-required-create', 'also in a create', () => Section.create({heading: undefined, position: 1})),
    wire('mixed-kind', 'a property that takes nodes and literals', () => Article.update({sources: ['x', entity('p1')]}).for(entity('a1'))),
    wire('equals-not-checked', 'comparisons between properties are not checked here', () =>
      Article.update({publishedOn: new Date('2024-01-02'), updatedAt: new Date('2024-01-01')}).for(entity('a1')),
    ),
  ]),
  feature('validation.patterns', 'What a pattern matches: the rules of JavaScript', [
    wire('blank-no-break', '`\\s` matches a no-break space', () => Notice.create({blank: '\u00a0'})),
    wire('blank-byte-order-mark', 'and U+FEFF', () => Notice.create({blank: '\ufeff'})),
    wire('blank-line-separator', 'and U+2028', () => Notice.create({blank: '\u2028'})),
    refused('blank-next-line', 'but not U+0085', () => Notice.create({blank: '\u0085'})),
    refused('blank-separator', 'nor the ASCII separators', () => Notice.create({blank: '\u001c'})),
    refused('digits', '`\\d` is an ASCII digit', () => Notice.create({digits: '\u0663'})),
    refused('digits-line-end', '`$` is the very end, not before a last line end', () => Notice.create({digits: '12\n'})),
    refused('word', '`\\w` is ASCII too', () => Notice.create({word: '\u00e9'})),
    refused('unit', '`.` is one UTF-16 unit: an emoji has two', () => Notice.create({unit: '🎻'})),
    wire('unit-next-line', '`.` matches U+0085', () => Notice.create({unit: '\u0085'})),
    refused('unit-line-separator', 'but not U+2028', () => Notice.create({unit: '\u2028'})),
    refused('unit-return', 'nor a carriage return', () => Notice.create({unit: '\r'})),
    wire('point', 'with the flag `u` it is one code point', () => Notice.create({point: '🎻'})),
    wire('dashed', '`[\\d-x]` holds digits, `-` and `x`', () => Notice.create({dashed: '1-x'})),
    refused('dashed-other', 'and nothing between', () => Notice.create({dashed: 'a'})),
    wire('letter', 'the flag `i`', () => Notice.create({letter: 'S'})),
    refused('letter-kelvin', 'does not fold the Kelvin sign to `k`', () => Notice.create({letter: '\u212a'})),
    refused('letter-long-s', 'nor the long s to `s`', () => Notice.create({letter: '\u017f'})),
    wire('folded-long-s', 'with `i` and `u` together `\\w` matches the long s', () => Notice.create({folded: '\u017f'})),
    wire('folded-kelvin', 'and the Kelvin sign', () => Notice.create({folded: '\u212a'})),
    refused('folded-other', 'but no other letter', () => Notice.create({folded: '\u00e9'})),
    refused('edge-long-s', 'so there is no `\\b` between the long s and a letter', () => Notice.create({edge: '\u017fx'})),
    wire('edge-other', 'but there is after another letter', () => Notice.create({edge: '\u00e9x'})),
    wire('line', 'the flag `m`: `^` and `$` at every line end', () => Notice.create({line: 'no\u2028ok'})),
    refused('line-other', 'not elsewhere', () => Notice.create({line: 'nok'})),
  ]),
];
