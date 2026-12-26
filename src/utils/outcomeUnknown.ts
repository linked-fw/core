/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

/** Statuses of a gateway that gave up waiting for the server, whatever the body. */
const GATEWAY_STATUSES = new Set([408, 502, 504, 524]);
/** A connection that failed or broke off, as Node and undici name it. */
const CONNECTION_CODE = /^(ECONN|ETIMEDOUT|ESOCKET|EPIPE|EHOST|ENET|ENOTFOUND|EAI_AGAIN|UND_ERR_)/;

/**
 * Whether a write or a commit that failed with `err` may have been carried out all the same: no clear
 * answer of the server came back. Read the data again before you repeat such a write.
 *
 * A store says it with `outcomeUnknown` (`true` or `false`) on its error. Without that, it is read
 * from the error, or from a `cause` below it:
 *
 * - with a `status`: 0 (no answer; not when `url` is empty, since nothing was sent then), 408, 502,
 *   504, 524, a 2xx (an answer that could not be read), and any other 5xx without a `detail`, the
 *   server's own words. A 501 is a refusal without them too: there is no such method, so nothing ran;
 * - without one: a timeout, an abort, or a connection that failed.
 *
 * Any other error is a refusal.
 *
 * A transaction and the dispatch state it on the errors they pass on: a query that failed in a store
 * transaction was rolled back, so its outcome is known, whatever broke the connection. The same holds
 * for an error of the `fn` of `LinkedStorage.transaction`, unless it is that of a write outside it.
 */
export function isOutcomeUnknown(err: unknown): boolean {
  const seen = new Set<unknown>();
  for (let e = err; e && typeof e === 'object' && !seen.has(e); e = (e as {cause?: unknown}).cause) {
    seen.add(e);
    const {outcomeUnknown, status, url, detail, code, name, message} = e as Record<string, unknown>;
    if (typeof outcomeUnknown === 'boolean') return outcomeUnknown;
    if (typeof status === 'number') {
      if (status === 0) return url !== '';
      return GATEWAY_STATUSES.has(status) || (status >= 200 && status < 300) || (status >= 500 && status !== 501 && typeof detail !== 'string');
    }
    if (name === 'AbortError' || name === 'TimeoutError') return true;
    if (typeof code === 'string' && CONNECTION_CODE.test(code)) return true;
    // `fetch` rejects with a bare TypeError, in the words of each engine.
    if (name === 'TypeError' && /^(fetch failed|failed to fetch|load failed|networkerror|terminated)/i.test(String(message))) return true;
  }
  return false;
}

/**
 * State on an error itself whether the outcome is unknown, for {@link isOutcomeUnknown}. A frozen
 * error, or a value that is no object, stays as it is. @internal
 */
export function markOutcome(err: unknown, outcomeUnknown: boolean): void {
  if (err && typeof err === 'object') {
    Reflect.defineProperty(err, 'outcomeUnknown', {value: outcomeUnknown, writable: true, configurable: true});
  }
}

/** Whether an error, or a `cause` below it, states its outcome. @internal */
export function statesOutcome(err: unknown): boolean {
  const seen = new Set<unknown>();
  for (let e = err; e && typeof e === 'object' && !seen.has(e); e = (e as {cause?: unknown}).cause) {
    seen.add(e);
    if (typeof (e as {outcomeUnknown?: unknown}).outcomeUnknown === 'boolean') return true;
  }
  return false;
}
