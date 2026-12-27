/** The `turtle` layer. The first two features are what the data files of packages use. */
import {readFileSync} from 'node:fs';
import {type DataFeature, dataFeature} from '../define';
import type {TurtleCaseDefinition} from '../turtleReader';

const HEAD = `@prefix ex: <https://example.org/ont/> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix owl: <http://www.w3.org/2002/07/owl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
`;

const read = (id: string, title: string, files: string[], note?: string): TurtleCaseDefinition => ({id, title, files, ...(note && {note})});
const body = (id: string, title: string, text: string, note?: string): TurtleCaseDefinition => read(id, title, [`${HEAD}\n${text}\n`], note);

const LABELS = 'The labels of nodes without a name are free. Here they are numbered in the order of the text: do the same before you compare.';

/** What core registers for itself. */
export const CORE_DATA = readFileSync('src/data/core.ttl', 'utf8');

export const turtleFeatures: DataFeature<TurtleCaseDefinition>[] = [
  dataFeature('turtle.data', 'What a data file is made of', [
    body('triple', 'names with a prefix', 'ex:Bird rdfs:subClassOf ex:Animal .'),
    body('a', '`a` is `rdf:type`', 'ex:Bird a owl:Class .'),
    body('lists', '`;` and `,`, also a `;` too many', 'ex:Bird a owl:Class ;\n  rdfs:subClassOf ex:Animal , ex:Thing ;\n  .'),
    body('iri', 'full IRIs', '<https://example.org/ont/Bird> <http://www.w3.org/2000/01/rdf-schema#seeAlso> <https://example.org/a?b=c#d> .'),
    body('namespace', 'a name that is only the prefix', 'ex: a owl:Ontology .'),
    body('text', 'texts, with and without a language', 'ex:Bird rdfs:label "Bird" , "Bird"@en , "Vogel"@nl-BE .'),
    body('language-case', 'the language of a text is written in small letters', 'ex:Bird rdfs:label "Bird"@en-GB .'),
    body('escapes', 'escapes in a text', 'ex:Bird rdfs:comment "a \\"b\\" \\\\ c\\nd\\te\\rf" .'),
    body('unicode', 'letters outside ASCII, as they are and escaped', 'ex:Bird rdfs:label "Zoë 鳥 😀 \\u00e9 \\U0001F600" .'),
    body('long', 'a text over several lines', 'ex:Bird rdfs:comment """one "two"\nthree""" .'),
    body('datatype', 'values with a datatype', 'ex:Bird ex:since "2020-01-01"^^xsd:date ; ex:code "a"^^xsd:string .'),
    body('numbers', 'numbers and booleans', 'ex:Bird ex:legs 2 ; ex:ratio -1.50 ; ex:mass 1.0e3 ; ex:flies true .'),
    body('comments', 'comments and white space', '# birds\nex:Bird   a # its class\n\towl:Class . # done'),
    body('repeated', 'a triple that is there twice counts once', 'ex:Bird a owl:Class .\nex:Bird a owl:Class .'),
    read('empty', 'an empty file', ['']),
    read('several-files', 'several files are one graph, in their order', [`${HEAD}ex:B a owl:Class .\n`, `${HEAD}ex:A a owl:Class . ex:B a owl:Class .\n`]),
    read('own-prefixes', 'each file has its own prefixes', ['@prefix a: <urn:one:> .\na:x a a:y .\n', '@prefix a: <urn:two:> .\na:x a a:y .\n']),
    read('carriage-returns', 'lines that end in CR LF: another hash, the same triples', ['@prefix a: <urn:one:> .\r\na:x a a:y .\r\n']),
    read('core', "core's own data file", [CORE_DATA], 'The file is `data/core.ttl`.'),
  ]),
  dataFeature('turtle.blank-nodes', 'Nodes without a name', [
    body('restriction', 'a class described in place; no superclass for the hierarchy', 'ex:Bird rdfs:subClassOf ex:Animal , [ a owl:Restriction ; owl:onProperty ex:wing ; owl:minCardinality 2 ] .', LABELS),
    body('collection', 'a list', 'ex:Bird owl:unionOf ( ex:Finch ex:Owl ) .', LABELS),
    body('empty-collection', 'an empty list', 'ex:Bird owl:unionOf () .'),
    body('label', 'a node with a label', '_:x rdfs:label "x" . ex:Bird ex:about _:x .', LABELS),
    read('label-two-files', 'one label in two files is two nodes', ['_:x <urn:p> "1" .\n', '_:x <urn:p> "2" .\n'], LABELS),
  ]),
  dataFeature('turtle.other', 'The rest of Turtle', [
    read('sparql-prefix', '`PREFIX` without a dot', ['PREFIX ex: <https://example.org/ont/>\nex:a ex:b ex:c .\n']),
    read('base', 'a base', ['@base <https://example.org/ont/> .\n<Bird> <p> <#x> .\n']),
    read('single-quotes', 'single quotes', ["<urn:a> <urn:b> 'c' , '''d\ne''' .\n"]),
    body('local-names', 'a name with escapes, digits and a colon', 'ex:a\\,b ex:1 ex:c:d .'),
    body('graph', 'a graph block is not Turtle: core reads it and drops its triples', 'ex:g { ex:a a ex:B . }\nex:c a ex:D .', 'A library may refuse it.'),
  ]),
  dataFeature('turtle.refused', 'A file that is no Turtle', [
    read('no-dot', 'the last dot is missing', ['<urn:a> <urn:b> <urn:c>']),
    read('unknown-prefix', 'a prefix nobody declared', ['ex:a a ex:b .']),
    read('open-text', 'a text without an end', ['<urn:a> <urn:b> "c .']),
    read('second-file', 'one wrong file of two', ['<urn:a> <urn:b> <urn:c> .', 'birds']),
  ]),
];
