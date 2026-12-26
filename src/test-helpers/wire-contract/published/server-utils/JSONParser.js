/**
 * Simplified JSONParser for @_linked/core.
 *
 * Handles: Shape instances, Shape classes, Date, ShapeSet, CoreSet, Map,
 * plain objects/arrays, and primitives.
 *
 * All graph-model types (Graph, NamedNode, BlankNode, Literal, Quad, QuadSet,
 * QuadArray, NodeSet, URIMappings, N3 data) have been removed — they no longer
 * exist in @_linked/core.
 */
import { Shape } from '@_linked/core/shapes/Shape';
import { ShapeSet } from '@_linked/core/collections/ShapeSet';
import { CoreSet } from '@_linked/core/collections/CoreSet';
import { getShapeClass } from '@_linked/core/utils/ShapeClass';
import { ServerCallError } from './ServerCallError.js';
const warnedShapeClasses = new Set();
export class JSONParser {
    /**
     * Parse a JSON string back into typed objects.
     */
    static parse(json, options) {
        const object = JSON.parse(json);
        return this.parseObject(object, options);
    }
    /**
     * Convert a plain JS object back into typed objects.
     * Recognizes markers (__s, __sc, __dt, __type) and reconstructs
     * the corresponding Shape/collection instances.
     *
     * A `__proto__` key is always dropped: assigning it would set the result's
     * prototype rather than add a property.
     */
    static parseObject(object, options) {
        var _a;
        return this.parseInternal(object, (_a = options === null || options === void 0 ? void 0 : options.shapeClasses) !== null && _a !== void 0 ? _a : 'allow');
    }
    static parseInternal(object, sc) {
        if (object === null ||
            object === undefined ||
            typeof object === 'string' ||
            typeof object === 'number' ||
            typeof object === 'boolean') {
            return object;
        }
        if (Array.isArray(object)) {
            return object.map((item) => this.parseInternal(item, sc));
        }
        if (typeof object !== 'object') {
            return object;
        }
        // Collection types
        if ('__type' in object) {
            const type = object.__type;
            if (type === 'ss') {
                return this.createShapeSet(object, sc);
            }
            if (type === 'cs') {
                return this.createCoreSet(object, sc);
            }
            if (type === 'cm') {
                return this.createCoreMap(object, sc);
            }
        }
        // Shape instance: {__s: nodeShapeURI, u: instanceURI}
        if ('__s' in object) {
            return this.createShape(object);
        }
        // Shape class: {__sc: nodeShapeURI}
        if ('__sc' in object) {
            if (sc === 'reject') {
                throw new ServerCallError(400, 'Shape class arguments are not accepted');
            }
            if (sc === 'warn') {
                const key = String(object.__sc);
                if (!warnedShapeClasses.has(key)) {
                    warnedShapeClasses.add(key);
                    console.warn(`[linked] a server call argument revives the Shape class ${key}. ` +
                        `This is refused (400) once rpcExposure is 'enforce'.`);
                }
            }
            return this.createShapeClass(object);
        }
        // Date: {__dt: ISO string}
        if ('__dt' in object) {
            return new Date(object.__dt);
        }
        // Legacy wrapper — just unwrap
        if ('__n' in object) {
            return this.parseInternal(object.__n, sc);
        }
        // Plain object — recursively parse values
        const result = {};
        for (const key in object) {
            if (key === '__proto__')
                continue;
            if (Object.prototype.hasOwnProperty.call(object, key)) {
                result[key] = this.parseInternal(object[key], sc);
            }
        }
        return result;
    }
    static createShape(object) {
        const ShapeClass = getShapeClass(object.__s);
        if (!ShapeClass) {
            console.warn(`Unknown shape class ${object.__s}, using generic Shape. ` +
                `The shape class is probably not loaded.`);
            return new Shape({ id: object.u });
        }
        return new ShapeClass({ id: object.u });
    }
    static createShapeClass(object) {
        const ShapeClass = getShapeClass(object.__sc);
        if (!ShapeClass) {
            console.warn(`Unknown shape class ${object.__sc}, using generic Shape. ` +
                `The shape class is probably not loaded.`);
            return Shape;
        }
        return ShapeClass;
    }
    static createShapeSet(object, sc) {
        const set = new ShapeSet();
        for (const entry of object.entries) {
            set.add(this.parseInternal(entry, sc));
        }
        return set;
    }
    static createCoreSet(object, sc) {
        const set = new CoreSet();
        for (const entry of object.entries) {
            set.add(this.parseInternal(entry, sc));
        }
        return set;
    }
    static createCoreMap(object, sc) {
        const map = new Map();
        for (const entry of object.entries) {
            const [key, value] = entry;
            map.set(this.parseInternal(key, sc), this.parseInternal(value, sc));
        }
        return map;
    }
}
//# sourceMappingURL=JSONParser.js.map