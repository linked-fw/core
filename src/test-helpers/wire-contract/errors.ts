/**
 * What the contract keeps of an error: its class, and its message only when that is a text the case
 * gave itself (a store that fails with it), so that it shows whether the error went through as it
 * is. Core's own words stay out: a better sentence must not change the digest.
 */
export interface KeptError {
  name: string;
  message?: string;
}

export function keptError(error: unknown, given: readonly string[] = []): KeptError {
  const {name, message} = error as Error;
  return {name, ...(given.includes(message) && {message})};
}

/** Stands for a text of core inside a result. */
export const MESSAGE = '{message}';

/** The texts a case gives for the failures of its stores and functions. */
export function givenTexts(definition: unknown): string[] {
  const texts: string[] = [];
  JSON.stringify(definition, (key, value) => {
    if (['fails', 'throws', 'message'].includes(key) && typeof value === 'string') texts.push(value);
    return value;
  });
  return texts;
}
