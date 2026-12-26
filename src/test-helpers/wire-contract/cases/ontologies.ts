/** The `ontologies` layer: names of terms, `registerOntologies`, and the prefix map. */
import {type DataFeature, dataFeature} from '../define';
import type {OntologyCaseDefinition, PrefixCall} from '../ontologies';

const NS = 'https://example.org/ont/birds/';
const birds = {name: 'birds', namespace: NS, terms: {Bird: {id: `${NS}Bird`}, wingspan: {id: `${NS}wingspan`}}, suggestedPrefix: 'birds'};
const {suggestedPrefix: _, ...plainBirds} = birds;

/** Each case has a package of its own: registrations stay for the whole run. */
const register = (id: string, title: string, ontologies: unknown, extra: {withoutBase?: true; note?: string} = {}): OntologyCaseDefinition => {
  const {note, ...rest} = extra;
  return {id, title, register: [{package: `@example/${id}`, ontologies, ...rest}], ...(note && {note})};
};

const names = (id: string, title: string, ...terms: string[]): OntologyCaseDefinition => ({id, title, names: terms});

const toFull = (...values: string[]): PrefixCall[] => values.map((value) => ({call: 'toFull', value}));
const toPrefixed = (...values: string[]): PrefixCall[] => values.map((value) => ({call: 'toPrefixed', value}));
const isFullIri = (...values: string[]): PrefixCall[] => values.map((value) => ({call: 'isFullIri', value}));

const EX = {ex: 'https://example.org/'};
const load = (id: string, title: string, prefixes: Record<string, unknown>, calls: PrefixCall[] = [], before?: Record<string, string>): OntologyCaseDefinition =>
  ({id, title, ...(before && {before}), prefixes, calls});

const untyped = (definition: OntologyCaseDefinition): OntologyCaseDefinition => ({...definition, untyped: true});

export const ontologyFeatures: DataFeature<OntologyCaseDefinition>[] = [
  dataFeature('ontologies.names', 'The name of a term that is no identifier', [
    names('plain', 'an identifier stays', 'Person', 'worksFor', '_hidden'),
    names('hyphen', 'a character that is not allowed becomes `_`', 'foo-bar', 'ISO639-2', 'a.b', 'x/y', 'c d'),
    names('first-character', 'also at the start, where fewer are allowed', '-x', '.y', '\u0301z'),
    names('digit', 'a digit at the start gets `_` before it', '3DModel', '2-fold'),
    names('letters', 'letters of any script stay', 'größe', '鳥', 'été'),
    names('outside', 'a character outside the basic plane is one character', 'a😀b'),
    names('reserved', 'a reserved word gets `_` after it', 'class', 'default', 'in', 'yield'),
    names('clash', 'two terms with one name are refused', 'foo-bar', 'foo_bar', 'other'),
    names('clash-reserved', 'also through a reserved word', 'class', 'class_'),
    names('case', 'names that differ in case are two names', 'Label', 'label'),
  ]),
  dataFeature('ontologies.register', 'Registering ontologies', [
    register('registers', 'an ontology with a suggested prefix', [birds]),
    register('without-prefix', 'without a suggested prefix it suggests nothing', [plainBirds]),
    register('several', 'several in one call', [birds, {name: 'trees-2_b', namespace: 'https://example.org/ont/trees/', terms: {}}]),
    register('with-data', 'with data files', [{...birds, data: ['../data/birds.ttl']}]),
    {
      id: 'again', title: 'the same name again replaces the first, in its place',
      register: [
        {package: '@example/again', ontologies: [birds, {name: 'trees', namespace: 'https://example.org/ont/trees/', terms: {}}]},
        {package: '@example/again', ontologies: [{...plainBirds, namespace: 'https://example.org/ont/birds-2/', terms: {}}]},
      ],
    },
    {
      id: 'two-packages', title: 'two packages may use one name',
      register: [{package: '@example/two-a', ontologies: [birds]}, {package: '@example/two-b', ontologies: [birds]}],
    },
    untyped(register('no-list', 'no list', birds)),
    untyped(register('no-name', 'no name', [{...birds, name: undefined}])),
    register('name-capital', 'a capital in the name', [{...birds, name: 'Birds'}]),
    register('name-double-hyphen', 'two hyphens in a row', [{...birds, name: 'my--birds'}]),
    register('name-newline', 'a line end after the name', [{...birds, name: 'birds\n'}]),
    register('twice', 'one name twice in a call', [birds, birds]),
    register('no-namespace', 'an empty namespace', [{...birds, namespace: ''}]),
    register('prefix-digit', 'a suggested prefix that starts with a digit', [{...birds, suggestedPrefix: '1b'}]),
    register('prefix-empty', 'an empty suggested prefix', [{...birds, suggestedPrefix: ''}]),
    register('prefix-dot', 'a suggested prefix that ends in a dot', [{...birds, suggestedPrefix: 'b.'}]),
    register('data-empty', 'an empty list of data files', [{...birds, data: []}]),
    untyped(register('data-text', 'data that is no list', [{...birds, data: 'birds.ttl'}])),
    untyped(register('data-without-base', 'data files without the place they are relative to', [{...birds, data: ['birds.ttl']}], {
      withoutBase: true,
      note: 'A language that knows the place itself (a resource of the package) has no such case.',
    })),
    register('second-wrong', 'one wrong ontology: none of the call is registered', [birds, {name: 'trees', namespace: ''}]),
  ]),
  dataFeature('prefixes.load', 'The prefix map', [
    load('replaces', 'loading a map replaces the one before', EX, toFull('ex:a', 'old:a'), {old: 'https://old.example.org/'}),
    load('empty', 'an empty map', {}, toFull('ex:a')),
    load('empty-prefix', 'the empty prefix', {'': 'https://example.org/default/'}, [...toFull(':a'), ...toPrefixed('https://example.org/default/a')]),
    load('invalid-prefix', 'a prefix that is none: the map before stays', {ok: 'https://ok.example.org/', '1x': 'https://example.org/'}, toFull('old:a'), {old: 'https://old.example.org/'}),
    load('underscore', 'a prefix that starts with `_`', {_a: 'https://example.org/'}),
    load('ends-with-dot', 'a prefix that ends in a dot', {'a.': 'https://example.org/'}),
    load('empty-namespace', 'an empty namespace', {ex: ''}),
    untyped(load('namespace-number', 'a namespace that is no text', {ex: 1})),
  ]),
  dataFeature('prefixes.expand', 'From a prefixed name to an IRI', [
    load('expands', 'a prefixed name', EX, toFull('ex:Person', 'ex:', 'ex:a/b#c')),
    load('first-colon', 'the first colon separates', EX, toFull('ex:a:b')),
    load('full-iri', 'a full IRI stays', EX, toFull('https://other.example.org/x', 'urn:isbn:1', 'MAILTO:a@example.org', 'data:,x', 'linked://tmp/a')),
    load('scheme-as-prefix', 'a name of a scheme is no prefix', {urn: 'https://example.org/urn/', http: 'https://example.org/http/'}, toFull('urn:a', 'http:a')),
    load('unknown', 'an unknown prefix is refused, never read as an IRI', EX, toFull('foaf:name', 'EX:a', 'tel:1')),
    load('no-colon', 'a name without a colon is refused as a prefix', EX, toFull('Person', '', 'ex')),
    load('object-members', 'a name every JavaScript object has is no prefix', EX, toFull('constructor:a', 'toString:a')),
    load('is-full-iri', 'what counts as a full IRI', EX, isFullIri('https://a', 'x://y', 'urn:a', 'URN:a', 'ex:a', 'tel:1', ':a', '', 'a://', 'ex:http://a')),
  ]),
  dataFeature('prefixes.compact', 'From an IRI to a prefixed name', [
    load('compacts', 'an IRI in a namespace', EX, toPrefixed('https://example.org/Person', 'https://example.org/', 'https://example.org/a-b.c:d')),
    load('no-namespace', 'an IRI in no namespace has none', EX, toPrefixed('https://other.example.org/x')),
    load('illegal-local', 'nor has one with a rest that Turtle would cut or refuse', EX, toPrefixed('https://example.org/a/b', 'https://example.org/a#b', 'https://example.org/.a', 'https://example.org/a.', 'https://example.org/-a', 'https://example.org/é', 'https://example.org/a%20b')),
    load('shared-namespace', 'of two prefixes for one namespace the last is used', {a: 'https://example.org/', b: 'https://example.org/'}, [...toPrefixed('https://example.org/x'), ...toFull('a:x', 'b:x')]),
    load('overlap', 'the first namespace that fits is used, also when a longer one follows', {a: 'https://example.org/', b: 'https://example.org/sub/'}, toPrefixed('https://example.org/sub/x')),
    load('overlap-longer-first', 'the longer one first', {b: 'https://example.org/sub/', a: 'https://example.org/'}, toPrefixed('https://example.org/sub/x', 'https://example.org/x')),
  ]),
];
