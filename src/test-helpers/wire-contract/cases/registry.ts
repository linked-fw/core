/** What the registry answers about the shapes that are registered. */
import {getPropertyShape, getPropertyShapes, getUniquePropertyShapes} from '../../../shapes/nodeShapeData';
import {packageShapes, packagesWithShapes} from '../../../shapes/shapesToTurtle';
import {getNodeShapeUri, NodeShape, PropertyShape} from '../../../shapes/SHACL';
import {Shape} from '../../../shapes/Shape';
import {
  getAllNodeShapes,
  getAllShapeClasses,
  getNodeShape,
  getShapeClass,
  getShapesForTargetClass,
  getSubShapes,
  getSuperShapes,
  getTargetClassId,
  isSubShapeOf,
} from '../../../utils/ShapeClass';
import {Dog, Employee, Person, Pet} from '../../query-fixtures';
import {Crate, SubTopic} from '../moreShapes';
import {ACME_PACKAGE, Article, Entry, field, FIELD_PACKAGE, PressReleaseShape, Section, Topic} from '../shapes';
import {answers, feature, type LayerFeature} from '../shapesLayer';

export const registryFeatures: LayerFeature[] = [
  feature('registry.lookup', 'Registered shapes: all of them, and one by its IRI', [
      answers('all', 'every registered shape, in order of registration', () => getAllNodeShapes()),
      answers('all-classes', 'every registered shape class, in the same order', () => getAllShapeClasses()),
      answers('by-iri', 'a shape by its IRI', () => getNodeShape(getNodeShapeUri(FIELD_PACKAGE, 'Topic'))),
      answers('class-by-iri', 'a shape class by its IRI', () => getShapeClass('https://linked.cm/shape/field-notes/PressRelease')),
      answers('by-reference', 'a shape by a reference', () => getNodeShape({id: 'https://acme.example.org/shape/acme-inventory/Part'})),
      answers('unknown', 'an IRI no shape has', () => getNodeShape('https://linked.cm/shape/field-notes/Nothing')),
    ]),
  feature('registry.inheritance', 'Super-shapes and sub-shapes', [
      answers('super', 'super-shapes, nearest first, the root last', () => getSuperShapes(PressReleaseShape)),
      answers('super-one', 'a shape whose parent is the root', () => getSuperShapes(Topic)),
      answers('super-root', 'the root itself', () => getSuperShapes(Shape)),
      answers('sub', 'sub-shapes of every level, the nearest level first', () => getSubShapes(Entry)),
      answers('sub-direct', 'one level', () => [getSubShapes(Person), getSubShapes(Pet)]),
      answers('sub-none', 'a shape without sub-shapes', () => getSubShapes(Dog)),
      answers('sub-root', 'the root: core records no parent for shapes directly below it', () => getSubShapes(Shape)),
      answers('is-sub', 'a sub-shape at any distance', () => [
        isSubShapeOf(PressReleaseShape, Entry),
        isSubShapeOf(PressReleaseShape, Article),
        isSubShapeOf(Topic, Shape),
      ]),
      answers('is-not-sub', 'itself, the other way round, unrelated', () => [
        isSubShapeOf(Entry, Entry),
        isSubShapeOf(Entry, Article),
        isSubShapeOf(Topic, SubTopic),
      ]),
    ]),
  feature('registry.target-class', 'Target classes and the shapes for a class', [
      answers('own', 'the target class of a shape', () => getTargetClassId(Article)),
      answers('inherited', 'taken from the parent', () => getTargetClassId(SubTopic)),
      answers('none', 'no target class at any level', () => [getTargetClassId(Crate), getTargetClassId(Shape)]),
      answers('one', 'the shape for a class', () => getShapesForTargetClass(field('Article').id)),
      answers('several', 'unrelated shapes of one class, by IRI', () => getShapesForTargetClass(field('Trail').id)),
      answers('sub-shape-left-out', 'a sub-shape of another shape for the class is left out', () =>
        getShapesForTargetClass(field('Topic').id),
      ),
      answers('sub-shape-class', 'a class only a sub-shape has', () => getShapesForTargetClass(field('PressRelease').id)),
      answers('unknown', 'a class no shape has', () => getShapesForTargetClass(field('Nothing').id)),
    ]),
  feature('registry.properties', 'The properties of a shape', [
      answers('own', 'its own, in declaration order', () => getPropertyShapes(PressReleaseShape.shape)),
      answers('all', 'with those of its ancestors, nearest first; an overridden one stays in the list', () =>
        getPropertyShapes(PressReleaseShape.shape, true),
      ),
      answers('unique', 'each label once, the nearest wins', () => getUniquePropertyShapes(PressReleaseShape.shape)),
      answers('unique-employee', 'each label once, on a shape that narrows', () => getUniquePropertyShapes(Employee.shape)),
      answers('root', 'those of the root', () => getPropertyShapes(Shape.shape)),
      answers('by-label', 'one by its label: own, inherited, of the root, unknown', () => [
        getPropertyShape(Article.shape, 'title'),
        getPropertyShape(Article.shape, 'code'),
        getPropertyShape(Article.shape, 'label'),
        getPropertyShape(Article.shape, 'nothing'),
      ]),
      answers('by-label-own', 'one by its label, among its own only', () => [
        getPropertyShape(Article.shape, 'title', false),
        getPropertyShape(Article.shape, 'code', false),
      ]),
      answers('metamodel', 'the properties core writes shapes with', () => [
        getPropertyShapes(NodeShape.shape),
        getPropertyShapes(PropertyShape.shape),
      ]),
    ]),
  feature('registry.packages', 'Shapes by package', [
      answers('names', 'the packages with shapes, by name', () => packagesWithShapes()),
      answers('shapes', 'the shapes of a package, by IRI', () => packageShapes(FIELD_PACKAGE)),
      answers('base-uri', 'of a package with a root of its own', () => packageShapes(ACME_PACKAGE)),
      answers(
        'core',
        'of core: the built-in shapes only',
        () => packageShapes('@_linked/core'),
        {note: 'The fixtures of `query-fixtures.ts` (`Person`, …) declare themselves in core\'s package without being built in: core counts them nowhere.'},
      ),
      answers('unknown', 'of a package without shapes', () => packageShapes('nothing')),
      answers('sub-shape', 'a shape keeps the package that declares it', () => packageShapes(FIELD_PACKAGE).includes(Section.shape)),
    ]),
];
