/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

/**
 * The method a query path (`p.location`, a select proxy's value) has to give its expression, so a
 * path can be an argument of any expression method (`s.location.buffer(10).intersects(d.boundary)`).
 * A symbol, so it takes no property name; shared by every copy of core.
 *
 * In a module of its own: the query proxies need it while they load, in an import cycle with
 * `ExpressionNode.ts`.
 */
export const TO_EXPRESSION: unique symbol = Symbol.for('@_linked/core:toExpression') as never;
