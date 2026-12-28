/** The `catalogs` layer: one IRI with other properties in each catalog and in the registry. */
import {WIRE_VERSION} from '../../../queries/wireVersion';
import {NodeShape} from '../../../shapes/SHACL';
import {Shape} from '../../../shapes/Shape';
import type {NodeShapeWire} from '../../../shapes/nodeShapeWire';
import {Person, Pet} from '../../query-fixtures';
import type {CatalogCaseDefinition, CatalogStep} from '../catalogs';
import {type DataFeature, dataFeature} from '../define';
import {Topic} from '../shapes';

const EX = 'https://example.org/catalog/';
const LITERAL = 'http://www.w3.org/ns/shacl#Literal';
const XSD = 'http://www.w3.org/2001/XMLSchema#';

type Property = {relation?: string; many?: true; contains?: true; datatype?: string};

const shape = (iri: string, properties: Record<string, Property>, more: Partial<NodeShapeWire> = {}): NodeShapeWire => {
  const label = iri.slice(iri.lastIndexOf('/') + 1);
  return {
    id: iri,
    label,
    targetClass: {id: `${EX}${label}`},
    propertyShapes: Object.entries(properties).map(([name, {relation, many, contains, datatype}]) => ({
      id: `${iri}.${name}`,
      label: name,
      path: {id: `${EX}${label.toLowerCase()}/${name}`},
      ...(!many && {maxCount: 1}),
      ...(relation ? {valueShape: {id: relation}} : {nodeKind: {id: LITERAL}}),
      ...(datatype && {datatype: {id: `${XSD}${datatype}`}}),
      ...(contains && {contains: true}),
    })),
    ...more,
  };
};

const TASK = `${EX}shape/Task`;
const PROJECT = `${EX}shape/Project`;
const URGENT = `${EX}shape/UrgentTask`;
const PERSON = Person.shape.id;

/** Two states of one project: `Task` has other properties in each. */
const main = [
  shape(TASK, {title: {}, done: {datatype: 'boolean'}, assignee: {relation: PERSON}, blockedBy: {relation: TASK, many: true}}),
  shape(PERSON, {name: {}, team: {}}),
];
const draft = [shape(TASK, {title: {}, priority: {datatype: 'integer'}}), shape(URGENT, {deadline: {datatype: 'date'}}, {extends: {id: TASK}})];
const both = {main, draft};
const project = [
  shape(PROJECT, {name: {}, tasks: {relation: TASK, many: true, contains: true}}),
  shape(TASK, {title: {}}),
];

const one = 'https://data.example.org/1';
const select = (scope: string | null, iri: string, ...fields: string[]): CatalogStep => ({in: scope, do: 'select', shape: iri, fields});
const decode = (scope: string | null, wire: object, given?: {with: string | null}): CatalogStep => ({in: scope, do: 'decode', wire: JSON.stringify({v: WIRE_VERSION, ...wire}), ...given});
const TITLE = {shape: TASK, fields: ['title']};
const PRIORITY = {shape: TASK, fields: ['priority']};
const send = (step: CatalogStep): CatalogStep => ({...step, send: true}) as CatalogStep;

const catalogs = (id: string, title: string, given: Record<string, NodeShapeWire[]>, steps: CatalogStep[], more: Partial<CatalogCaseDefinition> = {}): CatalogCaseDefinition =>
  ({id, title, catalogs: given, steps, ...more});

export const catalogFeatures: DataFeature<CatalogCaseDefinition>[] = [
  dataFeature('catalogs.contents', 'What a catalog holds', [
    catalogs('built-in', "core's own shapes and the given ones, no registered ones", {draft, empty: []}, [
      {in: 'draft', do: 'shapes'}, {in: 'empty', do: 'shapes'}, {in: 'draft', do: 'shape', shape: PERSON}, {in: null, do: 'shape', shape: TASK},
    ]),
    catalogs('properties', 'one IRI, other properties', both, [
      {in: 'main', do: 'shape', shape: TASK}, {in: 'draft', do: 'shape', shape: TASK}, {in: 'main', do: 'shape', shape: PERSON}, {in: null, do: 'shape', shape: PERSON},
    ]),
    catalogs('inherited', 'the properties of a superclass, and those of `Shape`', both, [{in: 'draft', do: 'shape', shape: URGENT}]),
    catalogs('built-in-given', "a given shape with the IRI of one of core's is ignored", {own: [shape(Shape.shape.id, {other: {}}), shape(NodeShape.shape.id, {other: {}}), ...draft]}, [
      {in: 'own', do: 'shape', shape: Shape.shape.id}, {in: 'own', do: 'shape', shape: NodeShape.shape.id},
    ]),
    catalogs('given-twice', 'of two with one IRI the last counts', {twice: [shape(TASK, {first: {}}), shape(TASK, {second: {}})]}, [{in: 'twice', do: 'shape', shape: TASK}]),
    catalogs('register', 'registering inside a catalog is refused', both, [{in: 'main', do: 'register', shape: `${EX}shape/New`}]),
  ]),
  dataFeature('catalogs.queries', 'Queries made in a catalog', [
    catalogs('select', 'a select; a property of the other catalog is refused', both, [
      select('main', TASK, 'title', 'done'), select('draft', TASK, 'title', 'priority'), select('draft', TASK, 'done'), select('main', TASK, 'priority'),
    ]),
    catalogs('nested', 'through a relation', both, [select('main', TASK, 'assignee.team', 'blockedBy.title'), select('main', TASK, 'assignee.hobby')]),
    catalogs('inherited', 'properties of a superclass', both, [select('draft', URGENT, 'title', 'deadline', 'label')]),
    catalogs('registered', 'a registered shape the catalog lacks is unknown in it', both, [select('main', Pet.shape.id, 'bestFriend'), select(null, Pet.shape.id, 'bestFriend')]),
    catalogs('unregistered', 'a shape of a catalog is unknown outside', both, [select(null, TASK, 'title')]),
    catalogs('same-iri', "a registered shape's IRI: the catalog's own properties", both, [
      select('main', PERSON, 'name', 'team'), select(null, PERSON, 'name', 'hobby'), select('main', PERSON, 'hobby'), select(null, PERSON, 'team'),
    ]),
    catalogs('where', 'a condition', both, [
      {in: 'main', do: 'select', shape: TASK, fields: ['title'], where: {path: 'assignee.name', equals: 'Moa'}},
      {in: 'main', do: 'count', shape: TASK, where: {path: 'title', equals: 'x'}},
      {in: 'draft', do: 'select', shape: TASK, fields: ['title'], where: {path: 'assignee.name', equals: 'Moa'}},
    ]),
    catalogs('create', 'a create: the properties of the catalog decide', {...both, project}, [
      {in: 'main', do: 'create', shape: TASK, data: {title: 'a', done: true, assignee: {id: one}}},
      {in: 'draft', do: 'create', shape: TASK, data: {title: 'a', priority: 1}},
      {in: 'draft', do: 'create', shape: TASK, data: {title: 'a', done: true}},
      {in: 'project', do: 'create', shape: PROJECT, data: {name: 'p', tasks: [{title: 'a'}, {id: one}]}},
    ]),
    catalogs('update', 'an update and a delete', both, [
      {in: 'draft', do: 'update', shape: TASK, data: {priority: 2}, for: one},
      {in: 'main', do: 'update', shape: TASK, data: {priority: 2}, for: one},
      {in: 'draft', do: 'delete', shape: TASK, ids: [one]},
    ]),
  ]),
  dataFeature('catalogs.kept', 'A query keeps the catalog it was made in', [
    catalogs('outside', 'made in a catalog, written outside it or in another', both, [
      {in: 'draft', do: 'select', shape: TASK, fields: ['priority'], then: null},
      {in: 'draft', do: 'select', shape: TASK, fields: ['priority'], then: 'main'},
      {in: 'draft', do: 'create', shape: TASK, data: {priority: 1}, then: 'main'},
      {in: null, do: 'select', shape: PERSON, fields: ['hobby'], then: 'main'},
    ]),
    catalogs('goes-on', 'a query that goes on later', both, [
      select('main', TASK, 'title', 'done'), {in: 'draft', do: 'limit', from: 0, limit: 5}, {in: null, do: 'limit', from: 1, limit: 6},
    ]),
    catalogs('nested', 'scopes in scopes: the inner one counts, `null` is the registry', both, [
      {in: null, do: 'active'},
      {in: 'main', do: 'nest', steps: [{in: 'draft', do: 'active'}, {in: null, do: 'active'}, {in: 'main', do: 'active'}, select('draft', TASK, 'priority'), select(null, PERSON, 'hobby')]},
      {in: null, do: 'active'},
    ]),
    catalogs('fails', 'a scope ends with an error too', both, [select('draft', TASK, 'done'), {in: null, do: 'active'}, select('main', TASK, 'done')]),
  ]),
  dataFeature('catalogs.decode', 'Reading JSON with a catalog', [
    catalogs('given', 'the JSON names no catalog: the reader gives it', both, [
      decode(null, PRIORITY, {with: 'draft'}), decode(null, PRIORITY, {with: 'main'}), decode(null, TITLE, {with: 'main'}), decode(null, TITLE, {with: 'draft'}),
    ]),
    catalogs('registry', 'the registry can be asked for inside a catalog', both, [decode('main', TITLE, {with: null}), decode('main', {shape: PERSON, fields: ['hobby']}, {with: null})]),
    catalogs('active', 'without one it is the active catalog', both, [decode('draft', PRIORITY), decode('main', PRIORITY), decode(null, PRIORITY)]),
    catalogs('unknown-shape', 'a shape the catalog lacks', both, [decode('main', {shape: Pet.shape.id, fields: ['bestFriend']}), decode(null, {shape: Pet.shape.id, fields: ['bestFriend']}, {with: 'draft'})]),
    catalogs('writes', 'writes too', both, [
      decode(null, {op: 'create', shape: TASK, data: {priority: 1}}, {with: 'draft'}),
      decode(null, {op: 'create', shape: TASK, data: {priority: 1}}, {with: 'main'}),
      decode(null, {op: 'delete', shape: TASK, mode: 'ids', ids: [one]}, {with: 'draft'}),
    ]),
    catalogs('empty-subjects', 'an empty `subjects` is nobody, with or without `nullSubject`', both, [
      {...TITLE, v: WIRE_VERSION, subjects: []}, {v: WIRE_VERSION, op: 'count', shape: TASK, subjects: []}, {v: WIRE_VERSION, op: 'ask', shape: TASK, subjects: []},
    ].map((wire) => decode(null, wire, {with: 'main'}))),
    catalogs('not-a-condition', 'a path that is no condition is refused as a part of `and` and `not`', both, [
      ['and', {'@path': 'blockedBy'}], ['not', {'@path': 'blockedBy'}],
    ].map((where) => decode(null, {...TITLE, v: WIRE_VERSION, where}, {with: 'main'}))),
    catalogs('contradictions', 'a write whose mode does not fit its target or filter is refused', both, [
      {op: 'delete', mode: 'all', where: {title: 'x'}},
      {op: 'delete', mode: 'all', ids: [one]},
      {op: 'delete', mode: 'ids'},
      {op: 'delete', mode: 'ids', ids: [one], where: {title: 'x'}},
      {op: 'delete', mode: 'where'},
      {op: 'delete'},
      {op: 'update', mode: 'forAll', data: {title: 'y'}, where: {title: 'x'}},
      {op: 'update', mode: 'forAll', data: {title: 'y'}, targetId: one},
      {op: 'update', mode: 'for', data: {title: 'y'}},
      {op: 'update', mode: 'for', data: {title: 'y'}, targetId: one, where: {title: 'x'}},
      {op: 'update', mode: 'where', data: {title: 'y'}},
      {op: 'update', mode: 'some', data: {title: 'y'}},
      {op: 'upsert', mode: 'forAll', data: {title: 'y'}},
    ].map((write) => decode(null, {shape: TASK, ...write}, {with: 'main'})), {note: 'Read by the mode alone, the first would delete every node.'}),
    catalogs('write-subjects', '`subjects` is for a read: on a write it is refused in every mode', both, [
      ...[[], [one], null].map((subjects) => ({op: 'update', mode: 'forAll', data: {title: 'y'}, subjects})),
      {op: 'update', mode: 'for', data: {title: 'y'}, targetId: one, subjects: [one]},
      {op: 'update', mode: 'where', data: {title: 'y'}, where: {title: 'x'}, subjects: [one]},
      {op: 'upsert', mode: 'for', data: {title: 'y'}, targetId: one, subjects: [one]},
      ...[[], [one], null].map((subjects) => ({op: 'delete', mode: 'all', subjects})),
      {op: 'delete', mode: 'ids', ids: [one], subjects: [one]},
      {op: 'delete', mode: 'where', where: {title: 'x'}, subjects: [one]},
    ].map((write) => decode(null, {shape: TASK, ...write}, {with: 'main'})), {note: 'Ignored, it would write to every instance.'}),
    catalogs('null-members', 'a target or filter that is `null` is not one that is absent', both, [
      {op: 'delete', mode: 'all', where: null},
      {op: 'delete', mode: 'all', ids: null},
      {op: 'delete', mode: 'where', where: null},
      {op: 'delete', mode: 'ids', ids: null},
      {op: 'update', mode: 'forAll', data: {title: 'y'}, where: null},
      {op: 'update', mode: 'forAll', data: {title: 'y'}, targetId: null},
      {op: 'update', mode: 'for', data: {title: 'y'}, targetId: null},
      {op: 'upsert', mode: 'for', data: {title: 'y'}, targetId: null},
    ].map((write) => decode(null, {shape: TASK, ...write}, {with: 'main'})), {note: 'A `null` can be a filter that got lost.'}),
    catalogs('unknown-members', 'a write with a member the reader does not know is refused', both, [
      {op: 'delete', mode: 'all', filter: {title: 'x'}},
      {op: 'delete', mode: 'ids', ids: [one], keepIncomming: true},
      {op: 'update', mode: 'forAll', data: {title: 'y'}, wher: {title: 'x'}},
      {op: 'upsert', mode: 'for', data: {title: 'y'}, targetId: one, limit: 1},
      {op: 'create', data: {title: 'y'}, graph: 'urn:graph:a'},
    ].map((write) => decode(null, {shape: TASK, ...write}, {with: 'main'})), {note: 'Dropped, a misspelled filter would leave a write to every instance.'}),
    catalogs('unknown-op', 'an operation that does not exist is no select', both, [decode(null, {op: 'remove', shape: TASK, mode: 'all'}, {with: 'main'})]),
    catalogs('context-path', 'a property of a query context as a value is that property, not the node', both, [
      decode(null, {op: 'update', shape: PERSON, mode: 'for', data: {name: {'@ctx': 'user', '@path': 'team'}}, targetId: one}, {with: 'main'}),
      decode(null, {op: 'update', shape: TASK, mode: 'for', data: {assignee: {'@ctx': 'user'}}, targetId: one}, {with: 'main'}),
    ]),
    catalogs('property-value', 'a property as the new value of another: read, though no call of core writes it', both, [
      decode(null, {op: 'update', shape: PERSON, mode: 'for', data: {name: {'@path': 'team'}}, targetId: one}, {with: 'main'}),
    ]),
    catalogs('context-path-malformed', 'a `@path` beside `@ctx` that is no text is refused, not dropped', both,
      [null, 1, ['team']].map((path) => decode(null, {op: 'update', shape: PERSON, mode: 'for', targetId: one, data: {name: {'@ctx': 'user', '@path': path}}}, {with: 'main'})),
      {note: 'Read without it, the value would be the node of the context.'},
    ),
    catalogs('node-path', 'a path from a node by its IRI: how a store sends a path of a query context to a server', both, [
      decode(null, {op: 'update', shape: TASK, mode: 'for', data: {title: {'@id': one, '@path': 'as(Person).name'}}, targetId: one}, {with: 'main'}),
      decode(null, {op: 'select', shape: PERSON, fields: ['name'], where: {name: {'@id': one, '@path': 'team'}}}, {with: 'main'}),
      decode(null, {op: 'select', shape: TASK, fields: ['title'], where: {title: {'@id': one, '@path': 'assignee.name'}}}, {with: 'main'}),
      decode(null, {op: 'select', shape: TASK, fields: [{value: {'@id': one, '@path': 'assignee.name'}, customKey: 'n'}]}, {with: 'main'}),
      decode(null, {op: 'select', shape: TASK, fields: ['title'], where: ['some', {'@id': one, '@path': 'assignee'}, {name: 'x'}]}, {with: 'main'}),
    ]),
    catalogs('node-path-malformed', 'any other member beside `@id` or `@ctx`, and a `@path` that is no path, is refused', both,
      [
        ...[null, 1, '', 'as(Person)', '^.name'].map((path) => ({'@id': one, '@path': path})),
        {'@id': one, '@path': 'name', x: 1}, {'@id': one, x: 1}, {'@ctx': 'user', x: 1}, {'@id': one, '@ctx': 'user', '@path': 'name'},
      ].flatMap((value) => [
        decode(null, {op: 'update', shape: PERSON, mode: 'for', targetId: one, data: {name: value}}, {with: 'main'}),
        decode(null, {op: 'select', shape: PERSON, fields: ['name'], where: {name: value}}, {with: 'main'}),
      ]),
      {note: 'What is dropped in silence makes another query.'},
    ),
    catalogs('empty-id', 'an id or a name that is empty or no text is refused, wherever one is read', both,
      ['', 5].flatMap((id) => [
        ...[{'@id': id, '@path': 'name'}, {'@ctx': id, '@path': 'name'}, {'@id': id}, {'@ctx': id}].map((name) => ({op: 'delete', mode: 'where', where: {name}})),
        {op: 'delete', mode: 'ids', ids: [id]},
        {op: 'update', mode: 'for', targetId: id, data: {name: 'x'}},
        {op: 'update', mode: 'for', targetId: one, data: {name: {'@id': id, '@path': 'name'}}},
        {op: 'create', data: {__id: id, name: 'x'}},
        {op: 'select', fields: ['name'], subject: id},
        {op: 'select', fields: ['name'], subjects: [id]},
        {op: 'count', subject: id},
      ]).map((wire) => decode(null, {shape: PERSON, ...wire}, {with: 'main'})),
      {note: 'The store would match every node in place of one that is lost.'},
    ),
    catalogs('count-argument', 'a count is of a path, not of a text, a node or `null`', both,
      ['x', null, {}, {'@id': one}, {'@ctx': 'user'}].map((counted) => decode(null, {op: 'select', shape: PERSON, fields: ['name'], where: ['=', ['count', counted], 1]}, {with: 'main'})),
      {note: 'Any of these would count 1.'},
    ),
    catalogs('target-path', 'a path is no target', both, ['@ctx', '@id'].flatMap((key) => {
      const target = {[key]: key === '@ctx' ? 'user' : one, '@path': 'assignee'};
      return [
        decode(null, {op: 'select', shape: PERSON, fields: ['name'], subject: target}, {with: 'main'}),
        decode(null, {op: 'select', shape: PERSON, fields: ['name'], subjects: [target]}, {with: 'main'}),
        decode(null, {op: 'update', shape: PERSON, mode: 'for', targetId: target, data: {name: 'x'}}, {with: 'main'}),
        decode(null, {op: 'delete', shape: PERSON, mode: 'ids', ids: [target]}, {with: 'main'}),
      ];
    })),
    catalogs('version', 'an envelope of an older minor version, of a newer one, or without a version is read', both,
      [{...TITLE, v: '1.10'}, {...TITLE, v: '1.0'}, {...TITLE, v: '1.99'}, {v: undefined, op: 'count', shape: TASK}].map((wire) => decode(null, wire, {with: 'main'})),
      {note: 'What is written again has the version of the writer.'},
    ),
    catalogs('other-major', 'one of another major version is refused', both, ['2.0', '0.9', ''].map((v) => decode(null, {...TITLE, v}, {with: 'main'}))),
    catalogs('requires', 'a name in `requires` that the reader does not know', both, [
      decode(null, {op: 'select', requires: ['geo'], ...TITLE}, {with: 'main'}),
    ]),
    catalogs('unknown-extension', 'a function of an extension that is not there, also where nothing is in `requires`', both, [
      decode(null, {...TITLE, where: ['geo.within', {'@path': 'title'}, 'x']}, {with: 'main'}),
      decode(null, {op: 'count', shape: TASK, where: ['geo.within', {'@path': 'title'}, 'x']}, {with: 'main'}),
      decode(null, {...TITLE, where: ['span.nothing', {'@path': 'title'}]}, {with: 'main'}),
    ]),
    catalogs('outer-path', 'a `^` that leaves the outermost query', both, [
      decode(null, {...TITLE, where: {'^.title': 'x'}}, {with: 'main'}),
      decode(null, {...TITLE, where: {'blockedBy.some': {'^.title': 'x'}}}, {with: 'main'}),
      decode(null, {...TITLE, where: {'blockedBy.some': {'^.^.title': 'x'}}}, {with: 'main'}),
    ]),
    catalogs('match', '`match` takes the shape from the catalog, by its label', both, [
      decode(null, {...TITLE, where: {'match(Person).some': {name: {'@path': '^.title'}}}}, {with: 'main'}),
      decode(null, {...TITLE, where: {'match(Project).some': {name: 'x'}}}, {with: 'main'}),
    ]),
    catalogs('match-ambiguous', 'a label two shapes have is refused', {twice: [...main, shape(`${EX}other/Person`, {name: {}})]}, [
      decode(null, {...TITLE, where: {'match(Person).some': {name: 'x'}}}, {with: 'twice'}),
    ]),
    catalogs('typed-literal', 'a literal with its datatype', both, [
      decode(null, {...TITLE, where: {title: {'@value': 'A', '@type': 'urn:code'}}}, {with: 'main'}),
    ]),
    catalogs('typed-literal-malformed', 'one that lacks a part, has another key, or holds no texts is refused', both,
      [{'@value': 'A'}, {'@value': 5, '@type': 'urn:code'}, {'@value': 'A', '@type': 'urn:code', '@lang': 'en'}].map((title) => decode(null, {...TITLE, where: {title}}, {with: 'main'})),
    ),
  ]),
  dataFeature('catalogs.routing', 'The store of a query made in a catalog', [
    catalogs('default', 'the default store; the store works outside the catalog', both, [send(select('main', TASK, 'title')), send({in: 'draft', do: 'select', shape: TASK, fields: ['priority'], then: 'main'}), send({in: 'draft', do: 'create', shape: TASK, data: {priority: 1}})]),
    catalogs('built-in', "core's own shapes keep their store", both, [send(select('main', NodeShape.shape.id, 'targetClass')), send(select(null, NodeShape.shape.id, 'targetClass'))], {pinned: {[NodeShape.shape.id]: 'shapes'}}),
    catalogs('same-iri', 'a shape of a catalog goes to the store of its IRI', both, [send(select(null, PERSON, 'name')), send(select('main', PERSON, 'name'))], {pinned: {[PERSON]: 'people'}}),
    catalogs('extends', 'or to that of the nearest shape it extends', {own: [shape(PERSON, {name: {}}), shape(URGENT, {deadline: {}}, {extends: {id: PERSON}})]}, [send(select('own', URGENT, 'deadline'))], {pinned: {[PERSON]: 'people', [(Topic as unknown as typeof Shape).shape.id]: 'topics'}}),
  ]),
];
