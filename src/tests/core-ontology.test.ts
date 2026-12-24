/*
 * Core's own vocabulary (`core:`): the package kinds are classes under `core:Package`, typed and
 * labelled in `core.ttl`; nothing npm-specific is left in core (no `npm:` registration, no
 * `core:packageName`) beyond `core:Package ⊑ npm:Package`, stated by IRI.
 */
import {describe, expect, test} from '@jest/globals';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {Parser} from 'n3';
import {coreOntology} from '../ontologies/linked-core';
import {rdf} from '../ontologies/rdf';
import '../ontologies/index';
import {getRegisteredOntologies} from '../utils/Package';

const CORE = 'https://linked.cm/ont/core/';
const RDF_TYPE = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type';
const SUBCLASS = 'http://www.w3.org/2000/01/rdf-schema#subClassOf';
const LABEL = 'http://www.w3.org/2000/01/rdf-schema#label';
const OWL_CLASS = 'http://www.w3.org/2002/07/owl#Class';

const turtle = readFileSync(path.resolve(process.cwd(), 'src/data/core.ttl'), 'utf8');
const quads = new Parser().parse(turtle);
const objects = (subject: string, predicate: string) =>
  quads.filter((q) => q.subject.value === subject && q.predicate.value === predicate).map((q) => q.object.value);

describe('core: package kinds', () => {
  test.each(['OntologyPackage', 'AssetPackage'] as const)('%s is exported and a labelled subclass of core:Package', (name) => {
    expect(coreOntology[name].id).toBe(`${CORE}${name}`);
    expect(objects(`${CORE}${name}`, RDF_TYPE)).toEqual([OWL_CLASS]);
    expect(objects(`${CORE}${name}`, SUBCLASS)).toEqual([coreOntology.Package.id]);
    expect(objects(`${CORE}${name}`, LABEL)).toHaveLength(1);
  });

  test('core:Package is an npm:Package, named by IRI (core does not depend on @_linked/npm)', () => {
    expect(objects(coreOntology.Package.id, SUBCLASS)).toEqual(['https://linked.cm/ont/npm/Package']);
  });

  test('core names no npm term: no packageName, no ontologyTriples, no npm: registration', () => {
    expect('packageName' in coreOntology).toBe(false);
    expect('ontologyTriples' in coreOntology).toBe(false);
    expect(quads.some((q) => q.subject.value === `${CORE}packageName`)).toBe(false);
    expect(turtle).not.toContain('purl.org/on/npm');
    const coreRegistrations = getRegisteredOntologies().filter((r) => r.packageName === '@_linked/core');
    expect(coreRegistrations.map((r) => r.name)).toEqual(['core']);
  });
});

describe('core: ontology status', () => {
  test('core:OntologyStatus is an exported, labelled class', () => {
    expect(coreOntology.OntologyStatus.id).toBe(`${CORE}OntologyStatus`);
    expect(objects(`${CORE}OntologyStatus`, RDF_TYPE)).toEqual([OWL_CLASS]);
    expect(objects(`${CORE}OntologyStatus`, LABEL)).toHaveLength(1);
  });

  test.each(['Draft', 'ReadyForReview', 'Published'] as const)(
    '%s is an exported named individual of core:OntologyStatus, labelled and described',
    (name) => {
      expect(coreOntology[name].id).toBe(`${CORE}${name}`);
      expect(new Set(objects(`${CORE}${name}`, RDF_TYPE))).toEqual(
        new Set(['http://www.w3.org/2002/07/owl#NamedIndividual', coreOntology.OntologyStatus.id]),
      );
      expect(objects(`${CORE}${name}`, LABEL)).toHaveLength(1);
      expect(objects(`${CORE}${name}`, 'http://www.w3.org/2000/01/rdf-schema#comment')).toHaveLength(1);
    },
  );
});

describe('core: component index terms', () => {
  const OWL = 'http://www.w3.org/2002/07/owl#';
  const RDFS = 'http://www.w3.org/2000/01/rdf-schema#';
  const SH_NODE_SHAPE = 'http://www.w3.org/ns/shacl#NodeShape';
  const XSD_STRING = 'http://www.w3.org/2001/XMLSchema#string';

  test.each([
    ['Component', `${OWL}Class`, undefined],
    ['SetComponent', `${OWL}Class`, `${CORE}Component`],
    ['ComponentsGraph', `${OWL}Class`, 'http://www.w3.org/ns/sparql-service-description#NamedGraph'],
  ] as const)('%s is an exported, labelled and described class', (name, type, superClass) => {
    expect(coreOntology[name].id).toBe(`${CORE}${name}`);
    expect(objects(`${CORE}${name}`, RDF_TYPE)).toEqual([type]);
    expect(objects(`${CORE}${name}`, SUBCLASS)).toEqual(superClass ? [superClass] : []);
    expect(objects(`${CORE}${name}`, LABEL)).toHaveLength(1);
    expect(objects(`${CORE}${name}`, `${RDFS}comment`)).toHaveLength(1);
  });

  test.each([
    ['definesComponent', `${OWL}ObjectProperty`, `${CORE}Package`, `${CORE}Component`],
    ['exportName', `${OWL}DatatypeProperty`, `${CORE}Component`, XSD_STRING],
    ['startShape', `${OWL}ObjectProperty`, `${CORE}Component`, SH_NODE_SHAPE],
    ['queryShape', `${OWL}ObjectProperty`, `${CORE}Component`, SH_NODE_SHAPE],
    ['query', `${OWL}DatatypeProperty`, `${CORE}Component`, rdf.JSON.id],
  ] as const)('%s is an exported property with its domain and range', (name, type, domain, range) => {
    expect(coreOntology[name].id).toBe(`${CORE}${name}`);
    expect(objects(`${CORE}${name}`, RDF_TYPE)).toEqual([type]);
    expect(objects(`${CORE}${name}`, `${RDFS}domain`)).toEqual([domain]);
    expect(objects(`${CORE}${name}`, `${RDFS}range`)).toEqual([range]);
    expect(objects(`${CORE}${name}`, LABEL)).toHaveLength(1);
    expect(objects(`${CORE}${name}`, `${RDFS}comment`)).toHaveLength(1);
  });

  test('rdf:JSON is in the rdf module', () => {
    expect(rdf.JSON.id).toBe('http://www.w3.org/1999/02/22-rdf-syntax-ns#JSON');
  });
});

describe('core: labels', () => {
  const OWL = 'http://www.w3.org/2002/07/owl#';
  const typed = (type: string) => quads.filter((q) => q.predicate.value === RDF_TYPE && q.object.value === type).map((q) => q.subject.value);

  test('a class label starts with a capital ("Components graph")', () => {
    const classes = typed(OWL_CLASS);
    expect(classes.length).toBeGreaterThan(0);
    for (const c of classes) for (const label of objects(c, LABEL)) expect(`${c} ${label}`).toBe(`${c} ${label.charAt(0).toUpperCase()}${label.slice(1)}`);
  });

  test('a property label stays lower case ("defines component")', () => {
    const properties = [...typed(`${OWL}ObjectProperty`), ...typed(`${OWL}DatatypeProperty`)];
    expect(properties.length).toBeGreaterThan(0);
    for (const p of properties) for (const label of objects(p, LABEL)) expect(`${p} ${label}`).toBe(`${p} ${label.toLowerCase()}`);
  });
});
