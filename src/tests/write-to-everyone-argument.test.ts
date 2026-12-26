import {describe, expect, test} from '@jest/globals';
import {Shape} from '../shapes/Shape';
import {literalProperty} from '../shapes/SHACL';
import {linkedPackage} from '../utils/Package';
import {UpdateBuilder} from '../queries/UpdateBuilder';
import {DeleteBuilder} from '../queries/DeleteBuilder';
import {lowerMutationJSON} from '../queries/lowerMutationJSON';

/**
 * A write to every instance takes no list of nodes. On a read the list names who is asked for, and an
 * empty one means nobody, so a write that ignored it would reach everyone instead.
 */
const {linkedShape} = linkedPackage('write-to-everyone-test');
const ex = (term: string) => ({id: `http://example.org/wte/${term}`});

@linkedShape
class Item extends Shape {
  static targetClass = ex('Item');
  @literalProperty({path: ex('name'), maxCount: 1}) get name(): string { return ''; }
}
const I = Item as any;
const ARGUMENTS: [string, unknown][] = [
  ['an empty list', []], ['a list', [ex('a')]], ['one id', ex('a')], ['undefined, a list that got lost', undefined], ['null', null],
];

describe('an argument is refused, and the error names what to use', () => {
  test.each(ARGUMENTS)('forAll(%s)', (_name, arg) => {
    expect(() => I.update({name: 'x'}).forAll(arg)).toThrow(/forAll\(\) takes no argument.*every instance.*\.for\(id\).*\.where\(/);
  });
  test.each(ARGUMENTS)('delete all(%s) and deleteAll(%s)', (_name, arg) => {
    expect(() => (DeleteBuilder.from(I) as any).all(arg)).toThrow(/all\(\) takes no argument.*every instance.*\.delete\(ids\)/);
    expect(() => I.deleteAll(arg)).toThrow(/deleteAll\(\) takes no argument.*every instance.*\.delete\(ids\)/);
  });
  test('without one they reach every instance', () => {
    expect(I.update({name: 'x'}).forAll().toJSON().mode).toBe('forAll');
    expect(I.deleteAll().toJSON().mode).toBe('all');
  });
});

describe('`subjects` is refused on the envelope of a write', () => {
  const update = () => I.update({name: 'x'});
  const ENVELOPES: [string, () => any, RegExp][] = [
    ['update of all', () => update().forAll().toJSON(), /"targetId".*"where"/],
    ['update by id', () => update().for(ex('a')).toJSON(), /"targetId".*"where"/],
    ['update where', () => update().where((p: any) => p.name.equals('x')).toJSON(), /"targetId".*"where"/],
    ['upsert', () => I.upsert({name: 'x'}).for(ex('a')).toJSON(), /"targetId"/],
    ['delete of all', () => I.deleteAll().toJSON(), /"ids"/],
    ['delete by ids', () => I.delete([ex('a')]).toJSON(), /"ids"/],
  ];
  test.each(ENVELOPES)('%s', (_name, make, instead) => {
    for (const subjects of [[], [ex('a').id], null]) {
      const json = {...make(), subjects};
      const read = json.op === 'delete' ? () => DeleteBuilder.fromJSON(json) : () => UpdateBuilder.fromJSON(json);
      for (const run of [read, () => lowerMutationJSON(json)]) {
        expect(run).toThrow(/"subjects"/);
        expect(run).toThrow(instead);
      }
    }
    expect(() => lowerMutationJSON(make())).not.toThrow();
  });
});
