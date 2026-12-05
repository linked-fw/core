/**
 * A cast segment's label comes from the shape that owns the segment's property shape, never from
 * its IRI: a shape read as data (imported SHACL, property shape IRIs not minted as
 * `{shape}.{accessor}`) still gets `as(<its label>)`.
 */
import {describe, expect, test, beforeAll} from '@jest/globals';
import {createNodeShapeData, createPropertyShapeData, type NodeShapeData, type PropertyShapeData} from '../shapes/nodeShapeData';
import {registerRuntimeShapes} from '../shapes/registerRuntimeShape';
import {pathToStringWithCasts} from '../queries/castPaths';
import {shacl} from '../ontologies/shacl';
import {xsd} from '../ontologies/xsd';

const NS = 'https://example.org/cast-label-data/';
const vocab = (term: string) => ({id: `${NS}vocab#${term}`});

/** A shape read as data whose property shapes have IRIs of their own (`{NS}prop/{label}`). */
function dataShape(id: string, label: string, targetClass: string, props: Array<Record<string, unknown>>): NodeShapeData {
  const shape = createNodeShapeData(id);
  shape.label = label;
  shape.targetClass = vocab(targetClass);
  shape.propertyShapes = props.map((p) => {
    const prop = createPropertyShapeData();
    Object.assign(prop, {id: `${NS}prop/${label}-${p.label}`, parentNodeShape: shape, ...p});
    return prop;
  });
  return shape;
}

let owner: NodeShapeData;
let dog: NodeShapeData;

describe('cast labels of shapes read as data', () => {
  beforeAll(() => {
    dog = dataShape(`${NS}shape/v1/GuardDog`, 'GuardDog', 'Dog', [{label: 'guardLevel', path: vocab('guardLevel'), datatype: xsd.integer, maxCount: 1}]);
    const animal = dataShape(`${NS}shape/v1/Animal`, 'Animal', 'Animal', [{label: 'name', path: vocab('name'), datatype: xsd.string, maxCount: 1}]);
    owner = dataShape(`${NS}shape/v1/Owner`, 'Owner', 'Owner', [
      {label: 'pet', path: vocab('pet'), class: vocab('Animal'), nodeKind: shacl.IRI, maxCount: 1},
    ]);
    registerRuntimeShapes([dog, animal, owner]);
  });

  test("a cast segment is labelled by its property shape's own node shape", () => {
    const pet = owner.propertyShapes[0] as PropertyShapeData;
    const guardLevel = dog.propertyShapes[0] as PropertyShapeData;
    expect(pathToStringWithCasts(owner, [pet, guardLevel])).toBe('pet.as(GuardDog).guardLevel');
  });
});
