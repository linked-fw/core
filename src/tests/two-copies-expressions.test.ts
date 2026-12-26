import {expect, jest, test} from '@jest/globals';

/** Two copies of core in one process (a bundled one and a linked one) make expressions that are combined. */
test('references of two copies of core stay apart in one expression', async () => {
  const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  const load = async () => {
    let copy: typeof import('../expressions/ExpressionNode');
    await jest.isolateModulesAsync(async () => {
      copy = await import('../expressions/ExpressionNode');
    });
    return copy!;
  };
  const [one, two] = [await load(), await load()];
  expect(one.tracedPropertyExpression).not.toBe(two.tracedPropertyExpression);
  const compared = one.tracedPropertyExpression(['a']).gt(two.tracedPropertyExpression(['b']));
  expect([...compared._refs.values()]).toEqual([['a'], ['b']]);
  error.mockRestore();
});
