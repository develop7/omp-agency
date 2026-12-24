var __defProp = Object.defineProperty;
var __export = (target, all4) => {
  for (var name in all4)
    __defProp(target, name, { get: all4[name], enumerable: true });
};

// node_modules/effect/dist/Pipeable.js
var pipeArguments = (self, args2) => {
  let ret = self;
  for (let i = 0; i < args2.length; i++) ret = args2[i](ret);
  return ret;
};
var Prototype = {
  pipe() {
    return pipeArguments(this, arguments);
  }
};
var Class = /* @__PURE__ */ (function() {
  function PipeableBase() {
  }
  PipeableBase.prototype = Prototype;
  return PipeableBase;
})();

// node_modules/effect/dist/Function.js
var dual = function(arity, body) {
  switch (arity) {
    case 0:
    case 1:
      throw new RangeError(`Invalid arity ${arity}`);
    case 2:
      return function(a, b) {
        if (arguments.length >= 2) {
          return body(a, b);
        }
        return function(self) {
          return body(self, a);
        };
      };
    case 3:
      return function(a, b, c) {
        if (arguments.length >= 3) {
          return body(a, b, c);
        }
        return function(self) {
          return body(self, a, b);
        };
      };
  }
  return function() {
    if (typeof arity === "function" ? arity(arguments) : arguments.length >= arity) {
      return body.apply(this, arguments);
    }
    const args2 = Array.prototype.slice.call(arguments);
    return (self) => body(self, ...args2);
  };
};
var identity = (a) => a;
var constant = (value2) => () => value2;
var constTrue = /* @__PURE__ */ constant(true);
var constFalse = /* @__PURE__ */ constant(false);
var constNull = /* @__PURE__ */ constant(null);
var constUndefined = /* @__PURE__ */ constant(void 0);
var constVoid = constUndefined;

// node_modules/effect/dist/Context.js
var Context_exports = {};
__export(Context_exports, {
  Reference: () => Reference,
  Service: () => Service,
  ServiceTypeId: () => ServiceTypeId,
  add: () => add,
  addOrOmit: () => addOrOmit,
  addUnsafe: () => addUnsafe,
  empty: () => empty,
  get: () => get,
  getOption: () => getOption,
  getOrElse: () => getOrElse2,
  getOrUndefined: () => getOrUndefined2,
  getOrUndefinedUnsafe: () => getOrUndefinedUnsafe,
  getReferenceUnsafe: () => getReferenceUnsafe,
  getUnsafe: () => getUnsafe,
  hasSameCache: () => hasSameCache,
  isContext: () => isContext,
  isKey: () => isKey,
  isReference: () => isReference,
  isServiceNotFoundError: () => isServiceNotFoundError,
  make: () => make2,
  makeUnsafe: () => makeUnsafe,
  merge: () => merge,
  mergeAll: () => mergeAll,
  omit: () => omit,
  pick: () => pick,
  shareDefaultValue: () => shareDefaultValue
});

// node_modules/effect/dist/internal/equal.js
var errorSiteKeys = ["line", "column", "sourceURL", "originalLine", "originalColumn"];
var ownKeys = (obj) => {
  const names = Object.getOwnPropertyNames(obj);
  const syms = Object.getOwnPropertySymbols(obj);
  return syms.length > 0 ? [...names, ...syms] : names;
};
var getAllObjectKeys = (obj) => {
  const own = ownKeys(obj);
  const proto = Object.getPrototypeOf(obj);
  if (proto === Object.prototype || proto === null) return own;
  const keys = new Set(own);
  if (obj instanceof Error) {
    keys.delete("stack");
    for (const key of errorSiteKeys) {
      if (!Object.prototype.propertyIsEnumerable.call(obj, key)) keys.delete(key);
    }
  }
  let current = proto;
  while (current !== null && current !== Object.prototype) {
    for (const key of ownKeys(current)) keys.add(key);
    current = Object.getPrototypeOf(current);
  }
  if (typeof obj.constructor === "function" && proto === obj.constructor.prototype) {
    keys.delete("constructor");
  }
  return keys;
};
var byReferenceInstances = /* @__PURE__ */ new WeakSet();
var isDomReference = (u) => {
  for (let p = Object.getPrototypeOf(u); p !== null; p = Object.getPrototypeOf(p)) {
    if (Object.hasOwn(p, "DOCUMENT_NODE") && Object.hasOwn(p, "nodeType") || Object.getOwnPropertyDescriptor(p, Symbol.toStringTag)?.value === "AbstractRange" || Object.hasOwn(p, "compareBoundaryPoints") && Object.hasOwn(p, "startOffset")) return true;
  }
  return false;
};
var objectKind = (u) => Array.isArray(u) ? 5 : ArrayBuffer.isView(u) ? u instanceof DataView ? 7 : 6 : Object.getPrototypeOf(u) === Object.prototype ? 0 : u instanceof Date ? 1 : u instanceof RegExp ? 2 : u instanceof Map ? 3 : u instanceof Set ? 4 : u instanceof ArrayBuffer ? 8 : typeof SharedArrayBuffer !== "undefined" && u instanceof SharedArrayBuffer ? 9 : 0;
var toBytes = (u, kind) => {
  try {
    return kind === 7 ? new Uint8Array(u.buffer, u.byteOffset, u.byteLength) : new Uint8Array(u);
  } catch {
    return void 0;
  }
};
var backEdges = 0;
var addBackEdge = () => {
  backEdges++;
};
var hashCache = /* @__PURE__ */ new WeakMap();
var mix = (h) => {
  h ^= h >>> 16;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  h = Math.imul(h, 3266489909);
  return h ^ h >>> 16;
};
var combine = (self, b) => mix(Math.imul(self, 2654435761) + Math.imul(b, 2246822507));

// node_modules/effect/dist/internal/predicate.js
var hasProperty = (self, property) => (typeof self === "object" && self !== null || typeof self === "function") && property in self;

// node_modules/effect/dist/Hash.js
var symbol = "~effect/Hash";
var hash = (self) => {
  switch (typeof self) {
    case "number":
      return number(self);
    case "bigint":
      return string(self.toString(10));
    case "string":
      return string(self);
    case "function":
    case "object": {
      if (self === null) {
        break;
      }
      const kind = objectKind(self);
      if (kind === 1) {
        if (Number.isNaN(self.getTime())) {
          return string("Invalid Date");
        }
        return string(self.toISOString());
      } else if (kind === 2) {
        return string(self.toString());
      } else {
        if (byReferenceInstances.has(self)) {
          return random(self);
        }
        const cached3 = hashCache.get(self);
        if (cached3 !== void 0) {
          return cached3;
        }
        if (visitedObjects.has(self)) {
          addBackEdge();
          return string("[Circular]");
        }
        visitedObjects.add(self);
        const seen2 = backEdges;
        let h;
        try {
          if (isHash(self)) {
            h = self[symbol]();
          } else if (typeof self === "function") {
            h = random(self);
          } else if (kind >= 7) {
            const bytes = toBytes(self, kind);
            h = bytes === void 0 ? random(self) : hashIndexed(bytes);
          } else if (kind >= 5) {
            h = hashIndexed(self);
          } else if (kind === 3) {
            h = hashUnordered(mapSeed, self, hashMapEntry);
          } else if (kind === 4) {
            h = hashUnordered(setSeed, self, hashSetElement);
          } else {
            h = isDomReference(self) ? random(self) : structure(self);
          }
        } finally {
          visitedObjects.delete(self);
        }
        if (seen2 === backEdges) {
          hashCache.set(self, h);
        }
        return h;
      }
    }
  }
  return optimize(mix(string(String(self))));
};
var random = (self) => {
  let h = randomHashCache.get(self);
  if (h === void 0) {
    randomHashCache.set(self, h = optimize(Math.random() * 4294967296 | 0));
  }
  return h;
};
var combine2 = /* @__PURE__ */ dual(2, combine);
var optimize = (n) => n & 3221225471 | n >>> 1 & 1073741824;
var isHash = (u) => hasProperty(u, symbol) && typeof u[symbol] === "function";
var float64 = /* @__PURE__ */ new DataView(/* @__PURE__ */ new ArrayBuffer(8));
var number = (n) => {
  const h = n | 0;
  if (h === n) {
    return optimize(h);
  }
  float64.setFloat64(0, n !== n ? NaN : n);
  return optimize(combine(float64.getInt32(0), float64.getInt32(4)));
};
var string = (str) => {
  let h = 5381, i = str.length;
  while (i) {
    h = h * 33 ^ str.charCodeAt(--i);
  }
  return optimize(h);
};
var structureKeys = (o, keys) => hashUnordered(12289, keys, (key) => combine(hash(key), hash(o[key])));
var structure = (o) => structureKeys(o, getAllObjectKeys(o));
var hashUnordered = (seed, iter, f) => {
  let h = seed;
  for (const element of iter) {
    h ^= f(element);
  }
  return optimize(h);
};
var array = (arr) => {
  let h = 6151;
  for (const element of arr) {
    h = combine(h, hash(element));
  }
  return optimize(h);
};
var hashIndexed = (arr) => {
  let h = 6151;
  for (let i = 0; i < arr.length; i++) {
    h = combine(h, hash(arr[i]));
  }
  return optimize(h);
};
var mapSeed = /* @__PURE__ */ string("Map");
var setSeed = /* @__PURE__ */ string("Set");
var hashMapEntry = ([k, v]) => combine(hash(k), hash(v));
var hashSetElement = (element) => combine(setSeed, hash(element));
var randomHashCache = /* @__PURE__ */ new WeakMap();
var visitedObjects = /* @__PURE__ */ new WeakSet();

// node_modules/effect/dist/Equal.js
var symbol2 = "~effect/Equal";
function equals() {
  if (arguments.length === 1) {
    return (self) => compareBoth(self, arguments[0]);
  }
  return compareBoth(arguments[0], arguments[1]);
}
function compareBoth(self, that) {
  if (self == null || that == null) return self === that;
  const selfType = typeof self;
  if (selfType !== "object" && selfType !== "function") {
    return self === that || self !== self && that !== that;
  }
  if (self === that) {
    if (pathLeft.length > 0 && !hashCache.has(self)) hash(self);
    return true;
  }
  if (selfType !== typeof that || byReferenceInstances.has(self) || byReferenceInstances.has(that)) {
    return false;
  }
  return compareObjects(self, that);
}
function compareObjects(self, that) {
  const depth = pathLeft.length;
  const prev = seen.get(self);
  if (prev === that) return true;
  let known;
  if (!depth || prev !== void 0) {
    known = results.get(self);
    const cached3 = known?.get(that);
    if (cached3 !== void 0) return cached3;
  }
  let revisited = false;
  for (let i = depth; i-- > 0; ) {
    const sameLeft = pathLeft[i] === self;
    if (sameLeft || pathRight[i] === that) {
      addBackEdge();
      if (sameLeft && pathRight[i] === that) return true;
      revisited = true;
    }
  }
  if (revisited && hash(self) !== hash(that)) return false;
  const seenBack = backEdges;
  pathLeft.push(self);
  pathRight.push(that);
  let result4;
  try {
    result4 = compareStructure(self, that);
  } finally {
    pathLeft.pop();
    pathRight.pop();
    if (!depth) seen.clear();
  }
  if (seenBack !== backEdges) return result4 && hash(self) === hash(that);
  if (depth && prev === void 0) {
    if (result4) seen.set(self, that);
  } else {
    if (!known) results.set(self, known = /* @__PURE__ */ new WeakMap());
    known.set(that, result4);
  }
  return result4;
}
var pathLeft = [];
var pathRight = [];
var seen = /* @__PURE__ */ new Map();
var results = /* @__PURE__ */ new WeakMap();
function compareStructure(self, that) {
  const selfHash = hashCache.get(self);
  if (selfHash !== void 0 && selfHash !== (hashCache.get(that) ?? selfHash)) return false;
  const kind = objectKind(self);
  if (kind === 1 || kind === 2) {
    if (objectKind(that) !== kind) return false;
    if (kind === 2) return self.toString() === that.toString();
    if (hash(self) !== hash(that)) return false;
    const a = self.getTime();
    const b = that.getTime();
    return a === b || a !== a && b !== b;
  }
  const bothEquals = isEqual(self);
  if (bothEquals !== isEqual(that) || typeof self === "function" && !bothEquals) {
    return false;
  }
  if ((bothEquals || isHash(self) || isHash(that)) && hash(self) !== hash(that)) {
    return false;
  }
  if (bothEquals) {
    return self[symbol2](that);
  }
  if (kind !== objectKind(that)) {
    return false;
  }
  if (kind >= 7) {
    const selfBytes = toBytes(self, kind);
    const thatBytes = toBytes(that, kind);
    return selfBytes !== void 0 && thatBytes !== void 0 && compareTypedArrays(selfBytes, thatBytes);
  } else if (kind === 5) {
    return compareArrays(self, that);
  } else if (kind === 6) {
    return self.byteLength === that.byteLength && compareTypedArrays(self, that);
  } else if (kind === 3) {
    return self.size === that.size && compareHashed(self, that, entryHash, equalEntries);
  } else if (kind === 4) {
    return self.size === that.size && compareHashed(self, that, hash, compareBoth);
  }
  return !isDomReference(self) && !isDomReference(that) && compareRecords(self, that);
}
function compareArrays(self, that) {
  if (self.length !== that.length) {
    return false;
  }
  for (let i = 0; i < self.length; i++) {
    if (!compareBoth(self[i], that[i])) {
      return false;
    }
  }
  return true;
}
function compareTypedArrays(self, that) {
  if (self.length !== that.length) {
    return false;
  }
  for (let i = 0; i < self.length; i++) {
    if (self[i] !== that[i]) {
      return false;
    }
  }
  return true;
}
function compareRecords(self, that) {
  const selfKeys = getAllObjectKeys(self);
  const thatKeys = getAllObjectKeys(that);
  const thatIsSet = thatKeys instanceof Set;
  if ((selfKeys instanceof Set ? selfKeys.size : selfKeys.length) !== (thatIsSet ? thatKeys.size : thatKeys.length)) {
    return false;
  }
  for (const key of selfKeys) {
    if (!(thatIsSet ? thatKeys.has(key) : Object.hasOwn(that, key)) || !compareBoth(self[key], that[key])) {
      return false;
    }
  }
  return true;
}
function compareHashed(self, that, hashOf, equivalent) {
  const groups = /* @__PURE__ */ new Map();
  let remaining = 0;
  for (const item of that) {
    const h = hashOf(item);
    const group = groups.get(h);
    if (group) group.push(item);
    else groups.set(h, [item]);
    remaining++;
  }
  outer: for (const item of self) {
    const group = groups.get(hashOf(item));
    if (group) {
      for (let i = 0; i < group.length; i++) {
        if (equivalent(item, group[i])) {
          group[i] = group[group.length - 1];
          group.pop();
          remaining--;
          continue outer;
        }
      }
    }
    return false;
  }
  return remaining === 0;
}
var entryHash = (entry) => hash(entry[0]);
var equalEntries = (self, that) => compareBoth(self[0], that[0]) && compareBoth(self[1], that[1]);
var isEqual = (u) => hasProperty(u, symbol2) && typeof u[symbol2] === "function";
var byReferenceUnsafe = (obj) => {
  byReferenceInstances.add(obj);
  return obj;
};

// node_modules/effect/dist/internal/record.js
function ownEnumerableKeys(self) {
  const keys = Object.keys(self);
  for (const key of Object.getOwnPropertySymbols(self)) {
    if (Object.prototype.propertyIsEnumerable.call(self, key)) {
      keys.push(key);
    }
  }
  return keys;
}
function assignProperty(self, key, value2) {
  if (key === "__proto__") {
    Object.defineProperty(self, key, {
      value: value2,
      writable: true,
      enumerable: true,
      configurable: true
    });
  } else {
    ;
    self[key] = value2;
  }
}
function assignProperties(self, source) {
  if (!Object.hasOwn(source, "__proto__")) {
    Object.assign(self, source);
    return;
  }
  for (const key of ownEnumerableKeys(source)) {
    assignProperty(self, key, source[key]);
  }
}

// node_modules/effect/dist/Predicate.js
function isString(input) {
  return typeof input === "string";
}
function isNumber(input) {
  return typeof input === "number";
}
function isFunction(input) {
  return typeof input === "function";
}
function isUndefined(input) {
  return input === void 0;
}
function isNotUndefined(input) {
  return input !== void 0;
}
var hasProperty2 = /* @__PURE__ */ dual(2, hasProperty);
var isTagged = /* @__PURE__ */ dual(2, (self, tag2) => hasProperty2(self, "_tag") && self["_tag"] === tag2);
function isIterable(input) {
  return hasProperty2(input, Symbol.iterator) || isString(input);
}

// node_modules/effect/dist/Redactable.js
var symbolRedactable = /* @__PURE__ */ Symbol.for("~effect/Redactable");
var isRedactable = (u) => hasProperty2(u, symbolRedactable);
function redact(u) {
  if (isRedactable(u)) return getRedacted(u);
  return u;
}
function getRedacted(redactable) {
  return redactable[symbolRedactable](globalThis[currentFiberTypeId]?.context ?? emptyContext);
}
var currentFiberTypeId = "~effect/Fiber/currentFiber";
var emptyMap = /* @__PURE__ */ new Map();
var emptyContext = {
  "~effect/Context": {},
  base: emptyMap,
  depth: 0,
  mapUnsafe: emptyMap,
  pipe() {
    return pipeArguments(this, arguments);
  }
};

// node_modules/effect/dist/Formatter.js
function format(input, options) {
  const space = options?.space ?? 0;
  const ancestors = /* @__PURE__ */ new WeakSet();
  const gap = !space ? "" : typeof space === "number" ? " ".repeat(space) : space;
  const ind = (d) => gap.repeat(d);
  const wrap = (v, body) => {
    const ctor = v?.constructor;
    return ctor && ctor !== Object.prototype.constructor && ctor.name ? `${ctor.name}(${body})` : body;
  };
  const ownKeys2 = (o) => {
    try {
      return Reflect.ownKeys(o);
    } catch {
      return ["[ownKeys threw]"];
    }
  };
  function recur(v, d = 0) {
    try {
      return recurUnsafe(v, d);
    } catch {
      if (typeof v === "object" && v !== null || typeof v === "function") ancestors.delete(v);
      return "[inspection threw]";
    }
  }
  function recurUnsafe(v, d = 0) {
    if (typeof v === "string") return JSON.stringify(v);
    if (typeof v === "number" || v == null || typeof v === "boolean" || typeof v === "symbol") return String(v);
    if (typeof v === "bigint") return String(v) + "n";
    if (typeof v === "object" || typeof v === "function") {
      if (ancestors.has(v)) return CIRCULAR;
      ancestors.add(v);
      let output;
      if (symbolRedactable in v) {
        output = recur(getRedacted(v), d);
      } else if (Array.isArray(v)) {
        output = !gap || v.length <= 1 ? `[${v.map((x) => recur(x, d)).join(",")}]` : `[
${ind(d + 1)}${v.map((x) => recur(x, d + 1)).join(",\n" + ind(d + 1))}
${ind(d)}]`;
      } else if (v instanceof Date) {
        output = formatDate(v);
      } else if (!options?.ignoreToString && hasProperty(v, "toString") && typeof v["toString"] === "function" && v["toString"] !== Object.prototype.toString && v["toString"] !== Array.prototype.toString) {
        const s = safeToString(v);
        output = v instanceof Error && v.cause !== void 0 ? `${s} (cause: ${recur(v.cause, d)})` : s;
      } else if (Symbol.iterator in v) {
        output = `${v.constructor.name}(${recur(Array.from(v), d)})`;
      } else {
        const keys = ownKeys2(v);
        if (!gap || keys.length <= 1) {
          const body = `{${keys.map((k) => `${formatPropertyKey(k)}:${recur(safeGet(v, k), d)}`).join(",")}}`;
          output = wrap(v, body);
        } else {
          const body = `{
${keys.map((k) => `${ind(d + 1)}${formatPropertyKey(k)}: ${recur(safeGet(v, k), d + 1)}`).join(",\n")}
${ind(d)}}`;
          output = wrap(v, body);
        }
      }
      ancestors.delete(v);
      return output;
    }
    return String(v);
  }
  return recur(input, 0);
}
var CIRCULAR = "[Circular]";
function formatPropertyKey(name) {
  return typeof name === "string" ? JSON.stringify(name) : String(name);
}
function formatDate(date) {
  try {
    return date.toISOString();
  } catch {
    return "Invalid Date";
  }
}
function safeToString(input) {
  try {
    const s = input.toString();
    return typeof s === "string" ? s : String(s);
  } catch {
    return "[toString threw]";
  }
}
function safeGet(input, key) {
  try {
    return input[key];
  } catch {
    return "[property access threw]";
  }
}
function formatJson(input, options) {
  const ancestors = [];
  let sources;
  return JSON.stringify(input, function(key, value2) {
    const original = Object.getOwnPropertyDescriptor(sources?.get(this) ?? this, key)?.value;
    const redacted = hasProperty(original, symbolRedactable) ? redact(original) : redact(value2);
    if (typeof redacted === "bigint") {
      return format(redacted);
    }
    if (typeof redacted !== "object" || redacted === null) {
      return redacted;
    }
    const current = redacted instanceof Error && !hasProperty(redacted, "toJSON") ? {
      ...redacted,
      name: redacted.name,
      message: redacted.message
    } : redacted;
    while (ancestors.length > 0 && ancestors[ancestors.length - 1] !== this) {
      ancestors.pop();
    }
    if (ancestors.includes(redacted)) {
      return void 0;
    }
    ancestors.push(redacted);
    if (current !== redacted) {
      ancestors.push(current);
    }
    if (!hasGetter(current) || isJsonPrimitiveWrapper(current)) {
      return current;
    }
    const view = redactingView(current);
    (sources ??= /* @__PURE__ */ new WeakMap()).set(view, current);
    ancestors.push(view);
    return view;
  }, options?.space) ?? "null";
}
var lookupGetter = Object.prototype.__lookupGetter__;
function hasGetter(object) {
  const keys = Object.getOwnPropertyNames(object);
  for (let i = 0; i < keys.length; i++) {
    const getter = lookupGetter !== void 0 ? lookupGetter.call(object, keys[i]) : Object.getOwnPropertyDescriptor(object, keys[i])?.get;
    if (getter !== void 0) {
      return true;
    }
  }
  return false;
}
function redactingView(object) {
  const view = Array.isArray(object) ? [] : {};
  const keys = Array.isArray(object) ? Array.from({
    length: object.length
  }, (_, i) => String(i)) : Object.keys(object);
  for (const key of keys) {
    Object.defineProperty(view, key, {
      enumerable: true,
      get: () => {
        const value2 = Reflect.get(object, key);
        return Object.getOwnPropertyDescriptor(object, key)?.get !== void 0 ? redact(value2) : value2;
      }
    });
  }
  return view;
}
function isJsonPrimitiveWrapper(object) {
  for (const valueOf of [Number.prototype.valueOf, Boolean.prototype.valueOf, String.prototype.valueOf]) {
    try {
      Reflect.apply(valueOf, object, []);
      return true;
    } catch {
    }
  }
  return false;
}

// node_modules/effect/dist/Inspectable.js
var NodeInspectSymbol = /* @__PURE__ */ Symbol.for("nodejs.util.inspect.custom");
var toJson = (input) => {
  try {
    input = redact(input);
    if (hasProperty2(input, "toJSON") && isFunction(input["toJSON"]) && input["toJSON"].length === 0) {
      return input.toJSON();
    } else if (Array.isArray(input)) {
      return input.map(toJson);
    }
    return input;
  } catch {
    return "[toJSON threw]";
  }
};
var toStringUnknown = (u, whitespace = 2) => {
  if (typeof u === "string") {
    return u;
  }
  try {
    return typeof u === "object" ? formatJson(u, {
      space: whitespace
    }) : format(u, {
      space: whitespace
    });
  } catch {
    return String(u);
  }
};
var BaseProto = {
  toJSON() {
    return toJson(this);
  },
  [NodeInspectSymbol]() {
    return this.toJSON();
  },
  toString() {
    return format(this.toJSON());
  }
};
var Class2 = class {
  /**
   * Node.js custom inspection method.
   *
   * **When to use**
   *
   * Use to expose the class JSON representation to Node.js inspection.
   *
   * @since 2.0.0
   */
  [NodeInspectSymbol]() {
    return this.toJSON();
  }
  /**
   * Returns a formatted string representation of this object.
   *
   * **When to use**
   *
   * Use to format the class JSON representation as a string.
   *
   * @since 2.0.0
   */
  toString() {
    return format(this.toJSON());
  }
};

// node_modules/effect/dist/internal/stackTraceLimit.js
var isStackTraceLimitWritable = () => {
  const desc = Object.getOwnPropertyDescriptor(Error, "stackTraceLimit");
  if (desc === void 0) {
    return Object.isExtensible(Error);
  }
  return Object.hasOwn(desc, "writable") ? desc.writable === true : desc.set !== void 0;
};
var canWriteStackTraceLimit = /* @__PURE__ */ isStackTraceLimitWritable();
var getStackTraceLimit = () => Error.stackTraceLimit;
var setStackTraceLimit = (value2) => {
  if (canWriteStackTraceLimit) {
    ;
    Error.stackTraceLimit = value2;
  }
};

// node_modules/effect/dist/Utils.js
var SingleShotGen = class {
  constructor(self) {
    this.value = self;
    this.done = false;
  }
  /**
   * Yields the stored value once, then completes with the value sent back in.
   *
   * **When to use**
   *
   * Use to advance a `SingleShotGen` through its single yield and completion
   * step.
   *
   * @since 2.0.0
   */
  next(a) {
    if (this.done) {
      this.value = a;
      return this;
    }
    this.done = true;
    return {
      value: this.value,
      done: false
    };
  }
};
var pickInternalCall = () => {
  const InternalTypeId = "~effect/Utils/internal";
  const standard = {
    [InternalTypeId]: (body) => {
      return body();
    }
  };
  const forced = {
    [InternalTypeId]: (body) => {
      try {
        return body();
      } finally {
      }
    }
  };
  const limit = getStackTraceLimit();
  if (limit === 0) return forced[InternalTypeId];
  setStackTraceLimit(2);
  const error = standard[InternalTypeId](() => new Error());
  setStackTraceLimit(limit);
  return error.stack?.includes(InternalTypeId) === true ? standard[InternalTypeId] : forced[InternalTypeId];
};
var internalCall = /* @__PURE__ */ pickInternalCall();

// node_modules/effect/dist/internal/core.js
var EffectTypeId = `~effect/Effect`;
var ExitTypeId = `~effect/Exit`;
var effectVariance = {
  _A: identity,
  _E: identity,
  _R: identity
};
var identifier = `${EffectTypeId}/identifier`;
var args = `${EffectTypeId}/args`;
var evaluate = `${EffectTypeId}/evaluate`;
var contA = `${EffectTypeId}/successCont`;
var contE = `${EffectTypeId}/failureCont`;
var contAll = `${EffectTypeId}/ensureCont`;
var Yield = /* @__PURE__ */ Symbol.for("effect/Effect/Yield");
var PipeInspectableProto = {
  pipe() {
    return pipeArguments(this, arguments);
  },
  toJSON() {
    return {
      ...this
    };
  },
  toString() {
    return format(this.toJSON(), {
      ignoreToString: true,
      space: 2
    });
  },
  [NodeInspectSymbol]() {
    return this.toJSON();
  }
};
var StructuralProto = {
  [symbol]() {
    return structureKeys(this, ownEnumerableKeys(this));
  },
  [symbol2](that) {
    const selfKeys = ownEnumerableKeys(this);
    if (selfKeys.length !== ownEnumerableKeys(that).length) return false;
    for (const key of selfKeys) {
      if (!Object.prototype.propertyIsEnumerable.call(that, key) || !equals(this[key], that[key])) {
        return false;
      }
    }
    return true;
  }
};
var EffectProto = {
  [EffectTypeId]: effectVariance,
  ...PipeInspectableProto,
  [Symbol.iterator]() {
    return new SingleShotGen(this);
  }
};
var isEffect = (u) => hasProperty(u, EffectTypeId);
var isExit = (u) => hasProperty(u, ExitTypeId);
var CauseTypeId = "~effect/Cause";
var CauseReasonTypeId = "~effect/Cause/Reason";
var isCause = (self) => hasProperty(self, CauseTypeId);
var CauseImpl = class {
  constructor(failures) {
    this[CauseTypeId] = CauseTypeId;
    this.reasons = failures;
  }
  pipe() {
    return pipeArguments(this, arguments);
  }
  toJSON() {
    return {
      _id: "Cause",
      reasons: this.reasons.map((f) => f.toJSON())
    };
  }
  toString() {
    return `Cause(${format(this.reasons)})`;
  }
  [NodeInspectSymbol]() {
    return this.toJSON();
  }
  [symbol2](that) {
    return isCause(that) && this.reasons.length === that.reasons.length && this.reasons.every((e, i) => equals(e, that.reasons[i]));
  }
  [symbol]() {
    return array(this.reasons);
  }
};
var annotationsMap = /* @__PURE__ */ new WeakMap();
var annotateReasonMap = (reason, annotations, options) => {
  if (annotations.size === 0) return reason;
  const overwrite = options?.overwrite === true;
  const newAnnotations = new Map(reason.annotations);
  for (const [key, value2] of annotations) {
    if (overwrite || !newAnnotations.has(key)) {
      newAnnotations.set(key, value2);
    }
  }
  if (!overwrite && newAnnotations.size === reason.annotations.size) return reason;
  const self = Object.assign(Object.create(Object.getPrototypeOf(reason)), reason);
  self.annotations = newAnnotations;
  return self;
};
var ReasonBase = class {
  constructor(_tag, annotations, originalError) {
    if (annotations !== constEmptyAnnotations && typeof originalError === "object" && originalError !== null && annotations.size > 0) {
      const prevAnnotations = annotationsMap.get(originalError);
      if (prevAnnotations) {
        annotations = new Map([...prevAnnotations, ...annotations]);
      }
      annotationsMap.set(originalError, annotations);
    }
    this[CauseReasonTypeId] = CauseReasonTypeId;
    this.annotations = annotations;
    this._tag = _tag;
  }
  annotate(annotations, options) {
    return annotateReasonMap(this, annotations.mapUnsafe, options);
  }
  pipe() {
    return pipeArguments(this, arguments);
  }
  [NodeInspectSymbol]() {
    return this.toString();
  }
};
var constEmptyAnnotations = /* @__PURE__ */ new Map();
var Fail = class extends ReasonBase {
  constructor(error, annotations = constEmptyAnnotations) {
    super("Fail", annotations, error);
    this.error = error;
  }
  toString() {
    return `Fail(${format(this.error)})`;
  }
  toJSON() {
    return {
      _tag: "Fail",
      error: this.error
    };
  }
  [symbol2](that) {
    return isFailReason(that) && equals(this.error, that.error) && equals(this.annotations, that.annotations);
  }
  [symbol]() {
    const error = hash(this.error);
    return combine(combine(hash(this.annotations), error), string(this._tag));
  }
};
var causeFromReasons = (reasons) => new CauseImpl(reasons);
var dedupeReasons = (self, that) => {
  const buckets = /* @__PURE__ */ new Map();
  const out = [];
  for (const reason of self.concat(that)) {
    const hash2 = hash(reason);
    const bucket = buckets.get(hash2);
    if (bucket === void 0) {
      buckets.set(hash2, [reason]);
    } else if (bucket.some((previous) => equals(previous, reason))) {
      continue;
    } else {
      bucket.push(reason);
    }
    out.push(reason);
  }
  return out;
};
var causeCombine = /* @__PURE__ */ dual(2, (self, that) => {
  if (self.reasons.length === 0) {
    return that;
  } else if (that.reasons.length === 0) {
    return self;
  }
  const reasons = dedupeReasons(self.reasons, that.reasons);
  return reasons.length === self.reasons.length && reasons.every((reason, i) => reason === self.reasons[i]) ? self : new CauseImpl(reasons);
});
var causeAddInterrupts = (self, interrupts) => {
  const reasons = self.reasons.slice();
  for (const reason of interrupts.reasons) {
    if (isInterruptReason(reason) && !reasons.some((r) => isInterruptReason(r) && r.fiberId === reason.fiberId && r.annotations === reason.annotations)) {
      reasons.push(reason);
    }
  }
  return reasons.length === self.reasons.length ? self : new CauseImpl(reasons);
};
var causeEmpty = /* @__PURE__ */ new CauseImpl([]);
var causeFail = (error) => new CauseImpl([new Fail(error)]);
var Die = class extends ReasonBase {
  constructor(defect, annotations = constEmptyAnnotations) {
    super("Die", annotations, defect);
    this.defect = defect;
  }
  toString() {
    return `Die(${format(this.defect)})`;
  }
  toJSON() {
    return {
      _tag: "Die",
      defect: this.defect
    };
  }
  [symbol2](that) {
    return isDieReason(that) && equals(this.defect, that.defect) && equals(this.annotations, that.annotations);
  }
  [symbol]() {
    const defect = hash(this.defect);
    return combine(combine(hash(this.annotations), defect), string(this._tag));
  }
};
var causeDie = (defect) => new CauseImpl([new Die(defect)]);
var causeAnnotateMap = (self, annotations, options) => {
  if (annotations.size === 0) return self;
  return new CauseImpl(self.reasons.map((f) => annotateReasonMap(f, annotations, options)));
};
var isFailReason = (self) => self._tag === "Fail";
var isDieReason = (self) => self._tag === "Die";
var isInterruptReason = (self) => self._tag === "Interrupt";
function defaultEvaluate(_fiber) {
  return exitDie(`Effect.evaluate: Not implemented`);
}
var makePrimitiveProto = (options) => ({
  ...EffectProto,
  toJSON() {
    return {
      _id: "Effect",
      op: this[identifier],
      ...args in this ? {
        args: this[args]
      } : void 0
    };
  },
  [identifier]: options.op,
  [evaluate]: options[evaluate] ?? defaultEvaluate,
  [contA]: options[contA],
  [contE]: options[contE],
  [contAll]: options[contAll]
});
var makePrimitive = (options) => {
  const Proto3 = makePrimitiveProto(options);
  const PrimitiveImpl = function(value2) {
    this[args] = value2;
  };
  PrimitiveImpl.prototype = Proto3;
  return function(value2) {
    return new PrimitiveImpl(value2);
  };
};
var makeExit = (options) => {
  const opHash = string(options.op);
  const Proto3 = {
    [ExitTypeId]: ExitTypeId,
    _tag: options.op,
    get [options.prop]() {
      return this[args];
    },
    ...EffectProto,
    [identifier]: options.op,
    [evaluate]: options[evaluate],
    toString() {
      return `${options.op}(${format(this[args])})`;
    },
    toJSON() {
      return {
        _id: "Exit",
        _tag: options.op,
        [options.prop]: this[args]
      };
    },
    [symbol2](that) {
      return isExit(that) && that._tag === this._tag && equals(this[args], that[args]);
    },
    [symbol]() {
      return combine(opHash, hash(this[args]));
    }
  };
  const ExitPrimitive = function(value2) {
    this[args] = value2;
  };
  ExitPrimitive.prototype = Proto3;
  return function(value2) {
    return new ExitPrimitive(value2);
  };
};
var exitSucceed = /* @__PURE__ */ makeExit({
  op: "Success",
  prop: "value",
  [evaluate](fiber3) {
    const cont = fiber3.getCont(contA);
    return cont ? cont[contA](this[args], fiber3, this) : fiber3.yieldWith(this);
  }
});
var StackTraceKey = "effect/Cause/StackTrace";
var InterruptorStackTrace = {
  key: "effect/Cause/InterruptorStackTrace"
};
var needsStackFrame = (cause) => {
  for (let i = 0; i < cause.reasons.length; i++) {
    if (!cause.reasons[i].annotations.has(StackTraceKey)) return true;
  }
  return false;
};
var exitFailCause = /* @__PURE__ */ makeExit({
  op: "Failure",
  prop: "cause",
  [evaluate](fiber3) {
    let cause = this[args];
    let annotated = false;
    if (fiber3.cache.stackFrame && needsStackFrame(cause)) {
      cause = causeAnnotateMap(cause, /* @__PURE__ */ new Map([[StackTraceKey, fiber3.cache.stackFrame]]));
      annotated = true;
    }
    let cont = fiber3.getCont(contE);
    const interruptedCause = fiber3._interruptedCause;
    if (interruptedCause && fiber3.interruptible) {
      let skippedHandler = false;
      while (cont && fiber3.interruptible) {
        skippedHandler ||= identifier in cont;
        cont = fiber3.getCont(contE);
      }
      if (skippedHandler) {
        cause = causeFromReasons(cause.reasons.filter((reason) => reason._tag !== "Fail"));
      }
      cause = causeAddInterrupts(cause, interruptedCause);
      annotated = true;
    }
    return cont ? cont[contE](cause, fiber3, annotated ? void 0 : this) : fiber3.yieldWith(annotated ? exitFailCause(cause) : this);
  }
});
var exitFail = (e) => exitFailCause(causeFail(e));
var exitDie = (defect) => exitFailCause(causeDie(defect));
var withFiber = /* @__PURE__ */ makePrimitive({
  op: "WithFiber",
  [evaluate](fiber3) {
    return this[args](fiber3);
  }
});
var withFiberSucceed = /* @__PURE__ */ makePrimitive({
  op: "WithFiberSucceed",
  [evaluate](fiber3) {
    const value2 = this[args](fiber3);
    const cont = fiber3.getCont(contA);
    return cont ? cont[contA](value2, fiber3) : fiber3.yieldWith(exitSucceed(value2));
  }
});
var YieldableError = /* @__PURE__ */ (function() {
  class YieldableError2 extends globalThis.Error {
  }
  const proto = /* @__PURE__ */ makePrimitiveProto({
    op: "YieldableError",
    [evaluate]() {
      return exitFail(this);
    }
  });
  delete proto.toString;
  Object.assign(YieldableError2.prototype, proto);
  return YieldableError2;
})();
var Error2 = /* @__PURE__ */ (function() {
  const plainArgsSymbol = /* @__PURE__ */ Symbol.for("effect/Data/Error/plainArgs");
  return class Base extends YieldableError {
    constructor(args2) {
      super(args2?.message, args2?.cause ? {
        cause: args2.cause
      } : void 0);
      if (args2) {
        assignProperties(this, args2);
        Object.defineProperty(this, plainArgsSymbol, {
          value: args2,
          enumerable: false
        });
      }
    }
    toJSON() {
      return {
        ...this[plainArgsSymbol],
        ...this
      };
    }
  };
})();
var TaggedError = (tag2) => {
  class Base extends Error2 {
    _tag = tag2;
  }
  ;
  Base.prototype.name = tag2;
  return Base;
};
var NoSuchElementErrorTypeId = "~effect/Cause/NoSuchElementError";
var isNoSuchElementError = (u) => hasProperty(u, NoSuchElementErrorTypeId);
var NoSuchElementError = class extends (/* @__PURE__ */ TaggedError("NoSuchElementError")) {
  [NoSuchElementErrorTypeId] = NoSuchElementErrorTypeId;
  constructor(message) {
    super({
      message
    });
  }
};
var DoneTypeId = "~effect/Cause/Done";
var isDone = (u) => hasProperty(u, DoneTypeId);
var DoneVoid = {
  [DoneTypeId]: DoneTypeId,
  _tag: "Done",
  value: void 0
};
var Done = (value2) => {
  if (value2 === void 0) return DoneVoid;
  return {
    [DoneTypeId]: DoneTypeId,
    _tag: "Done",
    value: value2
  };
};
var doneVoid = /* @__PURE__ */ exitFail(DoneVoid);
var done = (value2) => {
  if (value2 === void 0) return doneVoid;
  return exitFail(Done(value2));
};

// node_modules/effect/dist/Effectable.js
var Prototype2 = (options) => makePrimitiveProto({
  op: options.label,
  [evaluate]: options.evaluate
});

// node_modules/effect/dist/internal/fiberCachedKeys.js
var SchedulerKey = "effect/Scheduler";
var MaxOpsBeforeYieldKey = "effect/Scheduler/MaxOpsBeforeYield";
var PreventSchedulerYieldKey = "effect/Scheduler/PreventSchedulerYield";
var TracerKey = "effect/Tracer";
var ParentSpanKey = "effect/Tracer/ParentSpan";
var TracerEnabledKey = "effect/References/TracerEnabled";
var CurrentStackFrameKey = "effect/References/CurrentStackFrame";
var CurrentLogLevelKey = "effect/References/CurrentLogLevel";
var MinimumLogLevelKey = "effect/References/MinimumLogLevel";
var FiberRuntimeMetricsKey = "effect/Metric/FiberRuntimeMetrics";
var SupervisorKey = "effect/Supervisor";
var defaultMaxOpsBeforeYield = 2048;
var defaultPreventSchedulerYield = false;
var defaultTracerEnabled = true;
var defaultCurrentLogLevel = "Info";
var defaultMinimumLogLevel = "Info";
var runtimeKeys = [SchedulerKey, TracerKey, TracerEnabledKey, ParentSpanKey, CurrentLogLevelKey, MinimumLogLevelKey, CurrentStackFrameKey, FiberRuntimeMetricsKey, SupervisorKey, MaxOpsBeforeYieldKey, PreventSchedulerYieldKey];
var fiberCachedKeys = /* @__PURE__ */ new Set(runtimeKeys);

// node_modules/effect/dist/internal/doNotation.js
var let_ = (map4) => dual(3, (self, name, f) => map4(self, (a) => ({
  ...a,
  [name]: f(a)
})));
var bindTo = (map4) => dual(2, (self, name) => map4(self, (a) => ({
  [name]: a
})));
var bind = (map4, flatMap5) => dual(3, (self, name, f) => flatMap5(self, (a) => map4(f(a), (b) => ({
  ...a,
  [name]: b
}))));

// node_modules/effect/dist/internal/option.js
var TypeId = "~effect/Option";
var CommonProto = {
  [TypeId]: {
    _A: (_) => _
  },
  ...PipeInspectableProto,
  [Symbol.iterator]() {
    return new SingleShotGen(this);
  }
};
var SomeProto = /* @__PURE__ */ Object.defineProperty(/* @__PURE__ */ Object.assign(/* @__PURE__ */ Object.create(CommonProto), {
  _tag: "Some",
  _op: "Some",
  [symbol2](that) {
    return isOption(that) && isSome(that) && equals(this.value, that.value);
  },
  [symbol]() {
    return combine2(hash(this._tag))(hash(this.value));
  },
  toString() {
    return `some(${format(this.value)})`;
  },
  toJSON() {
    return {
      _id: "Option",
      _tag: this._tag,
      value: toJson(this.value)
    };
  }
}), "valueOrUndefined", {
  get() {
    return this.value;
  }
});
var NoneHash = /* @__PURE__ */ hash("None");
var NoneProto = /* @__PURE__ */ Object.assign(/* @__PURE__ */ Object.create(CommonProto), {
  _tag: "None",
  _op: "None",
  valueOrUndefined: void 0,
  [symbol2](that) {
    return isOption(that) && isNone(that);
  },
  [symbol]() {
    return NoneHash;
  },
  toString() {
    return `none()`;
  },
  toJSON() {
    return {
      _id: "Option",
      _tag: this._tag
    };
  }
});
var isOption = (input) => hasProperty2(input, TypeId);
var isNone = (fa) => fa._tag === "None";
var isSome = (fa) => fa._tag === "Some";
var none = /* @__PURE__ */ Object.create(NoneProto);
var SomeImpl = function(value2) {
  this.value = value2;
};
SomeImpl.prototype = SomeProto;
var some = (value2) => new SomeImpl(value2);

// node_modules/effect/dist/internal/result.js
var TypeId2 = "~effect/Result";
var CommonProto2 = {
  [TypeId2]: {
    /* v8 ignore next 2 */
    _A: (_) => _,
    _E: (_) => _
  },
  ...PipeInspectableProto,
  [Symbol.iterator]() {
    return new SingleShotGen(this);
  }
};
var SuccessProto = /* @__PURE__ */ Object.assign(/* @__PURE__ */ Object.create(CommonProto2), {
  _tag: "Success",
  _op: "Success",
  [symbol2](that) {
    return isResult(that) && isSuccess(that) && equals(this.success, that.success);
  },
  [symbol]() {
    return combine2(hash(this._tag))(hash(this.success));
  },
  toString() {
    return `success(${format(this.success)})`;
  },
  toJSON() {
    return {
      _id: "Result",
      _tag: this._tag,
      success: toJson(this.success)
    };
  }
});
var FailureProto = /* @__PURE__ */ Object.assign(/* @__PURE__ */ Object.create(CommonProto2), {
  _tag: "Failure",
  _op: "Failure",
  [symbol2](that) {
    return isResult(that) && isFailure(that) && equals(this.failure, that.failure);
  },
  [symbol]() {
    return combine2(hash(this._tag))(hash(this.failure));
  },
  toString() {
    return `failure(${format(this.failure)})`;
  },
  toJSON() {
    return {
      _id: "Result",
      _tag: this._tag,
      failure: toJson(this.failure)
    };
  }
});
var isResult = (input) => hasProperty2(input, TypeId2);
var isFailure = (result4) => result4._tag === "Failure";
var isSuccess = (result4) => result4._tag === "Success";
var FailureImpl = function(failure2) {
  this.failure = failure2;
};
FailureImpl.prototype = FailureProto;
var fail = (failure2) => new FailureImpl(failure2);
var SuccessImpl = function(success2) {
  this.success = success2;
};
SuccessImpl.prototype = SuccessProto;
var succeed = (success2) => new SuccessImpl(success2);

// node_modules/effect/dist/Order.js
function make(compare) {
  return (self, that) => self === that ? 0 : compare(self, that);
}
var Number2 = /* @__PURE__ */ make((self, that) => {
  if (globalThis.Number.isNaN(self) && globalThis.Number.isNaN(that)) return 0;
  if (globalThis.Number.isNaN(self)) return -1;
  if (globalThis.Number.isNaN(that)) return 1;
  return self < that ? -1 : 1;
});
var mapInput = /* @__PURE__ */ dual(2, (self, f) => make((b1, b2) => self(f(b1), f(b2))));
var isGreaterThan = (O) => dual(2, (self, that) => O(self, that) === 1);

// node_modules/effect/dist/Option.js
var none2 = () => none;
var some2 = some;
var isOption2 = isOption;
var isNone2 = isNone;
var isSome2 = isSome;
var match = /* @__PURE__ */ dual(2, (self, {
  onNone,
  onSome
}) => isNone2(self) ? onNone() : onSome(self.value));
var getOrElse = /* @__PURE__ */ dual(2, (self, onNone) => isNone2(self) ? onNone() : self.value);
var fromNullishOr = (a) => a == null ? none2() : some2(a);
var fromUndefinedOr = (a) => a === void 0 ? none2() : some2(a);
var getOrNull = /* @__PURE__ */ getOrElse(constNull);
var getOrUndefined = /* @__PURE__ */ getOrElse(constUndefined);
var map = /* @__PURE__ */ dual(2, (self, f) => isNone2(self) ? none2() : some2(f(self.value)));
var flatMap = /* @__PURE__ */ dual(2, (self, f) => isNone2(self) ? none2() : f(self.value));

// node_modules/effect/dist/Context.js
var ServiceTypeId = "~effect/Context/Service";
var Service = function() {
  function KeyClass() {
  }
  const self = KeyClass;
  Object.setPrototypeOf(self, ServiceProto);
  const init = (key, options) => {
    self.key = key;
    if (options?.defaultValue) {
      self[ReferenceTypeId] = ReferenceTypeId;
      self.defaultValue = options.defaultValue;
    }
    if (options?.make) {
      ;
      self.make = options.make;
    }
    if (options?.fiberCached) {
      fiberCachedKeys.add(key);
    }
    return self;
  };
  return arguments.length > 0 ? init(arguments[0], arguments[1]) : init;
};
var ServiceProto = /* @__PURE__ */ Object.assign({
  [ServiceTypeId]: ServiceTypeId
}, /* @__PURE__ */ Prototype2({
  label: "Service",
  evaluate(fiber3) {
    return exitSucceed(get(fiber3.context, this));
  }
}), {
  toJSON() {
    return {
      _id: "Service",
      key: this.key
    };
  },
  of(self) {
    return self;
  },
  context(self) {
    return make2(this, self);
  },
  use(f) {
    return withFiber((fiber3) => f(get(fiber3.context, this)));
  },
  useSync(f) {
    return withFiber((fiber3) => exitSucceed(f(get(fiber3.context, this))));
  }
});
var ReferenceTypeId = "~effect/Context/Reference";
var TypeId3 = "~effect/Context";
var FlattenAfterBaseHits = 8;
var makeFlat = (cacheRoot, base, maxDepth) => {
  const self = Object.create(Proto);
  self.cacheRoot = cacheRoot ?? {};
  self.base = base;
  self.depth = 0;
  self.maxDepth = maxDepth;
  return self;
};
var makeOverlay = (cacheRoot, base, overlay, depth, maxDepth) => {
  const self = Object.create(OverlayProto);
  self.cacheRoot = cacheRoot ?? {};
  self.base = base;
  self.overlay = overlay;
  self.depth = depth;
  self._flat = void 0;
  self.baseHits = 0;
  self.maxDepth = maxDepth;
  return self;
};
var applyOverlays = (map4, overlay) => {
  if (!overlay) return;
  applyOverlays(map4, overlay.parent);
  map4.set(overlay.key, overlay.value);
};
var replaceOverlay = (overlay, key, value2) => {
  let target = overlay;
  while (target !== void 0 && target.key !== key) target = target.parent;
  if (target === void 0) return void 0;
  const replaced = {
    key,
    value: value2,
    parent: target.parent
  };
  let head3;
  let tail;
  for (let node = overlay; node !== target; node = node.parent) {
    const copy = {
      key: node.key,
      value: node.value,
      parent: replaced
    };
    if (tail === void 0) head3 = copy;
    else tail.parent = copy;
    tail = copy;
  }
  return head3 ?? replaced;
};
var flatten = (self) => {
  if (self._flat) return self._flat;
  if (!self.overlay) return self._flat = self.base;
  const map4 = new Map(self.base);
  applyOverlays(map4, self.overlay);
  return self._flat = map4;
};
var copyMap = (self) => {
  const map4 = new Map(self._flat ?? self.base);
  if (!self._flat) applyOverlays(map4, self.overlay);
  return map4;
};
var withFlat = (self, f) => {
  const map4 = copyMap(self);
  f(map4);
  return makeFlat(void 0, map4, self.maxDepth);
};
var notFound = /* @__PURE__ */ Symbol();
var lookup = (self, key) => {
  const impl = self;
  if (impl.overlay !== void 0) return overlayLookup(impl, key);
  const value2 = impl.base.get(key);
  return value2 === void 0 && !impl.base.has(key) ? notFound : value2;
};
var overlayLookup = (self, key) => {
  for (let overlay = self.overlay; overlay; overlay = overlay.parent) {
    if (overlay.key === key) return overlay.value;
  }
  const value2 = self.base.get(key);
  if (value2 === void 0 && !self.base.has(key)) return notFound;
  if (++self.baseHits >= self.base.size && self.baseHits >= FlattenAfterBaseHits) {
    self.base = self.mapUnsafe;
    self.overlay = void 0;
    self.depth = 0;
  }
  return value2;
};
var makeUnsafe = (mapUnsafe, options) => {
  const maxDepth = options?.maxDepth;
  return makeFlat(void 0, mapUnsafe, Number.isInteger(maxDepth) && maxDepth >= 0 ? maxDepth : 8);
};
var Proto = {
  get mapUnsafe() {
    return this.base;
  },
  ...PipeInspectableProto,
  [TypeId3]: {
    _Services: identity
  },
  toJSON() {
    return {
      _id: "Context",
      services: Array.from(this.mapUnsafe, ([key, value2]) => ({
        key,
        value: value2
      }))
    };
  },
  [symbol2](that) {
    if (!isContext(that)) return false;
    const self = this.mapUnsafe;
    const other = that.mapUnsafe;
    if (self.size !== other.size) return false;
    for (const [key, value2] of self) {
      if (!other.has(key) || !equals(value2, other.get(key))) return false;
    }
    return true;
  },
  [symbol]() {
    return number(this.mapUnsafe.size);
  }
};
var OverlayProto = /* @__PURE__ */ Object.create(Proto, {
  mapUnsafe: {
    get() {
      return flatten(this);
    },
    enumerable: true,
    configurable: true
  }
});
var hasSameCache = (self, that) => self.cacheRoot === that.cacheRoot;
var isContext = (u) => hasProperty(u, TypeId3);
var isKey = (u) => hasProperty(u, ServiceTypeId);
var isReference = (u) => !!u[ReferenceTypeId];
var empty = () => emptyContext2;
var emptyContext2 = /* @__PURE__ */ makeUnsafe(/* @__PURE__ */ new Map());
var make2 = (key, service3) => makeUnsafe(/* @__PURE__ */ new Map([[key.key, service3]]));
var add = /* @__PURE__ */ dual(3, (self, key, service3) => addUnsafe(self, key.key, service3));
var addUnsafe = (self, key, service3) => {
  const impl = self;
  const cacheRoot = fiberCachedKeys.has(key) ? void 0 : impl.cacheRoot;
  const overlay = replaceOverlay(impl.overlay, key, service3);
  if (overlay !== void 0) {
    return makeOverlay(cacheRoot, impl.base, overlay, impl.depth, impl.maxDepth);
  }
  if (impl.depth >= impl.maxDepth) {
    const map4 = copyMap(impl);
    map4.set(key, service3);
    return makeFlat(cacheRoot, map4, impl.maxDepth);
  }
  return makeOverlay(cacheRoot, impl.base, {
    key,
    value: service3,
    parent: impl.overlay
  }, impl.depth + 1, impl.maxDepth);
};
var addOrOmit = /* @__PURE__ */ dual(3, (self, key, service3) => service3._tag === "None" ? omit(key)(self) : add(self, key, service3.value));
var getOrElse2 = /* @__PURE__ */ dual(3, (self, key, orElse2) => {
  const value2 = lookup(self, key.key);
  if (value2 !== notFound) return value2;
  return isReference(key) ? getDefaultValue(key) : orElse2();
});
var getOrUndefined2 = /* @__PURE__ */ dual(2, (self, key) => getOrUndefinedUnsafe(self, key.key));
var getOrUndefinedUnsafe = (self, key) => {
  const value2 = lookup(self, key);
  return value2 === notFound ? void 0 : value2;
};
var getUnsafe = /* @__PURE__ */ dual(2, (self, service3) => {
  const value2 = lookup(self, service3.key);
  if (value2 === notFound) {
    if (isReference(service3)) return getDefaultValue(service3);
    throw serviceNotFoundError(service3);
  }
  return value2;
});
var get = getUnsafe;
var defaultValueCacheKey = "~effect/Context/defaultValue";
var getDefaultValue = (ref) => {
  if (defaultValueCacheKey in ref) {
    return ref[defaultValueCacheKey];
  }
  return ref[defaultValueCacheKey] = ref.defaultValue();
};
var shareDefaultValue = (ref, shared) => Object.defineProperty(ref, defaultValueCacheKey, {
  get: shared
});
var getReferenceUnsafe = (self, ref) => {
  const value2 = lookup(self, ref.key);
  return value2 === notFound ? getDefaultValue(ref) : value2;
};
var ServiceNotFoundErrorTypeId = "~effect/Context/ServiceNotFoundError";
var isServiceNotFoundError = (u) => hasProperty(u, ServiceNotFoundErrorTypeId);
var serviceNotFoundError = (service3) => {
  const error = Object.assign(new Error(`Service not found${service3.key ? `: ${service3.key}` : ""}`), {
    key: service3.key
  });
  Object.defineProperty(error, ServiceNotFoundErrorTypeId, {
    value: ServiceNotFoundErrorTypeId
  });
  if (error.stack) {
    const lines2 = error.stack.split("\n");
    lines2.splice(1, 3);
    error.stack = lines2.join("\n");
  }
  return error;
};
var getOption = /* @__PURE__ */ dual(2, (self, service3) => {
  const value2 = lookup(self, service3.key);
  if (value2 !== notFound) return some2(value2);
  return isReference(service3) ? some2(getDefaultValue(service3)) : none2();
});
var merge = /* @__PURE__ */ dual(2, (self, that) => {
  const impl = self;
  if (impl.overlay === void 0 && impl.base.size === 0) return that;
  const right = that.mapUnsafe;
  if (right.size === 0) return self;
  let cacheRoot = isContext(impl.cacheRoot) ? void 0 : impl.cacheRoot;
  right.forEach((_, key) => {
    if (fiberCachedKeys.has(key)) cacheRoot = void 0;
  });
  if (right.size <= impl.maxDepth) {
    const entries = /* @__PURE__ */ new Map();
    applyOverlays(entries, impl.overlay);
    right.forEach((value2, key) => entries.set(key, value2));
    let overlay;
    for (const [key, value2] of entries) {
      if (entries.size > impl.maxDepth || impl.base.has(key)) {
        overlay = void 0;
        break;
      }
      overlay = {
        key,
        value: value2,
        parent: overlay
      };
    }
    if (overlay) return makeOverlay(cacheRoot, impl.base, overlay, entries.size, impl.maxDepth);
  }
  const map4 = copyMap(impl);
  right.forEach((value2, key) => map4.set(key, value2));
  return makeFlat(cacheRoot, map4, impl.maxDepth);
});
var mergeAll = (...ctxs) => {
  const map4 = /* @__PURE__ */ new Map();
  for (let i = 0; i < ctxs.length; i++) {
    ctxs[i].mapUnsafe.forEach((value2, key) => {
      map4.set(key, value2);
    });
  }
  return makeUnsafe(map4);
};
var pick = (...services) => (self) => {
  if (services.length <= 1) {
    const map4 = /* @__PURE__ */ new Map();
    if (services.length === 1) {
      const key = services[0].key;
      const value2 = lookup(self, key);
      if (value2 !== notFound) map4.set(key, value2);
    }
    return makeFlat(void 0, map4, self.maxDepth);
  }
  const keep = new Set(services.map((key) => key.key));
  return withFlat(self, (map4) => map4.forEach((_, key) => {
    if (!keep.has(key)) map4.delete(key);
  }));
};
var omit = (...keys) => (self) => withFlat(self, (map4) => {
  for (let i = 0; i < keys.length; i++) {
    map4.delete(keys[i].key);
  }
});
var Reference = Service;

// node_modules/effect/dist/internal/array.js
var isArrayNonEmpty = (self) => self.length > 0;

// node_modules/effect/dist/Result.js
var succeed2 = succeed;
var fail2 = fail;
var isResult2 = isResult;
var isFailure2 = isFailure;
var isSuccess2 = isSuccess;
var mapError = /* @__PURE__ */ dual(2, (self, f) => isFailure2(self) ? fail2(f(self.failure)) : self);
var match2 = /* @__PURE__ */ dual(2, (self, {
  onFailure,
  onSuccess
}) => isFailure2(self) ? onFailure(self.failure) : onSuccess(self.success));
var all = (input) => {
  if (Symbol.iterator in input) {
    const out2 = [];
    for (const e of input) {
      if (isFailure2(e)) {
        return e;
      }
      out2.push(e.success);
    }
    return succeed2(out2);
  }
  const fields = input;
  const out = {};
  for (const key of ownEnumerableKeys(fields)) {
    const e = fields[key];
    if (isFailure2(e)) {
      return e;
    }
    assignProperty(out, key, e.success);
  }
  return succeed2(out);
};
var gen = (...args2) => {
  const f = args2.length === 1 ? args2[0] : args2[1].bind(args2[0]);
  const iterator = f();
  let state = iterator.next();
  while (!state.done) {
    const current = state.value;
    if (isFailure2(current)) {
      return current;
    }
    state = iterator.next(current.success);
  }
  return succeed2(state.value);
};

// node_modules/effect/dist/Iterable.js
var filter = /* @__PURE__ */ dual(2, (self, predicate) => ({
  [Symbol.iterator]() {
    const iterator = self[Symbol.iterator]();
    let i = 0;
    return {
      next() {
        let result4 = iterator.next();
        while (!result4.done) {
          if (predicate(result4.value, i++)) {
            return {
              done: false,
              value: result4.value
            };
          }
          result4 = iterator.next();
        }
        return {
          done: true,
          value: void 0
        };
      }
    };
  }
}));

// node_modules/effect/dist/Array.js
var Array2 = globalThis.Array;
var fromIterable = (collection) => Array2.isArray(collection) ? collection : Array2.from(collection);
var isArray = Array2.isArray;
var isArrayNonEmpty2 = isArrayNonEmpty;
var empty2 = () => [];
var getSomes = (self) => {
  const out = [];
  for (const a of self) {
    if (isSome2(a)) {
      out.push(a.value);
    }
  }
  return out;
};
var partition = /* @__PURE__ */ dual(2, (self, f) => {
  const passes = [];
  const fails = [];
  let i = 0;
  for (const a of self) {
    const result4 = f(a, i++);
    if (isSuccess2(result4)) {
      passes.push(result4.success);
    } else {
      fails.push(result4.failure);
    }
  }
  return [passes, fails];
});

// node_modules/effect/dist/Duration.js
var TypeId4 = "~effect/Duration";
var bigint0 = /* @__PURE__ */ BigInt(0);
var bigint1 = /* @__PURE__ */ BigInt(1);
var bigint2 = /* @__PURE__ */ BigInt(2);
var bigint10 = /* @__PURE__ */ BigInt(10);
var bigint24 = /* @__PURE__ */ BigInt(24);
var bigint60 = /* @__PURE__ */ BigInt(60);
var bigint1e3 = /* @__PURE__ */ BigInt(1e3);
var bigint1e6 = /* @__PURE__ */ BigInt(1e6);
var bigint1e9 = /* @__PURE__ */ BigInt(1e9);
var bigintNanosPerMinute = /* @__PURE__ */ BigInt(6e10);
var bigintNanosPerHour = /* @__PURE__ */ BigInt(36e11);
var bigintNanosPerDay = /* @__PURE__ */ BigInt(864e11);
var bigintNanosPerWeek = /* @__PURE__ */ BigInt(6048e11);
var roundTiesAwayFromZero = (input) => BigInt(Math.sign(input) * Math.round(Math.abs(input)));
var roundMillisToNanos = (millis2) => Number.isInteger(millis2) ? BigInt(millis2) * bigint1e6 : roundTiesAwayFromZero(millis2 * 1e6);
var fromNanosNumber = (nanos2) => make3(Number.isFinite(nanos2) ? roundTiesAwayFromZero(nanos2) : nanos2);
var nanosToUnit = (nanos2, divisor) => {
  const value2 = Number(nanos2);
  if (Number.isFinite(value2)) return value2 / divisor;
  const scale = BigInt(divisor);
  return Number(nanos2 / scale) + Number(nanos2 % scale) / divisor;
};
var parseNanos = (input, scale) => {
  const decimalIndex = input.indexOf(".");
  if (decimalIndex === -1) return BigInt(input) * scale;
  const isNegative2 = input[0] === "-";
  const fractional = input.slice(decimalIndex + 1);
  const fractionalScale = bigint10 ** BigInt(fractional.length);
  const scaled = (BigInt(input.slice(isNegative2 ? 1 : 0, decimalIndex)) * fractionalScale + BigInt(fractional)) * scale;
  return divideTiesAwayFromZero(isNegative2 ? -scaled : scaled, fractionalScale);
};
var divideTiesAwayFromZero = (numerator, denominator) => {
  const absolute = numerator < bigint0 ? -numerator : numerator;
  const rounded = absolute / denominator + (absolute % denominator * bigint2 >= denominator ? bigint1 : bigint0);
  return numerator < bigint0 ? -rounded : rounded;
};
var fromMillisString = (input, scale) => {
  const millis2 = Number(input) * scale;
  if (!Number.isFinite(millis2)) return make3(millis2);
  const nanos2 = parseNanos(input, BigInt(scale) * bigint1e6);
  return make3(Number.isInteger(millis2) && BigInt(millis2) * bigint1e6 === nanos2 ? millis2 : nanos2);
};
var DURATION_REGEXP = /^(-?\d+(?:\.\d+)?)\s+(nanos?|micros?|millis?|seconds?|minutes?|hours?|days?|weeks?)$/;
var fromInputUnsafe = (input) => {
  switch (typeof input) {
    case "number":
      return millis(input);
    case "bigint":
      return nanos(input);
    case "string": {
      if (input === "Infinity") {
        return infinity;
      }
      if (input === "-Infinity") {
        return negativeInfinity;
      }
      const match6 = DURATION_REGEXP.exec(input);
      if (!match6) break;
      const [_, valueStr, unit] = match6;
      if (unit === "nano" || unit === "nanos") {
        return nanos(parseNanos(valueStr, bigint1));
      }
      if (unit === "micro" || unit === "micros") {
        return nanos(parseNanos(valueStr, bigint1e3));
      }
      switch (unit) {
        case "milli":
        case "millis":
          return fromMillisString(valueStr, 1);
        case "second":
        case "seconds":
          return fromMillisString(valueStr, 1e3);
        case "minute":
        case "minutes":
          return fromMillisString(valueStr, 6e4);
        case "hour":
        case "hours":
          return fromMillisString(valueStr, 36e5);
        case "day":
        case "days":
          return fromMillisString(valueStr, 864e5);
        case "week":
        case "weeks":
          return fromMillisString(valueStr, 6048e5);
      }
      break;
    }
    case "object": {
      if (input === null) break;
      if (TypeId4 in input) return input;
      if (Array.isArray(input)) {
        if (input.length !== 2 || !input.every(isNumber)) {
          return invalid(input);
        }
        if (Number.isNaN(input[0]) || Number.isNaN(input[1])) {
          return zero;
        }
        if (input[0] === -Infinity || input[1] === -Infinity) {
          return negativeInfinity;
        }
        if (input[0] === Infinity || input[1] === Infinity) {
          return infinity;
        }
        const nanos3 = input[0] * 1e9 + input[1];
        return Number.isFinite(nanos3) && Number.isInteger(input[0]) && Number.isInteger(input[1]) ? make3(BigInt(input[0]) * bigint1e9 + BigInt(input[1])) : fromNanosNumber(nanos3);
      }
      const obj = input;
      let millis2 = 0;
      if (obj.weeks) millis2 += obj.weeks * 6048e5;
      if (obj.days) millis2 += obj.days * 864e5;
      if (obj.hours) millis2 += obj.hours * 36e5;
      if (obj.minutes) millis2 += obj.minutes * 6e4;
      if (obj.seconds) millis2 += obj.seconds * 1e3;
      if (obj.milliseconds) millis2 += obj.milliseconds;
      if (!obj.microseconds && !obj.nanoseconds) {
        if (!Number.isFinite(millis2)) return make3(millis2);
        const exact2 = sumObjectNanos(obj);
        return exact2 === void 0 || BigInt(millis2) * bigint1e6 === exact2 ? make3(millis2) : make3(exact2);
      }
      const nanos2 = millis2 * 1e6 + (obj.microseconds ?? 0) * 1e3 + (obj.nanoseconds ?? 0);
      const exact = Number.isFinite(nanos2) ? sumObjectNanos(obj) : void 0;
      return exact === void 0 ? fromNanosNumber(nanos2) : make3(exact);
    }
  }
  return invalid(input);
};
var isIntegerOrUnset = (n) => !n || Number.isInteger(n);
var sumObjectNanos = (obj) => {
  if (!isIntegerOrUnset(obj.weeks) || !isIntegerOrUnset(obj.days) || !isIntegerOrUnset(obj.hours) || !isIntegerOrUnset(obj.minutes) || !isIntegerOrUnset(obj.seconds) || !isIntegerOrUnset(obj.milliseconds) || !isIntegerOrUnset(obj.microseconds) || !isIntegerOrUnset(obj.nanoseconds)) return void 0;
  let nanos2 = bigint0;
  if (obj.weeks) nanos2 += BigInt(obj.weeks) * bigintNanosPerWeek;
  if (obj.days) nanos2 += BigInt(obj.days) * bigintNanosPerDay;
  if (obj.hours) nanos2 += BigInt(obj.hours) * bigintNanosPerHour;
  if (obj.minutes) nanos2 += BigInt(obj.minutes) * bigintNanosPerMinute;
  if (obj.seconds) nanos2 += BigInt(obj.seconds) * bigint1e9;
  if (obj.milliseconds) nanos2 += BigInt(obj.milliseconds) * bigint1e6;
  if (obj.microseconds) nanos2 += BigInt(obj.microseconds) * bigint1e3;
  if (obj.nanoseconds) nanos2 += BigInt(obj.nanoseconds);
  return nanos2;
};
var invalid = (input) => {
  throw new Error(`Invalid Input: ${input}`);
};
var zeroDurationValue = {
  _tag: "Millis",
  millis: 0
};
var infinityDurationValue = {
  _tag: "Infinity"
};
var negativeInfinityDurationValue = {
  _tag: "NegativeInfinity"
};
var DurationProto = {
  [TypeId4]: TypeId4,
  [symbol]() {
    switch (this.value._tag) {
      case "Millis":
        return hash(roundMillisToNanos(this.value.millis));
      case "Nanos":
        return hash(this.value.nanos);
      default:
        return structure(this.value);
    }
  },
  [symbol2](that) {
    return isDuration(that) && equals2(this, that);
  },
  toString() {
    switch (this.value._tag) {
      case "Infinity":
        return "Infinity";
      case "NegativeInfinity":
        return "-Infinity";
      case "Nanos":
        return `${this.value.nanos} nanos`;
      case "Millis":
        return `${this.value.millis} millis`;
    }
  },
  toJSON() {
    switch (this.value._tag) {
      case "Millis":
        return {
          _id: "Duration",
          _tag: "Millis",
          millis: this.value.millis
        };
      case "Nanos":
        return {
          _id: "Duration",
          _tag: "Nanos",
          nanos: String(this.value.nanos)
        };
      case "Infinity":
        return {
          _id: "Duration",
          _tag: "Infinity"
        };
      case "NegativeInfinity":
        return {
          _id: "Duration",
          _tag: "NegativeInfinity"
        };
    }
  },
  [NodeInspectSymbol]() {
    return this.toJSON();
  },
  pipe() {
    return pipeArguments(this, arguments);
  }
};
var make3 = (input) => {
  const duration = Object.create(DurationProto);
  if (typeof input === "number") {
    if (isNaN(input) || input === 0 || Object.is(input, -0)) {
      duration.value = zeroDurationValue;
    } else if (!Number.isFinite(input)) {
      duration.value = input > 0 ? infinityDurationValue : negativeInfinityDurationValue;
    } else if (!Number.isInteger(input)) {
      duration.value = {
        _tag: "Nanos",
        nanos: roundMillisToNanos(input)
      };
    } else {
      duration.value = {
        _tag: "Millis",
        millis: input
      };
    }
  } else if (input === bigint0) {
    duration.value = zeroDurationValue;
  } else {
    duration.value = {
      _tag: "Nanos",
      nanos: input
    };
  }
  return duration;
};
var isDuration = (u) => hasProperty2(u, TypeId4);
var isZero = (self) => {
  switch (self.value._tag) {
    case "Millis":
      return self.value.millis === 0;
    case "Nanos":
      return self.value.nanos === bigint0;
    case "Infinity":
    case "NegativeInfinity":
      return false;
  }
};
var isNegative = (self) => {
  switch (self.value._tag) {
    case "Millis":
      return self.value.millis < 0;
    case "Nanos":
      return self.value.nanos < bigint0;
    case "NegativeInfinity":
      return true;
    case "Infinity":
      return false;
  }
};
var abs = (self) => {
  switch (self.value._tag) {
    case "Infinity":
    case "NegativeInfinity":
      return infinity;
    case "Millis":
      return self.value.millis < 0 ? make3(-self.value.millis) : self;
    case "Nanos":
      return self.value.nanos < bigint0 ? make3(-self.value.nanos) : self;
  }
};
var zero = /* @__PURE__ */ make3(0);
var infinity = /* @__PURE__ */ make3(Infinity);
var negativeInfinity = /* @__PURE__ */ make3(-Infinity);
var nanos = (nanos2) => make3(nanos2);
var millis = (millis2) => make3(millis2);
var toMillis = (self) => match3(fromInputUnsafe(self), {
  onMillis: identity,
  onNanos: (nanos2) => nanosToUnit(nanos2, 1e6),
  onInfinity: () => Infinity,
  onNegativeInfinity: () => -Infinity
});
var toNanosUnsafe = (input) => {
  const self = fromInputUnsafe(input);
  switch (self.value._tag) {
    case "Infinity":
    case "NegativeInfinity":
      throw new Error("Cannot convert infinite duration to nanos");
    case "Nanos":
      return self.value.nanos;
    case "Millis":
      return roundMillisToNanos(self.value.millis);
  }
};
var match3 = /* @__PURE__ */ dual(2, (self, options) => {
  switch (self.value._tag) {
    case "Millis":
      return options.onMillis(self.value.millis);
    case "Nanos":
      return options.onNanos(self.value.nanos);
    case "Infinity":
      return options.onInfinity();
    case "NegativeInfinity":
      return (options.onNegativeInfinity ?? options.onInfinity)();
  }
});
var matchPair = /* @__PURE__ */ dual(3, (self, that, options) => {
  if (self.value._tag === "Infinity" || self.value._tag === "NegativeInfinity" || that.value._tag === "Infinity" || that.value._tag === "NegativeInfinity") return options.onInfinity(self, that);
  if (self.value._tag === "Millis") {
    return that.value._tag === "Millis" ? options.onMillis(self.value.millis, that.value.millis) : options.onNanos(toNanosUnsafe(self), that.value.nanos);
  } else {
    return options.onNanos(self.value.nanos, toNanosUnsafe(that));
  }
});
var Equivalence = (self, that) => matchPair(self, that, {
  onMillis: (self2, that2) => self2 === that2,
  onNanos: (self2, that2) => self2 === that2,
  onInfinity: (self2, that2) => self2.value._tag === that2.value._tag
});
var subtract = /* @__PURE__ */ dual(2, (self, that) => matchPair(self, that, {
  onMillis: (self2, that2) => make3(self2 - that2),
  onNanos: (self2, that2) => make3(self2 - that2),
  onInfinity: (self2, that2) => {
    const s = self2.value._tag;
    const t = that2.value._tag;
    if (s === "Infinity") return t === "Infinity" ? zero : infinity;
    if (s === "NegativeInfinity") return t === "NegativeInfinity" ? zero : negativeInfinity;
    return t === "Infinity" ? negativeInfinity : infinity;
  }
}));
var equals2 = /* @__PURE__ */ dual(2, (self, that) => Equivalence(self, that));
var parts = (self) => {
  if (self.value._tag === "Infinity") {
    return {
      days: Infinity,
      hours: Infinity,
      minutes: Infinity,
      seconds: Infinity,
      millis: Infinity,
      nanos: Infinity
    };
  }
  if (self.value._tag === "NegativeInfinity") {
    return {
      days: -Infinity,
      hours: -Infinity,
      minutes: -Infinity,
      seconds: -Infinity,
      millis: -Infinity,
      nanos: -Infinity
    };
  }
  const n = toNanosUnsafe(self);
  const neg = n < bigint0;
  const a = neg ? -n : n;
  const ms = a / bigint1e6;
  const sec = ms / bigint1e3;
  const min2 = sec / bigint60;
  const hr = min2 / bigint60;
  const d = hr / bigint24;
  const sign = neg ? -1 : 1;
  return {
    days: sign * Number(d),
    hours: sign * Number(hr % bigint24),
    minutes: sign * Number(min2 % bigint60),
    seconds: sign * Number(sec % bigint60),
    millis: sign * Number(ms % bigint1e3),
    nanos: sign * Number(a % bigint1e6)
  };
};
var format2 = (self) => {
  if (self.value._tag === "Infinity") {
    return "Infinity";
  }
  if (self.value._tag === "NegativeInfinity") {
    return "-Infinity";
  }
  if (isZero(self)) {
    return "0";
  }
  if (isNegative(self)) {
    return "-" + format2(abs(self));
  }
  const fragments = parts(self);
  const pieces = [];
  if (fragments.days !== 0) {
    pieces.push(`${fragments.days}d`);
  }
  if (fragments.hours !== 0) {
    pieces.push(`${fragments.hours}h`);
  }
  if (fragments.minutes !== 0) {
    pieces.push(`${fragments.minutes}m`);
  }
  if (fragments.seconds !== 0) {
    pieces.push(`${fragments.seconds}s`);
  }
  if (fragments.millis !== 0) {
    pieces.push(`${fragments.millis}ms`);
  }
  if (fragments.nanos !== 0) {
    pieces.push(`${fragments.nanos}ns`);
  }
  return pieces.join(" ");
};

// node_modules/effect/dist/Scheduler.js
var defaultScheduler;
var getDefaultScheduler = () => defaultScheduler ??= new MixedScheduler();
var Scheduler = /* @__PURE__ */ shareDefaultValue(/* @__PURE__ */ Reference(SchedulerKey, {
  defaultValue: () => new MixedScheduler()
}), getDefaultScheduler);
var setMicrotask = (f) => {
  let cancelled = false;
  Promise.resolve().then(() => {
    if (!cancelled) f();
  });
  return () => {
    cancelled = true;
  };
};
var postTask = (scheduler, f) => {
  let cancelled = false;
  scheduler.postTask(() => {
    if (cancelled) return;
    try {
      f();
    } catch (error) {
      setTimeout(() => {
        throw error;
      }, 0);
    }
  });
  return () => {
    cancelled = true;
  };
};
var channel;
var makeChannel = () => {
  const tasks = [];
  const {
    port1,
    port2
  } = new MessageChannel();
  port1.onmessage = () => tasks.shift()();
  return {
    postTask(task) {
      port2.postMessage(0);
      tasks.push(task);
    }
  };
};
var setTimer = typeof globalThis.setImmediate === "function" ? (f) => {
  const timer = globalThis.setImmediate(f);
  return () => globalThis.clearImmediate(timer);
} : (f) => {
  const scheduler = globalThis.scheduler;
  if (typeof scheduler?.postTask === "function") return postTask(scheduler, f);
  if ("onmessage" in globalThis && typeof MessageChannel === "function") {
    return postTask(channel ??= makeChannel(), f);
  }
  const timer = setTimeout(f, 0);
  return () => clearTimeout(timer);
};
var setImmediate = (f) => {
  try {
    return setTimer(f);
  } catch {
    return setMicrotask(f);
  }
};
var MixedScheduler = class {
  executionMode;
  setImmediate;
  constructor(executionMode = "async", setImmediateFn) {
    this.executionMode = executionMode;
    this.setImmediate = setImmediateFn ?? (executionMode === "sync" ? setMicrotask : setImmediate);
  }
  /**
   * Returns whether the fiber has reached its operation budget and should yield.
   *
   * **When to use**
   *
   * Use to decide whether a fiber should yield after consuming its current
   * operation budget.
   *
   * @since 2.0.0
   */
  shouldYield(fiber3) {
    return fiber3.currentOpCount >= fiber3.cache.maxOpsBeforeYield;
  }
  /**
   * Creates a dispatcher that schedules work through this scheduler.
   *
   * **When to use**
   *
   * Use when you need a standalone dispatcher from a scheduler instance, for
   * example in tests that enqueue tasks and then flush them deterministically.
   *
   * @since 4.0.0
   */
  makeDispatcher() {
    return new MixedSchedulerDispatcher(this.setImmediate);
  }
};
var MixedSchedulerDispatcher = class {
  // Sorted by priority, each bucket holding its tasks in FIFO order
  buckets = [];
  running = void 0;
  setImmediate;
  constructor(setImmediateFn) {
    this.setImmediate = setImmediateFn;
  }
  /**
   * @since 2.0.0
   */
  scheduleTask(task, priority) {
    const buckets = this.buckets;
    let index = 0;
    while (index < buckets.length && buckets[index][0] < priority) index++;
    if (index === buckets.length) {
      buckets.push([priority, [task]]);
    } else if (buckets[index][0] === priority) {
      buckets[index][1].push(task);
    } else {
      buckets.splice(index, 0, [priority, [task]]);
    }
    this.running ??= this.setImmediate(this.afterScheduled);
  }
  /**
   * @since 2.0.0
   */
  afterScheduled = () => {
    this.running = void 0;
    this.runTasks();
  };
  /**
   * @since 2.0.0
   */
  runTasks() {
    const buckets = this.buckets;
    this.buckets = [];
    for (let i = 0; i < buckets.length; i++) {
      const toRun = buckets[i][1];
      for (let j = 0; j < toRun.length; j++) {
        toRun[j]();
      }
    }
  }
  /**
   * @since 2.0.0
   */
  flush() {
    while (this.buckets.length > 0) {
      this.running?.();
      this.running = void 0;
      this.runTasks();
    }
  }
};

// node_modules/effect/dist/Data.js
var Data_exports = {};
__export(Data_exports, {
  Class: () => Class3,
  Error: () => Error3,
  TaggedClass: () => TaggedClass,
  TaggedError: () => TaggedError2,
  taggedEnum: () => taggedEnum
});
var Class3 = class extends Class {
  constructor(props) {
    super();
    if (props) {
      assignProperties(this, props);
    }
  }
};
var TaggedClass = (tag2) => class extends Class3 {
  _tag = tag2;
};
var taggedEnum = () => new Proxy({}, {
  get(_target, tag2, _receiver) {
    if (tag2 === "$is") {
      return isTagged;
    } else if (tag2 === "$match") {
      return taggedMatch;
    }
    return (props) => ({
      ...props,
      _tag: tag2
    });
  }
});
function taggedMatch() {
  if (arguments.length === 1) {
    const cases2 = arguments[0];
    return function(value3) {
      return cases2[value3._tag](value3);
    };
  }
  const value2 = arguments[0];
  const cases = arguments[1];
  return cases[value2._tag](value2);
}
var Error3 = Error2;
var TaggedError2 = TaggedError;

// node_modules/effect/dist/encoding/Hex.js
var random2 = (length) => {
  switch (length) {
    case 16:
      return random16();
    case 32:
      return random32();
    default: {
      let result4 = "";
      for (let i = length >>> 3; i > 0; i--) {
        result4 += random8();
      }
      return result4;
    }
  }
};
var hexCharCodes = /* @__PURE__ */ Uint8Array.from("0123456789abcdef", (c) => c.charCodeAt(0));
var randomWord = () => Math.random() * 4294967296 >>> 0;
var random8 = () => {
  const a = randomWord();
  return String.fromCharCode(hexCharCodes[a >>> 28], hexCharCodes[a >>> 24 & 15], hexCharCodes[a >>> 20 & 15], hexCharCodes[a >>> 16 & 15], hexCharCodes[a >>> 12 & 15], hexCharCodes[a >>> 8 & 15], hexCharCodes[a >>> 4 & 15], hexCharCodes[a & 15]);
};
var random16 = () => {
  const a = randomWord();
  const b = randomWord();
  return String.fromCharCode(hexCharCodes[a >>> 28], hexCharCodes[a >>> 24 & 15], hexCharCodes[a >>> 20 & 15], hexCharCodes[a >>> 16 & 15], hexCharCodes[a >>> 12 & 15], hexCharCodes[a >>> 8 & 15], hexCharCodes[a >>> 4 & 15], hexCharCodes[a & 15], hexCharCodes[b >>> 28], hexCharCodes[b >>> 24 & 15], hexCharCodes[b >>> 20 & 15], hexCharCodes[b >>> 16 & 15], hexCharCodes[b >>> 12 & 15], hexCharCodes[b >>> 8 & 15], hexCharCodes[b >>> 4 & 15], hexCharCodes[b & 15]);
};
var random32 = () => {
  const a = randomWord();
  const b = randomWord();
  const c = randomWord();
  const d = randomWord();
  return String.fromCharCode(hexCharCodes[a >>> 28], hexCharCodes[a >>> 24 & 15], hexCharCodes[a >>> 20 & 15], hexCharCodes[a >>> 16 & 15], hexCharCodes[a >>> 12 & 15], hexCharCodes[a >>> 8 & 15], hexCharCodes[a >>> 4 & 15], hexCharCodes[a & 15], hexCharCodes[b >>> 28], hexCharCodes[b >>> 24 & 15], hexCharCodes[b >>> 20 & 15], hexCharCodes[b >>> 16 & 15], hexCharCodes[b >>> 12 & 15], hexCharCodes[b >>> 8 & 15], hexCharCodes[b >>> 4 & 15], hexCharCodes[b & 15], hexCharCodes[c >>> 28], hexCharCodes[c >>> 24 & 15], hexCharCodes[c >>> 20 & 15], hexCharCodes[c >>> 16 & 15], hexCharCodes[c >>> 12 & 15], hexCharCodes[c >>> 8 & 15], hexCharCodes[c >>> 4 & 15], hexCharCodes[c & 15], hexCharCodes[d >>> 28], hexCharCodes[d >>> 24 & 15], hexCharCodes[d >>> 20 & 15], hexCharCodes[d >>> 16 & 15], hexCharCodes[d >>> 12 & 15], hexCharCodes[d >>> 8 & 15], hexCharCodes[d >>> 4 & 15], hexCharCodes[d & 15]);
};

// node_modules/effect/dist/Tracer.js
var ParentSpanKey2 = "effect/Tracer/ParentSpan";
var ParentSpan = class extends (/* @__PURE__ */ Service()(ParentSpanKey2)) {
};
var make4 = (options) => options;
var DisablePropagation = /* @__PURE__ */ Reference("effect/Tracer/DisablePropagation", {
  defaultValue: constFalse
});
var CurrentTraceLevel = /* @__PURE__ */ Reference("effect/Tracer/CurrentTraceLevel", {
  defaultValue: () => "Info"
});
var MinimumTraceLevel = /* @__PURE__ */ Reference("effect/Tracer/MinimumTraceLevel", {
  defaultValue: () => "All"
});
var TracerKey2 = "effect/Tracer";
var Tracer = /* @__PURE__ */ Reference(TracerKey2, {
  defaultValue: () => nativeTracer
});
var nativeTracer = /* @__PURE__ */ make4({
  span: (options) => new NativeSpan(options)
});
var NativeSpan = class {
  _tag = "Span";
  sampled;
  name;
  parent;
  annotations;
  links;
  startTime;
  kind;
  status;
  _traceId = void 0;
  _spanId = void 0;
  _attributes = void 0;
  _events = void 0;
  constructor(options) {
    this.name = options.name;
    this.parent = options.parent;
    this.annotations = options.annotations;
    this.links = options.links;
    this.startTime = options.startTime;
    this.kind = options.kind;
    this.sampled = options.sampled;
    this.status = {
      _tag: "Started",
      startTime: options.startTime
    };
  }
  get traceId() {
    return this._traceId ??= getOrUndefined(this.parent)?.traceId ?? random2(32);
  }
  get spanId() {
    return this._spanId ??= random2(16);
  }
  get attributes() {
    return this._attributes ??= /* @__PURE__ */ new Map();
  }
  get events() {
    return this._events ??= [];
  }
  end(endTime, exit3) {
    if (this.status._tag === "Ended") return;
    this.status = {
      _tag: "Ended",
      endTime,
      exit: exit3,
      startTime: this.status.startTime
    };
  }
  attribute(key, value2) {
    if (this.status._tag === "Ended") return;
    this.attributes.set(key, value2);
  }
  event(name, startTime, attributes) {
    if (this.status._tag === "Ended") return;
    this.events.push([name, startTime, attributes ?? {}]);
  }
  addLinks(links) {
    if (this.status._tag === "Ended") return;
    this.links.push(...links);
  }
};

// node_modules/effect/dist/internal/references.js
var CurrentErrorReporters = /* @__PURE__ */ Reference("effect/ErrorReporter/CurrentErrorReporters", {
  defaultValue: () => /* @__PURE__ */ new Set()
});
var CurrentStackFrame = /* @__PURE__ */ Reference(CurrentStackFrameKey, {
  defaultValue: constUndefined
});
var TracerEnabled = /* @__PURE__ */ Reference(TracerEnabledKey, {
  defaultValue: () => defaultTracerEnabled
});
var TracerTimingEnabled = /* @__PURE__ */ Reference("effect/References/TracerTimingEnabled", {
  defaultValue: constTrue
});
var TracerSpanAnnotations = /* @__PURE__ */ Reference("effect/References/TracerSpanAnnotations", {
  defaultValue: () => ({})
});
var TracerSpanLinks = /* @__PURE__ */ Reference("effect/References/TracerSpanLinks", {
  defaultValue: () => []
});
var CurrentLogAnnotations = /* @__PURE__ */ Reference("effect/References/CurrentLogAnnotations", {
  defaultValue: () => ({})
});
var UnhandledLogLevel = /* @__PURE__ */ Reference("effect/References/UnhandledLogLevel", {
  defaultValue: () => "Error"
});
var CurrentLogSpans = /* @__PURE__ */ Reference("effect/References/CurrentLogSpans", {
  defaultValue: () => []
});

// node_modules/effect/dist/internal/tracer.js
var addSpanStackTrace = (options) => {
  if (options?.captureStackTrace === false) {
    return options;
  } else if (options?.captureStackTrace !== void 0 && typeof options.captureStackTrace !== "boolean") {
    return options;
  }
  const limit = getStackTraceLimit();
  if (limit === 0 && options?.captureStackTrace !== true) {
    return {
      ...options,
      captureStackTrace: false
    };
  }
  setStackTraceLimit(3);
  const traceError = new Error();
  setStackTraceLimit(limit);
  return {
    ...options,
    captureStackTrace: spanCleaner(() => traceError.stack)
  };
};
var makeStackCleaner = (line) => (stack) => {
  let cache;
  return () => {
    if (cache !== void 0) return cache;
    const trace = stack();
    if (!trace) return void 0;
    const lines2 = trace.split("\n");
    if (lines2[line] !== void 0) {
      cache = lines2[line].trim();
      return cache;
    }
  };
};
var spanCleaner = /* @__PURE__ */ makeStackCleaner(3);

// node_modules/effect/dist/internal/effect.js
var Interrupt = class extends ReasonBase {
  constructor(fiberId3, annotations = constEmptyAnnotations) {
    super("Interrupt", annotations, "Interrupted");
    this.fiberId = fiberId3;
  }
  toString() {
    return `Interrupt(${this.fiberId})`;
  }
  toJSON() {
    return {
      _tag: "Interrupt",
      fiberId: this.fiberId
    };
  }
  [symbol2](that) {
    return isInterruptReason(that) && this.fiberId === that.fiberId && this.annotations === that.annotations;
  }
  [symbol]() {
    return string(`${this._tag}:${this.fiberId}`);
  }
};
var causeInterrupt = (fiberId3) => new CauseImpl([new Interrupt(fiberId3)]);
var hasFails = (self) => self.reasons.some(isFailReason);
var findError = (self) => {
  for (let i = 0; i < self.reasons.length; i++) {
    const reason = self.reasons[i];
    if (reason._tag === "Fail") {
      return succeed2(reason.error);
    }
  }
  return fail2(self);
};
var hasDies = (self) => self.reasons.some(isDieReason);
var causeElectDefects = (self) => hasDies(self) && hasFails(self) ? causeFromReasons(self.reasons.map((reason) => reason._tag === "Fail" && !isDone(reason.error) ? new Die(reason.error, reason.annotations) : reason)) : self;
var findRecoverableError = (self) => hasDies(self) ? fail2(causeElectDefects(self)) : findError(self);
var findDefect = (self) => {
  const reason = self.reasons.find(isDieReason);
  return reason ? succeed2(reason.defect) : fail2(self);
};
var hasInterrupts = (self) => self.reasons.some(isInterruptReason);
var causeFilterInterruptors = (self) => {
  let interruptors;
  for (let i = 0; i < self.reasons.length; i++) {
    const f = self.reasons[i];
    if (f._tag !== "Interrupt") continue;
    interruptors ??= /* @__PURE__ */ new Set();
    if (f.fiberId !== void 0) {
      interruptors.add(f.fiberId);
    }
  }
  return interruptors ? succeed2(interruptors) : fail2(self);
};
var hasInterruptsOnly = (self) => self.reasons.length > 0 && self.reasons.every(isInterruptReason);
var causeMap = /* @__PURE__ */ dual(2, (self, f) => {
  let hasFail = false;
  const failures = self.reasons.map((failure2) => {
    if (isFailReason(failure2)) {
      hasFail = true;
      return new Fail(f(failure2.error), failure2.annotations);
    }
    return failure2;
  });
  return hasFail ? causeFromReasons(failures) : self;
});
var causeSquash = (self) => {
  let die3;
  for (const reason of self.reasons) {
    if (reason._tag === "Fail") return reason.error;
    if (reason._tag === "Die") die3 ??= reason;
  }
  if (die3 !== void 0) return die3.defect;
  if (self.reasons.length > 0) return new globalThis.Error("All fibers interrupted without error");
  return new globalThis.Error("Empty cause");
};
var causePrettyErrors = (self, options) => {
  const errors = [];
  const interrupts = [];
  if (self.reasons.length === 0) return errors;
  const prevStackLimit = getStackTraceLimit();
  if (prevStackLimit !== 0) setStackTraceLimit(1);
  try {
    for (const failure2 of self.reasons) {
      if (failure2._tag === "Interrupt") {
        interrupts.push(failure2);
        continue;
      }
      errors.push(causePrettyError(failure2._tag === "Die" ? failure2.defect : failure2.error, failure2.annotations, options));
    }
    if (errors.length === 0) {
      const cause = new Error("The fiber was interrupted by:");
      cause.name = "InterruptCause";
      cause.stack = interruptCauseStack(cause, interrupts);
      const error = new globalThis.Error("All fibers interrupted without error", {
        cause
      });
      error.name = "InterruptError";
      error.stack = `${error.name}: ${error.message}`;
      errors.push(causePrettyError(error, interrupts[0].annotations, options));
    }
  } finally {
    if (prevStackLimit !== 0) setStackTraceLimit(prevStackLimit);
  }
  return errors;
};
var causePrettyError = (original, annotations, options, seen2 = /* @__PURE__ */ new Set()) => {
  const kind = typeof original;
  let error;
  if (original && kind === "object") {
    seen2.add(original);
    const cause = original.cause;
    error = new globalThis.Error(causePrettyMessage(original), {
      cause: cause !== void 0 && !seen2.has(cause) ? causePrettyError(cause, void 0, void 0, seen2) : void 0
    });
    if (typeof original.name === "string") {
      error.name = original.name;
    }
    if (typeof original.stack === "string") {
      error.stack = cleanErrorStack(original.stack, error, annotations);
    } else {
      const stack = `${error.name}: ${error.message}`;
      error.stack = annotations ? addStackAnnotations(stack, annotations) : stack;
    }
    if (options?.includeCauseInStack) {
      error.stack = renderPrettyError(error);
    }
    for (const key of Object.keys(original)) {
      if (!(key in error)) {
        ;
        error[key] = original[key];
      }
    }
  } else {
    error = new globalThis.Error(!original ? `Unknown error: ${original}` : kind === "string" ? original : formatJson(original));
    const stack = `${error.name}: ${error.message}`;
    error.stack = annotations ? addStackAnnotations(stack, annotations) : stack;
  }
  return error;
};
var causePrettyMessage = (u) => {
  if (typeof u.message === "string") {
    return u.message;
  } else if (typeof u.toString === "function" && u.toString !== Object.prototype.toString && u.toString !== Array.prototype.toString) {
    try {
      return u.toString();
    } catch {
    }
  }
  return formatJson(u);
};
var locationRegExp = /\((.*)\)/g;
var cleanErrorStack = (stack, error, annotations) => {
  const message = `${error.name}: ${error.message}`;
  const lines2 = (stack.startsWith(message) ? stack.slice(message.length) : stack).split("\n");
  const out = [message];
  for (let i = 1; i < lines2.length; i++) {
    if (/Generator\.next|~effect\/(?:Effect|Utils)/.test(lines2[i])) {
      break;
    }
    out.push(lines2[i]);
  }
  return annotations ? addStackAnnotations(out.join("\n"), annotations) : out.join("\n");
};
var addStackAnnotations = (stack, annotations) => {
  const frame = annotations?.get(StackTraceKey);
  if (frame) {
    stack = `${stack}
${currentStackTrace(frame)}`;
  }
  return stack;
};
var interruptCauseStack = (error, interrupts) => {
  const out = [`${error.name}: ${error.message}`];
  for (const current of interrupts) {
    const fiberId3 = current.fiberId !== void 0 ? `#${current.fiberId}` : "unknown";
    const frame = current.annotations.get(InterruptorStackTrace.key);
    out.push(`    at fiber (${fiberId3})`);
    if (frame) out.push(currentStackTrace(frame));
  }
  return out.join("\n");
};
var currentStackTrace = (frame) => {
  const out = [];
  let current = frame;
  let i = 0;
  while (current && i < 10) {
    const stack = current.stack();
    if (stack) {
      const locationMatchAll = stack.matchAll(locationRegExp);
      let match6 = false;
      for (const [, location] of locationMatchAll) {
        match6 = true;
        out.push(`    at ${current.name} (${location})`);
      }
      if (!match6) {
        out.push(`    at ${current.name} (${stack.replace(/^at /, "")})`);
      }
    } else {
      out.push(`    at ${current.name}`);
    }
    current = current.parent;
    i++;
  }
  return out.join("\n");
};
var causePretty = (cause) => causePrettyErrors(cause).map(renderPrettyError).join("\n");
var renderPrettyError = (e) => e.cause ? `${e.stack} {
${renderErrorCause(e.cause, "  ")}
}` : e.stack;
var renderErrorCause = (cause, prefix) => {
  const lines2 = cause.stack.split("\n");
  let stack = `${prefix}[cause]: ${lines2[0]}`;
  for (let i = 1, len = lines2.length; i < len; i++) {
    stack += `
${prefix}${lines2[i]}`;
  }
  if (cause.cause) {
    stack += ` {
${renderErrorCause(cause.cause, `${prefix}  `)}
${prefix}}`;
  }
  return stack;
};
var FiberTypeId = "~effect/Fiber";
var fiberVariance = {
  _A: identity,
  _E: identity
};
var nextFiberId = 0;
var AsyncResource = /* @__PURE__ */ (() => {
  try {
    return globalThis.process?.getBuiltinModule?.("node:async_hooks")?.AsyncResource;
  } catch {
    return void 0;
  }
})();
var captureAsyncContext = () => AsyncResource === void 0 ? void 0 : new AsyncResource("effect/Fiber");
var getCurrentFiber = () => globalThis[currentFiberTypeId];
var FiberImpl = class {
  constructor(context3, interruptible3 = true, parent) {
    this.setContext(context3);
    this.id = ++nextFiberId;
    this.currentOpCount = 0;
    this.interruptible = interruptible3;
    this._stack = [];
    this._observers = void 0;
    this._exit = void 0;
    this._children = void 0;
    this._interruptedCause = void 0;
    this._yielded = void 0;
    this._autoYielded = false;
    this._running = false;
    this._deferredInterrupt = false;
    this._parent = void 0;
    this._asyncContext = void 0;
    this.cache.runtimeMetrics?.recordFiberStart(this.context);
    this.supervisor = this.cache.supervisor;
    this.supervisor?.onStart(this, parent);
  }
  get [FiberTypeId]() {
    return fiberVariance;
  }
  get currentDispatcher() {
    return this._dispatcher ??= this.cache.scheduler.makeDispatcher();
  }
  getRef(ref) {
    return getReferenceUnsafe(this.context, ref);
  }
  addObserver(cb) {
    if (this._exit) {
      cb(this._exit);
      return constVoid;
    }
    ;
    (this._observers ??= []).push(cb);
    return () => this.removeObserver(cb);
  }
  removeObserver(cb) {
    if (this._exit || this._observers === void 0) return;
    const index = this._observers.indexOf(cb);
    if (index >= 0) {
      this._observers.splice(index, 1);
    }
  }
  interruptUnsafe(fiberId3, annotations) {
    if (this._exit) {
      return;
    }
    let cause = causeInterrupt(fiberId3);
    if (this.cache.stackFrame) {
      cause = causeAnnotateMap(cause, /* @__PURE__ */ new Map([[StackTraceKey, this.cache.stackFrame]]));
    }
    if (annotations) {
      cause = causeAnnotateMap(cause, annotations.mapUnsafe);
    }
    this._interruptedCause = this._interruptedCause ? causeAddInterrupts(this._interruptedCause, cause) : cause;
    if (this.interruptible) {
      if (this._running) {
        this._deferredInterrupt = true;
      } else {
        this.evaluate(failCause(this._interruptedCause));
      }
    }
  }
  pollUnsafe() {
    return this._exit;
  }
  evaluate(effect2) {
    if (this._exit) {
      return;
    } else if (this._asyncContext !== void 0) {
      const asyncContext = this._asyncContext;
      this._asyncContext = void 0;
      let entered = false;
      try {
        return asyncContext.runInAsyncScope(() => {
          entered = true;
          return this.evaluate(effect2);
        });
      } catch (error) {
        if (entered) throw error;
      } finally {
        asyncContext.emitDestroy();
      }
      return this.evaluate(effect2);
    } else if (this._yielded !== void 0) {
      const yielded = this._yielded;
      this._yielded = void 0;
      yielded();
    }
    const exit3 = this.runLoop(effect2);
    if (exit3 === Yield) {
      this._asyncContext = captureAsyncContext();
      return;
    }
    const interruptChildren = fiberMiddleware.interruptChildren && fiberMiddleware.interruptChildren(this, exit3);
    if (interruptChildren !== void 0) {
      this.interruptible = false;
      return this.evaluate(interruptChildren);
    }
    this._exit = exit3;
    this.cache.runtimeMetrics?.recordFiberEnd(this.context, exit3);
    if (this._parent) {
      this._parent._children?.delete(this);
      this._parent = void 0;
    }
    this.supervisor?.onEnd(this, exit3);
    if (this._observers !== void 0) {
      const observers = this._observers;
      this._observers = void 0;
      for (let i = 0; i < observers.length; i++) {
        observers[i](exit3);
      }
    }
    this._children = void 0;
    this.context = empty();
    const cache = this.cache;
    if (cache.span !== void 0 || cache.stackFrame !== void 0) {
      this.cache = {
        ...cache,
        span: void 0,
        stackFrame: void 0
      };
    }
  }
  runLoop(effect2) {
    const prevFiber = globalThis[currentFiberTypeId];
    globalThis[currentFiberTypeId] = this;
    const prevRunning = this._running;
    this._running = true;
    let yielding = false;
    let resuming = this._autoYielded;
    this._autoYielded = false;
    let current = effect2;
    this.currentOpCount = resuming ? 1 : 0;
    try {
      while (true) {
        try {
          if (this._deferredInterrupt) {
            this._deferredInterrupt = false;
            current = failCause(this._interruptedCause);
          }
          this.currentOpCount++;
          const cache = this.cache;
          if (!resuming && !yielding && !cache.preventYield && cache.scheduler.shouldYield(this)) {
            yielding = true;
            current = this.yieldNow(current, 0, true);
          } else {
            resuming = false;
            current = cache.tracerContext ? cache.tracerContext(current, this) : current[evaluate](this);
          }
          if (current === Yield) {
            const yielded = this._yielded;
            if (ExitTypeId in yielded) {
              this._deferredInterrupt = false;
              this._yielded = void 0;
              return yielded;
            } else if (this._deferredInterrupt) {
              this._yielded = void 0;
              yielded();
              continue;
            }
            return Yield;
          }
        } catch (error) {
          if (!hasProperty(current, evaluate)) {
            this._stack.length = 0;
            return exitDie(`Fiber.runLoop: Not a valid effect: ${String(current)}`);
          }
          current = exitDie(error);
        }
      }
    } finally {
      this._running = prevRunning;
      globalThis[currentFiberTypeId] = prevFiber;
    }
  }
  getCont(symbol3) {
    if (this._deferredInterrupt) {
      this._deferredInterrupt = false;
      return deferredInterruptCont;
    }
    while (true) {
      const op = this._stack.pop();
      if (!op) return void 0;
      const all4 = op[contAll];
      if (all4 !== void 0) {
        const cont = all4.call(op, this);
        if (cont) {
          ;
          cont[symbol3] = cont;
          return cont;
        }
      }
      if (op[symbol3]) return op;
    }
  }
  // Primitives built by other versions of effect call succeedWith, children
  // and currentSpanLocal, so they stay fiber members.
  // Passes a success value straight to the next continuation instead of
  // returning an Exit for the run loop to unwrap. Each call counts as an
  // operation, and every `maxInlineSteps`th call returns an Exit instead, so
  // continuations calling continuations never nest deeper than that.
  succeedWith(value2) {
    if ((++this.currentOpCount & maxInlineSteps - 1) === 0) {
      return exitSucceed(value2);
    }
    const cont = this.getCont(contA);
    return cont ? cont[contA](value2, this) : this.yieldWith(exitSucceed(value2));
  }
  yieldWith(value2) {
    this._yielded = value2;
    return Yield;
  }
  // Resumes with `effect` from a scheduled task, unless the fiber is resumed
  // some other way first, such as by an interrupt.
  yieldNow(effect2, priority = 0, automatic = false, dispatcher = this.currentDispatcher) {
    let resumed = false;
    dispatcher.scheduleTask(() => {
      if (resumed) return;
      this._autoYielded = automatic;
      this.evaluate(effect2);
    }, priority);
    return this.yieldWith(() => {
      resumed = true;
    });
  }
  children() {
    return this._children ??= /* @__PURE__ */ new Set();
  }
  pipe() {
    return pipeArguments(this, arguments);
  }
  setContext(context3) {
    const previous = this.context;
    this.context = context3;
    if (previous !== void 0 && hasSameCache(previous, context3)) return;
    const root = context3.cacheRoot;
    const cache = root._fiberCache ??= deriveFiberContextCache(previous, context3) ?? makeFiberContextCache(context3);
    if (this.cache?.scheduler !== cache.scheduler) {
      this._dispatcher = void 0;
    }
    this.cache = cache;
  }
  get currentSpanLocal() {
    const span2 = this.cache.span;
    return span2?._tag === "Span" ? span2 : void 0;
  }
};
var deriveFiberContextCache = (previous, context3) => {
  const overlay = context3.overlay;
  const cache = previous?.cacheRoot._fiberCache;
  if (cache === void 0 || overlay === void 0 || overlay.parent !== previous.overlay || context3.base !== previous.base) return;
  if (overlay.key === ParentSpanKey) return {
    ...cache,
    span: overlay.value
  };
  if (overlay.key === CurrentStackFrameKey) return {
    ...cache,
    stackFrame: overlay.value
  };
};
var makeFiberContextCache = (context3) => {
  const get3 = (key) => getOrUndefinedUnsafe(context3, key);
  const currentTracer = get3(TracerKey);
  return {
    scheduler: get3(SchedulerKey) ?? getDefaultScheduler(),
    tracer: currentTracer,
    tracerContext: currentTracer?.["context"],
    tracerEnabled: get3(TracerEnabledKey) ?? defaultTracerEnabled,
    span: get3(ParentSpanKey),
    logLevel: get3(CurrentLogLevelKey) ?? defaultCurrentLogLevel,
    minimumLogLevel: get3(MinimumLogLevelKey) ?? defaultMinimumLogLevel,
    stackFrame: get3(CurrentStackFrameKey),
    runtimeMetrics: get3(FiberRuntimeMetricsKey),
    supervisor: get3(SupervisorKey),
    maxOpsBeforeYield: get3(MaxOpsBeforeYieldKey) ?? defaultMaxOpsBeforeYield,
    preventYield: get3(PreventSchedulerYieldKey) ?? defaultPreventSchedulerYield
  };
};
var deferredInterruptCont = {
  [contA](_value, fiber3) {
    return failCause(fiber3._interruptedCause);
  },
  [contE](_cause, fiber3) {
    return failCause(fiber3._interruptedCause);
  }
};
var maxInlineSteps = 32;
var fiberMiddleware = {
  interruptChildren: void 0
};
var fiberStackAnnotations = (fiber3) => {
  if (!fiber3.cache.stackFrame) return void 0;
  const annotations = /* @__PURE__ */ new Map();
  annotations.set(InterruptorStackTrace.key, fiber3.cache.stackFrame);
  return makeUnsafe(annotations);
};
var fiberInterruptChildren = (fiber3, exit3) => {
  if (fiber3._children === void 0 || fiber3._children.size === 0) {
    return void 0;
  }
  return flatMap2(fiberInterruptAll(fiber3._children), () => exit3);
};
var fiberAwait = (self) => {
  const impl = self;
  if (impl._exit) return succeed3(impl._exit);
  return callbackNoSignal((resume) => {
    if (impl._exit) return resume(succeed3(impl._exit));
    return sync(self.addObserver((exit3) => resume(succeed3(exit3))));
  }, impl);
};
var fiberAwaitAll = (self) => suspend(() => {
  const fibers = Array.from(self);
  return callbackNoSignal((resume) => {
    const exits = [];
    let cancel = void 0;
    function loop() {
      while (exits.length < fibers.length) {
        const fiber3 = fibers[exits.length];
        if (fiber3._exit) {
          exits.push(fiber3._exit);
          continue;
        }
        cancel = fiber3.addObserver((exit3) => {
          exits.push(exit3);
          loop();
        });
        return;
      }
      resume(succeed3(exits));
    }
    loop();
    return sync(() => cancel?.());
  }, fibers);
});
var fiberJoin = (self) => {
  const impl = self;
  if (impl._exit) return impl._exit;
  return callbackNoSignal((resume) => {
    if (impl._exit) return resume(impl._exit);
    return sync(self.addObserver(resume));
  }, impl);
};
var fiberInterrupt = (self) => withFiber((fiber3) => fiberInterruptAs(self, fiber3.id));
var fiberInterruptAs = /* @__PURE__ */ dual((args2) => hasProperty(args2[0], FiberTypeId), (self, fiberId3, annotations) => withFiber((parent) => {
  let ann = fiberStackAnnotations(parent);
  ann = ann && annotations ? merge(ann, annotations) : ann ?? annotations;
  self.interruptUnsafe(fiberId3, ann);
  return asVoid(fiberAwait(self));
}));
var fiberInterruptAll = (fibers) => withFiber((parent) => {
  const annotations = fiberStackAnnotations(parent);
  let fiberArr = empty2();
  for (const fiber3 of fibers) {
    fiber3.interruptUnsafe(parent.id, annotations);
    fiberArr.push(fiber3);
  }
  return asVoid(fiberAwaitAll(fiberArr));
});
var succeed3 = exitSucceed;
var failCause = exitFailCause;
var fail3 = exitFail;
var sync = /* @__PURE__ */ makePrimitive({
  op: "Sync",
  [evaluate](fiber3) {
    const thunk = this[args];
    const value2 = thunk();
    const cont = fiber3.getCont(contA);
    return cont ? cont[contA](value2, fiber3) : fiber3.yieldWith(exitSucceed(value2));
  }
});
var suspend = /* @__PURE__ */ makePrimitive({
  op: "Suspend",
  [evaluate](_fiber) {
    const thunk = this[args];
    return thunk();
  }
});
var fromOption2 = /* @__PURE__ */ dual((args2) => args2.length >= 2 || isOption2(args2[0]), (option4, onNone) => isNone2(option4) ? onNone ? failSync(onNone) : fail3(new NoSuchElementError("Effect.fromOption: Option.none")) : succeed3(option4.value));
var fromResult = /* @__PURE__ */ match2({
  onFailure: fail3,
  onSuccess: succeed3
});
var fromNullishOr2 = (value2) => value2 == null ? fail3(new NoSuchElementError()) : succeed3(value2);
var yieldNowWith = /* @__PURE__ */ makePrimitive({
  op: "Yield",
  [evaluate](fiber3) {
    return fiber3.yieldNow(exitVoid, this[args] ?? 0);
  }
});
var yieldNow = /* @__PURE__ */ yieldNowWith(0);
var succeedSome = (a) => succeed3(some2(a));
var succeedNone = /* @__PURE__ */ succeed3(/* @__PURE__ */ none2());
var transposeOption = (self) => isNone2(self) ? succeedNone : map2(self.value, some2);
var failCauseSync = (evaluate2) => suspend(() => failCause(evaluate2()));
var die = (defect) => exitDie(defect);
var failSync = (error) => suspend(() => fail3(error()));
var void_ = /* @__PURE__ */ succeed3(void 0);
var try_ = (options) => {
  const evaluate2 = typeof options === "function" ? options : options.try;
  const catcher = typeof options === "function" ? (cause) => new UnknownError(cause, "An error occurred in Effect.try") : options.catch;
  return suspend(() => {
    try {
      return succeed3(evaluate2());
    } catch (err) {
      return fail3(catcher(err));
    }
  });
};
var promise = (evaluate2) => callbackOptions(function(resume, signal) {
  evaluate2(signal).then((a) => resume(succeed3(a)), (e) => resume(die(e)));
}, evaluate2.length !== 0);
var tryPromise = (options) => {
  const f = typeof options === "function" ? options : options.try;
  const catcher = typeof options === "function" ? (cause) => new UnknownError(cause, "An error occurred in Effect.tryPromise") : options.catch;
  return callbackOptions(function(resume, signal) {
    const failWithCatch = (cause) => suspend(() => {
      try {
        return fail3(internalCall(() => catcher(cause)));
      } catch (err) {
        return die(err);
      }
    });
    try {
      f(signal).then((a) => resume(succeed3(a)), (e) => resume(failWithCatch(e)));
    } catch (err) {
      resume(failWithCatch(err));
    }
  }, f.length !== 0);
};
var withFiberId = (f) => withFiber((fiber3) => f(fiber3.id));
var fiber = /* @__PURE__ */ withFiber(succeed3);
var fiberId = /* @__PURE__ */ withFiberId(succeed3);
var callbackOptions = /* @__PURE__ */ (function() {
  const Proto3 = /* @__PURE__ */ makePrimitiveProto({
    op: "Async",
    [evaluate](fiber3) {
      let resumed = false;
      let yielded = false;
      const controller = this.withSignal ? new AbortController() : void 0;
      const onCancel = this.register.call(fiber3.cache.scheduler, (effect2) => {
        if (resumed) return;
        resumed = true;
        if (yielded) {
          fiber3.evaluate(effect2);
        } else {
          yielded = effect2;
        }
      }, controller?.signal);
      if (yielded !== false) return yielded;
      yielded = true;
      fiber3.supervisor?.onBlock(fiber3, this.blockedOn);
      fiber3.yieldWith(() => {
        resumed = true;
        fiber3.supervisor?.onUnblock(fiber3);
      });
      const cancel = controller === void 0 ? onCancel : suspend(() => {
        controller.abort();
        return onCancel ?? exitVoid;
      });
      if (cancel !== void 0) fiber3._stack.push(asyncFinalizer(cancel));
      return Yield;
    }
  });
  const AsyncImpl = function(register, withSignal, blockedOn) {
    this.register = register;
    this.withSignal = withSignal;
    this.blockedOn = blockedOn;
  };
  AsyncImpl.prototype = Proto3;
  return function(register, withSignal, blockedOn) {
    return new AsyncImpl(register, withSignal, blockedOn);
  };
})();
var asyncFinalizer = /* @__PURE__ */ makePrimitive({
  op: "AsyncFinalizer",
  [contAll](fiber3) {
    if (fiber3.interruptible) {
      fiber3.interruptible = false;
      fiber3._stack.push(setInterruptibleTrue);
    }
  },
  [contE](cause, _fiber) {
    return hasInterrupts(cause) ? new ContImpl(combineFinalizerCause(exitFailCause(cause), this[args]), returnPayload, failCause(cause)) : failCause(cause);
  }
});
var callback = (register, options) => callbackOptions(register, register.length >= 2, options?.blockedOn);
var callbackNoSignal = (register, blockedOn) => callbackOptions(register, false, blockedOn);
var never = /* @__PURE__ */ (() => {
  const self = /* @__PURE__ */ callback(constVoid);
  self.blockedOn = self;
  return self;
})();
var gen2 = (...args2) => {
  if (args2.length === 1) {
    const body2 = args2[0];
    return suspend(() => fromIteratorUnsafe(body2()));
  }
  const [options, body] = args2;
  return suspend(() => fromIteratorUnsafe(body.call(options.self)));
};
var fnBody = (bodyOrOptions, pipeables) => typeof bodyOrOptions === "function" ? bodyOrOptions : pipeables.shift().bind(bodyOrOptions.self);
var fnUntraced = (bodyOrOptions, ...pipeables) => {
  const body = fnBody(bodyOrOptions, pipeables);
  const fn4 = pipeables.length === 0 ? function() {
    return suspend(() => fromIteratorUnsafe(body.apply(this, arguments)));
  } : function(...args2) {
    let effect2 = suspend(() => fromIteratorUnsafe(body.apply(this, args2)));
    for (let i = 0; i < pipeables.length; i++) {
      effect2 = pipeables[i](effect2, ...args2);
    }
    return effect2;
  };
  return defineFunctionLength(body.length, fn4);
};
var defineFunctionLength = (length, fn4) => Object.defineProperty(fn4, "length", {
  value: length,
  configurable: true
});
var fnStackCleaner = /* @__PURE__ */ makeStackCleaner(2);
var fn = function() {
  const nameFirst = typeof arguments[0] === "string";
  const curried = nameFirst || arguments.length === 1 && typeof arguments[0] === "object";
  const name = nameFirst ? arguments[0] : "Effect.fn";
  const options = nameFirst ? arguments[1] : curried ? arguments[0] : void 0;
  const prevLimit = getStackTraceLimit();
  let defError;
  if (prevLimit !== 0) {
    setStackTraceLimit(2);
    defError = new globalThis.Error();
    setStackTraceLimit(prevLimit);
  }
  if (curried) {
    return (body, ...pipeables) => makeFn(name, body, defError, pipeables, nameFirst, options);
  }
  return makeFn(name, arguments[0], defError, Array.prototype.slice.call(arguments, 1), nameFirst, options);
};
var makeFn = (name, bodyOrOptions, defError, pipeables, addSpan, options) => {
  const body = fnBody(bodyOrOptions, pipeables);
  const definitionName = `${name} (definition)`;
  const definitionStack = defError ? fnStackCleaner(() => defError.stack) : constUndefined;
  const definitionFrame = (prev) => ({
    name: definitionName,
    stack: definitionStack,
    parent: prev
  });
  const makeCallFrame = (callError) => (prev) => ({
    name,
    stack: callError ? fnStackCleaner(() => callError.stack) : constUndefined,
    parent: definitionFrame(prev)
  });
  const captureCallSite = options?.captureStackTrace !== false;
  return defineFunctionLength(body.length, function(...args2) {
    let result4 = suspend(() => {
      const iter = body.apply(this, args2);
      return isEffect(iter) ? iter : fromIteratorUnsafe(iter);
    });
    for (let i = 0; i < pipeables.length; i++) {
      result4 = pipeables[i](result4, ...args2);
    }
    if (!isEffect(result4)) {
      return result4;
    }
    let frame = definitionFrame;
    if (captureCallSite) {
      const prevLimit = getStackTraceLimit();
      let callError;
      if (prevLimit !== 0) {
        setStackTraceLimit(2);
        callError = new globalThis.Error();
        setStackTraceLimit(prevLimit);
      }
      frame = makeCallFrame(callError);
    }
    return addSpan ? withSpanAndFrame(result4, name, options, frame) : updateService(result4, CurrentStackFrame, frame);
  });
};
var fnUntracedEager = (bodyOrOptions, ...pipeables) => {
  const body = fnBody(bodyOrOptions, pipeables);
  return defineFunctionLength(body.length, pipeables.length === 0 ? function() {
    return fromIteratorEagerUnsafe(() => body.apply(this, arguments));
  } : function(...args2) {
    let effect2 = fromIteratorEagerUnsafe(() => body.apply(this, args2));
    for (const pipeable of pipeables) {
      effect2 = pipeable(effect2, ...args2);
    }
    return effect2;
  });
};
var fromIteratorEagerUnsafe = (evaluate2) => {
  try {
    const iterator = evaluate2();
    let value2 = void 0;
    while (true) {
      const state = iterator.next(value2);
      if (state.done) {
        return succeed3(state.value);
      }
      const primitive = state.value;
      if (primitive && primitive._tag === "Success") {
        value2 = primitive.value;
        continue;
      } else if (primitive && primitive._tag === "Failure") {
        return state.value;
      } else {
        let isFirstExecution = true;
        return suspend(() => {
          if (isFirstExecution) {
            isFirstExecution = false;
            return flatMap2(state.value, (value3) => fromIteratorUnsafe(iterator, value3));
          } else {
            return suspend(() => fromIteratorUnsafe(evaluate2()));
          }
        });
      }
    }
  } catch (error) {
    return die(error);
  }
};
var fromIteratorUnsafe = /* @__PURE__ */ (function() {
  const Proto3 = /* @__PURE__ */ makePrimitiveProto({
    op: "Iterator",
    [contA](value2, fiber3) {
      const iter = this.iterator;
      while (true) {
        const state = iter.next(value2);
        if (state.done) return fiber3.succeedWith(state.value);
        if (!effectIsExit(state.value)) {
          fiber3._stack.push(this);
          return state.value;
        } else if (state.value._tag === "Failure") {
          return state.value;
        }
        value2 = state.value.value;
      }
    },
    [evaluate](fiber3) {
      return this[contA](this.initial, fiber3);
    }
  });
  const IteratorImpl = function(iterator, initial) {
    this.iterator = iterator;
    this.initial = initial;
  };
  IteratorImpl.prototype = Proto3;
  return function(iterator, initial) {
    return new IteratorImpl(iterator, initial);
  };
})();
var as = /* @__PURE__ */ dual(2, (self, value2) => new ContImpl(self, returnPayload, succeed3(value2)));
var evaluateCont = function(fiber3) {
  fiber3._stack.push(this);
  return this[args];
};
var OnSuccessProto = /* @__PURE__ */ makePrimitiveProto({
  op: "OnSuccess",
  [evaluate]: evaluateCont
});
var ContImpl = function(self, cont, payload) {
  this[args] = self;
  this[contA] = cont;
  this.payload = payload;
};
ContImpl.prototype = OnSuccessProto;
var returnPayload = function() {
  return this.payload;
};
var succeedPayload = function(_value, fiber3) {
  return fiber3.succeedWith(this.payload);
};
var continuationMarksStack = /* @__PURE__ */ (() => {
  const limit = /* @__PURE__ */ getStackTraceLimit();
  if (limit === 0) return false;
  const marker = "~effect/Effect/stackProbe";
  const probe = {
    [marker]: function stackProbe() {
      return new Error();
    }
  };
  setStackTraceLimit(1);
  const error = /* @__PURE__ */ probe[marker]();
  setStackTraceLimit(limit);
  return error.stack?.includes("[as " + marker + "]") === true;
})();
var mapCont = function(value2, fiber3) {
  const f = this.payload;
  return fiber3.succeedWith(continuationMarksStack ? f(value2) : internalCall(() => f(value2)));
};
var andThenCont = function(value2) {
  const f = this.payload;
  return f(value2);
};
var tapCont = function(value2) {
  const f = this.payload;
  return new ContImpl(f(value2), succeedPayload, value2);
};
var tapEffectCont = function(value2) {
  return new ContImpl(this.payload, succeedPayload, value2);
};
var asSome = (self) => map2(self, some2);
var flip = (self) => matchEffect(self, {
  onFailure: succeed3,
  onSuccess: fail3
});
var andThen = /* @__PURE__ */ dual(2, (self, f) => new ContImpl(self, isEffect(f) ? returnPayload : andThenCont, f));
var tap = /* @__PURE__ */ dual(2, (self, f) => new ContImpl(self, isEffect(f) ? tapEffectCont : tapCont, f));
var asVoid = (self) => new ContImpl(self, returnPayload, exitVoid);
var sandbox = (self) => catchCauseUnary(self, fail3);
var raceAll = (all4, options) => withFiber((parent) => {
  const fibers = /* @__PURE__ */ new Set();
  onExitUnsafe(parent, () => fibers.size === 0 ? void 0 : fiberInterruptAll(fibers));
  return callbackNoSignal((resume) => {
    const effects = fromIterable(all4);
    const len = effects.length;
    let doneCount = 0;
    let done3 = false;
    const failures = [];
    const onExit3 = (exit3, fiber3, i) => {
      doneCount++;
      if (exit3._tag === "Failure") {
        failures.push(...exit3.cause.reasons);
        if (doneCount >= len) {
          resume(failCause(causeElectDefects(causeFromReasons(failures))));
        }
        return;
      }
      const isWinner = !done3;
      done3 = true;
      resume(exit3);
      if (isWinner) {
        interruptRaceLosers(fibers, parent);
        options?.onWinner?.({
          fiber: fiber3,
          index: i,
          parentFiber: parent
        });
      }
    };
    for (let i = 0; i < len; i++) {
      const fiber3 = new FiberImpl(parent.context);
      fibers.add(fiber3);
      fiber3.addObserver((exit3) => {
        fibers.delete(fiber3);
        onExit3(exit3, fiber3, i);
      });
      if (done3) fiber3.interruptUnsafe(parent.id, fiberStackAnnotations(parent));
      else fiber3.evaluate(effects[i]);
      if (done3) break;
    }
  }, fibers);
});
var raceAllFirst = (all4, options) => withFiber((parent) => {
  const fibers = /* @__PURE__ */ new Set();
  onExitUnsafe(parent, () => fibers.size === 0 ? void 0 : fiberInterruptAll(fibers));
  return callbackNoSignal((resume) => {
    let done3 = false;
    let i = 0;
    for (const effect2 of all4) {
      if (done3) break;
      const index = i++;
      const fiber3 = new FiberImpl(parent.context);
      fibers.add(fiber3);
      fiber3.addObserver((exit3) => {
        fibers.delete(fiber3);
        const isWinner = !done3;
        done3 = true;
        resume(exit3);
        if (isWinner) {
          interruptRaceLosers(fibers, parent);
          options?.onWinner?.({
            fiber: fiber3,
            index,
            parentFiber: parent
          });
        }
      });
      if (done3) fiber3.interruptUnsafe(parent.id, fiberStackAnnotations(parent));
      else fiber3.evaluate(effect2);
      if (done3) break;
    }
  }, fibers);
});
var interruptRaceLosers = (fibers, parent) => {
  const annotations = fiberStackAnnotations(parent);
  for (const fiber3 of fibers) {
    fiber3.interruptUnsafe(parent.id, annotations);
  }
};
var race = /* @__PURE__ */ dual((args2) => isEffect(args2[1]), (self, that, options) => raceAll([self, that], options));
var raceFirst = /* @__PURE__ */ dual((args2) => isEffect(args2[1]), (self, that, options) => raceAllFirst([self, that], options));
var flatMap2 = /* @__PURE__ */ dual(2, (self, f) => new ContImpl(self, andThenCont, f));
var matchCauseEffectEager = /* @__PURE__ */ dual(2, (self, options) => {
  if (effectIsExit(self)) {
    return self._tag === "Success" ? options.onSuccess(self.value) : options.onFailure(self.cause);
  }
  return matchCauseEffect(self, options);
});
var effectIsExit = (effect2) => effect2[ExitTypeId] !== void 0;
var flatMapEager = /* @__PURE__ */ dual(2, (self, f) => {
  if (effectIsExit(self)) {
    return self._tag === "Success" ? f(self.value) : self;
  }
  return flatMap2(self, f);
});
var flatten2 = (self) => flatMap2(self, identity);
var map2 = /* @__PURE__ */ dual(2, (self, f) => new ContImpl(self, mapCont, f));
var mapEager = /* @__PURE__ */ dual(2, (self, f) => effectIsExit(self) ? exitMap(self, f) : map2(self, f));
var mapErrorEager = /* @__PURE__ */ dual(2, (self, f) => effectIsExit(self) ? exitMapError(self, f) : mapError2(self, f));
var mapBothEager = /* @__PURE__ */ dual(2, (self, options) => effectIsExit(self) ? exitMapBoth(self, options) : mapBoth(self, options));
var catchEager = /* @__PURE__ */ dual(2, (self, f) => {
  if (effectIsExit(self)) {
    if (self._tag === "Success") return self;
    const error = findRecoverableError(self.cause);
    if (isFailure2(error)) return exitFailCause(error.failure);
    return f(error.success);
  }
  return catch_(self, f);
});
var exitInterrupt = (fiberId3) => exitFailCause(causeInterrupt(fiberId3));
var exitIsSuccess = (self) => self._tag === "Success";
var exitFilterCause = (self) => self._tag === "Failure" ? succeed2(self.cause) : fail2(self);
var exitHasInterrupts = (self) => self._tag === "Failure" && hasInterrupts(self.cause);
var exitVoid = /* @__PURE__ */ exitSucceed(void 0);
var exitMap = /* @__PURE__ */ dual(2, (self, f) => self._tag === "Success" ? exitSucceed(f(self.value)) : self);
var exitMapError = /* @__PURE__ */ dual(2, (self, f) => {
  if (self._tag === "Success") return self;
  return exitFailCause(causeMap(self.cause, f));
});
var exitMapBoth = /* @__PURE__ */ dual(2, (self, options) => {
  if (self._tag === "Success") return exitSucceed(options.onSuccess(self.value));
  return exitFailCause(causeMap(self.cause, options.onFailure));
});
var exitAsVoidAll = (exits) => {
  const failures = [];
  for (const exit3 of exits) {
    if (exit3._tag === "Failure") {
      failures.push(...exit3.cause.reasons);
    }
  }
  return failures.length === 0 ? exitVoid : exitFailCause(causeFromReasons(failures));
};
var service = (service3) => service3;
var serviceOption = (service3) => withFiber((fiber3) => succeed3(getOption(fiber3.context, service3)));
var serviceOptional = (service3) => withFiber((fiber3) => fromOption2(getOption(fiber3.context, service3)));
var updateContext = /* @__PURE__ */ dual(2, (self, f) => withFiber((fiber3) => {
  const prevContext = fiber3.context;
  const nextContext = f(prevContext);
  if (prevContext === nextContext) return self;
  fiber3.setContext(nextContext);
  onExitUnsafe(fiber3, () => {
    fiber3.setContext(prevContext);
    return void 0;
  });
  return self;
}));
var updateService = /* @__PURE__ */ dual(3, (self, service3, f) => updateContext(self, (s) => {
  const prev = getUnsafe(s, service3);
  const next = f(prev);
  if (prev === next) return s;
  return add(s, service3, next);
}));
var updateServiceScoped = (service3, update2, options) => uninterruptible(withFiber((fiber3) => {
  const original = getUnsafe(fiber3.context, service3);
  const updated = update2(original);
  fiber3.setContext(add(fiber3.context, service3, updated));
  return scopeAddFinalizerExit(getUnsafe(fiber3.context, scopeTag), (_) => {
    const currentOption = getOption(fiber3.context, service3);
    if (isNone2(currentOption)) return void_;
    const current = currentOption.value;
    let next;
    if (options?.reset === void 0) {
      if (current !== updated) return void_;
      next = original;
    } else {
      next = options.reset(original, updated, current);
    }
    fiber3.setContext(add(fiber3.context, service3, next));
    return void_;
  });
}));
var context = () => getContext;
var getContext = /* @__PURE__ */ withFiber((fiber3) => succeed3(fiber3.context));
var contextWith = (f) => withFiber((fiber3) => f(fiber3.context));
var setContext = /* @__PURE__ */ dual(2, (self, context3) => updateContext(self, constant(context3)));
var provideContext = /* @__PURE__ */ dual(2, (self, context3) => {
  if (effectIsExit(self)) return self;
  return updateContext(self, merge(context3));
});
var provideService = function(first, second, third) {
  switch (arguments.length) {
    case 1:
      return dual(2, (self, implementation) => provideServiceImpl(self, first, implementation));
    case 2:
      return (self) => provideServiceImpl(self, first, second);
  }
  return provideServiceImpl(first, second, third);
};
var provideServiceImpl = (self, service3, implementation) => updateContext(self, add(service3, implementation));
var provideServiceEffect = /* @__PURE__ */ dual(3, (self, service3, acquire) => flatMap2(acquire, (implementation) => provideServiceImpl(self, service3, implementation)));
var zip = /* @__PURE__ */ dual((args2) => isEffect(args2[1]), (self, that, options) => zipWith(self, that, (a, a2) => [a, a2], options));
var zipWith = /* @__PURE__ */ dual((args2) => isEffect(args2[1]), (self, that, f, options) => options?.concurrent ? map2(all2([self, that], {
  concurrency: 2
}), ([a, a2]) => f(a, a2)) : flatMap2(self, (a) => map2(that, (a2) => f(a, a2))));
var filterOrFail = /* @__PURE__ */ dual((args2) => isEffect(args2[0]), (self, predicate, orFailWith) => filterOrElse(self, predicate, orFailWith ? (a) => fail3(orFailWith(a)) : () => fail3(new NoSuchElementError())));
var when = /* @__PURE__ */ dual(2, (self, condition) => flatMap2(condition, (pass) => pass ? asSome(self) : succeedNone));
var replicate = /* @__PURE__ */ dual(2, (self, n) => Array.from({
  length: n
}, () => self));
var replicateEffect = /* @__PURE__ */ dual((args2) => isEffect(args2[0]), (self, n, options) => all2(replicate(self, n), options));
var forever = /* @__PURE__ */ dual((args2) => isEffect(args2[0]), (self, options) => whileLoop({
  while: constTrue,
  body: constant(options?.disableYield ? self : flatMap2(self, (_) => yieldNow)),
  step: constVoid
}));
var catchCause = /* @__PURE__ */ dual(2, (self, f) => catchCauseUnary(self, f.length !== 1 ? (cause) => f(cause) : f));
var catchCauseUnary = (self, f) => new OnFailureImpl(self, f);
var OnFailureProto = /* @__PURE__ */ makePrimitiveProto({
  op: "OnFailure",
  [evaluate]: evaluateCont
});
var OnFailureImpl = function(self, f) {
  this[args] = self;
  this[contE] = f;
};
OnFailureImpl.prototype = OnFailureProto;
var catchCauseIf = /* @__PURE__ */ dual(3, (self, predicate, f) => catchCauseUnary(self, (cause) => {
  if (!predicate(cause)) {
    return failCause(cause);
  }
  return f(cause);
}));
var catchCauseFilter = /* @__PURE__ */ dual(3, (self, filter4, f) => catchCauseUnary(self, (cause) => {
  const eb = filter4(cause);
  return isFailure2(eb) ? failCause(eb.failure) : f(eb.success, cause);
}));
var catch_ = /* @__PURE__ */ dual(2, (self, f) => catchCauseFilter(self, findRecoverableError, (e) => f(e)));
var catchNoSuchElement = (self) => matchEffect(self, {
  onFailure: (error) => isNoSuchElementError(error) ? succeedNone : fail3(error),
  onSuccess: succeedSome
});
var catchDefect = /* @__PURE__ */ dual(2, (self, f) => catchCauseFilter(self, findDefect, f));
var tapCause = /* @__PURE__ */ dual(2, (self, f) => catchCauseUnary(self, (cause) => andThen(f(cause), failCause(cause))));
var tapCauseIf = /* @__PURE__ */ dual(3, (self, predicate, f) => catchCauseIf(self, predicate, (cause) => andThen(f(cause), failCause(cause))));
var tapCauseFilter = /* @__PURE__ */ dual(3, (self, filter4, f) => catchCauseUnary(self, (cause) => {
  const result4 = filter4(cause);
  if (isFailure2(result4)) {
    return failCause(cause);
  }
  return andThen(f(result4.success, cause), failCause(cause));
}));
var tapError = /* @__PURE__ */ dual(2, (self, f) => tapCauseFilter(self, findError, (e) => f(e)));
var tapErrorTag = /* @__PURE__ */ dual(3, (self, k, f) => {
  const predicate = Array.isArray(k) ? (e) => hasProperty(e, "_tag") && k.includes(e._tag) : isTagged(k);
  return tapError(self, (error) => predicate(error) ? f(error) : void_);
});
var tapDefect = /* @__PURE__ */ dual(2, (self, f) => tapCauseFilter(self, findDefect, (_) => f(_)));
var catchIf = /* @__PURE__ */ dual((args2) => isEffect(args2[0]), (self, predicate, f, orElse2) => catchCauseUnary(self, (cause) => {
  const error = findRecoverableError(cause);
  if (isFailure2(error)) return failCause(error.failure);
  if (!predicate(error.success)) {
    return orElse2 ? orElse2(error.success) : failCause(cause);
  }
  return f(error.success);
}));
var catchFilter = /* @__PURE__ */ dual((args2) => isEffect(args2[0]), (self, filter4, f, orElse2) => catchCauseUnary(self, (cause) => {
  const error = findRecoverableError(cause);
  if (isFailure2(error)) return failCause(error.failure);
  const result4 = filter4(error.success);
  if (isFailure2(result4)) {
    return orElse2 ? orElse2(result4.failure) : failCause(cause);
  }
  return f(result4.success);
}));
var catchTag = /* @__PURE__ */ dual((args2) => isEffect(args2[0]), (self, k, f, orElse2) => {
  const pred = Array.isArray(k) ? (e) => hasProperty(e, "_tag") && k.includes(e._tag) : isTagged(k);
  return catchIf(self, pred, f, orElse2);
});
var catchTags = /* @__PURE__ */ dual((args2) => isEffect(args2[0]), (self, cases, orElse2) => {
  let keys;
  return catchFilter(self, (e) => {
    keys ??= Object.keys(cases);
    return hasProperty(e, "_tag") && isString(e["_tag"]) && keys.includes(e["_tag"]) ? succeed2(e) : fail2(e);
  }, (e) => cases[e["_tag"]](e), orElse2);
});
var catchReason = /* @__PURE__ */ dual((args2) => isEffect(args2[0]), (self, errorTag, reasonTag, f, orElse2) => catchIf(self, (e) => isTagged(e, errorTag) && hasProperty(e, "reason") && (orElse2 !== void 0 || isTagged(e.reason, reasonTag)), (e) => {
  const reason = e.reason;
  if (isTagged(reason, reasonTag)) return f(reason, e);
  return orElse2 ? orElse2(reason, e) : fail3(e);
}));
var catchReasons = /* @__PURE__ */ dual((args2) => isEffect(args2[0]), (self, errorTag, cases, orElse2) => {
  let keys;
  return catchIf(self, (e) => isTagged(e, errorTag) && hasProperty(e, "reason") && hasProperty(e.reason, "_tag") && isString(e.reason._tag) && (orElse2 !== void 0 || (keys ??= Object.keys(cases)).includes(e.reason._tag)), (e) => {
    const reason = e.reason;
    keys ??= Object.keys(cases);
    if (keys.includes(reason._tag)) {
      return cases[reason._tag](reason, e);
    }
    return orElse2 ? orElse2(reason, e) : fail3(e);
  });
});
var unwrapReason = /* @__PURE__ */ dual(2, (self, errorTag) => catchFilter(self, (e) => {
  if (isTagged(e, errorTag) && hasProperty(e, "reason")) {
    return succeed2(e.reason);
  }
  return fail2(e);
}, fail3));
var mapError2 = /* @__PURE__ */ dual(2, (self, f) => catchCauseUnary(self, (cause) => failCause(causeMap(cause, f))));
var mapBoth = /* @__PURE__ */ dual(2, (self, options) => matchCauseEffect(self, {
  onFailure: (cause) => failCause(causeMap(cause, options.onFailure)),
  onSuccess: (a) => sync(() => options.onSuccess(a))
}));
var orDie = (self) => catch_(self, die);
var orElseSucceed = /* @__PURE__ */ dual(2, (self, f) => catch_(self, (error) => sync(() => f(error))));
var firstSuccessOf = (effects) => suspend(() => {
  const iterator = effects[Symbol.iterator]();
  let state = iterator.next();
  if (state.done) {
    return die(new Error("Received an empty collection of effects"));
  }
  function loop(current) {
    const next = iterator.next();
    if (next.done) return current.value;
    return catch_(current.value, (_) => loop(next));
  }
  return loop(state);
});
var eventually = (self) => catch_(self, (_) => flatMap2(yieldNow, () => eventually(self)));
var ignoreCauseLogger = (log2) => log2 === "Unhandled" ? (...message) => withFiber((fiber3) => {
  const level = fiber3.getRef(UnhandledLogLevel);
  return level === void 0 ? void_ : logWithLevel(level)(...message);
}) : logWithLevel(log2 === true ? void 0 : log2);
var ignore = /* @__PURE__ */ dual((args2) => isEffect(args2[0]), (self, options) => {
  if (!options?.log) {
    return matchEffect(self, {
      onFailure: (_) => void_,
      onSuccess: (_) => void_
    });
  }
  const logEffect = ignoreCauseLogger(options.log);
  return matchCauseEffect(self, {
    onFailure(cause) {
      const error = findRecoverableError(cause);
      return isFailure2(error) ? failCause(error.failure) : options.message === void 0 ? logEffect(cause) : logEffect(options.message, cause);
    },
    onSuccess: (_) => void_
  });
});
var ignoreCause = /* @__PURE__ */ dual((args2) => isEffect(args2[0]), (self, options) => {
  if (!options?.log) {
    return matchCauseEffect(self, {
      onFailure: (_) => void_,
      onSuccess: (_) => void_
    });
  }
  const logEffect = ignoreCauseLogger(options.log);
  return matchCauseEffect(self, {
    onFailure: (cause) => options.message === void 0 ? logEffect(cause) : logEffect(options.message, cause),
    onSuccess: (_) => void_
  });
});
var option = (self) => match4(self, {
  onFailure: none2,
  onSuccess: some2
});
var result = (self) => matchEager(self, {
  onFailure: fail2,
  onSuccess: succeed2
});
var matchCauseEffect = /* @__PURE__ */ dual(2, (self, options) => new OnSuccessAndFailureImpl(self, options.onSuccess.length !== 1 ? (a) => options.onSuccess(a) : options.onSuccess, options.onFailure.length !== 1 ? (cause) => options.onFailure(cause) : options.onFailure));
var OnSuccessAndFailureProto = /* @__PURE__ */ makePrimitiveProto({
  op: "OnSuccessAndFailure",
  [evaluate]: evaluateCont
});
var OnSuccessAndFailureImpl = function(self, onSuccess, onFailure) {
  this[args] = self;
  this[contA] = onSuccess;
  this[contE] = onFailure;
};
OnSuccessAndFailureImpl.prototype = OnSuccessAndFailureProto;
var matchSuccess = function(value2, fiber3) {
  const handlers = this.payload;
  return fiber3.succeedWith(continuationMarksStack ? handlers.onSuccess(value2) : internalCall(() => handlers.onSuccess(value2)));
};
var makeMatch = (op, onFailure) => {
  const Proto3 = makePrimitiveProto({
    op,
    [evaluate]: evaluateCont,
    [contA]: matchSuccess,
    [contE]: onFailure
  });
  const MatchImpl2 = function(self, handlers) {
    this[args] = self;
    this.payload = handlers;
  };
  MatchImpl2.prototype = Proto3;
  return MatchImpl2;
};
var MatchImpl = /* @__PURE__ */ makeMatch("Match", function(cause, fiber3) {
  const error = findRecoverableError(cause);
  if (isFailure2(error)) return failCause(error.failure);
  const handlers = this.payload;
  return fiber3.succeedWith(continuationMarksStack ? handlers.onFailure(error.success) : internalCall(() => handlers.onFailure(error.success)));
});
var MatchCauseImpl = /* @__PURE__ */ makeMatch("MatchCause", function(cause, fiber3) {
  const handlers = this.payload;
  return fiber3.succeedWith(continuationMarksStack ? handlers.onFailure(cause) : internalCall(() => handlers.onFailure(cause)));
});
var matchCause = /* @__PURE__ */ dual(2, (self, options) => new MatchCauseImpl(self, options));
var matchEffect = /* @__PURE__ */ dual(2, (self, options) => matchCauseEffect(self, {
  onFailure: (cause) => {
    const error = findRecoverableError(cause);
    return isFailure2(error) ? failCause(error.failure) : options.onFailure(error.success);
  },
  onSuccess: options.onSuccess
}));
var match4 = /* @__PURE__ */ dual(2, (self, options) => new MatchImpl(self, options));
var matchEager = /* @__PURE__ */ dual(2, (self, options) => {
  if (effectIsExit(self)) {
    if (self._tag === "Success") return exitSucceed(options.onSuccess(self.value));
    const error = findRecoverableError(self.cause);
    if (isFailure2(error)) return exitFailCause(error.failure);
    return exitSucceed(options.onFailure(error.success));
  }
  return match4(self, options);
});
var matchCauseEager = /* @__PURE__ */ dual(2, (self, options) => {
  if (effectIsExit(self)) {
    if (self._tag === "Success") return exitSucceed(options.onSuccess(self.value));
    return exitSucceed(options.onFailure(self.cause));
  }
  return matchCause(self, options);
});
var exit = (self) => effectIsExit(self) ? exitSucceed(self) : exitPrimitive(self);
var exitPrimitive = /* @__PURE__ */ makePrimitive({
  op: "Exit",
  [evaluate](fiber3) {
    fiber3._stack.push(this);
    return this[args];
  },
  [contA](value2, fiber3, exit3) {
    return fiber3.succeedWith(exit3 ?? exitSucceed(value2));
  },
  [contE](cause, fiber3, exit3) {
    return fiber3.succeedWith(exit3 ?? exitFailCause(cause));
  }
});
var isFailure3 = /* @__PURE__ */ matchEager({
  onFailure: () => true,
  onSuccess: () => false
});
var isSuccess3 = /* @__PURE__ */ matchEager({
  onFailure: () => false,
  onSuccess: () => true
});
var delay = /* @__PURE__ */ dual(2, (self, duration) => andThen(sleep(duration), self));
var timeoutOrElse = /* @__PURE__ */ dual(2, (self, options) => flatMap2(timeoutOption(self, options.duration), (option4) => isNone2(option4) ? options.orElse() : succeed3(option4.value)));
var timeoutErrorFromDuration = (duration) => new TimeoutError(`Operation timed out after '${format2(duration)}'`);
var timeout = /* @__PURE__ */ dual(2, (self, duration) => {
  const decoded = fromInputUnsafe(duration);
  return timeoutOrElse(self, {
    duration: decoded,
    orElse: () => fail3(timeoutErrorFromDuration(decoded))
  });
});
var timeoutOption = /* @__PURE__ */ dual(2, (self, duration) => raceFirst(asSome(self), as(sleep(duration), none2())));
var timed = (self) => clockWith((clock) => {
  const start = clock.monotonicTimeNanosUnsafe();
  return map2(self, (a) => [nanos(clock.monotonicTimeNanosUnsafe() - start), a]);
});
var ScopeTypeId = "~effect/Scope";
var ScopeCloseableTypeId = "~effect/Scope/Closeable";
var scopeTag = /* @__PURE__ */ Service("effect/Scope");
var scopeClose = (self, exit_) => withFiber((fiber3) => {
  fiberEnterUninterruptibleUnsafe(fiber3);
  return scopeCloseUnsafe(self, exit_) ?? void_;
});
var scopeCloseUnsafe = (self, exit_) => {
  const state = self.state;
  if (state._tag === "Closed") return;
  self.state = {
    _tag: "Closed",
    exit: exit_
  };
  if (self.parent !== void 0) {
    scopeRemoveFinalizerUnsafe(self.parent, self);
  }
  if (state._tag === "Empty") return;
  if (state.finalizer !== void 0) {
    return runFinalizer(state.finalizer, exit_);
  }
  const finalizers = state.finalizers;
  if (finalizers.size === 1) {
    return runFinalizer(finalizers.values().next().value, exit_);
  }
  return scopeCloseFinalizers(self, finalizers, exit_);
};
var runFinalizer = (finalizer, exit_) => {
  try {
    return finalizer(exit_);
  } catch (defect) {
    return exitDie(defect);
  }
};
var combineFinalizerCause = (exit_, finalizer) => exitIsSuccess(exit_) ? finalizer : catchCauseUnary(finalizer, (cause) => failCause(causeElectDefects(causeCombine(exit_.cause, cause))));
var scopeCloseFinalizers = /* @__PURE__ */ fnUntraced(function* (self, finalizers, exit_) {
  let exits = [];
  const fibers = [];
  const arr = Array.from(finalizers);
  const parent = getCurrentFiber();
  for (let i = arr.length - 1; i >= 0; i--) {
    const [key, finalizer] = arr[i];
    if (self.strategy === "sequential") {
      exits.push(yield* exit(runFinalizer(finalizer, exit_)));
    } else if (key !== parent) {
      fibers.push(forkUnsafe(parent, runFinalizer(finalizer, exit_), true, true, "inherit"));
    }
  }
  if (fibers.length > 0) {
    exits = yield* fiberAwaitAll(fibers);
  }
  return yield* exitAsVoidAll(exits);
});
var scopeForkUnsafe = (scope3, finalizerStrategy) => {
  const child = makeScope(finalizerStrategy, scope3);
  if (scope3.state._tag === "Closed") {
    child.state = scope3.state;
    return child;
  }
  scopeAddFinalizerUnsafe(scope3, child, (exit3) => scopeClose(child, exit3));
  return child;
};
var scopeAddFinalizerExit = (scope3, finalizer) => {
  return suspend(() => {
    if (scope3.state._tag === "Closed") {
      return finalizer(scope3.state.exit);
    }
    scopeAddFinalizerUnsafe(scope3, {}, finalizer);
    return void_;
  });
};
var scopeAddFinalizerUnsafe = (scope3, key, finalizer) => {
  if (scope3.state._tag === "Empty") {
    scope3.state = {
      _tag: "Open",
      finalizerKey: key,
      finalizer,
      finalizers: void 0
    };
  } else if (scope3.state._tag === "Open") {
    const state = scope3.state;
    if (state.finalizer !== void 0) {
      state.finalizers = /* @__PURE__ */ new Map([[state.finalizerKey, state.finalizer]]);
      state.finalizerKey = void 0;
      state.finalizer = void 0;
      state.finalizers.set(key, finalizer);
    } else {
      state.finalizers.set(key, finalizer);
    }
  }
};
var scopeRemoveFinalizerUnsafe = (scope3, key) => {
  if (scope3.state._tag !== "Open") return;
  const state = scope3.state;
  if (state.finalizerKey === key) {
    scope3.state = constScopeEmpty;
  } else if (state.finalizers !== void 0) {
    state.finalizers.delete(key);
    if (state.finalizers.size === 0) {
      scope3.state = constScopeEmpty;
    }
  }
};
var scopeMakeUnsafe = (finalizerStrategy) => makeScope(finalizerStrategy, void 0);
var makeScope = (finalizerStrategy = "sequential", parent) => ({
  [ScopeCloseableTypeId]: ScopeCloseableTypeId,
  [ScopeTypeId]: ScopeTypeId,
  strategy: finalizerStrategy,
  parent,
  state: constScopeEmpty
});
var constScopeEmpty = {
  _tag: "Empty"
};
var scope = scopeTag;
var provideScope = /* @__PURE__ */ provideService(scopeTag);
var scoped = (self) => withFiber((fiber3) => {
  const prev = fiber3.context;
  const scope3 = scopeMakeUnsafe();
  fiber3.setContext(add(fiber3.context, scopeTag, scope3));
  onExitUnsafe(fiber3, (exit3) => {
    fiber3.setContext(prev);
    return scopeCloseUnsafe(scope3, exit3);
  });
  return self;
});
var scopedWith = (f) => suspend(() => {
  const scope3 = scopeMakeUnsafe();
  return onExit(f(scope3), (exit3) => suspend(() => scopeCloseUnsafe(scope3, exit3) ?? void_));
});
var acquireRelease = (acquire, release, options) => contextWith((context3) => uninterruptibleMask((restore) => flatMap2(scope, (scope3) => tap(options?.interruptible ? restore(acquire) : acquire, (a) => scopeAddFinalizerExit(scope3, (exit3) => provideContext(release(a, exit3), context3))))));
var addFinalizer = (finalizer) => flatMap2(scope, (scope3) => contextWith((context3) => scopeAddFinalizerExit(scope3, (exit3) => provideContext(finalizer(exit3), context3))));
var OnExitImpl = /* @__PURE__ */ (function() {
  const Proto3 = /* @__PURE__ */ makePrimitiveProto({
    op: "OnExit",
    [evaluate](fiber3) {
      fiber3._stack.push(this);
      return this.effect;
    },
    [contAll](fiber3) {
      if (fiber3.interruptible && this.interruptible !== true) {
        fiber3._stack.push(setInterruptibleTrue);
        fiber3.interruptible = false;
      }
    },
    [contA](value2, _, exit3) {
      exit3 ??= exitSucceed(value2);
      let eff;
      try {
        eff = this.onExit(exit3);
      } catch (defect) {
        eff = exitDie(defect);
      }
      return eff ? new ContImpl(eff, returnPayload, exit3) : exit3;
    },
    [contE](cause, _, exit3) {
      exit3 ??= exitFailCause(cause);
      let eff;
      try {
        eff = this.onExit(exit3);
      } catch (defect) {
        eff = exitDie(defect);
      }
      return eff ? new ContImpl(combineFinalizerCause(exit3, eff), returnPayload, exit3) : exit3;
    }
  });
  const OnExitImpl2 = function(effect2, onExit3, interruptible3) {
    this.effect = effect2;
    this.onExit = onExit3;
    this.interruptible = interruptible3;
  };
  OnExitImpl2.prototype = Proto3;
  return OnExitImpl2;
})();
var onExitPrimitive = (effect2, onExit3, interruptible3) => new OnExitImpl(effect2, onExit3, interruptible3);
var onExitUnsafe = (fiber3, f) => {
  ;
  fiber3._stack.push(new OnExitImpl(void 0, f, void 0));
};
var onExit = /* @__PURE__ */ dual(2, onExitPrimitive);
var ensuring = /* @__PURE__ */ dual(2, (self, finalizer) => onExit(self, (_) => finalizer));
var onExitIf = /* @__PURE__ */ dual(3, (self, predicate, f) => onExit(self, (exit3) => {
  if (!predicate(exit3)) {
    return void_;
  }
  return f(exit3);
}));
var onExitFilter = /* @__PURE__ */ dual(3, (self, filter4, f) => onExit(self, (exit3) => {
  const b = filter4(exit3);
  return isFailure2(b) ? void_ : f(b.success, exit3);
}));
var onError = /* @__PURE__ */ dual(2, (self, f) => onExitFilter(self, exitFilterCause, f));
var onErrorIf = /* @__PURE__ */ dual(3, (self, predicate, f) => onExitIf(self, (exit3) => {
  if (exit3._tag !== "Failure") {
    return false;
  }
  return predicate(exit3.cause);
}, (exit3) => f(exit3.cause)));
var onErrorFilter = /* @__PURE__ */ dual(3, (self, filter4, f) => onExit(self, (exit3) => {
  if (exit3._tag !== "Failure") {
    return void_;
  }
  const result4 = filter4(exit3.cause);
  return isFailure2(result4) ? void_ : f(result4.success, exit3.cause);
}));
var onInterrupt = /* @__PURE__ */ dual(2, (self, finalizer) => onErrorFilter(causeFilterInterruptors, finalizer)(self));
var acquireUseRelease = (acquire, use, release) => uninterruptibleMask((restore) => flatMap2(acquire, (a) => onExitPrimitive(suspend(() => restore(use(a))), (exit3) => release(a, exit3), true)));
var acquireDisposable = (acquire) => acquireRelease(acquire, (resource) => hasProperty(resource, Symbol.asyncDispose) ? promise(() => resource[Symbol.asyncDispose]()) : sync(() => resource[Symbol.dispose]()));
var cachedInvalidateWithTTL = /* @__PURE__ */ dual(2, (self, ttl) => sync(() => makeCachedUnsafe(self, typeof ttl === "function" ? (exit3) => toMillis(fromInputUnsafe(ttl(exit3))) : constant(toMillis(fromInputUnsafe(ttl))))));
var infiniteTTL = /* @__PURE__ */ constant(Infinity);
var makeCachedUnsafe = (self, ttlMillis) => {
  let expiresAt = 0;
  let exit3;
  let current;
  const join2 = (fiber3, run4) => {
    run4.awaiters++;
    onExitUnsafe(fiber3, () => {
      if (--run4.awaiters > 0 || run4.done) return;
      if (current === run4) current = void 0;
      return fiberInterrupt(run4.fiber);
    });
    return fiberJoin(run4.fiber);
  };
  return [withFiber((fiber3) => {
    if (current !== void 0) {
      return fiber3 === current.fiber ? fiberJoin(current.fiber) : join2(fiber3, current);
    }
    if (exit3 !== void 0 && (expiresAt === Infinity || fiber3.getRef(ClockRef).currentTimeMillisUnsafe() < expiresAt)) {
      return exit3;
    }
    exit3 = void 0;
    const clock = fiber3.getRef(ClockRef);
    const run4 = {
      fiber: new FiberImpl(fiber3.context, true, fiber3),
      awaiters: 0,
      done: false
    };
    current = run4;
    const joined = join2(fiber3, run4);
    run4.fiber.evaluate(onExitPrimitive(self, (exit_) => {
      run4.done = true;
      if (current !== run4) return;
      current = void 0;
      if (exitHasInterrupts(exit_)) return;
      const duration = ttlMillis(exit_);
      expiresAt = duration === Infinity ? Infinity : clock.currentTimeMillisUnsafe() + duration;
      exit3 = exit_;
    }));
    return run4.fiber._exit ?? joined;
  }), sync(() => {
    current = void 0;
    exit3 = void 0;
  })];
};
var cachedWithTTL = /* @__PURE__ */ dual(2, (self, timeToLive) => map2(cachedInvalidateWithTTL(self, timeToLive), (tuple) => tuple[0]));
var cached = (self) => sync(() => makeCachedUnsafe(self, infiniteTTL)[0]);
var interrupt = /* @__PURE__ */ withFiber((fiber3) => failCause(causeInterrupt(fiber3.id)));
var uninterruptible = (self) => withFiber((fiber3) => {
  if (!fiber3.interruptible) return self;
  fiber3.interruptible = false;
  fiber3._stack.push(setInterruptibleTrue);
  return self;
});
var setInterruptible = /* @__PURE__ */ makePrimitive({
  op: "SetInterruptible",
  [contAll](fiber3) {
    fiber3.interruptible = this[args];
    if (fiber3._interruptedCause && fiber3.interruptible) {
      return () => failCause(fiber3._interruptedCause);
    }
  }
});
var setInterruptibleTrue = /* @__PURE__ */ setInterruptible(true);
var setInterruptibleFalse = /* @__PURE__ */ setInterruptible(false);
var setFiberInterruptible = (fiber3) => {
  fiber3.interruptible = true;
  fiber3._stack.push(setInterruptibleFalse);
  if (fiber3._interruptedCause) return failCause(fiber3._interruptedCause);
};
var fiberEnterUninterruptibleUnsafe = (fiber3) => {
  const impl = fiber3;
  if (!impl.interruptible) return;
  impl.interruptible = false;
  impl._stack.push(setInterruptibleTrue);
};
var interruptible = (self) => withFiber((fiber3) => {
  if (fiber3.interruptible) return self;
  return setFiberInterruptible(fiber3) ?? self;
});
var uninterruptibleMask = (f) => withFiber((fiber3) => {
  if (!fiber3.interruptible) return f(identity);
  fiber3.interruptible = false;
  fiber3._stack.push(setInterruptibleTrue);
  return f(interruptible);
});
var interruptibleMask = (f) => withFiber((fiber3) => {
  if (fiber3.interruptible) return f(identity);
  const interrupted = setFiberInterruptible(fiber3);
  const effect2 = f(uninterruptible);
  return interrupted ?? effect2;
});
var abortSignal = /* @__PURE__ */ map2(/* @__PURE__ */ acquireRelease(/* @__PURE__ */ sync(() => new AbortController()), (controller) => sync(() => controller.abort())), (_) => _.signal);
var all2 = (arg, options) => {
  if (isIterable(arg)) {
    return forEach(arg, options?.mode === "result" ? result : identity, options);
  }
  const fields = arg;
  if (options?.discard) {
    const effects = ownEnumerableKeys(fields).map((key) => fields[key]);
    return forEach(effects, options.mode === "result" ? result : identity, options);
  }
  const f = (effect2) => options?.mode === "result" ? result(effect2) : effect2;
  return suspend(() => {
    const keys = ownEnumerableKeys(fields);
    return map2(forEach(keys.map((key) => fields[key]), f, {
      concurrency: options?.concurrency
    }), (values) => {
      const out = {};
      for (let i = 0; i < keys.length; i++) {
        const key = keys[i];
        if (key in out) {
          Object.defineProperty(out, key, {
            value: values[i],
            writable: true,
            enumerable: true,
            configurable: true
          });
        } else {
          out[key] = values[i];
        }
      }
      return out;
    });
  });
};
var partition2 = /* @__PURE__ */ dual((args2) => isIterable(args2[0]) && !isEffect(args2[0]), (elements, f, options) => map2(forEach(elements, (a, i) => result(f(a, i)), options), (results2) => partition(results2, identity)));
var reduce = /* @__PURE__ */ dual(3, (elements, zero2, f) => {
  const arr = fromIterable(elements);
  if (arr.length === 0) return sync(zero2);
  return suspend(() => {
    let index = 0;
    let state = zero2();
    return map2(whileLoop({
      while: () => index < arr.length,
      body: () => f(state, arr[index], index),
      step(next) {
        state = next;
        index++;
      }
    }), () => state);
  });
});
var validate = /* @__PURE__ */ dual((args2) => isIterable(args2[0]) && !isEffect(args2[0]), (elements, f, options) => flatMap2(partition2(elements, f, {
  concurrency: options?.concurrency
}), ([passes, fails]) => {
  if (isArrayNonEmpty2(fails)) {
    return fail3(fails);
  }
  return options?.discard ? void_ : succeed3(passes);
}));
var findFirst = /* @__PURE__ */ dual((args2) => isIterable(args2[0]) && !isEffect(args2[0]), (elements, predicate) => suspend(() => {
  const iterator = elements[Symbol.iterator]();
  const next = iterator.next();
  if (!next.done) {
    return findFirstLoop(iterator, 0, predicate, next.value);
  }
  return succeed3(none2());
}));
var findFirstLoop = (iterator, index, predicate, value2) => flatMap2(predicate(value2, index), (keep) => {
  if (keep) {
    return succeed3(some2(value2));
  }
  const next = iterator.next();
  if (!next.done) {
    return findFirstLoop(iterator, index + 1, predicate, next.value);
  }
  return succeed3(none2());
});
var findFirstFilter = /* @__PURE__ */ dual((args2) => isIterable(args2[0]) && !isEffect(args2[0]), (elements, filter4) => suspend(() => {
  const iterator = elements[Symbol.iterator]();
  const next = iterator.next();
  if (!next.done) {
    return findFirstFilterLoop(iterator, 0, filter4, next.value);
  }
  return succeed3(none2());
}));
var findFirstFilterLoop = (iterator, index, filter4, value2) => flatMap2(filter4(value2, index), (result4) => {
  if (isSuccess2(result4)) {
    return succeed3(some2(result4.success));
  }
  const next = iterator.next();
  if (!next.done) {
    return findFirstFilterLoop(iterator, index + 1, filter4, next.value);
  }
  return succeed3(none2());
});
var whileLoop = /* @__PURE__ */ makePrimitive({
  op: "While",
  [contA](value2, fiber3) {
    this[args].step(value2);
    if (this[args].while()) {
      fiber3._stack.push(this);
      return this[args].body();
    }
    return exitVoid;
  },
  [evaluate](fiber3) {
    if (this[args].while()) {
      fiber3._stack.push(this);
      return this[args].body();
    }
    return exitVoid;
  }
});
var forEach = /* @__PURE__ */ dual((args2) => typeof args2[1] === "function", (iterable, f, options) => suspend(() => {
  const concurrency = resolveConcurrency(options?.concurrency);
  if (concurrency === 1) {
    return forEachSequential(iterable, f, options);
  }
  const items = fromIterable(iterable);
  let length = items.length;
  if (length === 0) {
    return options?.discard ? void_ : succeed3([]);
  }
  const out = options?.discard ? void 0 : new Array(length);
  const eff = forEachConcurrent({
    f,
    out
  }, items, {
    concurrency
  });
  return eff ? as(eff, out) : succeed3(out);
}));
var head = (self) => flatMap2(self, (elements) => {
  const result4 = elements[Symbol.iterator]().next();
  return result4.done ? fail3(new NoSuchElementError()) : succeed3(result4.value);
});
var arrayValues = Array.prototype[Symbol.iterator];
var noArgs = [];
var forEachSequential = (iterable, f, options) => {
  const out = options?.discard ? void 0 : [];
  const iterate = iterable[Symbol.iterator];
  let index = 0;
  let loop;
  if (iterate === arrayValues && Array.isArray(iterable)) {
    const items = iterable;
    let length = Math.trunc(items.length);
    if (!(length > 0)) return out ? succeed3(out) : void_;
    loop = whileLoop({
      while: () => index < length,
      body: () => f(items[index], index++),
      step: (b) => {
        if (out) out.push(b);
        length = Math.trunc(items.length);
      }
    });
  } else {
    const iterator = Reflect.apply(iterate, iterable, noArgs);
    let state = iterator.next();
    loop = whileLoop({
      while: () => !state.done,
      body: () => f(state.value, index++),
      step: (b) => {
        if (out) out.push(b);
        state = iterator.next();
      }
    });
  }
  return out ? as(loop, out) : loop;
};
var resolveConcurrency = (concurrency) => concurrency === "unbounded" ? Number.POSITIVE_INFINITY : Math.max(1, concurrency ?? 1);
var iterateConcurrentImpl = (options) => {
  const onItem = options.onItem;
  const step = options.step;
  return (state, items, opts) => {
    let index = 0;
    const end = opts.end ?? items.length;
    const concurrency = opts.concurrency;
    let done3 = false;
    let parentFiber;
    let fibers;
    let resume;
    let terminal;
    let effect2;
    const failDefect = (error) => {
      const defect = exitDie(error);
      terminal = defect;
      done3 = true;
      return fibers && fibers.size > 0 ? flatMap2(uninterruptible(fiberInterruptAll(Array.from(fibers))), () => terminal ?? defect) : defect;
    };
    const go = () => {
      let paused = false;
      for (; !terminal && index < end; index++) {
        const item = items[index];
        const eff = effect2 ?? onItem(state, item, index);
        if (effectIsExit(eff)) {
          terminal = step(state, item, eff, index);
          if (terminal) break;
        } else if (!parentFiber) {
          fibers = /* @__PURE__ */ new Set();
          return callbackNoSignal((cb) => {
            parentFiber = getCurrentFiber();
            effect2 = eff;
            resume = cb;
            let result4;
            try {
              result4 = go();
            } catch (error) {
              return cb(failDefect(error));
            }
            if (result4) return cb(result4);
            return suspend(() => {
              terminal ??= exitVoid;
              return flatMap2(fibers ? fiberInterruptAll(fibers) : void_, () => terminal?._tag === "Failure" ? terminal : void_);
            });
          }, fibers);
        } else {
          effect2 = void 0;
          const fiber3 = forkUnsafe(parentFiber, eff, true, true, "inherit");
          if (fiber3._exit) {
            terminal = step(state, item, fiber3._exit, index);
            if (terminal) break;
            continue;
          }
          fibers.add(fiber3);
          const currentIndex = index;
          fiber3.addObserver((exit3) => {
            fibers.delete(fiber3);
            try {
              if (terminal) {
                if (exit3._tag === "Failure") {
                  const reasons = exit3.cause.reasons.filter((reason) => reason._tag !== "Interrupt");
                  if (reasons.length > 0) {
                    const cause = causeFromReasons(reasons);
                    terminal = exitFailCause(terminal._tag === "Failure" ? causeElectDefects(causeCombine(terminal.cause, cause)) : cause);
                  }
                }
              } else {
                const result4 = step(state, item, exit3, currentIndex);
                if (result4) {
                  terminal = result4;
                  go();
                }
              }
              if (paused) {
                const eff2 = go();
                if (eff2) resume(eff2);
              } else if (done3 && fibers.size === 0) {
                resume(terminal ?? void_);
              }
            } catch (error) {
              resume(failDefect(error));
            }
          });
          if (fibers.size < concurrency) continue;
          paused = true;
          index++;
          return;
        }
      }
      done3 = true;
      if (terminal) {
        if (fibers && fibers.size > 0) {
          const annotations = fiberStackAnnotations(parentFiber);
          fibers.forEach((f) => f.interruptUnsafe(parentFiber.id, annotations));
          return;
        }
        if (resume || terminal._tag === "Failure") {
          return terminal;
        }
      } else if (resume) {
        if (!fibers) {
          return exitVoid;
        } else if (fibers.size === 0) {
          resume(void_);
        }
      }
    };
    return go();
  };
};
var forEachConcurrent = /* @__PURE__ */ iterateConcurrentImpl({
  onItem(state, item, index) {
    return state.f(item, index);
  },
  step(state, _, exit3, index) {
    if (exit3._tag === "Failure") return exit3;
    else if (state.out) {
      state.out[index] = exit3.value;
    }
  }
});
var filterOrElse = /* @__PURE__ */ dual(3, (self, predicate, orElse2) => flatMap2(self, (a) => predicate(a) ? succeed3(a) : orElse2(a)));
var filterMapOrElse = /* @__PURE__ */ dual(3, (self, filter4, orElse2) => flatMap2(self, (a) => {
  const result4 = filter4(a);
  return isFailure2(result4) ? orElse2(result4.failure) : succeed3(result4.success);
}));
var filterMapOrFail = /* @__PURE__ */ dual((args2) => isEffect(args2[0]), (self, filter4, orFailWith) => filterMapOrElse(self, filter4, orFailWith ? (x) => fail3(orFailWith(x)) : () => fail3(new NoSuchElementError())));
var filter2 = /* @__PURE__ */ dual((args2) => isIterable(args2[0]) && !isEffect(args2[0]), (elements, predicate, options) => map2(forEach(elements, (a, i) => {
  const result4 = predicate(a, i);
  if (typeof result4 === "boolean") {
    return succeed3(result4 ? some2(a) : none2());
  }
  return map2(result4, (keep) => keep ? some2(a) : none2());
}, options), getSomes));
var filterMap = /* @__PURE__ */ dual((args2) => isIterable(args2[0]) && !isEffect(args2[0]), (elements, filter4) => suspend(() => {
  const out = [];
  for (const a of elements) {
    const result4 = filter4(a);
    if (isSuccess2(result4)) {
      out.push(result4.success);
    }
  }
  return succeed3(out);
}));
var filterMapEffect = /* @__PURE__ */ dual((args2) => isIterable(args2[0]) && !isEffect(args2[0]), (elements, filter4, options) => suspend(() => {
  const out = [];
  return as(forEach(elements, (a) => map2(filter4(a), (result4) => {
    if (isSuccess2(result4)) {
      out.push(result4.success);
    }
  }), {
    discard: true,
    concurrency: options?.concurrency
  }), out);
}));
var Do = /* @__PURE__ */ succeed3({});
var bindTo2 = /* @__PURE__ */ bindTo(map2);
var bind2 = /* @__PURE__ */ bind(map2, flatMap2);
var let_2 = /* @__PURE__ */ let_(map2);
var forkChild = /* @__PURE__ */ dual((args2) => isEffect(args2[0]), (self, options) => withFiberSucceed((fiber3) => {
  interruptChildrenPatch();
  return forkUnsafe(fiber3, self, options?.startImmediately, false, options?.uninterruptible ?? false);
}));
var forkUnsafe = (parent, effect2, immediate = false, daemon = false, uninterruptible3 = false) => {
  const parentRuntime = parent;
  const interruptible3 = uninterruptible3 === "inherit" ? parentRuntime.interruptible : !uninterruptible3;
  const child = new FiberImpl(parentRuntime.context, interruptible3, parentRuntime);
  if (!daemon) {
    parentRuntime.children().add(child);
    child._parent = parentRuntime;
  }
  if (immediate) {
    child.evaluate(effect2);
  } else {
    child._asyncContext = captureAsyncContext();
    child.yieldNow(effect2, 0, false, parentRuntime.currentDispatcher);
  }
  return child;
};
var forkDetach = /* @__PURE__ */ dual((args2) => isEffect(args2[0]), (self, options) => withFiberSucceed((fiber3) => forkUnsafe(fiber3, self, options?.startImmediately, true, options?.uninterruptible)));
var awaitAllChildren = (self) => withFiber((fiber3) => {
  const initialChildren = fiber3._children && new Set(fiber3._children);
  const isInterruptible = fiber3.interruptible;
  return onExitPrimitive(self, (_) => {
    let children = fiber3._children;
    if (children === void 0 || children.size === 0) {
      return void_;
    } else if (initialChildren) {
      children = filter(children, (child) => !initialChildren.has(child));
    }
    const awaitChildren = asVoid(fiberAwaitAll(children));
    return isInterruptible ? interruptible(awaitChildren) : awaitChildren;
  });
});
var fiberScopeFinalizer = (fiber3) => () => withFiber((current) => current === fiber3 ? void_ : fiberInterrupt(fiber3));
var forkIn = /* @__PURE__ */ dual((args2) => isEffect(args2[0]), (self, scope3, options) => withFiber((parent) => {
  const fiber3 = scope3.state._tag === "Closed" ? new FiberImpl(parent.context, true, parent) : forkUnsafe(parent, self, options?.startImmediately, true, options?.uninterruptible);
  if (!fiber3._exit) {
    if (scope3.state._tag !== "Closed") {
      scopeAddFinalizerUnsafe(scope3, fiber3, fiberScopeFinalizer(fiber3));
      fiber3.addObserver(() => scopeRemoveFinalizerUnsafe(scope3, fiber3));
    } else {
      fiber3.interruptUnsafe(parent.id, fiberStackAnnotations(parent));
    }
  }
  return succeed3(fiber3);
}));
var forkScoped = /* @__PURE__ */ dual((args2) => isEffect(args2[0]), (self, options) => flatMap2(scope, (scope3) => forkIn(self, scope3, options)));
var runFiber = (context3, effect2, options) => {
  const fiber3 = new FiberImpl(context3, options?.uninterruptible !== true);
  fiber3.evaluate(effect2);
  if (!fiber3._exit) {
    const signal = options?.signal;
    if (signal) {
      if (signal.aborted) {
        fiber3.interruptUnsafe();
      } else {
        const abort = () => fiber3.interruptUnsafe();
        signal.addEventListener("abort", abort, {
          once: true
        });
        fiber3.addObserver(() => signal.removeEventListener("abort", abort));
      }
    }
    options?.onFiberStart?.(fiber3);
  }
  return fiber3;
};
var runForkWith = (context3) => (effect2, options) => runFiber(options?.scheduler ? addUnsafe(context3, SchedulerKey, options.scheduler) : context3, effect2, options);
var runFork = (effect2, options) => runFiber(options?.scheduler ? makeUnsafe(/* @__PURE__ */ new Map([[SchedulerKey, options.scheduler]])) : empty(), effect2, options);
var runCallbackWith = (context3) => {
  const runFork3 = runForkWith(context3);
  return (effect2, options) => {
    const fiber3 = runFork3(effect2, options);
    if (options?.onExit) {
      fiber3.addObserver(options.onExit);
    }
    return (interruptor) => {
      return fiber3.interruptUnsafe(interruptor);
    };
  };
};
var runCallback = /* @__PURE__ */ runCallbackWith(/* @__PURE__ */ empty());
var runPromiseExitWith = (context3) => {
  const runFork3 = runForkWith(context3);
  return (effect2, options) => {
    const fiber3 = runFork3(effect2, options);
    return new Promise((resolve2) => {
      fiber3.addObserver((exit3) => resolve2(exit3));
    });
  };
};
var runPromiseExit = /* @__PURE__ */ runPromiseExitWith(/* @__PURE__ */ empty());
var runPromiseWith = (context3) => {
  const runPromiseExit3 = runPromiseExitWith(context3);
  return (effect2, options) => runPromiseExit3(effect2, options).then((exit3) => {
    if (exit3._tag === "Failure") {
      throw causeSquash(exit3.cause);
    }
    return exit3.value;
  });
};
var runPromise = /* @__PURE__ */ runPromiseWith(/* @__PURE__ */ empty());
var runSyncExitWith = (context3) => {
  const runFork3 = runForkWith(context3);
  return (effect2) => {
    if (effectIsExit(effect2)) return effect2;
    const scheduler = new MixedScheduler("sync");
    const fiber3 = runFork3(effect2, {
      scheduler
    });
    fiber3._dispatcher?.flush();
    return fiber3._exit ?? exitDie(new AsyncFiberError(fiber3));
  };
};
var runSyncExit = /* @__PURE__ */ runSyncExitWith(/* @__PURE__ */ empty());
var runSyncWith = (context3) => {
  const runSyncExit3 = runSyncExitWith(context3);
  return (effect2) => {
    const exit3 = runSyncExit3(effect2);
    if (exit3._tag === "Failure") throw causeSquash(exit3.cause);
    return exit3.value;
  };
};
var runSync = /* @__PURE__ */ runSyncWith(/* @__PURE__ */ empty());
var succeedTrue = /* @__PURE__ */ succeed3(true);
var succeedFalse = /* @__PURE__ */ succeed3(false);
var LatchTypeId = "~effect/Latch";
var Latch = class {
  [LatchTypeId] = LatchTypeId;
  waiters = [];
  scheduled = void 0;
  _isOpen;
  constructor(isOpen) {
    this._isOpen = isOpen;
  }
  scheduleUnsafe(fiber3) {
    if (this.waiters.length === 0) {
      return succeedTrue;
    }
    if (this.scheduled === void 0) {
      this.scheduled = this.waiters;
      fiber3.currentDispatcher.scheduleTask(this.flushScheduled, 0);
    } else {
      for (let i = 0; i < this.waiters.length; i++) {
        this.scheduled.push(this.waiters[i]);
      }
    }
    this.waiters = [];
    return succeedTrue;
  }
  flushScheduled = () => {
    if (this.scheduled === void 0) return;
    const waiters = this.scheduled;
    this.scheduled = void 0;
    for (let i = 0; i < waiters.length; i++) {
      waiters[i](exitVoid);
    }
  };
  flushWaiters() {
    const waiters = this.waiters;
    this.waiters = [];
    this.flushScheduled();
    for (let i = 0; i < waiters.length; i++) {
      waiters[i](exitVoid);
    }
  }
  open = /* @__PURE__ */ withFiber((fiber3) => {
    if (this._isOpen) return succeedFalse;
    this._isOpen = true;
    return this.scheduleUnsafe(fiber3);
  });
  release = /* @__PURE__ */ withFiber((fiber3) => this._isOpen ? succeedFalse : this.scheduleUnsafe(fiber3));
  openUnsafe() {
    if (this._isOpen) return false;
    this._isOpen = true;
    this.flushWaiters();
    return true;
  }
  await = /* @__PURE__ */ callbackNoSignal((resume) => {
    if (this._isOpen) {
      return resume(void_);
    }
    this.waiters.push(resume);
    return sync(() => {
      let index = this.waiters.indexOf(resume);
      if (index !== -1) {
        this.waiters.splice(index, 1);
      } else if (this.scheduled !== void 0) {
        index = this.scheduled.indexOf(resume);
        if (index !== -1) {
          this.scheduled.splice(index, 1);
        }
      }
    });
  }, this);
  closeUnsafe() {
    if (!this._isOpen) return false;
    this._isOpen = false;
    return true;
  }
  close = /* @__PURE__ */ sync(() => this.closeUnsafe());
  whenOpen = (self) => flatMap2(this.await, () => self);
  isOpen() {
    return this._isOpen;
  }
};
var tracer = /* @__PURE__ */ withFiber((fiber3) => succeed3(fiber3.getRef(Tracer)));
var withTracer = /* @__PURE__ */ dual(2, (effect2, tracer3) => provideService(effect2, Tracer, tracer3));
var withTracerEnabled = /* @__PURE__ */ provideService(TracerEnabled);
var withTracerTiming = /* @__PURE__ */ provideService(TracerTimingEnabled);
var bigint02 = /* @__PURE__ */ BigInt(0);
var NoopSpanProto = {
  _tag: "Span",
  spanId: "noop",
  traceId: "noop",
  sampled: false,
  status: {
    _tag: "Ended",
    startTime: bigint02,
    endTime: bigint02,
    exit: exitVoid
  },
  attributes: /* @__PURE__ */ new Map(),
  links: [],
  kind: "internal",
  attribute() {
  },
  event() {
  },
  end() {
  },
  addLinks() {
  }
};
var noopSpan = (options) => Object.assign(Object.create(NoopSpanProto), options);
var filterDisablePropagation = (span2) => {
  if (!span2) return none2();
  return get(span2.annotations, DisablePropagation) ? span2._tag === "Span" ? filterDisablePropagation(getOrUndefined(span2.parent)) : none2() : some2(span2);
};
var makeSpanUnsafe = (fiber3, name, options) => {
  const disablePropagation = !fiber3.cache.tracerEnabled || options?.annotations && get(options.annotations, DisablePropagation);
  const parent = options?.parent !== void 0 ? some2(options.parent) : options?.root ? none2() : filterDisablePropagation(fiber3.cache.span);
  let span2;
  if (disablePropagation) {
    span2 = noopSpan({
      name,
      parent,
      annotations: add(options?.annotations ?? empty(), DisablePropagation, true)
    });
  } else {
    const tracer3 = fiber3.cache.tracer ?? nativeTracer;
    const clock = fiber3.getRef(ClockRef);
    const timingEnabled = fiber3.getRef(TracerTimingEnabled);
    const annotationsFromEnv = fiber3.getRef(TracerSpanAnnotations);
    const linksFromEnv = fiber3.getRef(TracerSpanLinks);
    const level = options?.level ?? fiber3.getRef(CurrentTraceLevel);
    const links = options?.links !== void 0 ? [...linksFromEnv, ...options.links] : linksFromEnv.length === 0 ? [] : linksFromEnv.slice();
    span2 = tracer3.span({
      name,
      parent,
      annotations: options?.annotations ?? empty(),
      links,
      startTime: timingEnabled ? clock.currentTimeNanosUnsafe() : bigint02,
      kind: options?.kind ?? "internal",
      root: options?.root ?? false,
      sampled: options?.sampled ?? (isSome2(parent) && parent.value.sampled === false ? false : !isLogLevelGreaterThan(fiber3.getRef(MinimumTraceLevel), level))
    });
    for (const key in annotationsFromEnv) {
      span2.attribute(key, annotationsFromEnv[key]);
    }
    if (options?.attributes !== void 0) {
      for (const key in options.attributes) {
        span2.attribute(key, options.attributes[key]);
      }
    }
  }
  return span2;
};
var makeSpan = (name, options) => withFiber((fiber3) => succeed3(makeSpanUnsafe(fiber3, name, options)));
var makeSpanScoped = (name, options) => uninterruptible(withFiber((fiber3) => {
  const scope3 = getUnsafe(fiber3.context, scopeTag);
  const span2 = makeSpanUnsafe(fiber3, name, options ?? {});
  const clock = fiber3.getRef(ClockRef);
  const timingEnabled = fiber3.getRef(TracerTimingEnabled);
  return as(scopeAddFinalizerExit(scope3, (exit3) => endSpan(span2, exit3, clock, timingEnabled)), span2);
}));
var withSpanScoped = function() {
  const dataFirst = typeof arguments[0] !== "string";
  const name = dataFirst ? arguments[1] : arguments[0];
  const options = addSpanStackTrace(dataFirst ? arguments[2] : arguments[1]);
  if (dataFirst) {
    const self = arguments[0];
    return flatMap2(makeSpanScoped(name, options), (span2) => withParentSpan(self, span2, options));
  }
  return (self) => flatMap2(makeSpanScoped(name, options), (span2) => withParentSpan(self, span2, options));
};
var provideSpanStackFrame = (name, stack) => {
  stack = typeof stack === "function" ? stack : constUndefined;
  return updateService(CurrentStackFrame, (parent) => ({
    name,
    stack,
    parent
  }));
};
var spanAnnotations = TracerSpanAnnotations;
var spanLinks = TracerSpanLinks;
var linkSpans = /* @__PURE__ */ dual((args2) => isEffect(args2[0]), (self, span2, attributes = {}) => {
  const spans = Array.isArray(span2) ? span2 : [span2];
  const links = spans.map((span3) => ({
    span: span3,
    attributes
  }));
  return updateService(self, TracerSpanLinks, (current) => [...current, ...links]);
});
var endSpanUnsafe = (span2, exit3, clock, timingEnabled) => {
  if (span2.status._tag === "Ended") return;
  span2.end(timingEnabled ? clock.currentTimeNanosUnsafe() : bigint02, exit3);
};
var endSpan = (span2, exit3, clock, timingEnabled) => sync(() => endSpanUnsafe(span2, exit3, clock, timingEnabled));
var useSpan = (name, ...args2) => {
  const options = args2.length === 1 ? void 0 : args2[0];
  const evaluate2 = args2[args2.length - 1];
  return withFiber((fiber3) => {
    const span2 = makeSpanUnsafe(fiber3, name, options);
    const clock = fiber3.getRef(ClockRef);
    const timingEnabled = fiber3.getRef(TracerTimingEnabled);
    onExitUnsafe(fiber3, (exit3) => endSpan(span2, exit3, clock, timingEnabled));
    return evaluate2(span2);
  });
};
var provideParentSpan = /* @__PURE__ */ provideService(ParentSpan);
var withParentSpan = function() {
  const dataFirst = isEffect(arguments[0]);
  const span2 = dataFirst ? arguments[1] : arguments[0];
  let options = dataFirst ? arguments[2] : arguments[1];
  let provideStackFrame = identity;
  if (span2._tag === "Span") {
    options = addSpanStackTrace(options);
    provideStackFrame = provideSpanStackFrame(span2.name, options?.captureStackTrace);
  }
  if (dataFirst) {
    return provideParentSpan(provideStackFrame(arguments[0]), span2);
  }
  return (self) => provideParentSpan(provideStackFrame(self), span2);
};
var withSpan = function() {
  const dataFirst = typeof arguments[0] !== "string";
  const name = dataFirst ? arguments[1] : arguments[0];
  const captured2 = addSpanStackTrace(arguments[2]).captureStackTrace;
  const stack = typeof captured2 === "function" ? captured2 : constUndefined;
  const frame = (parent, span2) => ({
    name: span2.name,
    stack,
    parent
  });
  if (dataFirst) {
    return withSpanAndFrame(arguments[0], name, arguments[2], frame);
  }
  const fnArg = typeof arguments[1] === "function" ? arguments[1] : void 0;
  const options = fnArg ? void 0 : arguments[1];
  return (self, ...args2) => withSpanAndFrame(self, name, fnArg ? fnArg(...args2) : options, frame);
};
var withSpanAndFrame = (self, name, options, frame) => withFiber((fiber3) => {
  const span2 = makeSpanUnsafe(fiber3, name, options);
  const clock = fiber3.getRef(ClockRef);
  const timingEnabled = fiber3.getRef(TracerTimingEnabled);
  const context3 = fiber3.context;
  onExitUnsafe(fiber3, (exit3) => {
    fiber3.setContext(context3);
    if (fiber3.cache.tracerContext) return endSpan(span2, exit3, clock, timingEnabled);
    endSpanUnsafe(span2, exit3, clock, timingEnabled);
  });
  fiber3.setContext(add(add(context3, ParentSpan, span2), CurrentStackFrame, frame(fiber3.cache.stackFrame, span2)));
  return self;
});
var annotateSpans = /* @__PURE__ */ dual((args2) => isEffect(args2[0]), (effect2, ...args2) => updateService(effect2, TracerSpanAnnotations, (annotations) => {
  const newAnnotations = args2.length === 1 ? {
    ...annotations,
    ...args2[0]
  } : {
    ...annotations
  };
  if (args2.length === 1) {
    return newAnnotations;
  } else {
    assignProperty(newAnnotations, args2[0], args2[1]);
  }
  return newAnnotations;
}));
var annotateCurrentSpan = (...args2) => withFiber((fiber3) => {
  const span2 = fiber3.currentSpanLocal;
  if (span2 && span2.status._tag !== "Ended") {
    if (args2.length === 1) {
      for (const [key, value2] of Object.entries(args2[0])) {
        span2.attribute(key, value2);
      }
    } else {
      span2.attribute(args2[0], args2[1]);
    }
  }
  return void_;
});
var currentSpan = /* @__PURE__ */ withFiber((fiber3) => {
  const span2 = fiber3.currentSpanLocal;
  return span2 ? succeed3(span2) : fail3(new NoSuchElementError());
});
var currentParentSpan = /* @__PURE__ */ serviceOptional(ParentSpan);
var ClockRef = /* @__PURE__ */ Reference("effect/Clock", {
  defaultValue: () => new ClockImpl()
});
var MAX_TIMER_MILLIS = 2 ** 31 - 1;
var ClockImpl = class {
  currentTimeMillisUnsafe() {
    return Date.now();
  }
  currentTimeMillis = /* @__PURE__ */ sync(() => this.currentTimeMillisUnsafe());
  currentTimeNanosUnsafe() {
    return wallTimeNanos();
  }
  currentTimeNanos = /* @__PURE__ */ sync(() => this.currentTimeNanosUnsafe());
  monotonicTimeNanosUnsafe() {
    return monotonicNowNanos();
  }
  monotonicTimeNanos = /* @__PURE__ */ sync(() => this.monotonicTimeNanosUnsafe());
  sleep(duration) {
    return this.sleepMillis(toMillis(duration));
  }
  sleepMillis(millis2) {
    if (millis2 <= 0) return yieldNow;
    else if (!Number.isFinite(millis2)) return never;
    return callbackNoSignal((resume) => {
      const continuation = millis2 > MAX_TIMER_MILLIS ? this.sleepMillis(millis2 - MAX_TIMER_MILLIS) : void_;
      const handle = setTimeout(() => resume(continuation), Math.min(millis2, MAX_TIMER_MILLIS));
      return sync(() => clearTimeout(handle));
    });
  }
};
var nanosPerMilli = /* @__PURE__ */ BigInt(1e6);
var monotonicNowNanos = /* @__PURE__ */ (function() {
  const processHrtime = globalThis.process?.hrtime;
  if (typeof processHrtime?.bigint === "function") {
    return () => processHrtime.bigint();
  }
  if (typeof performance !== "undefined" && typeof performance.now === "function") {
    return () => BigInt(Math.round(performance.now() * 1e6));
  }
  let previous = /* @__PURE__ */ BigInt(0);
  return () => {
    const current = BigInt(Date.now()) * nanosPerMilli;
    if (current > previous) {
      previous = current;
    }
    return previous;
  };
})();
var wallTimeNanos = /* @__PURE__ */ (function() {
  const reanchorThresholdNanos = /* @__PURE__ */ BigInt(1e9);
  let origin;
  return () => {
    const monotonic = monotonicNowNanos();
    const wall = BigInt(Date.now()) * nanosPerMilli;
    if (origin === void 0) {
      origin = wall - monotonic;
    } else {
      const projected = origin + monotonic;
      const skew = wall > projected ? wall - projected : projected - wall;
      if (skew > reanchorThresholdNanos) {
        origin = wall - monotonic;
      }
    }
    return origin + monotonic;
  };
})();
var clockWith = (f) => withFiber((fiber3) => f(fiber3.getRef(ClockRef)));
var sleep = (duration) => clockWith((clock) => clock.sleep(fromInputUnsafe(duration)));
var currentTimeMillis = /* @__PURE__ */ clockWith((clock) => clock.currentTimeMillis);
var TimeoutErrorTypeId = "~effect/Cause/TimeoutError";
var TimeoutError = class extends (/* @__PURE__ */ TaggedError("TimeoutError")) {
  [TimeoutErrorTypeId] = TimeoutErrorTypeId;
  constructor(message) {
    super({
      message
    });
  }
};
var IllegalArgumentErrorTypeId = "~effect/Cause/IllegalArgumentError";
var IllegalArgumentError = class extends (/* @__PURE__ */ TaggedError("IllegalArgumentError")) {
  [IllegalArgumentErrorTypeId] = IllegalArgumentErrorTypeId;
  constructor(message) {
    super({
      message
    });
  }
};
var ExceededCapacityErrorTypeId = "~effect/Cause/ExceededCapacityError";
var ExceededCapacityError = class extends (/* @__PURE__ */ TaggedError("ExceededCapacityError")) {
  [ExceededCapacityErrorTypeId] = ExceededCapacityErrorTypeId;
  constructor(message) {
    super({
      message
    });
  }
};
var AsyncFiberErrorTypeId = "~effect/Cause/AsyncFiberError";
var AsyncFiberError = class extends (/* @__PURE__ */ TaggedError("AsyncFiberError")) {
  [AsyncFiberErrorTypeId] = AsyncFiberErrorTypeId;
  constructor(fiber3) {
    super({
      message: "An asynchronous Effect was executed with Effect.runSync",
      fiber: fiber3
    });
  }
};
var UnknownErrorTypeId = "~effect/Cause/UnknownError";
var UnknownError = class extends (/* @__PURE__ */ TaggedError("UnknownError")) {
  [UnknownErrorTypeId] = UnknownErrorTypeId;
  constructor(cause, message) {
    super({
      message,
      cause
    });
  }
};
var ConsoleRef = /* @__PURE__ */ Reference("effect/Console", {
  defaultValue: () => globalThis.console
});
var logLevelToOrder = (level) => {
  switch (level) {
    case "All":
      return Number.MIN_SAFE_INTEGER;
    case "Fatal":
      return 5e4;
    case "Error":
      return 4e4;
    case "Warn":
      return 3e4;
    case "Info":
      return 2e4;
    case "Debug":
      return 1e4;
    case "Trace":
      return 0;
    case "None":
      return Number.MAX_SAFE_INTEGER;
  }
};
var LogLevelOrder = /* @__PURE__ */ mapInput(Number2, logLevelToOrder);
var isLogLevelGreaterThan = /* @__PURE__ */ isGreaterThan(LogLevelOrder);
var CurrentLoggers = /* @__PURE__ */ Reference("effect/Logger/CurrentLoggers", {
  defaultValue: () => /* @__PURE__ */ new Set([defaultLogger, tracerLogger])
});
var LogToStderr = /* @__PURE__ */ Reference("effect/Logger/LogToStderr", {
  defaultValue: constFalse
});
var annotateLogsScoped = function() {
  const entries = typeof arguments[0] === "string" ? [[arguments[0], arguments[1]]] : Object.entries(arguments[0]);
  return uninterruptible(withFiber((fiber3) => {
    const prev = fiber3.getRef(CurrentLogAnnotations);
    const next = {
      ...prev
    };
    for (let i = 0; i < entries.length; i++) {
      const [key, value2] = entries[i];
      assignProperty(next, key, value2);
    }
    fiber3.setContext(add(fiber3.context, CurrentLogAnnotations, next));
    return scopeAddFinalizerExit(getUnsafe(fiber3.context, scopeTag), (_) => {
      const current = fiber3.getRef(CurrentLogAnnotations);
      const next2 = {
        ...current
      };
      for (let i = 0; i < entries.length; i++) {
        const [key, value2] = entries[i];
        if (current[key] !== value2 && !Object.is(current[key], value2)) continue;
        if (Object.hasOwn(prev, key)) {
          assignProperty(next2, key, prev[key]);
        } else {
          delete next2[key];
        }
      }
      fiber3.setContext(add(fiber3.context, CurrentLogAnnotations, next2));
      return void_;
    });
  }));
};
var LoggerTypeId = "~effect/Logger";
var LoggerProto = {
  [LoggerTypeId]: {
    _Message: identity,
    _Output: identity
  },
  pipe() {
    return pipeArguments(this, arguments);
  }
};
var loggerMake = (log2) => {
  const self = Object.create(LoggerProto);
  self.log = log2;
  return self;
};
var formatLabel = (key) => key.replace(/[\s="]/g, "_");
var formatLogSpan = (self, now) => {
  const label = formatLabel(self[0]);
  return `${label}=${now - self[1]}ms`;
};
var logWithLevel = (level) => (...message) => {
  let cause = void 0;
  for (let i = 0, len = message.length; i < len; i++) {
    const msg = message[i];
    if (isCause(msg)) {
      if (cause) {
        ;
        message.splice(i, 1);
      } else {
        message = message.slice(0, i).concat(message.slice(i + 1));
      }
      cause = cause ? causeFromReasons(cause.reasons.concat(msg.reasons)) : msg;
      i--;
    }
  }
  if (cause === void 0) {
    cause = causeEmpty;
  }
  return withFiber((fiber3) => {
    const logLevel = level ?? fiber3.cache.logLevel;
    if (isLogLevelGreaterThan(fiber3.cache.minimumLogLevel, logLevel)) {
      return void_;
    }
    const clock = fiber3.getRef(ClockRef);
    const loggers = fiber3.getRef(CurrentLoggers);
    if (loggers.size > 0) {
      const date = new Date(clock.currentTimeMillisUnsafe());
      for (const logger of loggers) {
        logger.log({
          cause,
          fiber: fiber3,
          date,
          logLevel,
          message
        });
      }
    }
    return void_;
  });
};
var colors = {
  bold: "1",
  red: "31",
  green: "32",
  yellow: "33",
  blue: "34",
  cyan: "36",
  white: "37",
  gray: "90",
  black: "30",
  bgBrightRed: "101"
};
var logLevelColors = {
  None: [],
  All: [],
  Trace: [colors.gray],
  Debug: [colors.blue],
  Info: [colors.green],
  Warn: [colors.yellow],
  Error: [colors.red],
  Fatal: [colors.bgBrightRed, colors.black]
};
var defaultDateFormat = (date) => `${date.getHours().toString().padStart(2, "0")}:${date.getMinutes().toString().padStart(2, "0")}:${date.getSeconds().toString().padStart(2, "0")}.${date.getMilliseconds().toString().padStart(3, "0")}`;
var defaultLogger = /* @__PURE__ */ loggerMake(({
  cause,
  date,
  fiber: fiber3,
  logLevel,
  message
}) => {
  const message_ = Array.isArray(message) ? message.slice() : [message];
  if (cause.reasons.length > 0) {
    message_.push(causePretty(cause));
  }
  const now = date.getTime();
  const spans = fiber3.getRef(CurrentLogSpans);
  let spanString = "";
  for (const span2 of spans) {
    spanString += ` ${formatLogSpan(span2, now)}`;
  }
  const annotations = fiber3.getRef(CurrentLogAnnotations);
  if (Object.keys(annotations).length > 0) {
    message_.push(annotations);
  }
  const console = fiber3.getRef(ConsoleRef);
  const log2 = fiber3.getRef(LogToStderr) ? console.error : console.log;
  log2(`[${defaultDateFormat(date)}] ${logLevel.toUpperCase()} (#${fiber3.id})${spanString}:`, ...message_);
});
var tracerLogger = /* @__PURE__ */ loggerMake(({
  cause,
  fiber: fiber3,
  logLevel,
  message
}) => {
  const clock = fiber3.getRef(ClockRef);
  const annotations = fiber3.getRef(CurrentLogAnnotations);
  const span2 = fiber3.cache.span;
  if (span2 === void 0 || span2._tag === "ExternalSpan" || span2.status._tag === "Ended") return;
  const attributes = {};
  for (const [key, value2] of Object.entries(annotations)) {
    assignProperty(attributes, key, value2);
  }
  attributes["effect.fiberId"] = fiber3.id;
  attributes["effect.logLevel"] = logLevel.toUpperCase();
  if (cause.reasons.length > 0) {
    attributes["effect.cause"] = causePretty(cause);
  }
  span2.event(toStringUnknown(Array.isArray(message) && message.length === 1 ? message[0] : message), clock.currentTimeNanosUnsafe(), attributes);
});
function interruptChildrenPatch() {
  fiberMiddleware.interruptChildren ??= fiberInterruptChildren;
}
var undefined_ = /* @__PURE__ */ succeed3(void 0);
var withErrorReporting = /* @__PURE__ */ dual((args2) => isEffect(args2[0]), (self, options) => onError(self, (cause) => withFiber((fiber3) => {
  reportCauseUnsafe(fiber3, cause, options?.defectsOnly);
  return void_;
})));
var reportCauseUnsafe = (fiber3, cause, defectsOnly) => {
  const reporters = fiber3.getRef(CurrentErrorReporters);
  if (reporters.size === 0) return;
  if (defectsOnly && !hasDies(cause)) return;
  const opts = {
    cause,
    fiber: fiber3,
    timestamp: fiber3.getRef(ClockRef).currentTimeNanosUnsafe()
  };
  reporters.forEach((reporter) => reporter.report(opts));
};

// node_modules/effect/dist/Cause.js
var fromReasons = causeFromReasons;
var isDone2 = isDone;
var done2 = done;

// node_modules/effect/dist/Effect.js
var Effect_exports = {};
__export(Effect_exports, {
  Do: () => Do2,
  Transaction: () => Transaction,
  TypeId: () => TypeId12,
  abortSignal: () => abortSignal2,
  acquireDisposable: () => acquireDisposable2,
  acquireRelease: () => acquireRelease2,
  acquireUseRelease: () => acquireUseRelease2,
  addFinalizer: () => addFinalizer2,
  all: () => all3,
  andThen: () => andThen2,
  annotateCurrentSpan: () => annotateCurrentSpan2,
  annotateLogs: () => annotateLogs,
  annotateLogsScoped: () => annotateLogsScoped2,
  annotateSpans: () => annotateSpans2,
  as: () => as2,
  asSome: () => asSome2,
  asVoid: () => asVoid2,
  awaitAllChildren: () => awaitAllChildren2,
  bind: () => bind3,
  bindTo: () => bindTo3,
  cached: () => cached2,
  cachedInvalidateWithTTL: () => cachedInvalidateWithTTL2,
  cachedWithTTL: () => cachedWithTTL2,
  callback: () => callback2,
  catch: () => catch_3,
  catchCause: () => catchCause3,
  catchCauseFilter: () => catchCauseFilter2,
  catchCauseIf: () => catchCauseIf2,
  catchDefect: () => catchDefect2,
  catchEager: () => catchEager2,
  catchFilter: () => catchFilter2,
  catchIf: () => catchIf2,
  catchNoSuchElement: () => catchNoSuchElement2,
  catchReason: () => catchReason2,
  catchReasons: () => catchReasons2,
  catchTag: () => catchTag3,
  catchTags: () => catchTags2,
  clockWith: () => clockWith2,
  context: () => context2,
  contextWith: () => contextWith2,
  currentParentSpan: () => currentParentSpan2,
  currentSpan: () => currentSpan2,
  delay: () => delay2,
  die: () => die2,
  effectify: () => effectify,
  ensuring: () => ensuring2,
  eventually: () => eventually2,
  exit: () => exit2,
  fail: () => fail4,
  failCause: () => failCause2,
  failCauseSync: () => failCauseSync2,
  failSync: () => failSync2,
  fiber: () => fiber2,
  fiberId: () => fiberId2,
  filter: () => filter3,
  filterMap: () => filterMap2,
  filterMapEffect: () => filterMapEffect2,
  filterMapOrElse: () => filterMapOrElse2,
  filterMapOrFail: () => filterMapOrFail2,
  filterOrElse: () => filterOrElse2,
  filterOrFail: () => filterOrFail2,
  findFirst: () => findFirst2,
  findFirstFilter: () => findFirstFilter2,
  firstSuccessOf: () => firstSuccessOf2,
  flatMap: () => flatMap4,
  flatMapEager: () => flatMapEager2,
  flatten: () => flatten3,
  flip: () => flip2,
  fn: () => fn2,
  fnUntraced: () => fnUntraced2,
  fnUntracedEager: () => fnUntracedEager2,
  forEach: () => forEach2,
  forever: () => forever3,
  forkChild: () => forkChild2,
  forkDetach: () => forkDetach2,
  forkIn: () => forkIn2,
  forkScoped: () => forkScoped2,
  fromNullishOr: () => fromNullishOr3,
  fromOption: () => fromOption3,
  fromResult: () => fromResult2,
  gen: () => gen3,
  head: () => head2,
  ignore: () => ignore2,
  ignoreCause: () => ignoreCause2,
  interrupt: () => interrupt2,
  interruptible: () => interruptible2,
  interruptibleMask: () => interruptibleMask2,
  isEffect: () => isEffect2,
  isFailure: () => isFailure4,
  isSuccess: () => isSuccess5,
  let: () => let_3,
  linkSpans: () => linkSpans2,
  log: () => log,
  logDebug: () => logDebug,
  logError: () => logError,
  logFatal: () => logFatal,
  logInfo: () => logInfo,
  logTrace: () => logTrace,
  logWarning: () => logWarning,
  logWithLevel: () => logWithLevel2,
  makeSpan: () => makeSpan2,
  makeSpanScoped: () => makeSpanScoped2,
  map: () => map3,
  mapBoth: () => mapBoth2,
  mapBothEager: () => mapBothEager2,
  mapEager: () => mapEager2,
  mapError: () => mapError3,
  mapErrorEager: () => mapErrorEager2,
  match: () => match5,
  matchCause: () => matchCause2,
  matchCauseEager: () => matchCauseEager2,
  matchCauseEffect: () => matchCauseEffect2,
  matchCauseEffectEager: () => matchCauseEffectEager2,
  matchEager: () => matchEager2,
  matchEffect: () => matchEffect3,
  never: () => never2,
  onError: () => onError2,
  onErrorFilter: () => onErrorFilter2,
  onErrorIf: () => onErrorIf2,
  onExit: () => onExit2,
  onExitFilter: () => onExitFilter2,
  onExitIf: () => onExitIf2,
  onExitPrimitive: () => onExitPrimitive2,
  onInterrupt: () => onInterrupt2,
  option: () => option2,
  orDie: () => orDie3,
  orElseSucceed: () => orElseSucceed2,
  partition: () => partition3,
  promise: () => promise2,
  provide: () => provide4,
  provideContext: () => provideContext2,
  provideService: () => provideService2,
  provideServiceEffect: () => provideServiceEffect2,
  race: () => race2,
  raceAll: () => raceAll2,
  raceAllFirst: () => raceAllFirst2,
  raceFirst: () => raceFirst2,
  reduce: () => reduce2,
  repeat: () => repeat2,
  repeatOrElse: () => repeatOrElse2,
  replicate: () => replicate2,
  replicateEffect: () => replicateEffect2,
  request: () => request2,
  requestUnsafe: () => requestUnsafe2,
  result: () => result2,
  retry: () => retry2,
  retryOrElse: () => retryOrElse2,
  runCallback: () => runCallback2,
  runCallbackWith: () => runCallbackWith2,
  runFork: () => runFork2,
  runForkWith: () => runForkWith2,
  runPromise: () => runPromise2,
  runPromiseExit: () => runPromiseExit2,
  runPromiseExitWith: () => runPromiseExitWith2,
  runPromiseWith: () => runPromiseWith2,
  runSync: () => runSync2,
  runSyncExit: () => runSyncExit2,
  runSyncExitWith: () => runSyncExitWith2,
  runSyncWith: () => runSyncWith2,
  sandbox: () => sandbox2,
  satisfiesErrorType: () => satisfiesErrorType2,
  satisfiesServicesType: () => satisfiesServicesType2,
  satisfiesSuccessType: () => satisfiesSuccessType2,
  schedule: () => schedule,
  scheduleFrom: () => scheduleFrom2,
  scope: () => scope2,
  scoped: () => scoped2,
  scopedWith: () => scopedWith2,
  service: () => service2,
  serviceOption: () => serviceOption2,
  setContext: () => setContext2,
  sleep: () => sleep2,
  spanAnnotations: () => spanAnnotations2,
  spanLinks: () => spanLinks2,
  succeed: () => succeed5,
  succeedNone: () => succeedNone2,
  succeedSome: () => succeedSome2,
  suspend: () => suspend3,
  sync: () => sync3,
  tap: () => tap3,
  tapCause: () => tapCause3,
  tapCauseFilter: () => tapCauseFilter2,
  tapCauseIf: () => tapCauseIf2,
  tapDefect: () => tapDefect2,
  tapError: () => tapError3,
  tapErrorTag: () => tapErrorTag2,
  timed: () => timed2,
  timeout: () => timeout2,
  timeoutOption: () => timeoutOption2,
  timeoutOrElse: () => timeoutOrElse2,
  tracer: () => tracer2,
  track: () => track,
  trackDefects: () => trackDefects,
  trackDuration: () => trackDuration,
  trackErrors: () => trackErrors,
  trackSuccesses: () => trackSuccesses,
  transposeOption: () => transposeOption2,
  try: () => try_2,
  tryPromise: () => tryPromise2,
  tx: () => tx,
  txRetry: () => txRetry,
  undefined: () => undefined_2,
  uninterruptible: () => uninterruptible2,
  uninterruptibleMask: () => uninterruptibleMask2,
  unwrapReason: () => unwrapReason2,
  updateContext: () => updateContext2,
  updateService: () => updateService3,
  updateServiceScoped: () => updateServiceScoped2,
  useSpan: () => useSpan2,
  validate: () => validate2,
  void: () => void_2,
  when: () => when2,
  whileLoop: () => whileLoop2,
  withErrorReporting: () => withErrorReporting2,
  withExecutionPlan: () => withExecutionPlan2,
  withFiber: () => withFiber2,
  withFiberSucceed: () => withFiberSucceed2,
  withLogSpan: () => withLogSpan,
  withLogger: () => withLogger,
  withParentSpan: () => withParentSpan3,
  withSpan: () => withSpan3,
  withSpanScoped: () => withSpanScoped2,
  withSupervisor: () => withSupervisor,
  withTracer: () => withTracer2,
  withTracerEnabled: () => withTracerEnabled2,
  withTracerTiming: () => withTracerTiming2,
  yieldNow: () => yieldNow2,
  yieldNowWith: () => yieldNowWith2,
  zip: () => zip2,
  zipWith: () => zipWith2
});

// node_modules/effect/dist/Exit.js
var isSuccess4 = exitIsSuccess;

// node_modules/effect/dist/Layer.js
var Layer_exports = {};
__export(Layer_exports, {
  CurrentMemoMap: () => CurrentMemoMap,
  build: () => build,
  buildWithMemoMap: () => buildWithMemoMap,
  buildWithScope: () => buildWithScope,
  catch: () => catch_2,
  catchCause: () => catchCause2,
  catchTag: () => catchTag2,
  effect: () => effect,
  effectContext: () => effectContext,
  effectDiscard: () => effectDiscard,
  empty: () => empty3,
  flatMap: () => flatMap3,
  forkMemoMap: () => forkMemoMap,
  forkMemoMapUnsafe: () => forkMemoMapUnsafe,
  fresh: () => fresh,
  fromBuild: () => fromBuild,
  fromBuildMemo: () => fromBuildMemo,
  isLayer: () => isLayer,
  launch: () => launch,
  makeMemoMap: () => makeMemoMap,
  makeMemoMapUnsafe: () => makeMemoMapUnsafe,
  merge: () => merge2,
  mergeAll: () => mergeAll2,
  mock: () => mock,
  orDie: () => orDie2,
  parentSpan: () => parentSpan,
  provide: () => provide2,
  provideMerge: () => provideMerge,
  satisfiesErrorType: () => satisfiesErrorType,
  satisfiesServicesType: () => satisfiesServicesType,
  satisfiesSuccessType: () => satisfiesSuccessType,
  span: () => span,
  succeed: () => succeed4,
  succeedContext: () => succeedContext,
  suspend: () => suspend2,
  sync: () => sync2,
  syncContext: () => syncContext,
  tap: () => tap2,
  tapCause: () => tapCause2,
  tapError: () => tapError2,
  unwrap: () => unwrap,
  updateService: () => updateService2,
  withParentSpan: () => withParentSpan2,
  withSpan: () => withSpan2
});

// node_modules/effect/dist/Deferred.js
var TypeId5 = "~effect/Deferred";
var DeferredProto = {
  [TypeId5]: {
    _A: identity,
    _E: identity
  },
  pipe() {
    return pipeArguments(this, arguments);
  }
};
var DeferredImpl = function() {
  this.resumes = void 0;
  this.effect = void 0;
};
DeferredImpl.prototype = DeferredProto;
var makeUnsafe2 = () => new DeferredImpl();
var _await = (self) => callbackNoSignal((resume) => {
  if (self.effect) return resume(self.effect);
  self.resumes ??= [];
  self.resumes.push(resume);
  return sync(() => {
    const resumes = self.resumes;
    if (resumes === void 0) return;
    const index = resumes.indexOf(resume);
    if (index >= 0) resumes.splice(index, 1);
  });
}, self);
var doneUnsafe = (self, effect2) => {
  if (self.effect) return false;
  self.effect = effect2;
  if (self.resumes) {
    const resumes = self.resumes;
    self.resumes = void 0;
    for (let i = 0; i < resumes.length; i++) {
      resumes[i](effect2);
    }
  }
  return true;
};

// node_modules/effect/dist/References.js
var CurrentLogAnnotations2 = CurrentLogAnnotations;
var CurrentLogSpans2 = CurrentLogSpans;
var CurrentStackFrame2 = CurrentStackFrame;

// node_modules/effect/dist/Scope.js
var Scope = scopeTag;
var makeUnsafe3 = scopeMakeUnsafe;
var provide = provideScope;
var forkUnsafe2 = scopeForkUnsafe;
var close = scopeClose;

// node_modules/effect/dist/Layer.js
var TypeId6 = "~effect/Layer";
var MemoMapTypeId = "~effect/Layer/MemoMap";
var makeMemoMapEntry = (memoMap, layer) => {
  const entry = {
    observers: 0,
    deferred: makeUnsafe2(),
    scope: makeUnsafe3(),
    finalizer: (exit3) => suspend(() => {
      if (--entry.observers > 0) return void_;
      memoMap.map.delete(layer);
      return close(entry.scope, exit3);
    })
  };
  return entry;
};
var memoMapObserve = (entry, scope3) => {
  if (scope3.state._tag === "Closed") return false;
  entry.observers++;
  scopeAddFinalizerUnsafe(scope3, {}, entry.finalizer);
  return true;
};
var isLayer = (u) => hasProperty2(u, TypeId6);
var LayerProto = {
  [TypeId6]: {
    _ROut: identity,
    _E: identity,
    _RIn: identity
  },
  pipe() {
    return pipeArguments(this, arguments);
  }
};
var fromBuildUnsafe = (build2) => {
  const self = Object.create(LayerProto);
  self.build = build2;
  return self;
};
var fromBuild = (build2) => fromBuildUnsafe((memoMap, scope3) => {
  const layerScope = forkUnsafe2(scope3);
  return onExit(build2(memoMap, layerScope), (exit3) => exit3._tag === "Failure" ? close(layerScope, exit3) : void_);
});
var fromBuildMemo = (build2) => {
  const self = fromBuild((memoMap, scope3) => memoMap.getOrElseMemoize(self, scope3, build2));
  return self;
};
var MemoMapImpl = class {
  get [MemoMapTypeId]() {
    return MemoMapTypeId;
  }
  parent;
  fresh;
  constructor(parent, fresh2) {
    this.parent = parent;
    this.fresh = fresh2;
  }
  map = /* @__PURE__ */ new Map();
  get(layer, scope3) {
    const local = this.map.get(layer);
    if (local) {
      memoMapObserve(local, scope3);
      return local.deferred.effect ?? _await(local.deferred);
    }
    if (this.fresh?.has(layer)) return void 0;
    return this.parent?.get(layer, scope3);
  }
  getOrElseMemoize(layer, scope3, build2) {
    return suspend(() => {
      let deferred;
      return onExitPrimitive(suspend(() => {
        const existing = this.get(layer, scope3);
        if (existing) return existing;
        const entry = makeMemoMapEntry(this, layer);
        if (!memoMapObserve(entry, scope3)) return build2(this, scope3);
        deferred = entry.deferred;
        this.map.set(layer, entry);
        return build2(this, entry.scope);
      }), (exit3) => {
        if (deferred) doneUnsafe(deferred, exit3);
      });
    });
  }
};
var makeMemoMapUnsafe = () => new MemoMapImpl();
var forkMemoMapUnsafe = (parent, options) => new MemoMapImpl(parent, options?.fresh ? new Set(options.fresh) : void 0);
var makeMemoMap = /* @__PURE__ */ sync(makeMemoMapUnsafe);
var forkMemoMap = (parent, options) => sync(() => forkMemoMapUnsafe(parent, options));
var CurrentMemoMap = class _CurrentMemoMap extends (/* @__PURE__ */ Service()("effect/Layer/CurrentMemoMap")) {
  static forkOrCreate(self, options) {
    const current = getOrUndefined2(self, _CurrentMemoMap);
    return current ? forkMemoMapUnsafe(current, options) : makeMemoMapUnsafe();
  }
};
var buildWithMemoMap = /* @__PURE__ */ dual(3, (self, memoMap, scope3) => provideService(map2(suspend(() => self.build(memoMap, scope3)), add(CurrentMemoMap, memoMap)), CurrentMemoMap, memoMap));
var build = (self) => withFiber((fiber3) => buildWithMemoMap(self, CurrentMemoMap.forkOrCreate(fiber3.context), getUnsafe(fiber3.context, Scope)));
var buildWithScope = /* @__PURE__ */ dual(2, (self, scope3) => withFiber((fiber3) => buildWithMemoMap(self, CurrentMemoMap.forkOrCreate(fiber3.context), scope3)));
var succeed4 = function() {
  if (arguments.length === 1) {
    return (resource) => succeedContext(make2(arguments[0], resource));
  }
  return succeedContext(make2(arguments[0], arguments[1]));
};
var succeedContext = (context3) => fromBuildUnsafe(constant(succeed3(context3)));
var empty3 = /* @__PURE__ */ succeedContext(/* @__PURE__ */ empty());
var sync2 = function() {
  if (arguments.length === 1) {
    return (evaluate2) => syncContext(() => make2(arguments[0], evaluate2()));
  }
  return syncContext(() => make2(arguments[0], arguments[1]()));
};
var syncContext = (evaluate2) => fromBuildMemo(constant(sync(evaluate2)));
var effect = function() {
  if (arguments.length === 1) {
    return (effect2) => effectImpl(arguments[0], effect2);
  }
  return effectImpl(arguments[0], arguments[1]);
};
var effectImpl = (service3, effect2) => effectContext(map2(effect2, (value2) => make2(service3, value2)));
var effectContext = (effect2) => fromBuildMemo((_, scope3) => provide(effect2, scope3));
var effectDiscard = (effect2) => effectContext(as(effect2, empty()));
var suspend2 = (evaluate2) => fromBuildMemo((memoMap, scope3) => suspend(() => evaluate2().build(memoMap, scope3)));
var unwrapKey = /* @__PURE__ */ Service("effect/Layer/unwrap");
var unwrap = (self) => flatMap3(effect(unwrapKey)(self), get(unwrapKey));
var mergeAllEffect = (layers, memoMap, scope3) => {
  const parentScope = forkUnsafe2(scope3, "parallel");
  return forEach(layers, (layer) => layer.build(memoMap, forkUnsafe2(parentScope, "sequential")), {
    concurrency: layers.length
  }).pipe(map2((context3) => mergeAll(...context3)));
};
var mergeAll2 = (...layers) => fromBuildMemo((memoMap, scope3) => mergeAllEffect(layers, memoMap, scope3));
var merge2 = /* @__PURE__ */ dual(2, (self, that) => mergeAll2(self, ...Array.isArray(that) ? that : [that]));
var provideWith = (self, that, f) => fromBuildMemo((memoMap, scope3) => flatMap2(Array.isArray(that) ? mergeAllEffect(that, memoMap, scope3) : that.build(memoMap, scope3), (context3) => self.build(memoMap, scope3).pipe(provideContext(context3), map2((merged) => f(merged, context3)))));
var provide2 = /* @__PURE__ */ dual(2, (self, that) => provideWith(self, that, identity));
var provideMerge = /* @__PURE__ */ dual(2, (self, that) => provideWith(self, that, (self2, that2) => merge(that2, self2)));
var flatMap3 = /* @__PURE__ */ dual(2, (self, f) => fromBuild((memoMap, scope3) => flatMap2(self.build(memoMap, scope3), (context3) => f(context3).build(memoMap, scope3))));
var tap2 = /* @__PURE__ */ dual(2, (self, f) => fromBuild((memoMap, scope3) => flatMap2(self.build(memoMap, scope3), (context3) => provide(as(f(context3), context3), scope3))));
var tapError2 = /* @__PURE__ */ dual(2, (self, f) => fromBuild((memoMap, scope3) => catch_(self.build(memoMap, scope3), (error) => provide(andThen(f(error), fail3(error)), scope3))));
var tapCause2 = /* @__PURE__ */ dual(2, (self, f) => fromBuild((memoMap, scope3) => catchCause(self.build(memoMap, scope3), (cause) => provide(andThen(f(cause), failCause(cause)), scope3))));
var orDie2 = (self) => fromBuildUnsafe((memoMap, scope3) => orDie(self.build(memoMap, scope3)));
var catch_2 = /* @__PURE__ */ dual(2, (self, onError3) => fromBuildUnsafe((memoMap, scope3) => catch_(self.build(memoMap, scope3), (e) => onError3(e).build(memoMap, scope3))));
var catchTag2 = /* @__PURE__ */ dual(3, (self, k, f) => fromBuildUnsafe((memoMap, scope3) => catchTag(self.build(memoMap, scope3), k, (error) => f(error).build(memoMap, scope3))));
var catchCause2 = /* @__PURE__ */ dual(2, (self, onError3) => fromBuildUnsafe((memoMap, scope3) => catchCause(self.build(memoMap, scope3), (cause) => onError3(cause).build(memoMap, scope3))));
var updateService2 = /* @__PURE__ */ dual(3, (layer, service3, f) => provide2(layer, effect(service3, map2(service3, f))));
var fresh = (self) => fromBuildUnsafe((_, scope3) => self.build(makeMemoMapUnsafe(), scope3));
var launch = (self) => scoped(andThen(build(self), never));
var mock = function() {
  if (arguments.length === 1) {
    return (implementation) => mockImpl(arguments[0], implementation);
  }
  return mockImpl(arguments[0], arguments[1]);
};
var mockImpl = (service3, implementation) => succeed4(service3)(new Proxy({
  ...implementation
}, {
  get(target, prop, _receiver) {
    if (prop in target) {
      return target[prop];
    }
    const prevLimit = getStackTraceLimit();
    setStackTraceLimit(2);
    const error = new Error(`${service3.key}: Unimplemented method "${prop.toString()}"`);
    setStackTraceLimit(prevLimit);
    error.name = "UnimplementedError";
    return makeUnimplemented(error);
  },
  has: constTrue
}));
var makeUnimplemented = (error) => {
  const dead = Object.assign(die(error), {
    [StreamTypeId]: StreamTypeId,
    channel: {
      [ChannelTypeId]: ChannelTypeId,
      transform: () => succeed3(dead),
      pipe() {
        return pipeArguments(this, arguments);
      }
    },
    [ChannelTypeId]: ChannelTypeId,
    transform: () => succeed3(dead)
  });
  function unimplemented() {
    return dead;
  }
  Object.assign(unimplemented, dead);
  Object.setPrototypeOf(unimplemented, Object.getPrototypeOf(dead));
  return unimplemented;
};
var StreamTypeId = "~effect/Stream";
var ChannelTypeId = "~effect/Channel";
var satisfiesSuccessType = () => (layer) => layer;
var satisfiesErrorType = () => (layer) => layer;
var satisfiesServicesType = () => (layer) => layer;
var span = (name, options) => {
  options = addSpanStackTrace(options);
  return effect(ParentSpan, options?.onEnd ? tap(makeSpanScoped(name, options), (span2) => addFinalizer((exit3) => options.onEnd(span2, exit3))) : makeSpanScoped(name, options));
};
var parentSpan = (span2) => succeedContext(ParentSpan.context(span2));
var withSpan2 = function() {
  const dataFirst = typeof arguments[0] !== "string";
  const name = dataFirst ? arguments[1] : arguments[0];
  const options = addSpanStackTrace(dataFirst ? arguments[2] : arguments[1]);
  if (dataFirst) {
    const self = arguments[0];
    return unwrap(map2(options?.onEnd !== void 0 ? tap(makeSpanScoped(name, options), (span2) => addFinalizer((exit3) => options.onEnd(span2, exit3))) : makeSpanScoped(name, options), (span2) => withParentSpan2(self, span2, options)));
  }
  return (self) => unwrap(map2(options?.onEnd !== void 0 ? tap(makeSpanScoped(name, options), (span2) => addFinalizer((exit3) => options.onEnd(span2, exit3))) : makeSpanScoped(name, options), (span2) => withParentSpan2(self, span2, options)));
};
var withParentSpan2 = function() {
  const dataFirst = isLayer(arguments[0]);
  const span2 = dataFirst ? arguments[1] : arguments[0];
  let options = dataFirst ? arguments[2] : arguments[1];
  let provideStackFrame = identity;
  if (span2._tag === "Span") {
    options = addSpanStackTrace(options);
    provideStackFrame = provideSpanStackFrame2(span2.name, options?.captureStackTrace);
  }
  const parentSpanLayer = parentSpan(span2);
  if (dataFirst) {
    return provide2(provideStackFrame(arguments[0]), parentSpanLayer);
  }
  return (self) => provide2(provideStackFrame(self), parentSpanLayer);
};
var provideSpanStackFrame2 = (name, stack) => {
  stack = typeof stack === "function" ? stack : constUndefined;
  return updateService2(CurrentStackFrame2, (parent) => ({
    name,
    stack,
    parent
  }));
};

// node_modules/effect/dist/Pull.js
var catchDone = /* @__PURE__ */ dual(2, (effect2, f) => catchCauseFilter(effect2, filterDoneLeftover, (l) => f(l)));
var isDoneFailure = (failure2) => failure2._tag === "Fail" && isDone2(failure2.error);
var filterDone = (cause) => {
  let done3;
  let hasFailure = false;
  for (const reason of cause.reasons) {
    if (isDoneFailure(reason)) {
      done3 ??= reason.error;
    } else if (reason._tag !== "Interrupt") {
      hasFailure = true;
    }
  }
  if (done3 === void 0) return fail2(cause);
  return hasFailure ? fail2(fromReasons(cause.reasons.filter((reason) => !isDoneFailure(reason)))) : succeed2(done3);
};
var filterDoneLeftover = (cause) => {
  const done3 = filterDone(cause);
  return isFailure2(done3) ? done3 : succeed2(done3.success.value);
};
var matchEffect2 = /* @__PURE__ */ dual(2, (self, options) => matchCauseEffect(self, {
  onSuccess: options.onSuccess,
  onFailure: (cause) => {
    const halt = filterDone(cause);
    return !isFailure2(halt) ? options.onDone(halt.success.value) : options.onFailure(halt.failure);
  }
}));

// node_modules/effect/dist/Schedule.js
var TypeId7 = "~effect/Schedule";
var CurrentMetadata = /* @__PURE__ */ Reference("effect/Schedule/CurrentMetadata", {
  defaultValue: /* @__PURE__ */ constant({
    input: void 0,
    output: void 0,
    duration: zero,
    attempt: 0,
    start: 0,
    now: 0,
    elapsed: 0,
    elapsedSincePrevious: 0
  })
});
var ScheduleProto = {
  [TypeId7]: {
    _Out: identity,
    _In: identity,
    _Env: identity
  },
  pipe() {
    return pipeArguments(this, arguments);
  }
};
var isSchedule = (u) => hasProperty2(u, TypeId7);
var fromStep = (step) => {
  const self = Object.create(ScheduleProto);
  self.step = step;
  return self;
};
var metadataFn = () => {
  let n = 0;
  let previous;
  let start;
  return (now, input) => {
    if (start === void 0) start = now;
    const elapsed = now - start;
    const elapsedSincePrevious = previous === void 0 ? 0 : now - previous;
    previous = now;
    return {
      input,
      attempt: ++n,
      start,
      now,
      elapsed,
      elapsedSincePrevious
    };
  };
};
var fromStepWithMetadata = (step) => fromStep(map2(step, (f) => {
  const meta = metadataFn();
  return (now, input) => f(meta(now, input));
}));
var toStep = (schedule2) => catchCause(schedule2.step, (cause) => succeed3(() => failCause(cause)));
var toStepWithMetadata = (schedule2) => clockWith((clock) => map2(toStep(schedule2), (step) => {
  const metaFn = metadataFn();
  return (input) => suspend(() => {
    const now = clock.currentTimeMillisUnsafe();
    return flatMap2(step(now, input), ([output, duration]) => {
      const meta = metaFn(now, input);
      meta.output = output;
      meta.duration = duration;
      return as(sleep(duration), meta);
    });
  });
}));
var passthrough = (self) => fromStep(map2(toStep(self), (step) => (now, input) => matchEffect2(step(now, input), {
  onSuccess: (result4) => succeed3([input, result4[1]]),
  onFailure: failCause,
  onDone: () => done2(input)
})));
var recurs = (times) => while_(forever2, ({
  attempt
}) => succeed3(attempt <= times));
var spaced = (duration) => {
  const decoded = fromInputUnsafe(duration);
  return fromStepWithMetadata(succeed3((meta) => succeed3([meta.attempt - 1, decoded])));
};
var while_ = /* @__PURE__ */ dual(2, (self, predicate) => fromStep(map2(toStep(self), (step) => {
  const meta = metadataFn();
  return (now, input) => flatMap2(step(now, input), (result4) => {
    const [output, duration] = result4;
    const eff = predicate({
      ...meta(now, input),
      output,
      duration
    });
    return flatMap2(isEffect(eff) ? eff : succeed3(eff), (check) => check ? succeed3(result4) : done2(output));
  });
})));
var forever2 = /* @__PURE__ */ spaced(zero);

// node_modules/effect/dist/ExecutionPlan.js
var TypeId8 = "~effect/ExecutionPlan";
var Proto2 = {
  [TypeId8]: TypeId8,
  get captureRequirements() {
    const self = this;
    return contextWith((context3) => succeed3(makeProto(self.steps.map((step) => ({
      ...step,
      while: step.while ? (input) => provideContext(step.while(input), context3) : void 0,
      schedule: step.schedule ? fromStep(provideContext(map2(toStep(step.schedule), (next) => (now, input) => provideContext(next(now, input), context3)), context3)) : void 0,
      provide: isLayer(step.provide) ? provide2(step.provide, succeedContext(context3)) : step.provide
    })))));
  },
  pipe() {
    return pipeArguments(this, arguments);
  }
};
var makeProto = (steps) => {
  const self = Object.create(Proto2);
  self.steps = steps;
  return self;
};
var CurrentMetadata2 = /* @__PURE__ */ Reference("effect/ExecutionPlan/CurrentMetadata", {
  defaultValue: /* @__PURE__ */ constant({
    attempt: 0,
    stepIndex: 0
  })
});

// node_modules/effect/dist/internal/layer.js
var provideLayer = (self, layer, options) => scopedWith((scope3) => flatMap2(options?.local ? buildWithMemoMap(layer, makeMemoMapUnsafe(), scope3) : buildWithScope(layer, scope3), (context3) => provideContext(self, context3)));
var provide3 = /* @__PURE__ */ dual((args2) => isEffect(args2[0]), (self, source, options) => isContext(source) ? provideContext(self, source) : provideLayer(self, Array.isArray(source) ? mergeAll2(...source) : source, options));

// node_modules/effect/dist/internal/schedule.js
var repeatOrElse = /* @__PURE__ */ dual(3, (self, schedule2, orElse2) => flatMap2(toStepWithMetadata(schedule2), (step) => {
  let meta = CurrentMetadata.defaultValue();
  const loop = (input) => matchEffect2(step(input), {
    onSuccess(meta_) {
      meta = meta_;
      return flatMap2(provideService(self, CurrentMetadata, meta), loop);
    },
    onFailure: failCause,
    onDone: succeed3
  });
  return catchCauseFilter(flatMap2(provideService(self, CurrentMetadata, meta), loop), findRecoverableError, (error) => orElse2(error, meta.attempt === 0 ? none2() : some2(meta)));
}));
var retryOrElse = /* @__PURE__ */ dual(3, (self, policy, orElse2) => flatMap2(toStepWithMetadata(policy), (step) => {
  let meta = CurrentMetadata.defaultValue();
  let lastError;
  const loop = catchCauseFilter(suspend(() => provideService(self, CurrentMetadata, meta)), findRecoverableError, (error) => {
    lastError = error;
    return flatMap2(step(error), (meta_) => {
      meta = meta_;
      return loop;
    });
  });
  return catchDone(loop, (out) => internalCall(() => orElse2(lastError, out)));
}));
var repeat = /* @__PURE__ */ dual(2, (self, options) => {
  const schedule2 = typeof options === "function" ? options(identity) : isSchedule(options) ? options : buildFromOptions(options);
  return repeatOrElse(self, schedule2, fail3);
});
var retry = /* @__PURE__ */ dual(2, (self, options) => {
  const schedule2 = typeof options === "function" ? options(identity) : isSchedule(options) ? options : buildFromOptions(options);
  return retryOrElse(self, schedule2, fail3);
});
var scheduleFrom = /* @__PURE__ */ dual(3, (self, initial, schedule2) => flatMap2(toStepWithMetadata(schedule2), (step) => {
  const loop = (input) => matchEffect2(step(input), {
    onSuccess: (meta) => flatMap2(provideService(self, CurrentMetadata, meta), loop),
    onFailure: failCause,
    onDone: succeed3
  });
  return loop(initial);
}));
var passthroughForever = /* @__PURE__ */ passthrough(forever2);
var buildFromOptions = (options) => {
  let schedule2 = options.schedule ? passthrough(options.schedule) : passthroughForever;
  if (options.while) {
    schedule2 = while_(schedule2, ({
      input
    }) => {
      const applied = options.while(input);
      return isEffect(applied) ? applied : succeed3(applied);
    });
  }
  if (options.until) {
    schedule2 = while_(schedule2, ({
      input
    }) => {
      const applied = options.until(input);
      return isEffect(applied) ? map2(applied, (b) => !b) : succeed3(!applied);
    });
  }
  if (options.times !== void 0) {
    schedule2 = while_(schedule2, ({
      attempt
    }) => succeed3(attempt <= options.times));
  }
  return schedule2;
};

// node_modules/effect/dist/internal/executionPlan.js
var makeEventEmitter = (onEvent, currentMetadata) => {
  let lastStepIndex = -1;
  let stepAttempt = 0;
  const emit = (event) => ignoreCause(onEvent(event));
  return {
    begin: clockWith((clock) => suspend(() => {
      const meta = currentMetadata();
      if (meta.stepIndex !== lastStepIndex) {
        lastStepIndex = meta.stepIndex;
        stepAttempt = 0;
      }
      stepAttempt++;
      const state = {
        attempt: meta.attempt,
        stepAttempt,
        stepIndex: meta.stepIndex,
        startNanos: clock.monotonicTimeNanosUnsafe()
      };
      return as(emit({
        _tag: "AttemptStart",
        attempt: state.attempt,
        stepAttempt: state.stepAttempt,
        stepIndex: state.stepIndex
      }), state);
    })),
    end: (state, exit3) => clockWith((clock) => {
      const duration = nanos(clock.monotonicTimeNanosUnsafe() - state.startNanos);
      return emit(exit3._tag === "Success" ? {
        _tag: "AttemptSuccess",
        attempt: state.attempt,
        stepAttempt: state.stepAttempt,
        stepIndex: state.stepIndex,
        duration
      } : {
        _tag: "AttemptFailure",
        attempt: state.attempt,
        stepAttempt: state.stepAttempt,
        stepIndex: state.stepIndex,
        duration,
        cause: exit3.cause
      });
    })
  };
};
var withExecutionPlan = /* @__PURE__ */ dual((args2) => isEffect(args2[0]), (self, plan, options) => suspend(() => {
  let i = 0;
  let meta = {
    attempt: 0,
    stepIndex: 0
  };
  const provideMeta = provideServiceEffect(CurrentMetadata2, sync(() => {
    meta = {
      attempt: meta.attempt + 1,
      stepIndex: i
    };
    return meta;
  }));
  const emitter = options?.onEvent === void 0 ? void 0 : makeEventEmitter(options.onEvent, () => meta);
  const instrument = emitter === void 0 ? identity : (attempt) => uninterruptibleMask((restore) => flatMap2(emitter.begin, (state) => onExit(restore(attempt), (exit3) => emitter.end(state, exit3))));
  let result4;
  return flatMap2(whileLoop({
    while: () => i < plan.steps.length && (result4 === void 0 || isFailure2(result4)),
    body() {
      const step = plan.steps[i];
      let nextEffect = provideMeta(instrument(provide3(self, step.provide)));
      if (result4) {
        let attempted = false;
        const wrapped = nextEffect;
        nextEffect = suspend(() => {
          if (attempted) return wrapped;
          attempted = true;
          return fromResult(result4);
        });
        nextEffect = retry(nextEffect, scheduleFromStep(step, false));
      } else {
        const schedule2 = scheduleFromStep(step, true);
        nextEffect = schedule2 ? retry(nextEffect, schedule2) : nextEffect;
      }
      return result(nextEffect);
    },
    step(result_) {
      result4 = result_;
      i++;
    }
  }), () => fromResult(result4));
}));
var scheduleFromStep = (step, first) => {
  if (!first) {
    return buildFromOptions({
      schedule: step.schedule ? step.schedule : step.attempts ? void 0 : scheduleOnce,
      times: step.attempts,
      while: step.while
    });
  } else if (step.attempts === 1 || !(step.schedule || step.attempts)) {
    return void 0;
  }
  return buildFromOptions({
    schedule: step.schedule,
    while: step.while,
    times: step.attempts ? step.attempts - 1 : void 0
  });
};
var scheduleOnce = /* @__PURE__ */ recurs(1);

// node_modules/effect/dist/MutableHashMap.js
var TypeId9 = "~effect/MutableHashMap";
var MutableHashMapProto = {
  [TypeId9]: TypeId9,
  [Symbol.iterator]() {
    return this.backing[Symbol.iterator]();
  },
  toString() {
    return `MutableHashMap(${format(Array.from(this))})`;
  },
  toJSON() {
    return {
      _id: "MutableHashMap",
      values: toJson(Array.from(this))
    };
  },
  [NodeInspectSymbol]() {
    return this.toJSON();
  },
  pipe() {
    return pipeArguments(this, arguments);
  }
};
var empty4 = () => {
  const self = Object.create(MutableHashMapProto);
  self.backing = /* @__PURE__ */ new Map();
  self.buckets = /* @__PURE__ */ new Map();
  return self;
};
var get2 = /* @__PURE__ */ dual(2, (self, key) => {
  if (self.backing.has(key)) {
    return some2(self.backing.get(key));
  } else if (isSimpleKey(key)) {
    return none2();
  }
  const hash2 = hash(key);
  const bucket = self.buckets.get(hash2);
  if (bucket === void 0) {
    return none2();
  }
  return getFromBucket(self, bucket, key);
});
var isSimpleKey = (u) => typeof u !== "object" && typeof u !== "function";
var getFromBucket = (self, bucket, key) => {
  for (let i = 0, len = bucket.length; i < len; i++) {
    if (equals(key, bucket[i])) {
      const refKey = bucket[i];
      return some2(self.backing.get(refKey));
    }
  }
  return none2();
};
var has = /* @__PURE__ */ dual(2, (self, key) => isSome2(get2(self, key)));
var set = /* @__PURE__ */ dual(3, (self, key, value2) => {
  if (self.backing.has(key) || isSimpleKey(key)) {
    self.backing.set(key, value2);
    return self;
  }
  const hash2 = hash(key);
  const bucket = self.buckets.get(hash2);
  if (bucket === void 0) {
    self.buckets.set(hash2, [key]);
    self.backing.set(key, value2);
    return self;
  }
  let refKey = getRefKey(bucket, key);
  if (refKey === void 0) {
    bucket.push(key);
    refKey = key;
  }
  self.backing.set(refKey, value2);
  return self;
});
var getRefKey = (bucket, key) => {
  for (let i = 0, len = bucket.length; i < len; i++) {
    if (equals(key, bucket[i])) {
      return bucket[i];
    }
  }
};
var remove = /* @__PURE__ */ dual(2, (self, key_) => {
  if (isSimpleKey(key_)) {
    self.backing.delete(key_);
    return self;
  }
  const hash2 = hash(key_);
  const bucket = self.buckets.get(hash2);
  if (bucket === void 0) {
    return self;
  }
  for (let i = 0, len = bucket.length; i < len; i++) {
    const bkey = bucket[i];
    if (bkey === key_ || equals(key_, bkey)) {
      self.backing.delete(bkey);
      bucket.splice(i, 1);
      break;
    }
  }
  if (bucket.length === 0) {
    self.buckets.delete(hash2);
  }
  return self;
});

// node_modules/effect/dist/Request.js
var TypeId10 = "~effect/Request";
var requestVariance = /* @__PURE__ */ byReferenceUnsafe({
  /* c8 ignore next */
  _E: (_) => _,
  /* c8 ignore next */
  _A: (_) => _,
  /* c8 ignore next */
  _R: (_) => _
});
var RequestPrototype = {
  ...StructuralProto,
  [TypeId10]: requestVariance
};
var makeEntry = (options) => options;

// node_modules/effect/dist/internal/request.js
var request = /* @__PURE__ */ dual(2, (self, resolver) => {
  const withResolver = (resolver2) => callback((resume) => {
    const entry = addEntry(resolver2, self, resume, getCurrentFiber());
    return maybeRemoveEntry(resolver2, entry);
  });
  return isEffect(resolver) ? flatMap2(resolver, withResolver) : withResolver(resolver);
});
var requestUnsafe = (self, options) => {
  const entry = addEntry(options.resolver, self, options.onExit, {
    context: options.context,
    cache: {
      scheduler: get(options.context, Scheduler)
    }
  });
  return () => removeEntryUnsafe(options.resolver, entry);
};
var equalBatchKeys = /* @__PURE__ */ new WeakSet();
var makeBatchMap = (resolver) => {
  if (!equalBatchKeys.has(resolver.batchKey)) return /* @__PURE__ */ new Map();
  const map4 = empty4();
  return {
    get: (key) => getOrUndefined(get2(map4, key)),
    has: (key) => has(map4, key),
    set: (key, batch) => set(map4, key, batch),
    delete: (key) => remove(map4, key)
  };
};
var pendingBatches = /* @__PURE__ */ new WeakMap();
var makeBatch = (key, context3, resolver, map4) => {
  const batch = {
    key,
    context: context3,
    resolver,
    map: map4,
    entrySet: /* @__PURE__ */ new Set(),
    entries: /* @__PURE__ */ new Set(),
    delayEffect: flatMap2(withFiber((delayFiber) => {
      batch.fiber = delayFiber;
      return batch.resolver.delay;
    }), (_) => runBatch(batch)),
    run: onExit(suspend(() => batch.resolver.runAll(Array.from(batch.entries), batch.key)), (exit3) => {
      for (const entry of batch.entrySet) {
        entry.completeUnsafe(exit3._tag === "Success" ? exitDie(new Error("Effect.request: RequestResolver did not complete request", {
          cause: entry.request
        })) : exit3);
      }
      batch.entries.clear();
      return void_;
    })
  };
  return batch;
};
var addEntry = (resolver, request3, resume, fiber3) => {
  let batchMap = pendingBatches.get(resolver);
  if (!batchMap) {
    batchMap = makeBatchMap(resolver);
    pendingBatches.set(resolver, batchMap);
  }
  let batch;
  let completed = false;
  const entry = makeEntry({
    request: request3,
    context: fiber3.context,
    uninterruptible: false,
    completeUnsafe(effect2) {
      if (completed) return;
      completed = true;
      if (batch && !batch.entrySet.delete(entry)) return;
      resume(effect2);
    }
  });
  if (resolver.preCheck !== void 0 && !resolver.preCheck(entry)) {
    return entry;
  }
  const key = resolver.batchKey(entry);
  batch = batchMap.get(key);
  const isNewBatch = batch === void 0;
  if (!batch) {
    batch = makeBatch(key, fiber3.context, resolver, batchMap);
    batchMap.set(key, batch);
  }
  batch.entrySet.add(entry);
  batch.entries.add(entry);
  if (isNewBatch) {
    const delayFiber = runForkWith(fiber3.context)(batch.delayEffect, {
      scheduler: fiber3.cache.scheduler
    });
    if (completed || batchMap.get(key) !== batch) return entry;
    batch.fiber = delayFiber;
  }
  if (batch.resolver.collectWhile(batch.entries)) return entry;
  batch.fiber.interruptUnsafe(fiber3.id);
  runForkWith(batch.context)(runBatch(batch), {
    scheduler: get(batch.context, Scheduler)
  });
  return entry;
};
var removeEntryUnsafe = (resolver, entry) => {
  if (entry.uninterruptible) return;
  const batchMap = pendingBatches.get(resolver);
  if (!batchMap) return;
  const key = resolver.batchKey(entry);
  const batch = batchMap.get(key);
  if (!batch) return;
  if (!batch.entries.delete(entry)) return;
  batch.entrySet.delete(entry);
  let fiber3;
  if (batch.entries.size === 0) {
    batchMap.delete(key);
    fiber3 = batch.fiber;
  }
  entry.completeUnsafe(exitInterrupt());
  fiber3?.interruptUnsafe();
};
var maybeRemoveEntry = (resolver, entry) => sync(() => removeEntryUnsafe(resolver, entry));
function runBatch(batch) {
  if (!batch.map.has(batch.key)) return void_;
  batch.map.delete(batch.key);
  return batch.run;
}

// node_modules/effect/dist/Metric.js
var CurrentMetricAttributesKey = "effect/Metric/CurrentMetricAttributes";
var CurrentMetricAttributes = /* @__PURE__ */ Reference(CurrentMetricAttributesKey, {
  defaultValue: () => ({})
});
var MetricRegistryKey = "effect/Metric/MetricRegistry";
var MetricRegistry = /* @__PURE__ */ Reference(MetricRegistryKey, {
  defaultValue: () => /* @__PURE__ */ new Map()
});
var TypeId11 = "~effect/Metric";
var Metric$ = class {
  [TypeId11] = TypeId11;
  // The last series resolved through this metric and its contextual attributes.
  #extraAttributes;
  #series;
  // Series resolved by this metric, keyed by serialized contextual attributes.
  #cache;
  id;
  description;
  attributes;
  constructor(id, description, attributes) {
    this.id = id;
    this.description = description;
    this.attributes = attributes;
  }
  valueUnsafe(context3) {
    return this.run("get", void 0, context3, this);
  }
  modifyUnsafe(input, context3) {
    return this.run("modify", input, context3, this);
  }
  updateUnsafe(input, context3) {
    return this.run("update", input, context3, this);
  }
  // Runs an operation through the wrapper chain. `slot` is the metric the
  // caller holds: it keeps its own last series, so sibling wrappers do not
  // evict each other.
  run(op, input, context3, slot) {
    const hooks = this.hook(context3, slot);
    return op === "get" ? hooks.get(context3) : hooks[op](input, context3);
  }
  hook(context3, slot) {
    const series = this.series(context3, slot);
    const registry = get(context3, MetricRegistry);
    let metadata = registry.get(series.key);
    if (isUndefined(metadata)) {
      metadata = this.metadata(series, this.createHooks());
      registry.set(series.key, metadata);
    }
    return metadata.hooks;
  }
  removeUnsafe(context3) {
    get(context3, MetricRegistry).delete(this.series(context3).key);
  }
  registerUnsafe(context3, hooks) {
    const series = this.series(context3);
    const key = series.key;
    const registry = get(context3, MetricRegistry);
    const metadata = this.metadata(series, {
      get: hooks.get,
      update: constVoid,
      modify: constVoid
    });
    registry.set(key, metadata);
    return {
      remove() {
        if (registry.get(key) === metadata) {
          registry.delete(key);
        }
      }
    };
  }
  // Series key and metadata share one merged attribute set.
  series(context3, slot = this) {
    const extraAttributes = get(context3, CurrentMetricAttributes);
    if (extraAttributes !== slot.#extraAttributes) {
      slot.#extraAttributes = extraAttributes;
      const extra = {
        ...extraAttributes
      };
      const seen2 = JSON.stringify(extra);
      const cache = this.#cache ??= /* @__PURE__ */ new Map();
      let series = cache.get(seen2);
      if (series === void 0) {
        const merged = mergeAttributes(this.attributes, extra);
        series = {
          key: makeKey(this, merged),
          attributes: seen2 === "{}" ? this.attributes : merged
        };
        if (cache.size >= 1024) cache.clear();
        cache.set(seen2, series);
      }
      slot.#series = series;
    }
    return slot.#series;
  }
  metadata(series, hooks) {
    return {
      id: this.id,
      type: this.type,
      description: this.description,
      attributes: series.attributes,
      hooks
    };
  }
  pipe() {
    return pipeArguments(this, arguments);
  }
};
var update = /* @__PURE__ */ dual(2, (self, input) => withFiberSucceed((fiber3) => self.updateUnsafe(input, fiber3.context)));
function makeKey(metric, attributes) {
  const entries = Object.entries(attributes).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
  return JSON.stringify([metric.type, metric.id, metric.description, entries]);
}
function mergeAttributes(self, other) {
  return {
    ...attributesToRecord(self),
    ...attributesToRecord(other)
  };
}
function attributesToRecord(attributes) {
  if (isNotUndefined(attributes) && Array.isArray(attributes)) {
    return attributes.reduce((acc, [key, value2]) => {
      assignProperty(acc, key, value2);
      return acc;
    }, {});
  }
  return attributes;
}

// node_modules/effect/dist/Supervisor.js
var Supervisor = /* @__PURE__ */ Reference(SupervisorKey, {
  defaultValue: constUndefined
});
var CombinedTypeId = "~effect/Supervisor/Combined";
var Combined = class {
  [CombinedTypeId] = CombinedTypeId;
  members;
  constructor(members) {
    this.members = members;
  }
  onStart(fiber3, parent) {
    for (const member of this.members) member.onStart(fiber3, parent);
  }
  onEnd(fiber3, exit3) {
    for (const member of this.members) member.onEnd(fiber3, exit3);
  }
  onBlock(fiber3, blockedOn) {
    for (const member of this.members) member.onBlock(fiber3, blockedOn);
  }
  onUnblock(fiber3) {
    for (const member of this.members) member.onUnblock(fiber3);
  }
};
var membersOf = (supervisor) => hasProperty2(supervisor, CombinedTypeId) ? supervisor.members : [supervisor];
var combine3 = /* @__PURE__ */ dual(2, (outer, inner) => {
  const members = membersOf(outer);
  const added = membersOf(inner).filter((member) => !members.includes(member));
  return added.length === 0 ? outer : new Combined([...members, ...added]);
});

// node_modules/effect/dist/Effect.js
var TypeId12 = EffectTypeId;
var isEffect2 = isEffect;
var all3 = all2;
var partition3 = partition2;
var reduce2 = reduce;
var validate2 = validate;
var findFirst2 = findFirst;
var findFirstFilter2 = findFirstFilter;
var forEach2 = forEach;
var head2 = head;
var whileLoop2 = whileLoop;
var promise2 = promise;
var tryPromise2 = tryPromise;
var succeed5 = succeed3;
var succeedNone2 = succeedNone;
var succeedSome2 = succeedSome;
var suspend3 = suspend;
var sync3 = sync;
var void_2 = void_;
var undefined_2 = undefined_;
var callback2 = callback;
var never2 = never;
var Do2 = Do;
var bindTo3 = bindTo2;
var let_3 = let_2;
var bind3 = bind2;
var gen3 = gen2;
var fail4 = fail3;
var failSync2 = failSync;
var failCause2 = failCause;
var failCauseSync2 = failCauseSync;
var die2 = die;
var try_2 = try_;
var yieldNow2 = yieldNow;
var yieldNowWith2 = yieldNowWith;
var withFiber2 = withFiber;
var withFiberSucceed2 = withFiberSucceed;
var fromResult2 = fromResult;
var fromOption3 = fromOption2;
var transposeOption2 = transposeOption;
var fromNullishOr3 = fromNullishOr2;
var flatMap4 = flatMap2;
var flatten3 = flatten2;
var andThen2 = andThen;
var tap3 = tap;
var result2 = result;
var option2 = option;
var exit2 = exit;
var map3 = map2;
var as2 = as;
var asSome2 = asSome;
var asVoid2 = asVoid;
var flip2 = flip;
var zip2 = zip;
var zipWith2 = zipWith;
var catch_3 = catch_;
var catchTag3 = catchTag;
var catchTags2 = catchTags;
var catchReason2 = catchReason;
var catchReasons2 = catchReasons;
var unwrapReason2 = unwrapReason;
var catchCause3 = catchCause;
var catchDefect2 = catchDefect;
var catchIf2 = catchIf;
var catchFilter2 = catchFilter;
var catchNoSuchElement2 = catchNoSuchElement;
var catchCauseIf2 = catchCauseIf;
var catchCauseFilter2 = catchCauseFilter;
var mapError3 = mapError2;
var mapBoth2 = mapBoth;
var orDie3 = orDie;
var tapError3 = tapError;
var tapErrorTag2 = tapErrorTag;
var tapCause3 = tapCause;
var tapCauseIf2 = tapCauseIf;
var tapCauseFilter2 = tapCauseFilter;
var tapDefect2 = tapDefect;
var eventually2 = eventually;
var retry2 = retry;
var retryOrElse2 = retryOrElse;
var sandbox2 = sandbox;
var ignore2 = ignore;
var ignoreCause2 = ignoreCause;
var withExecutionPlan2 = withExecutionPlan;
var withErrorReporting2 = withErrorReporting;
var orElseSucceed2 = orElseSucceed;
var firstSuccessOf2 = firstSuccessOf;
var timeout2 = timeout;
var timeoutOption2 = timeoutOption;
var timeoutOrElse2 = timeoutOrElse;
var delay2 = delay;
var sleep2 = sleep;
var timed2 = timed;
var raceAll2 = raceAll;
var raceAllFirst2 = raceAllFirst;
var race2 = race;
var raceFirst2 = raceFirst;
var filter3 = filter2;
var filterMap2 = filterMap;
var filterMapEffect2 = filterMapEffect;
var filterOrElse2 = filterOrElse;
var filterMapOrElse2 = filterMapOrElse;
var filterOrFail2 = filterOrFail;
var filterMapOrFail2 = filterMapOrFail;
var when2 = when;
var match5 = match4;
var matchEager2 = matchEager;
var matchCause2 = matchCause;
var matchCauseEager2 = matchCauseEager;
var matchCauseEffectEager2 = matchCauseEffectEager;
var matchCauseEffect2 = matchCauseEffect;
var matchEffect3 = matchEffect;
var isFailure4 = isFailure3;
var isSuccess5 = isSuccess3;
var context2 = context;
var contextWith2 = contextWith;
var provide4 = provide3;
var provideContext2 = provideContext;
var setContext2 = setContext;
var service2 = service;
var serviceOption2 = serviceOption;
var updateContext2 = updateContext;
var updateService3 = updateService;
var updateServiceScoped2 = updateServiceScoped;
var provideService2 = provideService;
var provideServiceEffect2 = provideServiceEffect;
var scope2 = scope;
var scoped2 = scoped;
var scopedWith2 = scopedWith;
var acquireRelease2 = acquireRelease;
var acquireDisposable2 = acquireDisposable;
var acquireUseRelease2 = acquireUseRelease;
var addFinalizer2 = addFinalizer;
var ensuring2 = ensuring;
var onError2 = onError;
var onErrorIf2 = onErrorIf;
var onErrorFilter2 = onErrorFilter;
var onExitPrimitive2 = onExitPrimitive;
var onExit2 = onExit;
var onExitIf2 = onExitIf;
var onExitFilter2 = onExitFilter;
var cached2 = cached;
var cachedWithTTL2 = cachedWithTTL;
var cachedInvalidateWithTTL2 = cachedInvalidateWithTTL;
var interrupt2 = interrupt;
var interruptible2 = interruptible;
var onInterrupt2 = onInterrupt;
var uninterruptible2 = uninterruptible;
var uninterruptibleMask2 = uninterruptibleMask;
var interruptibleMask2 = interruptibleMask;
var abortSignal2 = abortSignal;
var forever3 = forever;
var repeat2 = repeat;
var repeatOrElse2 = repeatOrElse;
var replicate2 = replicate;
var replicateEffect2 = replicateEffect;
var schedule = /* @__PURE__ */ dual(2, (self, schedule2) => scheduleFrom2(self, void 0, schedule2));
var scheduleFrom2 = scheduleFrom;
var tracer2 = tracer;
var withTracer2 = withTracer;
var withTracerEnabled2 = withTracerEnabled;
var withTracerTiming2 = withTracerTiming;
var annotateSpans2 = annotateSpans;
var annotateCurrentSpan2 = annotateCurrentSpan;
var currentSpan2 = currentSpan;
var currentParentSpan2 = currentParentSpan;
var spanAnnotations2 = spanAnnotations;
var spanLinks2 = spanLinks;
var linkSpans2 = linkSpans;
var makeSpan2 = makeSpan;
var makeSpanScoped2 = makeSpanScoped;
var useSpan2 = useSpan;
var withSpan3 = withSpan;
var withSpanScoped2 = withSpanScoped;
var withParentSpan3 = withParentSpan;
var request2 = request;
var requestUnsafe2 = requestUnsafe;
var forkChild2 = forkChild;
var forkIn2 = forkIn;
var forkScoped2 = forkScoped;
var forkDetach2 = forkDetach;
var awaitAllChildren2 = awaitAllChildren;
var fiber2 = fiber;
var fiberId2 = fiberId;
var runFork2 = runFork;
var runForkWith2 = runForkWith;
var runCallbackWith2 = runCallbackWith;
var runCallback2 = runCallback;
var runPromise2 = runPromise;
var runPromiseWith2 = runPromiseWith;
var runPromiseExit2 = runPromiseExit;
var runPromiseExitWith2 = runPromiseExitWith;
var runSync2 = runSync;
var runSyncWith2 = runSyncWith;
var runSyncExit2 = runSyncExit;
var runSyncExitWith2 = runSyncExitWith;
var fnUntraced2 = fnUntraced;
var fn2 = fn;
var clockWith2 = clockWith;
var logWithLevel2 = logWithLevel;
var log = /* @__PURE__ */ logWithLevel();
var logFatal = /* @__PURE__ */ logWithLevel("Fatal");
var logWarning = /* @__PURE__ */ logWithLevel("Warn");
var logError = /* @__PURE__ */ logWithLevel("Error");
var logInfo = /* @__PURE__ */ logWithLevel("Info");
var logDebug = /* @__PURE__ */ logWithLevel("Debug");
var logTrace = /* @__PURE__ */ logWithLevel("Trace");
var withLogger = /* @__PURE__ */ dual(2, (effect2, logger) => updateService(effect2, CurrentLoggers, (loggers) => /* @__PURE__ */ new Set([...loggers, logger])));
var withSupervisor = /* @__PURE__ */ dual(2, (self, supervisor) => withFiber((fiber3) => {
  const current = fiber3.getRef(Supervisor);
  return flatMap2(provideService(forkChild(self, {
    startImmediately: true,
    uninterruptible: "inherit"
  }), Supervisor, current === void 0 ? supervisor : combine3(current, supervisor)), (child) => onInterrupt(fiberJoin(child), () => fiberInterrupt(child)));
}));
var annotateLogs = /* @__PURE__ */ dual((args2) => isEffect2(args2[0]), (effect2, ...args2) => updateService(effect2, CurrentLogAnnotations2, (annotations) => {
  const newAnnotations = args2.length === 1 ? {
    ...annotations,
    ...args2[0]
  } : {
    ...annotations
  };
  if (args2.length === 1) {
    return newAnnotations;
  } else {
    assignProperty(newAnnotations, args2[0], args2[1]);
  }
  return newAnnotations;
}));
var annotateLogsScoped2 = annotateLogsScoped;
var withLogSpan = /* @__PURE__ */ dual(2, (effect2, label) => flatMap2(currentTimeMillis, (now) => updateService(effect2, CurrentLogSpans2, (spans) => {
  const span2 = [label, now];
  return [span2, ...spans];
})));
var track = /* @__PURE__ */ dual((args2) => isEffect2(args2[0]), (self, metric, f) => onExit2(self, (exit3) => {
  const input = f === void 0 ? exit3 : f(exit3);
  return update(metric, input);
}));
var trackSuccesses = /* @__PURE__ */ dual((args2) => isEffect2(args2[0]), (self, metric, f) => tap3(self, (value2) => {
  const input = f === void 0 ? value2 : f(value2);
  return update(metric, input);
}));
var trackErrors = /* @__PURE__ */ dual((args2) => isEffect2(args2[0]), (self, metric, f) => tapError3(self, (error) => {
  const input = f === void 0 ? error : f(error);
  return update(metric, input);
}));
var trackDefects = /* @__PURE__ */ dual((args2) => isEffect2(args2[0]), (self, metric, f) => tapDefect2(self, (defect) => {
  const input = f === void 0 ? defect : f(defect);
  return update(metric, input);
}));
var trackDuration = /* @__PURE__ */ dual((args2) => isEffect2(args2[0]), (self, metric, f) => clockWith2((clock) => {
  const startTime = clock.monotonicTimeNanosUnsafe();
  return onExit2(self, () => {
    const endTime = clock.monotonicTimeNanosUnsafe();
    const duration = subtract(fromInputUnsafe(endTime), fromInputUnsafe(startTime));
    const input = f === void 0 ? duration : f(duration);
    return update(metric, input);
  });
}));
var Transaction = class extends (/* @__PURE__ */ Service()("effect/Effect/Transaction")) {
};
var tx = (effect2) => withFiber2((fiber3) => {
  const state = getOrUndefined2(fiber3.context, Transaction);
  if (state && !completedTransactions.has(state)) {
    return effect2;
  }
  const clock = fiber3.getRef(ClockRef);
  const now = clock.currentTimeMillisUnsafe();
  const mutable = {
    journal: /* @__PURE__ */ new Map(),
    retry: false,
    attempt: 1,
    retryReason: void 0,
    start: now,
    now,
    elapsed: 0,
    elapsedSincePrevious: 0
  };
  let result4;
  return uninterruptibleMask2((restore) => {
    const run4 = restore(effect2).pipe(
      provideService2(Transaction, mutable),
      tapCause3((cause) => {
        if (!mutable.retry) return void_2;
        if (!hasInterruptsOnly(cause)) return sync3(() => clearTransaction(mutable));
        return restore(awaitPendingTransaction(mutable));
      }),
      // A body that recovers the txRetry interrupt succeeds with retry still set, so wait here too.
      tap3(() => mutable.retry ? restore(awaitPendingTransaction(mutable)) : void_2),
      exit2
    );
    return flatMap4(whileLoop2({
      while: () => !result4,
      body: () => {
        if (mutable.attempt > 1) {
          stampTransaction(mutable, clock.currentTimeMillisUnsafe());
        }
        return run4;
      },
      step(exit3) {
        if (mutable.retry || !isTransactionConsistent(mutable)) {
          mutable.attempt++;
          mutable.retryReason = mutable.retry ? "retry" : "conflict";
          return clearTransaction(mutable);
        }
        if (isSuccess4(exit3)) {
          commitTransaction(fiber3, mutable);
        }
        clearTransaction(mutable);
        completedTransactions.add(mutable);
        result4 = exit3;
      }
    }), () => result4);
  });
});
var completedTransactions = /* @__PURE__ */ new WeakSet();
var stampTransaction = (state, now) => {
  state.elapsedSincePrevious = now - state.now;
  state.now = now;
  state.elapsed = now - state.start;
};
var isTransactionConsistent = (state) => {
  for (const [ref, {
    version
  }] of state.journal) {
    if (ref.version !== version) {
      return false;
    }
  }
  return true;
};
var awaitPendingTransaction = (state) => {
  const refs = Array.from(state.journal.keys());
  return callbackNoSignal((resume) => {
    if (!isTransactionConsistent(state)) {
      return resume(void_2);
    }
    const key = {};
    const clearPending = () => {
      for (const clear of refs) {
        clear.pending.delete(key);
      }
    };
    const onCall = () => {
      clearPending();
      resume(void_2);
    };
    for (const ref of refs) {
      ref.pending.set(key, onCall);
    }
    return sync3(clearPending);
  }, refs);
};
function commitTransaction(fiber3, state) {
  for (const [ref, {
    value: value2,
    written
  }] of state.journal) {
    if (!written) continue;
    if (!Object.is(value2, ref.value)) {
      ref.version = ref.version + 1;
      ref.value = value2;
    }
    for (const pending of ref.pending.values()) {
      fiber3.currentDispatcher.scheduleTask(pending, 0);
    }
    ref.pending.clear();
  }
}
function clearTransaction(state) {
  state.retry = false;
  state.journal.clear();
}
var txRetry = /* @__PURE__ */ flatMap4(Transaction, (state) => {
  const mutable = state;
  mutable.retry = true;
  return interrupt2;
});
var effectify = (fn4, onError3, onSyncError) => (...args2) => callback2((resume) => {
  let synchronous = true;
  let pending;
  try {
    fn4(...args2, (err, result4) => {
      const effect2 = err ? onError3 ? suspend3(() => fail4(onError3(err, args2))) : fail4(err) : succeed5(result4);
      if (synchronous) {
        pending ??= effect2;
      } else {
        resume(effect2);
      }
    });
  } catch (err) {
    pending = onSyncError ? fail4(onSyncError(err, args2)) : die2(err);
  }
  synchronous = false;
  if (pending) {
    resume(pending);
  }
});
var satisfiesSuccessType2 = () => (effect2) => effect2;
var satisfiesErrorType2 = () => (effect2) => effect2;
var satisfiesServicesType2 = () => (effect2) => effect2;
var mapEager2 = mapEager;
var mapErrorEager2 = mapErrorEager;
var mapBothEager2 = mapBothEager;
var flatMapEager2 = flatMapEager;
var catchEager2 = catchEager;
var fnUntracedEager2 = fnUntracedEager;

// node_modules/effect/dist/internal/matcher.js
var TypeId13 = "~effect/Match/Matcher";
var TypeMatcherProto = {
  [TypeId13]: {
    _input: identity,
    _filters: identity,
    _remaining: identity,
    _result: identity,
    _return: identity,
    _args: identity
  },
  _tag: "TypeMatcher",
  add(_case) {
    return makeTypeMatcher(this.select, [...this.cases, _case], this.forwardArgs);
  },
  pipe() {
    return pipeArguments(this, arguments);
  }
};
function makeTypeMatcher(select, cases, forwardArgs) {
  const matcher = Object.create(TypeMatcherProto);
  matcher.select = select;
  matcher.cases = cases;
  matcher.forwardArgs = forwardArgs;
  return matcher;
}
var ValueMatcherProto = {
  [TypeId13]: {
    _input: identity,
    _filters: identity,
    _result: identity,
    _return: identity,
    _flavor: identity
  },
  _tag: "ValueMatcher",
  add(_case) {
    if (isSuccess2(this.value)) {
      return this;
    }
    if (_case._tag === "When" && _case.guard(this.provided) === true) {
      return makeValueMatcher(this.provided, succeed2(_case.evaluate(this.provided)));
    } else if (_case._tag === "Not" && _case.guard(this.provided) === false) {
      return makeValueMatcher(this.provided, succeed2(_case.evaluate(this.provided)));
    }
    return this;
  },
  pipe() {
    return pipeArguments(this, arguments);
  }
};
function makeValueMatcher(provided, value2) {
  const matcher = Object.create(ValueMatcherProto);
  matcher.provided = provided;
  matcher.value = value2;
  return matcher;
}
var makeWhen = (guard, evaluate2) => ({
  _tag: "When",
  guard,
  evaluate: evaluate2
});
var matches = (_case, input) => _case.guard(input) === (_case._tag === "When");
var type = () => makeTypeMatcher(identity, [], false);
var valueTags = /* @__PURE__ */ dual(2, (input, fields) => {
  const match6 = tagsExhaustive(fields)(type());
  return match6(input);
});
var discriminators = (field) => (fields) => {
  const predicate = makeWhen((arg) => arg != null && Object.hasOwn(fields, arg[field]) && fields[arg[field]] !== void 0, (data, ...args2) => fields[data[field]](data, ...args2));
  return (self) => self.add(predicate);
};
var discriminatorsExhaustive = (field) => (fields) => {
  const addCases = discriminators(field)(fields);
  return (matcher) => exhaustive(addCases(matcher));
};
var tagsExhaustive = /* @__PURE__ */ discriminatorsExhaustive("_tag");
var result3 = (self) => {
  if (self._tag === "ValueMatcher") {
    return self.value;
  }
  const forwardArgs = self.forwardArgs;
  const len = self.cases.length;
  if (len === 1) {
    const _case = self.cases[0];
    return (...args2) => {
      const input = self.select(...args2);
      if (matches(_case, input)) {
        return succeed2(forwardArgs ? _case.evaluate(input, ...args2) : _case.evaluate(input));
      }
      return fail2(input);
    };
  }
  return (...args2) => {
    const input = self.select(...args2);
    for (let i = 0; i < len; i++) {
      const _case = self.cases[i];
      if (matches(_case, input)) {
        return succeed2(forwardArgs ? _case.evaluate(input, ...args2) : _case.evaluate(input));
      }
    }
    return fail2(input);
  };
};
var getExhaustiveAbsurdErrorMessage = "effect/match/Match/exhaustive: absurd";
var exhaustive = (self) => {
  const toResult = result3(self);
  if (isResult2(toResult)) {
    if (isSuccess2(toResult)) {
      return toResult.success;
    }
    throw new Error(getExhaustiveAbsurdErrorMessage);
  }
  return (...args2) => {
    const result4 = toResult(...args2);
    if (isSuccess2(result4)) {
      return result4.success;
    }
    throw new Error(getExhaustiveAbsurdErrorMessage);
  };
};

// node_modules/effect/dist/Match.js
var valueTags2 = valueTags;

// src/workflow-vocabulary.ts
var workflowEntryPoints = [
  "default",
  "followup",
  "post-implement",
  "polish",
  "ci-only"
];
var workflowSteps = [
  "sync",
  "research",
  "plan-approval",
  "branch",
  "implement",
  "check",
  "docs",
  "fmt",
  "commit",
  "hickey-lowy",
  "police",
  "test",
  "create-pr",
  "ci",
  "evidence",
  "done"
];

// src/vocabulary-names.ts
var activeStatuses = ["idle", "working", "waiting"];
var workflowStatuses = [
  "idle",
  "running",
  "completed",
  "failed"
];
var workflowNames = ["do"];
var stepStatuses = ["passed", "failed", "skipped"];
var allJobOutcomes = [
  "completed",
  "failed",
  "cancelled",
  "escalated"
];
var jobOutcomeNames = [...allJobOutcomes];

// src/vocabularies.ts
function wire(value2) {
  return value2._tag;
}
function makeParser(names, constructors) {
  return (value2) => {
    const match6 = names.find((name) => name === value2);
    return match6 === void 0 ? none2() : some2(constructors[match6]());
  };
}
function makeVocabulary(names, constructors, invalid2) {
  const parse = makeParser(names, constructors);
  const valid = (value2) => {
    const parsed = parse(value2);
    return isNone2(parsed) ? fail2(invalid2(value2)) : succeed2(parsed.value);
  };
  return { parse, valid };
}
var ActiveStatus = Data_exports.taggedEnum();
var activeStatusCodec = makeVocabulary(
  activeStatuses,
  ActiveStatus,
  (value2) => `state: invalid active '${value2}'`
);
var WorkflowStatus = Data_exports.taggedEnum();
var workflowStatusCodec = makeVocabulary(
  workflowStatuses,
  WorkflowStatus,
  (value2) => `state: invalid status '${value2}'`
);
var WorkflowName = Data_exports.taggedEnum();
var workflowNameCodec = makeVocabulary(
  workflowNames,
  WorkflowName,
  (value2) => `state: invalid workflow '${value2}'`
);
var StepStatus = Data_exports.taggedEnum();
var stepStatusCodec = makeVocabulary(
  stepStatuses,
  StepStatus,
  (value2) => `state: invalid step status '${value2}'`
);
var JobOutcome = Data_exports.taggedEnum();
var jobOutcomeCodec = makeVocabulary(
  allJobOutcomes,
  JobOutcome,
  (value2) => `state: invalid job outcome '${value2}'`
);
var StepName = Data_exports.taggedEnum();
var stepNameCodec = makeVocabulary(
  workflowSteps,
  StepName,
  (name) => `state: unknown step '${name}'`
);
var pendingStepNameCodec = makeVocabulary(
  workflowSteps,
  StepName,
  (name) => `state: unknown pending step '${name}'`
);
var EntryPoint = Data_exports.taggedEnum();
var entryPointCodec = {
  parse: makeParser(workflowEntryPoints, EntryPoint)
};
var VcsKind = Data_exports.taggedEnum();
function parseVcsKind(value2) {
  switch (value2) {
    case "git":
      return VcsKind.git();
    case "jj":
      return VcsKind.jj();
    default:
      return VcsKind.unknown();
  }
}
var ForgeKind = Data_exports.taggedEnum();
function parseForgeKind(value2) {
  switch (value2) {
    case "github":
      return ForgeKind.github();
    case "bitbucket":
      return ForgeKind.bitbucket();
    default:
      return ForgeKind.unknown();
  }
}

// src/do/args.ts
function requiredNonEmpty(values) {
  const [value2, ...rest] = values;
  return value2 !== void 0 && value2 !== "" ? { value: value2, rest } : void 0;
}
function nonEmpty(value2) {
  return value2 === "" ? void 0 : value2;
}
function startsWith(prefix, value2) {
  return value2.startsWith(prefix);
}

// src/do/binaries.ts
var git = "git";
var jj = "jj";
var gh = "gh";

// src/do/outcome.ts
function errorText(error) {
  return error instanceof Error ? error.message : String(error);
}
function failText(message) {
  return failure(1, `${message}
`);
}
function failWithCode(code, message) {
  return failure(code, `${message}
`);
}
var Output = Data_exports.taggedEnum();
function captured(output) {
  return Output.Captured({ output });
}
var passthroughOutput = Output.Passthrough();
var success = {
  exit: 0,
  output: captured({ stdout: "", stderr: "", stderrFirst: false }),
  value: null
};
function withStdout(stdout) {
  return {
    exit: 0,
    output: captured({ stdout, stderr: "", stderrFirst: false }),
    value: null
  };
}
function withValue(value2, outcome) {
  return outcome.exit === 0 ? { ...outcome, value: value2 } : outcome;
}
function fromExec(result4) {
  return {
    exit: result4.code,
    value: null,
    output: captured({
      stdout: result4.stdout,
      stderr: result4.stderr,
      stderrFirst: false
    })
  };
}
function failure(code, message) {
  return {
    exit: code,
    value: null,
    output: captured({ stdout: "", stderr: message, stderrFirst: true })
  };
}
function passthrough2(code) {
  return { exit: code, output: passthroughOutput, value: null };
}
function append(first, second) {
  return {
    exit: first.exit !== 0 ? first.exit : second.exit,
    output: appendOutput(first.output, second.output),
    value: null
  };
}
function appendOutput(first, second) {
  if (Output.$is("Passthrough")(first) && Output.$is("Passthrough")(second))
    return passthroughOutput;
  if (Output.$is("Captured")(first) && Output.$is("Captured")(second)) {
    return captured({
      stdout: first.output.stdout + second.output.stdout,
      stderr: first.output.stderr + second.output.stderr,
      stderrFirst: first.output.stderrFirst || first.output.stdout === "" && second.output.stderrFirst
    });
  }
  return valueTags2(first, {
    Captured: (value2) => value2,
    Passthrough: () => second
  });
}

// src/do/sys.ts
import { readFileSync, realpathSync, statSync } from "node:fs";

// src/do/exec.ts
import { spawnSync } from "node:child_process";
var maxBuffer = 64 * 1024 * 1024;
function text(value2) {
  if (value2 == null) return "";
  return typeof value2 === "string" ? value2 : value2.toString("utf8");
}
function runProcess(options) {
  const base = {
    ...options.workspaceDir === null ? {} : { cwd: options.workspaceDir },
    ...options.input === void 0 ? {} : { input: Buffer.from(options.input, "utf8") }
  };
  if (options.inherit) {
    base.stdio = options.input === void 0 ? ["inherit", "inherit", "inherit"] : ["pipe", "inherit", "inherit"];
  } else {
    base.encoding = "utf8";
    base.maxBuffer = maxBuffer;
  }
  const result4 = spawnSync(options.command, options.args, base);
  return {
    status: result4.status,
    stdout: text(result4.stdout),
    stderr: text(result4.stderr),
    error: result4.error === void 0 ? null : errorText(result4.error)
  };
}
function exec(workspaceDir, command, args2, input) {
  return Effect_exports.sync(() => {
    const raw = runProcess({
      workspaceDir,
      command,
      args: args2,
      input,
      inherit: false
    });
    if (raw.error !== null)
      return {
        code: 1,
        stdout: raw.stdout,
        stderr: raw.stderr === "" ? raw.error : raw.stderr
      };
    return { code: raw.status ?? 1, stdout: raw.stdout, stderr: raw.stderr };
  });
}
function execInherit(workspaceDir, command, args2, input) {
  return Effect_exports.sync(() => {
    const raw = runProcess({
      workspaceDir,
      command,
      args: args2,
      input,
      inherit: true
    });
    return { code: raw.status ?? 1, error: raw.error };
  });
}
function execAt(workspaceDir, command, args2) {
  return exec(workspaceDir, command, args2);
}
function execInputAt(workspaceDir, command, args2, input) {
  return exec(workspaceDir, command, args2, input);
}
function execInheritAt(workspaceDir, command, args2) {
  return execInherit(workspaceDir, command, args2);
}

// src/do/sys.ts
var isDir = (path) => Effect_exports.sync(() => {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
});
function isEnoent(error) {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return false;
  }
  return error.code === "ENOENT";
}
var readUtf8 = (path) => Effect_exports.try({
  try: () => readFileSync(path, "utf8"),
  catch: (error) => error
});
var realpath = (path) => Effect_exports.try({
  try: () => realpathSync.native(path),
  catch: (error) => error
});
var getEnv = (key) => Effect_exports.sync(() => process.env[key] ?? "");
var cwd = () => Effect_exports.sync(() => process.cwd());
var bundleDir = () => Effect_exports.sync(
  () => import.meta.dirname ?? new URL(".", import.meta.url).pathname
);

// src/do/forge.ts
var ForgeOp = Data_exports.taggedEnum();
function forgeName(kind) {
  return wire(kind);
}
var operationNames = [
  "pr-view",
  "pr-create",
  "pr-edit",
  "pr-comment",
  "issue-view",
  "pr-checks"
];
var commandNames = ["detect", "supports", ...operationNames];
var availableOps = commandNames.join(", ");
function classifyUrl(url) {
  if (url.includes("github.com")) return ForgeKind.github();
  if (url.includes("bitbucket.")) return ForgeKind.bitbucket();
  return ForgeKind.unknown();
}
function parseForgeOp(args2) {
  const required = requiredNonEmpty(args2);
  if (required === void 0) {
    return fail2(
      "forge-op: no operation given\nUsage: forge-op <detect|supports|op> [args]\nOps: " + operationNames.join(" ")
    );
  }
  const { value: name, rest } = required;
  if (commandNames.includes(name)) {
    switch (name) {
      case "detect":
        return succeed2(ForgeOp.Detect());
      case "supports": {
        const operation = requiredNonEmpty(rest);
        if (operation === void 0) {
          return fail2(
            "forge-op: supports requires an operation (e.g. forge-op supports pr-create)"
          );
        }
        return succeed2(ForgeOp.Supports({ name: operation.value }));
      }
      case "pr-view":
        return succeed2(ForgeOp.PrView({ args: rest }));
      case "pr-create":
        return succeed2(ForgeOp.PrCreate({ args: rest }));
      case "pr-edit":
        return succeed2(ForgeOp.PrEdit({ args: rest }));
      case "pr-comment":
        return succeed2(ForgeOp.PrComment({ args: rest }));
      case "issue-view":
        return succeed2(ForgeOp.IssueView({ args: rest }));
      case "pr-checks":
        return succeed2(ForgeOp.PrChecks({ args: rest }));
      default:
        return fail2(unknownOperation(name));
    }
  }
  return fail2(unknownOperation(name));
}
function unknownOperation(name) {
  return "forge-op: unknown operation '" + name + "'\nAvailable: " + availableOps;
}
function supports(forge, operation) {
  return ForgeKind.$is("github")(forge) ? operationNames.includes(operation) : false;
}
function detectForge(override, fromState, remote) {
  if (override !== null) return parseForgeKind(override);
  if (fromState !== null) return parseForgeKind(fromState);
  return isSuccess2(remote) ? classifyUrl(remote.success) : ForgeKind.unknown();
}
var runForgeOp = Effect_exports.fn("Forge.runForgeOp")(function* (context3, operation) {
  return yield* valueTags2(operation, {
    Detect: () => Effect_exports.succeed(
      withValue(
        forgeName(context3.forge),
        withStdout(forgeName(context3.forge) + "\n")
      )
    ),
    Supports: (op) => Effect_exports.succeed(
      supports(context3.forge, op.name) ? success : failure(1, "")
    ),
    PrView: (op) => dispatch(context3, "pr-view", "pr", "view", op.args),
    PrCreate: (op) => dispatch(context3, "pr-create", "pr", "create", op.args),
    PrEdit: (op) => dispatch(context3, "pr-edit", "pr", "edit", op.args),
    PrComment: (op) => dispatch(context3, "pr-comment", "pr", "comment", op.args),
    IssueView: (op) => dispatch(context3, "issue-view", "issue", "view", op.args),
    PrChecks: (op) => dispatch(context3, "pr-checks", "pr", "checks", op.args)
  });
});
function dispatch(ctx, opName, command, subcommand, args2) {
  if (!ForgeKind.$is("github")(ctx.forge)) {
    return Effect_exports.succeed(
      failure(
        1,
        "forge-op: forge '" + forgeName(ctx.forge) + "' does not support '" + opName + "'\n        Bitbucket support is tracked in srid/agency#10.\n"
      )
    );
  }
  const jsonProjection = args2.includes("--json") && !args2.includes("--jq") && !args2.includes("--template");
  if (ctx.captureOutput) {
    return Effect_exports.gen(function* () {
      const result4 = yield* execAt(ctx.stateDir, gh, [
        command,
        subcommand,
        ...args2
      ]);
      if (result4.code !== 0) return fromExec(result4);
      if (jsonProjection) {
        let value2;
        try {
          value2 = JSON.parse(result4.stdout);
        } catch {
          return failure(
            1,
            "forge-op: gh returned invalid JSON for '" + opName + "'\n"
          );
        }
        return withValue(value2, fromExec(result4));
      }
      return fromExec(result4);
    });
  }
  return Effect_exports.gen(function* () {
    const result4 = yield* execInheritAt(ctx.stateDir, gh, [
      command,
      subcommand,
      ...args2
    ]);
    if (result4.error !== null) {
      return failure(
        1,
        "forge-op: gh failed to spawn: " + result4.error + "\n"
      );
    }
    return passthrough2(result4.code);
  });
}

// src/do/context.ts
function stateCorruptError(label, error, remedy) {
  return `${label}: workflow state store is corrupt or unreadable \u2014 ${error}; ${remedy}`;
}

// src/do/iso.ts
function canonicalIso(date) {
  return date.toISOString().replace(/\.\d{3}Z$/, "Z");
}
function nowIso() {
  return canonicalIso(/* @__PURE__ */ new Date());
}
function formatEpochIso(epoch) {
  return canonicalIso(new Date(epoch * 1e3));
}
function isCanonicalIso(value2) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(value2)) return false;
  const date = new Date(value2);
  return !Number.isNaN(date.valueOf()) && canonicalIso(date) === value2;
}
function isoToEpoch(value2) {
  if (!isCanonicalIso(value2))
    return fail2(`invalid timestamp '${value2}'`);
  return succeed2(Math.floor(new Date(value2).valueOf() / 1e3));
}

// src/do/state-store.ts
import { createHash } from "node:crypto";
import { mkdirSync, realpathSync as realpathSync2, statSync as statSync2 } from "node:fs";
import { homedir } from "node:os";
import { performance as performance2 } from "node:perf_hooks";
import { dirname, join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
var UPSERT_SQL = "INSERT INTO run(workspace_path, state_json) VALUES (?, ?) ON CONFLICT(workspace_path) DO UPDATE SET state_json = excluded.state_json";
var SCHEMA_SQL = "CREATE TABLE IF NOT EXISTS run (workspace_path TEXT PRIMARY KEY, state_json TEXT NOT NULL) STRICT";
var BUSY_TIMEOUT_MS = 5e3;
var WAL_RETRY_DELAY_MS = 10;
var sleepBuffer = new Int32Array(new SharedArrayBuffer(4));
function runImmediate(db, options, body) {
  try {
    db.exec("BEGIN IMMEDIATE");
  } catch (error) {
    if (!options.wrapBegin) throw error;
    throw new Error(
      `state: unable to begin mutation at ${options.dbPath}; another mutation may be running or the WAL is contended: ${errorText(error)}`,
      { cause: error }
    );
  }
  try {
    const result4 = body();
    db.exec("COMMIT");
    return result4;
  } catch (error) {
    try {
      db.exec("ROLLBACK");
    } catch (rollbackError) {
      throw new Error(
        `state: ${options.failure} failed at ${options.dbPath}: ${errorText(error)}; rollback failed: ${errorText(rollbackError)}`,
        { cause: error }
      );
    }
    throw error;
  }
}
function stateLocation(root, workspace) {
  const workspacePath = realpathSync2.native(workspace);
  const configured = root || process.env.AGENCY_STATE_DIR;
  const agentRoot = process.env.PI_CODING_AGENT_DIR;
  const home = homedir();
  const fallback = process.platform === "win32" ? join(
    process.env.LOCALAPPDATA || join(home, "AppData", "Local"),
    "omp",
    "agency"
  ) : process.platform === "darwin" ? join(home, "Library", "Application Support", "omp", "agency") : join(
    process.env.XDG_STATE_HOME || join(home, ".local", "state"),
    "omp",
    "agency"
  );
  const directory = resolve(
    configured || (agentRoot ? join(agentRoot, "agency") : fallback)
  );
  const filename = `${createHash("sha256").update(workspacePath).digest("hex")}.db`;
  return { dbPath: join(directory, filename), workspacePath };
}
function pragmaValue(db, statement, field) {
  const row = db.prepare(statement).get();
  return row?.[field];
}
function isSqliteBusy(error) {
  if (typeof error !== "object" || error === null || !("errcode" in error))
    return false;
  return typeof error.errcode === "number" && (error.errcode & 255) === 5;
}
function sleepSync(ms) {
  Atomics.wait(sleepBuffer, 0, 0, ms);
}
function enableWal(db, dbPath) {
  const deadline = performance2.now() + BUSY_TIMEOUT_MS;
  db.exec("PRAGMA busy_timeout = 0");
  for (; ; ) {
    let journalMode;
    try {
      journalMode = pragmaValue(
        db,
        "PRAGMA journal_mode = WAL",
        "journal_mode"
      );
    } catch (error) {
      if (!isSqliteBusy(error) || performance2.now() >= deadline) throw error;
      sleepSync(
        Math.min(WAL_RETRY_DELAY_MS, Math.max(1, deadline - performance2.now()))
      );
      continue;
    }
    if (typeof journalMode === "string" && journalMode.toLowerCase() === "wal") {
      db.exec(`PRAGMA busy_timeout = ${BUSY_TIMEOUT_MS}`);
      return;
    }
    throw new Error(`state: SQLite WAL mode unavailable at ${dbPath}`);
  }
}
function pathExists(path) {
  try {
    statSync2(path);
    return true;
  } catch (error) {
    if (isEnoent(error)) return false;
    throw error;
  }
}
function schemaVersion(db) {
  const value2 = pragmaValue(db, "PRAGMA user_version", "user_version");
  return typeof value2 === "number" ? value2 : 0;
}
function openState(location, create) {
  if (create)
    mkdirSync(dirname(location.dbPath), { recursive: true, mode: 448 });
  const db = new DatabaseSync(location.dbPath, { readOnly: !create });
  try {
    db.exec(`PRAGMA busy_timeout = ${BUSY_TIMEOUT_MS}`);
    const version = schemaVersion(db);
    if (version !== 1 && (version > 1 || !create))
      throw new Error(
        `state: unsupported schema version ${version} at ${location.dbPath}`
      );
    if (!create) return db;
    enableWal(db, location.dbPath);
    db.exec("PRAGMA synchronous = FULL");
    if (version < 1) {
      runImmediate(
        db,
        {
          dbPath: location.dbPath,
          failure: "schema initialization",
          wrapBegin: false
        },
        () => {
          const currentVersion = schemaVersion(db);
          if (currentVersion === 0) {
            db.exec(SCHEMA_SQL);
            db.exec("PRAGMA user_version = 1");
          } else if (currentVersion !== 1) {
            throw new Error(
              `state: unsupported schema version ${currentVersion} at ${location.dbPath}`
            );
          }
        }
      );
    }
    return db;
  } catch (error) {
    try {
      db.close();
    } catch {
    }
    throw error;
  }
}
function readRow(db, workspacePath) {
  const row = db.prepare("SELECT state_json FROM run WHERE workspace_path = ?").get(workspacePath);
  if (row === void 0) return null;
  const value2 = row.state_json;
  if (typeof value2 === "string") return value2;
  const kind = value2 === null ? "NULL" : value2 instanceof Uint8Array ? "BLOB" : typeof value2;
  throw new Error(
    `corrupt state row for workspace ${workspacePath}: state_json is not TEXT (got ${kind})`
  );
}
var stateStoreImpl = {
  resolve: stateLocation,
  read(location) {
    let db;
    try {
      if (!pathExists(location.dbPath)) return null;
      db = openState(location, false);
      return readRow(db, location.workspacePath);
    } catch (error) {
      throw new Error(
        `state: cannot read ${location.dbPath}: ${errorText(error)}`,
        { cause: error }
      );
    } finally {
      db?.close();
    }
  },
  write(location, json) {
    const db = openState(location, true);
    try {
      runImmediate(
        db,
        { dbPath: location.dbPath, failure: "write", wrapBegin: false },
        () => {
          db.prepare(UPSERT_SQL).run(location.workspacePath, json);
        }
      );
    } finally {
      db.close();
    }
  },
  withTransaction(location, action) {
    const db = openState(location, true);
    try {
      return runImmediate(
        db,
        { dbPath: location.dbPath, failure: "transaction", wrapBegin: true },
        () => {
          const tx2 = {
            resolve: stateLocation,
            read(txLocation) {
              if (txLocation.dbPath !== location.dbPath)
                throw new Error(
                  `state: transaction bound to ${location.dbPath}; cannot read ${txLocation.dbPath}`
                );
              return readRow(db, txLocation.workspacePath);
            },
            write(txLocation, json) {
              if (txLocation.dbPath !== location.dbPath)
                throw new Error(
                  `state: transaction bound to ${location.dbPath}; cannot write ${txLocation.dbPath}`
                );
              db.prepare(UPSERT_SQL).run(txLocation.workspacePath, json);
            },
            withTransaction(txLocation) {
              throw new Error(
                `state: nested transaction at ${txLocation.dbPath}`
              );
            }
          };
          return action(tx2);
        }
      );
    } finally {
      db.close();
    }
  }
};
var StateStore = class extends Context_exports.Service()(
  "agency/StateStore"
) {
};
var StateStoreLive = Layer_exports.succeed(StateStore, stateStoreImpl);

// src/do/state.ts
var maxPersistedSteps = 64;
function stepHistoryLimitError(condition) {
  return `state: step history limit (${maxPersistedSteps}) ${condition}`;
}
function boundedStepValues(values) {
  return values.length > maxPersistedSteps ? fail2(stepHistoryLimitError("exceeded")) : succeed2(values);
}
var maxPersistedJobs = 32;
function jobLimitError(condition) {
  return `state: job ledger limit (${maxPersistedJobs}) ${condition}`;
}
function boundedJobValues(values) {
  return values.length > maxPersistedJobs ? fail2(jobLimitError("exceeded")) : succeed2(values);
}
var knownFields = {
  workflow: (state) => some2(wire(state.workflow)),
  startedAt: (state) => some2(state.startedAt),
  active: (state) => some2(wire(state.active)),
  status: (state) => some2(wire(state.status)),
  steps: (state) => some2(state.steps.map(stepJson)),
  pendingStep: (state) => map(state.pendingStep, pendingJson),
  // An empty jobs ledger stays absent, mirroring pendingStep.
  jobs: (state) => state.jobs.length === 0 ? none2() : some2(state.jobs.map(jobJson))
};
var knownFieldOrder = Object.keys(knownFields);
function isKnownKey(key) {
  return Object.hasOwn(knownFields, key);
}
var noVcsBaseValue = "no-vcs";
var emptyState = {
  workflow: WorkflowName.do(),
  startedAt: "",
  active: ActiveStatus.idle(),
  status: WorkflowStatus.idle(),
  steps: [],
  pendingStep: none2(),
  jobs: [],
  extras: /* @__PURE__ */ new Map()
};
function initState(startedAt) {
  return {
    ...emptyState,
    startedAt,
    active: ActiveStatus.working(),
    status: WorkflowStatus.running(),
    steps: [],
    jobs: [],
    extras: /* @__PURE__ */ new Map()
  };
}
function asObject(value2) {
  return typeof value2 === "object" && value2 !== null && !Array.isArray(value2) ? some2(value2) : none2();
}
function asArray(value2) {
  return Array.isArray(value2) ? some2(value2) : none2();
}
function asString(value2) {
  return typeof value2 === "string" ? some2(value2) : none2();
}
function stringValue(key, object) {
  if (!(key in object)) return succeed2(none2());
  const text2 = asString(object[key]);
  return isNone2(text2) ? fail2(`state: field '${key}' must be a string`) : succeed2(text2);
}
function requiredString(key, object) {
  const value2 = stringValue(key, object);
  if (isFailure2(value2)) return fail2(value2.failure);
  return isNone2(value2.success) ? fail2(`state: field '${key}' must be a string`) : succeed2(value2.success.value);
}
function optionalString(key, fallback, object) {
  const value2 = stringValue(key, object);
  if (isFailure2(value2)) return fail2(value2.failure);
  return succeed2(getOrElse(value2.success, () => fallback));
}
function firstDuplicate(values) {
  const seen2 = /* @__PURE__ */ new Set();
  for (const value2 of values) {
    if (seen2.has(value2)) return some2(value2);
    seen2.add(value2);
  }
  return none2();
}
function tagOf(value2) {
  if (typeof value2 !== "object" || value2 === null || !("_tag" in value2))
    return void 0;
  return typeof value2._tag === "string" ? value2._tag : void 0;
}
function validStep(step) {
  const nameTag = tagOf(step.name);
  const name = nameTag === void 0 ? fail2(`state: unknown step '${String(step.name)}'`) : stepNameCodec.valid(nameTag);
  if (isFailure2(name)) return fail2(name.failure);
  const statusTag = tagOf(step.status);
  const status = statusTag === void 0 ? fail2(`state: invalid step status '${String(step.status)}'`) : stepStatusCodec.valid(statusTag);
  if (isFailure2(status)) return fail2(status.failure);
  return StepStatus.$is("skipped")(status.success) && isNone2(step.reason) ? fail2(
    `state: step '${name.success._tag}' is skipped but has no reason \u2014 record why it did not run`
  ) : succeed2(step);
}
function parseStep(value2) {
  const object = asObject(value2);
  if (isNone2(object))
    return fail2("state: each step must be an object");
  const fields = object.value;
  const name = requiredString("name", fields);
  if (isFailure2(name)) return fail2(name.failure);
  const named = stepNameCodec.valid(name.success);
  if (isFailure2(named)) return fail2(named.failure);
  const statusText = requiredString("status", fields);
  if (isFailure2(statusText)) return fail2(statusText.failure);
  const status = stepStatusCodec.valid(statusText.success);
  if (isFailure2(status)) return fail2(status.failure);
  const verification = requiredString("verification", fields);
  if (isFailure2(verification)) return fail2(verification.failure);
  const startedAt = requiredString("startedAt", fields);
  if (isFailure2(startedAt)) return fail2(startedAt.failure);
  const completedAt = requiredString("completedAt", fields);
  if (isFailure2(completedAt)) return fail2(completedAt.failure);
  const reason = stringValue("reason", fields);
  if (isFailure2(reason)) return fail2(reason.failure);
  return validStep({
    name: named.success,
    status: status.success,
    verification: verification.success,
    startedAt: startedAt.success,
    completedAt: completedAt.success,
    reason: reason.success
  });
}
function parsePending(value2) {
  const object = asObject(value2);
  if (isNone2(object))
    return fail2("state: pendingStep must be an object");
  const fields = object.value;
  const name = requiredString("name", fields);
  if (isFailure2(name)) return fail2(name.failure);
  const parsedName = pendingStepNameCodec.valid(name.success);
  if (isFailure2(parsedName)) return fail2(parsedName.failure);
  const startedAt = requiredString("startedAt", fields);
  if (isFailure2(startedAt)) return fail2(startedAt.failure);
  return succeed2({
    name: parsedName.success,
    startedAt: startedAt.success
  });
}
function parseJob(value2) {
  const object = asObject(value2);
  if (isNone2(object))
    return fail2("state: each job must be an object");
  const fields = object.value;
  const id = requiredString("id", fields);
  if (isFailure2(id)) return fail2(id.failure);
  const name = requiredString("name", fields);
  if (isFailure2(name)) return fail2(name.failure);
  const step = requiredString("step", fields);
  if (isFailure2(step)) return fail2(step.failure);
  const startedAt = requiredString("startedAt", fields);
  if (isFailure2(startedAt)) return fail2(startedAt.failure);
  const deadline = stringValue("deadline", fields);
  if (isFailure2(deadline)) return fail2(deadline.failure);
  const finishedAt = stringValue("finishedAt", fields);
  if (isFailure2(finishedAt)) return fail2(finishedAt.failure);
  const outcomeValue2 = stringValue("outcome", fields);
  if (isFailure2(outcomeValue2)) return fail2(outcomeValue2.failure);
  const verification = stringValue("verification", fields);
  if (isFailure2(verification)) return fail2(verification.failure);
  let finished;
  if (isNone2(finishedAt.success) && isNone2(outcomeValue2.success) && isNone2(verification.success)) {
    finished = none2();
  } else if (isNone2(finishedAt.success) && isNone2(outcomeValue2.success) && isSome2(verification.success)) {
    return fail2(
      `state: job '${id.success}' verification requires a finished job`
    );
  } else if (isSome2(finishedAt.success) && isSome2(outcomeValue2.success)) {
    const outcome = jobOutcomeCodec.valid(outcomeValue2.success.value);
    if (isFailure2(outcome)) return fail2(outcome.failure);
    finished = some2({
      finishedAt: finishedAt.success.value,
      outcome: outcome.success,
      verification: verification.success
    });
  } else {
    return fail2(
      `state: job '${id.success}' must record finishedAt and outcome together`
    );
  }
  const named = validateJobFields({
    id: id.success,
    name: name.success,
    step: succeed2(step.success),
    startedAt: startedAt.success,
    finishedAt: map(finished, (record) => record.finishedAt)
  });
  if (isFailure2(named)) return fail2(named.failure);
  return succeed2({
    id: id.success,
    name: name.success,
    step: named.success,
    startedAt: startedAt.success,
    deadline: deadline.success,
    finished
  });
}
function validateJobFields(fields) {
  if (fields.id === "") return fail2("state: job id must be non-empty");
  if (fields.name === "")
    return fail2("state: job name must be non-empty");
  if (isFailure2(fields.step)) return fail2(fields.step.failure);
  const named = stepNameCodec.valid(fields.step.success);
  if (isFailure2(named)) return fail2(named.failure);
  if (!isCanonicalIso(fields.startedAt))
    return fail2(`state: invalid timestamp '${fields.startedAt}'`);
  if (isSome2(fields.finishedAt)) {
    const finishedAt = fields.finishedAt.value;
    if (!isCanonicalIso(finishedAt))
      return fail2(`state: invalid timestamp '${finishedAt}'`);
    if (finishedAt < fields.startedAt)
      return fail2(
        `state: job '${fields.id}' finishedAt '${finishedAt}' precedes startedAt '${fields.startedAt}'`
      );
  }
  return succeed2(named.success);
}
function validJob(job) {
  const stepTag = tagOf(job.step);
  const step = stepTag === void 0 ? fail2(`state: unknown step '${String(job.step)}'`) : succeed2(stepTag);
  const valid = validateJobFields({
    id: job.id,
    name: job.name,
    step,
    startedAt: job.startedAt,
    finishedAt: map(job.finished, (record) => record.finishedAt)
  });
  return isFailure2(valid) ? fail2(valid.failure) : succeed2(void 0);
}
function validateUnfinishedIds(jobs) {
  const duplicate = firstDuplicate(
    jobs.filter((job) => !jobFinished(job)).map((job) => job.id)
  );
  return isNone2(duplicate) ? succeed2(void 0) : fail2(`state: duplicate unfinished job id '${duplicate.value}'`);
}
function parseState(source) {
  let json;
  try {
    json = JSON.parse(source);
  } catch (error) {
    return fail2(error instanceof Error ? error.message : String(error));
  }
  const object = asObject(json);
  if (isNone2(object))
    return fail2("state: top-level value must be an object");
  const fields = object.value;
  const workflowText = optionalString("workflow", "do", fields);
  if (isFailure2(workflowText)) return fail2(workflowText.failure);
  const workflow = workflowNameCodec.valid(workflowText.success);
  if (isFailure2(workflow)) return fail2(workflow.failure);
  const startedAt = optionalString("startedAt", "", fields);
  if (isFailure2(startedAt)) return fail2(startedAt.failure);
  const activeText = optionalString("active", "idle", fields);
  if (isFailure2(activeText)) return fail2(activeText.failure);
  const active = activeStatusCodec.valid(activeText.success);
  if (isFailure2(active)) return fail2(active.failure);
  const statusText = optionalString("status", "idle", fields);
  if (isFailure2(statusText)) return fail2(statusText.failure);
  const status = workflowStatusCodec.valid(statusText.success);
  if (isFailure2(status)) return fail2(status.failure);
  let steps = [];
  if ("steps" in fields) {
    const values = asArray(fields["steps"]);
    if (isNone2(values))
      return fail2("state: field 'steps' must be an array");
    const bounded = boundedStepValues(values.value);
    if (isFailure2(bounded)) return fail2(bounded.failure);
    const parsed = all(bounded.success.map(parseStep));
    if (isFailure2(parsed)) return fail2(parsed.failure);
    steps = parsed.success;
  }
  let pendingStep = none2();
  if ("pendingStep" in fields && fields["pendingStep"] !== null) {
    const parsed = parsePending(fields["pendingStep"]);
    if (isFailure2(parsed)) return fail2(parsed.failure);
    pendingStep = some2(parsed.success);
  }
  let jobs = [];
  if ("jobs" in fields) {
    const values = asArray(fields["jobs"]);
    if (isNone2(values))
      return fail2("state: field 'jobs' must be an array");
    const bounded = boundedJobValues(values.value);
    if (isFailure2(bounded)) return fail2(bounded.failure);
    const parsed = all(bounded.success.map(parseJob));
    if (isFailure2(parsed)) return fail2(parsed.failure);
    const unique = validateUnfinishedIds(parsed.success);
    if (isFailure2(unique)) return fail2(unique.failure);
    jobs = parsed.success;
  }
  const extras = /* @__PURE__ */ new Map();
  for (const key of Object.keys(fields)) {
    if (!isKnownKey(key)) extras.set(key, fields[key]);
  }
  return succeed2({
    workflow: workflow.success,
    startedAt: startedAt.success,
    active: active.success,
    status: status.success,
    steps,
    pendingStep,
    jobs,
    extras
  });
}
function stepJson(step) {
  const base = {
    name: wire(step.name),
    status: wire(step.status),
    verification: step.verification,
    startedAt: step.startedAt,
    completedAt: step.completedAt
  };
  if (isSome2(step.reason)) base["reason"] = step.reason.value;
  return base;
}
function pendingJson(pending) {
  return { name: wire(pending.name), startedAt: pending.startedAt };
}
function jobJson(job) {
  const base = {
    id: job.id,
    name: job.name,
    step: wire(job.step),
    startedAt: job.startedAt
  };
  if (isSome2(job.deadline)) base["deadline"] = job.deadline.value;
  if (isSome2(job.finished)) {
    const finished = job.finished.value;
    base["finishedAt"] = finished.finishedAt;
    base["outcome"] = wire(finished.outcome);
    if (isSome2(finished.verification))
      base["verification"] = finished.verification.value;
  }
  return base;
}
function encodeState(state) {
  const encoded = {};
  for (const key of knownFieldOrder) {
    const value2 = knownFields[key](state);
    if (isSome2(value2)) encoded[key] = value2.value;
  }
  for (const key of [...state.extras.keys()].sort()) {
    Object.defineProperty(encoded, key, {
      value: state.extras.get(key),
      enumerable: true,
      configurable: true,
      writable: true
    });
  }
  return encoded;
}
function stringifyState(state) {
  return JSON.stringify(encodeState(state));
}
function stateGetJson(key, state) {
  return isKnownKey(key) ? knownFields[key](state) : fromUndefinedOr(state.extras.get(key));
}
function stateGet(key, state) {
  const value2 = stateGetJson(key, state);
  return isSome2(value2) && typeof value2.value === "string" ? value2.value : "";
}
function completionClaim(key, value2, state) {
  const blocking = unfinishedJobs(state);
  return blocking.length === 0 ? succeed2(void 0) : fail2(
    `state: unfinished job(s) block set ${key}=${value2}: ${jobIdList(blocking)} \u2014 resolve with job-end first`
  );
}
function setField(key, value2, state) {
  const stringField = () => {
    const text2 = asString(value2);
    return isNone2(text2) ? fail2(`state: field '${key}' must be a string`) : succeed2(text2.value);
  };
  switch (key) {
    case "workflow": {
      const text2 = stringField();
      if (isFailure2(text2)) return fail2(text2.failure);
      const workflow = workflowNameCodec.valid(text2.success);
      if (isFailure2(workflow)) return fail2(workflow.failure);
      return succeed2({ ...state, workflow: workflow.success });
    }
    case "startedAt": {
      const text2 = stringField();
      if (isFailure2(text2)) return fail2(text2.failure);
      return succeed2({ ...state, startedAt: text2.success });
    }
    case "active": {
      const text2 = stringField();
      if (isFailure2(text2)) return fail2(text2.failure);
      const active = activeStatusCodec.valid(text2.success);
      if (isFailure2(active)) return fail2(active.failure);
      if (ActiveStatus.$is("idle")(active.success)) {
        const claim = completionClaim(key, text2.success, state);
        if (isFailure2(claim)) return fail2(claim.failure);
      }
      return succeed2({ ...state, active: active.success });
    }
    case "status": {
      const text2 = stringField();
      if (isFailure2(text2)) return fail2(text2.failure);
      const status = workflowStatusCodec.valid(text2.success);
      if (isFailure2(status)) return fail2(status.failure);
      if (WorkflowStatus.$is("completed")(status.success)) {
        const claim = completionClaim(key, text2.success, state);
        if (isFailure2(claim)) return fail2(claim.failure);
      }
      return succeed2({ ...state, status: status.success });
    }
    case "steps": {
      const values = asArray(value2);
      if (isNone2(values))
        return fail2("state: field 'steps' must be an array");
      const bounded = boundedStepValues(values.value);
      if (isFailure2(bounded)) return fail2(bounded.failure);
      const steps = all(bounded.success.map(parseStep));
      if (isFailure2(steps)) return fail2(steps.failure);
      return succeed2({ ...state, steps: steps.success });
    }
    case "pendingStep": {
      if (value2 === null)
        return succeed2({ ...state, pendingStep: none2() });
      const pending = parsePending(value2);
      if (isFailure2(pending)) return fail2(pending.failure);
      return succeed2({
        ...state,
        pendingStep: some2(pending.success)
      });
    }
    case "jobs":
      return fail2(
        "state: field 'jobs' is read-only \u2014 use job-start and job-end"
      );
    default: {
      const extras = new Map(state.extras);
      extras.set(key, value2);
      return succeed2({ ...state, extras });
    }
  }
}
function jobFinished(job) {
  return isSome2(job.finished);
}
function unfinishedJobs(state) {
  return state.jobs.filter((job) => !jobFinished(job));
}
function unfinishedJobWithId(jobId, job) {
  return !jobFinished(job) && job.id === jobId;
}
function jobIdList(jobs) {
  return jobs.map((job) => `'${job.id}'`).join(", ");
}
function appendStep(step, state) {
  const valid = validStep(step);
  if (isFailure2(valid)) return fail2(valid.failure);
  return state.steps.length >= maxPersistedSteps ? fail2(stepHistoryLimitError("reached")) : succeed2({ ...state, steps: [...state.steps, step] });
}
var Deadline = Data_exports.taggedEnum();
function parseDeadline(job) {
  if (isNone2(job.deadline)) return Deadline.none();
  const raw = job.deadline.value;
  const epoch = isoToEpoch(raw);
  return isFailure2(epoch) ? Deadline.unparsable({ raw }) : Deadline.epoch({ epoch: epoch.success });
}
var DeadlineStatus = Data_exports.taggedEnum();
function deadlineStatus(nowEpoch, job) {
  return valueTags2(parseDeadline(job), {
    none: () => DeadlineStatus.None(),
    unparsable: (value2) => DeadlineStatus.Unparsable({ raw: value2.raw }),
    epoch: (value2) => value2.epoch < nowEpoch ? DeadlineStatus.Stalled() : DeadlineStatus.Ok()
  });
}
function appendJob(job, state) {
  const valid = validJob(job);
  if (isFailure2(valid)) return fail2(valid.failure);
  if (state.jobs.some((existing) => unfinishedJobWithId(job.id, existing)))
    return fail2(`state: job '${job.id}' already running`);
  if (state.jobs.length < maxPersistedJobs)
    return succeed2({ ...state, jobs: [...state.jobs, job] });
  const room = makeJobRoom(state.jobs);
  return room.length >= maxPersistedJobs ? fail2(jobLimitError("reached")) : succeed2({ ...state, jobs: [...room, job] });
}
function makeJobRoom(jobs) {
  let current = jobs;
  while (current.length >= maxPersistedJobs) {
    const index = current.findIndex(jobFinished);
    if (index < 0) return current;
    current = [...current.slice(0, index), ...current.slice(index + 1)];
  }
  return current;
}
function finishNeedsClamp(job, completedAt) {
  return completedAt < job.startedAt;
}
function resolveJob(jobId, outcome, verification, completedAt, state) {
  const index = state.jobs.findIndex((job2) => unfinishedJobWithId(jobId, job2));
  if (index < 0) return fail2(`state: no unfinished job '${jobId}'`);
  if (!JobOutcome.$is("completed")(outcome) && (isNone2(verification) || verification.value === ""))
    return fail2(
      `state: job '${jobId}' outcome '${wire(outcome)}' requires a recorded reason (verification)`
    );
  const job = state.jobs[index];
  if (job === void 0)
    return fail2(`state: no unfinished job '${jobId}'`);
  const finishedAt = finishNeedsClamp(job, completedAt) ? job.startedAt : completedAt;
  const jobs = [...state.jobs];
  jobs[index] = {
    ...job,
    finished: some2({ finishedAt, outcome, verification })
  };
  return succeed2({ ...state, jobs });
}
function startPending(pending, state) {
  return { ...state, pendingStep: some2(pending) };
}
function finishPending(state) {
  return { ...state, pendingStep: none2() };
}
function finishWorkflow(status, state) {
  return { ...state, active: ActiveStatus.idle(), status };
}
var resolveStore = Effect_exports.fn("State.resolveStore")(function* (workspace) {
  const store = yield* StateStore;
  return store.resolve(
    getOrNull(workspace.stateRoot),
    workspace.stateDir
  );
});
var readState = Effect_exports.fn("State.readState")(function* (ctx) {
  const store = yield* StateStore;
  return yield* Effect_exports.sync(() => {
    try {
      const source = store.read(ctx.store);
      if (source === null) return succeed2(none2());
      const parsed = parseState(source);
      return isFailure2(parsed) ? fail2(
        `state: cannot parse ${ctx.store.dbPath}: ${parsed.failure}`
      ) : succeed2(some2(parsed.success));
    } catch (error) {
      return fail2(errorText(error));
    }
  });
});
var withStateTransaction = Effect_exports.fn("State.withStateTransaction")(
  function* (ctx, action) {
    const store = yield* StateStore;
    return yield* Effect_exports.sync(() => {
      try {
        return succeed2(
          store.withTransaction(
            ctx.store,
            (tx2) => Effect_exports.runSync(Effect_exports.provideService(action, StateStore, tx2))
          )
        );
      } catch (error) {
        return fail2(errorText(error));
      }
    });
  }
);
var writeState = Effect_exports.fn("State.writeState")(function* (ctx, state) {
  const store = yield* StateStore;
  yield* Effect_exports.sync(() => {
    store.write(ctx.store, stringifyState(state));
  });
});
function storePath(ctx) {
  return ctx.store.dbPath;
}
function legacyStatePath(workspace) {
  return `${workspace}/.do-results.json`;
}
var readLegacyState = Effect_exports.fn("State.readLegacyState")(function* (workspace) {
  const path = legacyStatePath(workspace);
  return yield* Effect_exports.catchDefect(
    Effect_exports.match(readUtf8(path), {
      onSuccess: (source) => {
        const parsed = parseState(source);
        return isFailure2(parsed) ? fail2(`state: cannot parse ${path}: ${parsed.failure}`) : succeed2(some2(parsed.success));
      },
      onFailure: (error) => isEnoent(error) ? succeed2(none2()) : fail2(errorText(error))
    }),
    (defect) => Effect_exports.succeed(fail2(errorText(defect)))
  );
});

// src/do/vcs.ts
var Dirty = Data_exports.taggedEnum();
var VcsOp = Data_exports.taggedEnum();
var operationNames2 = [
  "detect",
  "fetch",
  "remote-url",
  "head-revision",
  "head-commit-sha",
  "default-branch",
  "current-branch",
  "base",
  "dirty",
  "working-copy-status",
  "diff-range",
  "diff-names",
  "diff-stat",
  "new-files",
  "log-range",
  "log-head",
  "branch",
  "commit",
  "push",
  "fix-commit",
  "refresh-default-branch",
  "fast-forward-if-safe"
];
var availableOps2 = operationNames2.join(", ");
function vcsName(kind) {
  return wire(kind);
}
function detectVcs(override, fromState, jjPresent, gitPresent) {
  if (override !== null) return parseVcsKind(override);
  if (fromState !== null) return parseVcsKind(fromState);
  if (jjPresent) return VcsKind.jj();
  if (gitPresent) return VcsKind.git();
  return VcsKind.unknown();
}
function parseVcsOp(args2) {
  const required = requiredNonEmpty(args2);
  if (required === void 0) return fail2(unknownOperation2(""));
  const { value: name, rest } = required;
  if (!operationNames2.includes(name))
    return fail2(unknownOperation2(name));
  switch (name) {
    case "detect":
      return succeed2(VcsOp.Detect());
    case "fetch":
      return succeed2(VcsOp.Fetch());
    case "remote-url":
      return succeed2(VcsOp.RemoteUrl());
    case "head-revision":
      return succeed2(VcsOp.HeadRevision());
    case "head-commit-sha":
      return succeed2(VcsOp.HeadCommitSha());
    case "default-branch":
      return succeed2(VcsOp.DefaultBranch());
    case "current-branch":
      return succeed2(VcsOp.CurrentBranch());
    case "base":
      return succeed2(VcsOp.Base());
    case "dirty":
      return succeed2(VcsOp.Dirty());
    case "working-copy-status":
      return succeed2(VcsOp.WorkingCopyStatus());
    case "diff-range":
      return succeed2(VcsOp.DiffRange({ paths: rest }));
    case "diff-names":
      return succeed2(VcsOp.DiffNames({ paths: rest }));
    case "diff-stat":
      return succeed2(VcsOp.DiffStat({ paths: rest }));
    case "new-files":
      return succeed2(VcsOp.NewFiles({ paths: rest }));
    case "log-range":
      return succeed2(VcsOp.LogRange({ paths: rest }));
    case "log-head":
      return succeed2(VcsOp.LogHead());
    case "branch": {
      const branchName = requiredNonEmpty(rest);
      if (branchName === void 0) {
        return fail2("vcs-op branch: branch name required");
      }
      return succeed2(VcsOp.Branch({ name: branchName.value }));
    }
    case "commit": {
      const message = requiredNonEmpty(rest);
      if (message === void 0) {
        return fail2("vcs-op commit: commit message required");
      }
      return succeed2(
        VcsOp.Commit({ message: message.value, paths: message.rest })
      );
    }
    case "push":
      return succeed2(VcsOp.Push({ ref: nonEmptyHead(rest) }));
    case "fix-commit": {
      const message = requiredNonEmpty(rest);
      if (message === void 0) {
        return fail2("vcs-op fix-commit: commit message required");
      }
      return succeed2(
        VcsOp.FixCommit({ message: message.value, paths: message.rest })
      );
    }
    case "refresh-default-branch":
      return succeed2(VcsOp.RefreshDefaultBranch());
    case "fast-forward-if-safe":
      return succeed2(VcsOp.FastForwardIfSafe());
    default:
      return fail2(unknownOperation2(name));
  }
}
function unknownOperation2(name) {
  return "vcs-op: unknown operation '" + name + "'\nAvailable: " + availableOps2;
}
function nonEmptyHead(values) {
  if (values.length === 0) return null;
  return nonEmpty(values[0]) ?? null;
}
var runVcsOp = Effect_exports.fn("Vcs.runVcsOp")(function* (context3, operation) {
  return yield* valueTags2(operation, {
    Detect: () => Effect_exports.succeed(
      withValue(
        vcsName(context3.vcs),
        withStdout(vcsName(context3.vcs) + "\n")
      )
    ),
    Fetch: () => fetchValue(context3),
    RemoteUrl: () => Effect_exports.map(remoteUrlResult(context3), renderValue),
    HeadRevision: () => Effect_exports.map(headRevisionValue(context3), renderValue),
    HeadCommitSha: () => headCommitShaValue(context3),
    DefaultBranch: () => Effect_exports.map(defaultBranchValue(context3), renderValue),
    CurrentBranch: () => Effect_exports.map(currentBranchValue(context3), renderValue),
    Base: () => resolveBase(context3),
    Dirty: () => dirty(context3),
    WorkingCopyStatus: () => Effect_exports.map(workingCopyResult(context3), fromExec),
    DiffRange: (op) => diffRange(context3, op.paths),
    DiffNames: (op) => diffNames(context3, op.paths),
    DiffStat: (op) => diffStat(context3, op.paths),
    NewFiles: (op) => newFiles(context3, op.paths),
    LogRange: (op) => logRange(context3, op.paths),
    LogHead: () => logHead(context3),
    Branch: (op) => branch(context3, op.name),
    Commit: (op) => commit(context3, op.message, op.paths),
    Push: (op) => push(context3, op.ref),
    FixCommit: (op) => fixCommit(context3, op.message, op.paths),
    RefreshDefaultBranch: () => refreshDefaultBranchValue(context3),
    FastForwardIfSafe: () => fastForwardIfSafe(context3)
  });
});
var fetchValue = Effect_exports.fn("Vcs.fetchValue")(function* (context3) {
  const strategy = strategyFor(context3.vcs);
  if (strategy === null) return yield* Effect_exports.succeed(noVcsOutcome);
  return yield* strategy.fetch(context3);
});
function gitFetch(context3) {
  return withRemote(
    context3,
    (remote) => capturedCommand(git, ["fetch", remote], context3)
  );
}
function jjFetch(context3) {
  return withRemote(
    context3,
    (remote) => capturedCommand(jj, ["git", "fetch", "--remote", remote], context3)
  );
}
var refreshDefaultBranchValue = Effect_exports.fn(
  "Vcs.refreshDefaultBranchValue"
)(function* (context3) {
  const strategy = strategyFor(context3.vcs);
  if (strategy === null) return yield* Effect_exports.succeed(success);
  return yield* strategy.refreshDefault(context3);
});
function jjRefreshDefault(_context) {
  return Effect_exports.succeed(success);
}
function jjFastForward(_context) {
  return Effect_exports.succeed(success);
}
function gitRefreshDefault(context3) {
  return withRemote(
    context3,
    (remote) => capturedCommand(
      git,
      ["remote", "set-head", remote, "--auto"],
      context3
    )
  );
}
function fastForwardIfSafe(context3) {
  const strategy = strategyFor(context3.vcs);
  if (strategy === null) return Effect_exports.succeed(success);
  return strategy.fastForward(context3);
}
function gitFastForward(context3) {
  return Effect_exports.gen(function* () {
    const upstream = yield* execAt(context3.stateDir, git, [
      "rev-parse",
      "--abbrev-ref",
      "@{u}"
    ]);
    if (upstream.code !== 0) {
      return noUpstream(upstream) ? success : fromExec(upstream);
    }
    const upstreamName = upstream.stdout.trim();
    if (upstreamName === "") return success;
    const behind = yield* execAt(context3.stateDir, git, [
      "rev-list",
      "--count",
      "HEAD.." + upstreamName
    ]);
    if (behind.code !== 0) return fromExec(behind);
    const ahead = yield* execAt(context3.stateDir, git, [
      "rev-list",
      "--count",
      upstreamName + "..HEAD"
    ]);
    if (ahead.code !== 0) return fromExec(ahead);
    const behindCount = parseIntStrict(behind.stdout.trim());
    const aheadCount = parseIntStrict(ahead.stdout.trim());
    if (behindCount !== null && aheadCount !== null) {
      if (behindCount > 0 && aheadCount === 0) {
        return yield* capturedCommand(
          git,
          ["pull", "--ff-only"],
          context3
        );
      }
      return success;
    }
    return failureLines([
      "vcs-op: unable to parse git rev-list counts",
      "        HEAD.." + upstreamName + ": " + behind.stdout.trim(),
      "        " + upstreamName + "..HEAD: " + ahead.stdout.trim()
    ]);
  });
}
function parseIntStrict(value2) {
  if (!/^-?[0-9]+$/.test(value2)) return null;
  const parsed = Number(value2);
  return parsed >= -2147483648 && parsed <= 2147483647 ? parsed : null;
}
function noUpstream(result4) {
  const message = result4.stderr.trim();
  return result4.stdout.trim() === "" && (message.includes("no upstream") || message.includes("does not point to a branch"));
}
var baseSyncForms = {
  explicit: 'agency_driver({ op: "sync", noVcs: false, base: "<target>" })',
  stack: 'agency_driver({ op: "sync", noVcs: false, stack: true })',
  default: 'agency_driver({ op: "sync", noVcs: false })'
};
function resolveBase(context3) {
  if (context3.base !== void 0) {
    const value2 = context3.base;
    return Effect_exports.succeed(
      withValue(value2, withStdout(value2 + "\n"))
    );
  }
  return Effect_exports.gen(function* () {
    const stateResult = yield* readState(context3);
    if (isFailure2(stateResult)) {
      return failureLines([
        "vcs-op: base is not set and workflow state could not be read: " + stateResult.failure,
        "        Resolve the reported state-read error before choosing a run or base."
      ]);
    }
    const state = stateResult.success;
    if (isNone2(state)) {
      return failureLines([
        "vcs-op: base is not set and there is no initialized workflow run.",
        '        Choose noVcs=true with agency_driver({ op: "init", noVcs: true }) or noVcs=false with agency_driver({ op: "init", noVcs: false }), then sync.',
        "        No base or selector can be inferred here."
      ]);
    }
    if (!WorkflowStatus.$is("running")(state.value.status)) {
      return failureLines([
        "vcs-op: base is not set and this workflow run is not running.",
        "        Choose or resume a run before syncing; no base or run is inferred or written by vcs-op."
      ]);
    }
    const noVcs = stateGetJson("noVcs", state.value);
    if (isSome2(noVcs) && noVcs.value === true) {
      return failureLines([
        "vcs-op: base is not set; this run selected noVcs=true.",
        '        Complete or retry sync with agency_driver({ op: "sync", noVcs: true }).'
      ]);
    }
    if (isSome2(noVcs) && noVcs.value === false) {
      return failureLines([
        "vcs-op: base is not set; this run selected noVcs=false.",
        "        Sync did not persist a base. The intended selector (--base, --stack, or default) is not recorded, so choose it rather than assuming the default.",
        "        Explicit base: " + baseSyncForms.explicit,
        "        Stack: " + baseSyncForms.stack,
        "        Default: " + baseSyncForms.default
      ]);
    }
    return failureLines([
      "vcs-op: base is not set and this run has no valid noVcs choice.",
      "        Choose noVcs=true or false and the intended base selector before syncing; repair the missing or invalid persisted choice."
    ]);
  });
}
var remoteUrlValue = Effect_exports.fn("Vcs.remoteUrlValue")(function* (context3) {
  const result4 = yield* remoteUrlResult(context3);
  if (result4.code === 0) return succeed2(result4.value);
  return fail2(
    result4.stderr === "" ? "vcs-op: unable to read remote URL" : result4.stderr.trim()
  );
});
function remoteUrlResult(context3) {
  return Effect_exports.gen(function* () {
    const entries = yield* remoteEntries(context3);
    if (isFailure2(entries)) return failureValue(entries.failure);
    const selected = selectRemote(entries.success);
    if (isFailure2(selected)) return failureValue(selected.failure);
    const remote = selected.success;
    return {
      code: 0,
      value: remote.url,
      stdout: remote.url + "\n",
      stderr: ""
    };
  });
}
var headRevisionValue = Effect_exports.fn("Vcs.headRevisionValue")(function* (context3) {
  const strategy = strategyFor(context3.vcs);
  if (strategy === null) {
    return {
      code: 1,
      value: "",
      stdout: "",
      stderr: "vcs-op: no VCS detected\n"
    };
  }
  return yield* strategy.headRevision(context3);
});
function gitHeadRevision(context3) {
  return Effect_exports.gen(function* () {
    const result4 = yield* execAt(context3.stateDir, git, [
      "rev-parse",
      "--abbrev-ref",
      "HEAD"
    ]);
    return valueResult(result4, result4.stdout.trim());
  });
}
var defaultBranchValue = Effect_exports.fn("Vcs.defaultBranchValue")(
  function* (context3) {
    const strategy = strategyFor(context3.vcs);
    if (strategy === null) {
      return failureValue(
        "vcs-op: unable to resolve default branch (no VCS detected)"
      );
    }
    return yield* strategy.defaultBranch(context3);
  }
);
function gitDefaultBranch(context3) {
  return Effect_exports.gen(function* () {
    const remote = yield* remoteName(context3);
    if (isSuccess2(remote)) {
      const name = remote.success;
      const result4 = yield* execAt(context3.stateDir, git, [
        "symbolic-ref",
        "--short",
        "refs/remotes/" + name + "/HEAD"
      ]);
      const candidate = stripRemote(name, firstLine(result4.stdout));
      if (result4.code !== 0 || candidate === "") {
        return yield* remoteGitDefault(context3, name);
      }
      const exists = yield* gitRefExists(
        context3,
        "refs/remotes/" + name + "/" + candidate
      );
      if (isFailure2(exists)) return failureValue(exists.failure);
      if (exists.success) return valueResult(result4, candidate);
      return yield* remoteGitDefault(context3, name);
    }
    return yield* localGitDefault(context3);
  });
}
function jjDefaultBranch(context3) {
  return Effect_exports.gen(function* () {
    const remote = yield* remoteName(context3);
    if (isFailure2(remote)) return yield* localJjDefault(context3);
    const name = remote.success;
    const result4 = yield* execAt(context3.stateDir, jj, [
      "bookmark",
      "list",
      "--remote",
      name,
      "--template",
      'name ++ "\\n"'
    ]);
    if (result4.code !== 0) return yield* localJjDefault(context3);
    const known = firstKnownDefault(lines(result4.stdout));
    if (known !== null) return valueResult(result4, known);
    return yield* localJjDefault(context3);
  });
}
var currentBranchValue = Effect_exports.fn("Vcs.currentBranchValue")(
  function* (context3) {
    const strategy = strategyFor(context3.vcs);
    if (strategy === null) {
      return {
        code: 0,
        value: "",
        stdout: "",
        stderr: ""
      };
    }
    return yield* strategy.currentBranch(context3);
  }
);
function gitCurrentBranch(context3) {
  return Effect_exports.gen(function* () {
    const result4 = yield* execAt(context3.stateDir, git, [
      "rev-parse",
      "--abbrev-ref",
      "HEAD"
    ]);
    return valueResult(result4, result4.stdout.trim());
  });
}
function jjFeatureBookmark(context3) {
  return Effect_exports.gen(function* () {
    const at = yield* bookmarkAt(context3, "@");
    if (isFailure2(at)) return fail2(at.failure);
    if (at.success !== null) return at;
    return yield* bookmarkAt(context3, "@-");
  });
}
function jjBranchValue(context3) {
  return Effect_exports.gen(function* () {
    const found = yield* jjFeatureBookmark(context3);
    if (isFailure2(found)) return outcomeValue(found.failure);
    if (found.success === null) {
      return { code: 0, value: "", stdout: "", stderr: "" };
    }
    return {
      code: 0,
      value: found.success,
      stdout: found.success + "\n",
      stderr: ""
    };
  });
}
function outcomeValue(outcome) {
  if (Output.$is("Captured")(outcome.output)) {
    return {
      code: outcome.exit,
      value: "",
      stdout: outcome.output.output.stdout,
      stderr: outcome.output.output.stderr
    };
  }
  return {
    code: outcome.exit,
    value: "",
    stdout: "",
    stderr: "vcs-op: unable to inspect jj bookmarks\n"
  };
}
var currentAtDefault = Effect_exports.fn("Vcs.currentAtDefault")(function* (context3, base) {
  const strategy = strategyFor(context3.vcs);
  if (strategy === null) {
    return fail2("vcs-op: no VCS detected");
  }
  return yield* strategy.currentAtDefault(context3, base);
});
function gitCurrentAtDefault(context3, base) {
  return Effect_exports.gen(function* () {
    const defaultRef = yield* gitReadBase(context3, base);
    if (isFailure2(defaultRef)) return fail2(defaultRef.failure);
    return yield* sameGitRevision(context3, "HEAD", defaultRef.success);
  });
}
function jjCurrentAtDefault(context3, base) {
  return Effect_exports.gen(function* () {
    const defaultRef = yield* jjResolveBase(context3, base);
    if (isFailure2(defaultRef)) return fail2(defaultRef.failure);
    return yield* sameJjRevision(
      context3,
      "@",
      defaultRef.success,
      "vcs-op: unable to compare current branch with default"
    );
  });
}
var validateBase = Effect_exports.fn("Vcs.validateBase")(function* (context3, base) {
  if (base === "") return fail2("base must not be empty");
  const strategy = strategyFor(context3.vcs);
  if (strategy === null) {
    return fail2("vcs-op: no VCS detected");
  }
  return yield* strategy.validateBase(context3, base);
});
function gitValidateBase(context3, base) {
  return Effect_exports.map(
    gitReadBase(context3, base),
    (result4) => isSuccess2(result4) ? succeed2(void 0) : fail2(result4.failure)
  );
}
function jjValidateBase(context3, base) {
  return Effect_exports.map(
    jjResolveBase(context3, base),
    (result4) => isSuccess2(result4) ? succeed2(void 0) : fail2(result4.failure)
  );
}
var inspectDirty = Effect_exports.fn("Vcs.inspectDirty")(function* (context3) {
  const strategy = strategyFor(context3.vcs);
  if (strategy === null) return Dirty.NoVcsDetected();
  const result4 = yield* strategy.workingCopy(context3);
  if (result4.code !== 0) {
    return Dirty.InspectionFailed({ outcome: fromExec(result4) });
  }
  if (result4.stdout.trim() !== "") return Dirty.DirtyDetected();
  return Dirty.Clean();
});
function workingCopyResult(context3) {
  const strategy = strategyFor(context3.vcs);
  if (strategy === null) {
    return Effect_exports.succeed({
      code: 1,
      stdout: "",
      stderr: "vcs-op: no VCS detected\n"
    });
  }
  return strategy.workingCopy(context3);
}
function gitWorkingCopy(context3) {
  return Effect_exports.map(
    execAt(context3.stateDir, git, [
      "status",
      "--porcelain",
      "--untracked-files=all"
    ]),
    (result4) => withWorkingCopyFallback(context3, result4)
  );
}
function jjWorkingCopy(context3) {
  return Effect_exports.map(
    execAt(context3.stateDir, jj, [
      "diff",
      "--revisions",
      "@",
      "--summary"
    ]),
    (result4) => withWorkingCopyFallback(context3, result4)
  );
}
function withWorkingCopyFallback(context3, result4) {
  if (result4.code !== 0 && result4.stderr.trim() === "") {
    return {
      ...result4,
      stderr: "vcs-op: unable to inspect " + vcsName(context3.vcs) + " working copy\n"
    };
  }
  return result4;
}
function dirty(context3) {
  return Effect_exports.gen(function* () {
    const state = yield* inspectDirty(context3);
    return valueTags2(state, {
      Clean: () => withValue("clean", withStdout("clean\n")),
      DirtyDetected: () => withValue("dirty", withStdout("dirty\n")),
      NoVcsDetected: () => withValue("no-vcs", withStdout("no-vcs\n")),
      InspectionFailed: (failed) => failed.outcome
    });
  });
}
function diffRange(context3, paths) {
  if (context3.base === void 0) return resolveBase(context3);
  const strategy = strategyFor(context3.vcs);
  if (strategy === null) return Effect_exports.succeed(noVcsOutcome);
  return strategy.diffRange(context3, context3.base, paths);
}
function gitDiffRange(context3, base, paths) {
  return withGitReadBase(
    context3,
    base,
    (resolved) => passthroughCommand(context3, git, [
      "diff",
      resolved + "...HEAD",
      "--",
      ...paths
    ])
  );
}
function jjDiffRange(context3, base, paths) {
  return Effect_exports.gen(function* () {
    const source = yield* jjRangeFrom(context3, base);
    if (isFailure2(source)) return source.failure;
    return yield* passthroughCommand(context3, jj, [
      "diff",
      "--git",
      "--from",
      source.success,
      "--to",
      "@",
      "--",
      ...paths
    ]);
  });
}
function diffNames(context3, paths) {
  if (context3.base === void 0) return resolveBase(context3);
  const strategy = strategyFor(context3.vcs);
  if (strategy === null) return Effect_exports.succeed(noVcsOutcome);
  return strategy.diffNames(context3, context3.base, paths);
}
function gitDiffNames(context3, base, paths) {
  return withGitReadBase(
    context3,
    base,
    (resolved) => namedPaths(context3, git, [
      "diff",
      resolved + "...HEAD",
      "--name-only",
      "-z",
      "--",
      ...paths
    ])
  );
}
function jjDiffNames(context3, base, paths) {
  return Effect_exports.gen(function* () {
    const source = yield* jjRangeFrom(context3, base);
    if (isFailure2(source)) return source.failure;
    return yield* namedPaths(context3, jj, [
      "diff",
      "--from",
      source.success,
      "--to",
      "@",
      "--name-only",
      "--",
      ...paths
    ]);
  });
}
function namedPaths(context3, command, args2) {
  if (context3.captureOutput) {
    return Effect_exports.gen(function* () {
      const result4 = yield* execAt(context3.stateDir, command, args2);
      if (result4.code !== 0) return fromExec(result4);
      const delimiter = command === git ? "\0" : "\n";
      const paths = result4.stdout.split(delimiter).filter((path) => path !== "");
      const stdout = paths.length === 0 ? "" : paths.join("\n") + "\n";
      return withValue(paths, withStdout(stdout));
    });
  }
  const humanArgs = args2.filter((arg) => arg !== "-z");
  return passthroughCommand(context3, command, humanArgs);
}
function diffStat(context3, paths) {
  if (context3.base === void 0) return resolveBase(context3);
  const strategy = strategyFor(context3.vcs);
  if (strategy === null) return Effect_exports.succeed(noVcsOutcome);
  return strategy.diffStat(context3, context3.base, paths);
}
function gitDiffStat(context3, base, paths) {
  return withGitReadBase(
    context3,
    base,
    (resolved) => passthroughCommand(context3, git, [
      "diff",
      resolved + "...HEAD",
      "--shortstat",
      "--",
      ...paths
    ])
  );
}
function jjDiffStat(context3, base, paths) {
  return Effect_exports.gen(function* () {
    const source = yield* jjRangeFrom(context3, base);
    if (isFailure2(source)) return source.failure;
    return yield* passthroughCommand(context3, jj, [
      "diff",
      "--stat",
      "--from",
      source.success,
      "--to",
      "@",
      "--",
      ...paths
    ]);
  });
}
function newFiles(context3, paths) {
  if (context3.base === void 0) return resolveBase(context3);
  const strategy = strategyFor(context3.vcs);
  if (strategy === null) return Effect_exports.succeed(noVcsOutcome);
  return strategy.newFiles(context3, context3.base, paths);
}
function gitNewFiles(context3, base, paths) {
  return withGitReadBase(
    context3,
    base,
    (resolved) => namedPaths(context3, git, [
      "diff",
      "--diff-filter=A",
      "--name-only",
      "-z",
      resolved + "...HEAD",
      "--",
      ...paths
    ])
  );
}
function jjNewFiles(context3, base, paths) {
  return Effect_exports.gen(function* () {
    const source = yield* jjRangeFrom(context3, base);
    if (isFailure2(source)) return source.failure;
    const result4 = yield* execAt(context3.stateDir, jj, [
      "diff",
      "--from",
      source.success,
      "--to",
      "@",
      "--summary",
      "--",
      ...paths
    ]);
    if (result4.code !== 0) return fromExec(result4);
    const added = result4.stdout.split("\n").map(addedName).filter((name) => name !== null);
    const stdout = added.length === 0 ? "" : added.join("\n") + "\n";
    return withValue(added, withStdout(stdout));
  });
}
function addedName(line) {
  return startsWith("A ", line) ? line.slice(2) : null;
}
function logRange(context3, paths) {
  if (context3.base === void 0) return resolveBase(context3);
  const strategy = strategyFor(context3.vcs);
  if (strategy === null) return Effect_exports.succeed(noVcsOutcome);
  return strategy.logRange(context3, context3.base, paths);
}
function gitLogRange(context3, base, paths) {
  return withGitReadBase(
    context3,
    base,
    (resolved) => passthroughCommand(context3, git, [
      "log",
      resolved + "..HEAD",
      "--oneline",
      "--",
      ...paths
    ])
  );
}
function jjLogRange(context3, base, paths) {
  return Effect_exports.gen(function* () {
    const source = yield* jjResolveBase(context3, base);
    if (isFailure2(source)) return failureLine(source.failure);
    const resolved = source.success;
    const probe = yield* execAt(context3.stateDir, jj, [
      "diff",
      "--revisions",
      "@",
      "--summary"
    ]);
    if (probe.code !== 0) {
      return failureLine(
        "vcs-op: unable to inspect jj working copy for log-range"
      );
    }
    const target = probe.stdout.trim() !== "" ? "@" : "@-";
    return yield* passthroughCommand(context3, jj, [
      "log",
      "--revision",
      resolved + ".." + target,
      "--no-graph",
      "--template",
      'separate(" ", commit_id.shortest(8), change_id.shortest(8), description.first_line()) ++ "\\n"',
      "--",
      ...paths
    ]);
  });
}
function headCommitShaJj(context3) {
  return Effect_exports.gen(function* () {
    const found = yield* jjFeatureBookmark(context3);
    if (isFailure2(found)) return found.failure;
    if (found.success !== null) {
      return yield* scalarCommand(context3, jj, [
        "log",
        "--revision",
        found.success,
        "--no-graph",
        "--template",
        'commit_id ++ "\\n"'
      ]);
    }
    const parent = yield* jjCommitId(context3, "@-");
    if (parent !== null) {
      return withValue(parent, withStdout(parent + "\n"));
    }
    return failureLine(
      "vcs-op: no resolvable CI-target revision (fresh repository with only the null root commit)"
    );
  });
}
function jjCommitId(context3, revision) {
  return Effect_exports.gen(function* () {
    const result4 = yield* jjCommitIds(context3, revision);
    if (isSuccess2(result4) && result4.success.length === 1) {
      return nullShaGuard(result4.success[0]);
    }
    return null;
  });
}
function nullShaGuard(sha) {
  return isNullSha(sha) ? null : sha;
}
function isNullSha(sha) {
  return sha.length === 40 && sha.replaceAll("0", "") === "";
}
function headCommitShaValue(context3) {
  const strategy = strategyFor(context3.vcs);
  if (strategy === null) return Effect_exports.succeed(noVcsOutcome);
  return strategy.headCommitSha(context3);
}
function logHead(context3) {
  const strategy = strategyFor(context3.vcs);
  if (strategy === null) return Effect_exports.succeed(noVcsOutcome);
  return strategy.logHead(context3);
}
function gitLogHead(context3) {
  return passthroughCommand(context3, git, [
    "log",
    "--max-count=1",
    "--oneline"
  ]);
}
function jjLogHead(context3) {
  return passthroughCommand(context3, jj, [
    "log",
    "--revision",
    "@-",
    "--no-graph",
    "--limit",
    "1",
    "--template",
    'separate(" ", commit_id.shortest(8), change_id.shortest(8), description.first_line()) ++ "\\n"'
  ]);
}
function jjRangeFrom(context3, base) {
  return Effect_exports.gen(function* () {
    const resolved = yield* jjResolveBase(context3, base);
    if (isFailure2(resolved)) {
      return fail2(failureLine(resolved.failure));
    }
    const ref = resolved.success;
    const revset = "heads(ancestors(@) & ancestors(" + ref + "))";
    const result4 = yield* jjCommitIds(context3, revset);
    if (isFailure2(result4)) {
      return fail2(
        failureLine(
          commandError(
            "vcs-op: unable to resolve merge-base for base '" + base + "'",
            result4.failure
          )
        )
      );
    }
    const shas = result4.success;
    if (shas.length === 0) return succeed2(ref);
    if (shas.length === 1) return succeed2(shas[0]);
    return fail2(
      failureLines([
        "vcs-op: merge-base for base '" + base + "' is ambiguous (heads: " + shas.join(", ") + ")",
        "        Several merge bases exist (criss-cross history); diffing would pick one silently. Reconcile the history \u2014 for example `jj rebase` \u2014 so the range has a single merge base first."
      ])
    );
  });
}
function branch(context3, name) {
  const validated = validateBranchName(name);
  if (isFailure2(validated)) {
    return Effect_exports.succeed(failureLine(validated.failure));
  }
  if (context3.base === void 0) return resolveBase(context3);
  const strategy = strategyFor(context3.vcs);
  if (strategy === null) return Effect_exports.succeed(noVcsOutcome);
  return strategy.branch(context3, context3.base, name);
}
function gitBranch(context3, base, name) {
  return Effect_exports.gen(function* () {
    const resolved = yield* gitReadBase(context3, base);
    if (isFailure2(resolved)) return failureLine(resolved.failure);
    return yield* passthroughCommand(context3, git, [
      "checkout",
      "-b",
      name,
      resolved.success
    ]);
  });
}
function jjBranch(context3, base, name) {
  return Effect_exports.gen(function* () {
    const parent = yield* jjResolveBase(context3, base);
    if (isFailure2(parent)) return failureLine(parent.failure);
    const ref = parent.success;
    const createBookmark = () => passthroughCommand(context3, jj, [
      "bookmark",
      "create",
      name,
      "--revision",
      "@"
    ]);
    const pickedUp = yield* jjPickedUpWork(context3);
    if (isFailure2(pickedUp)) return failureLine(pickedUp.failure);
    if (!pickedUp.success) {
      const first = yield* passthroughCommand(context3, jj, [
        "new",
        ref
      ]);
      if (first.exit === 0) return yield* createBookmark();
      return first;
    }
    const atBase = yield* sameJjRevision(
      context3,
      "@",
      ref,
      "vcs-op branch: unable to compare the working copy with base '" + ref + "'"
    );
    if (isFailure2(atBase)) return failureLine(atBase.failure);
    if (atBase.success) {
      return failureLine(
        "vcs-op branch: the picked-up working copy changes sit on the base revision '" + ref + "'; refusing to strand them or retarget the trunk"
      );
    }
    const stacked = yield* sameJjRevision(
      context3,
      "@-",
      ref,
      "vcs-op branch: unable to compare the picked-up working copy's parent with base '" + ref + "'"
    );
    if (isFailure2(stacked)) return failureLine(stacked.failure);
    if (!stacked.success) {
      return failureLine(
        "vcs-op branch: the picked-up working copy changes are not stacked on the base revision '" + ref + "'; refusing to attach the feature bookmark off-base"
      );
    }
    return yield* createBookmark();
  });
}
function commit(context3, message, files) {
  if (files.length === 0) {
    return Effect_exports.succeed(
      failureLine(
        "vcs-op: at least one file required (got none \u2014 pass the files you changed)"
      )
    );
  }
  return Effect_exports.gen(function* () {
    const strategy = strategyFor(context3.vcs);
    const valid = strategy === null ? dirtyCheckResult(files) : yield* strategy.validateDirty(context3, files);
    if (isFailure2(valid)) {
      return failure(1, valid.failure + "\n");
    }
    if (strategy === null) return noVcsOutcome;
    return yield* strategy.commit(context3, message, files);
  });
}
function stageThenCommit(context3, message, files) {
  return Effect_exports.gen(function* () {
    const staged = yield* passthroughCommand(context3, git, [
      "add",
      "--",
      ...files
    ]);
    if (staged.exit !== 0) return staged;
    return yield* passthroughCommand(context3, git, [
      "commit",
      "--only",
      "--message",
      message,
      "--",
      ...files
    ]);
  });
}
function dirtyCheckResult(bad) {
  if (bad.length === 0) return succeed2(void 0);
  return fail2(
    joinLines([
      "vcs-op: file(s) not dirty (not in working-copy changes): " + joinWithSpace(bad),
      "        The caller must pass files it actually changed."
    ])
  );
}
function gitValidateDirty(context3, files) {
  return Effect_exports.gen(function* () {
    const bad = [];
    for (const file of files) {
      const result4 = yield* execAt(context3.stateDir, git, [
        "status",
        "--porcelain",
        "--",
        file
      ]);
      if (result4.code !== 0 || result4.stdout.trim() === "") bad.push(file);
    }
    return dirtyCheckResult(bad);
  });
}
function jjValidateDirty(context3, files) {
  return Effect_exports.gen(function* () {
    const bad = [];
    for (const file of files) {
      const result4 = yield* execAt(context3.stateDir, jj, [
        "diff",
        "--name-only",
        "--",
        file
      ]);
      if (result4.code !== 0 || result4.stdout.trim() === "") bad.push(file);
    }
    return dirtyCheckResult(bad);
  });
}
function jjCommit(context3, message, files) {
  return Effect_exports.gen(function* () {
    const feature = yield* featureBookmark(context3);
    if (isFailure2(feature)) return feature.failure;
    const bookmark = feature.success;
    const allResult = yield* execAt(context3.stateDir, jj, [
      "diff",
      "--name-only"
    ]);
    if (allResult.code !== 0) return fromExec(allResult);
    const canonicalResults = [];
    for (const file of files) {
      const result4 = yield* execAt(context3.stateDir, jj, [
        "diff",
        "--name-only",
        "--",
        file
      ]);
      canonicalResults.push(
        result4.code !== 0 ? fail2(fromExec(result4)) : succeed2(lines(result4.stdout))
      );
    }
    const canonicalGroups = [];
    for (const group of canonicalResults) {
      if (isFailure2(group)) return group.failure;
      canonicalGroups.push(group.success);
    }
    const canonical = canonicalGroups.flat();
    const allChanged = lines(allResult.stdout);
    const unrelated = allChanged.filter(
      (changed) => !canonical.some((file) => file === changed)
    );
    if (unrelated.length === 0) {
      return yield* describeAndMove(context3, bookmark, message);
    }
    return yield* splitAndMove(context3, bookmark, message, unrelated);
  });
}
function featureBookmark(context3) {
  if (context3.base === void 0) {
    return Effect_exports.succeed(
      fail2(
        failureLines([
          "vcs-op commit: jj requires a resolved base to protect the trunk bookmark; workflow state resolved no base.",
          "        A prior value that does not name a ref (empty, non-string, or the no-vcs sentinel) is dropped at init \u2014 set the base to the branch's PR target.",
          '        Explicit base: agency_driver({ op: "set", field: "base", value: "<target>" })',
          "        Or resolve it via sync: " + baseSyncForms.explicit + ", " + baseSyncForms.stack + ", or " + baseSyncForms.default + " for the default."
        ])
      )
    );
  }
  const base = context3.base;
  return Effect_exports.gen(function* () {
    const found = yield* jjFeatureBookmark(context3);
    if (isFailure2(found)) return fail2(found.failure);
    if (found.success === null) {
      return fail2(
        failureLine(
          "vcs-op commit: no feature bookmark at the working copy or its parent; refusing to move the trunk"
        )
      );
    }
    if (found.success === base) {
      return fail2(
        failureLine(
          "vcs-op commit: refusing to move trunk bookmark '" + found.success + "'"
        )
      );
    }
    return succeed2(found.success);
  });
}
function describeAndMove(context3, bookmark, message) {
  return Effect_exports.gen(function* () {
    const described = yield* passthroughCommand(context3, jj, [
      "describe",
      "--message=" + message
    ]);
    if (described.exit !== 0) return described;
    const newCode = yield* passthroughCommand(context3, jj, ["new"]);
    if (newCode.exit !== 0) return newCode;
    return yield* moveBookmark(context3, bookmark, "@-");
  });
}
function splitAndMove(context3, bookmark, message, unrelated) {
  return Effect_exports.gen(function* () {
    const described = yield* passthroughCommand(context3, jj, [
      "describe",
      "--message=" + message
    ]);
    if (described.exit !== 0) return described;
    const splitCode = yield* passthroughCommand(context3, jj, [
      "split",
      "--message=chore: unrelated changes",
      "--",
      ...unrelated.map(jjSplitPath)
    ]);
    if (splitCode.exit !== 0) return splitCode;
    const rebase = yield* passthroughCommand(context3, jj, [
      "rebase",
      "--revision",
      "@-",
      "--insert-after",
      "@"
    ]);
    if (rebase.exit !== 0) return rebase;
    const moved = yield* moveBookmark(context3, bookmark, "@");
    if (moved.exit !== 0) return moved;
    return yield* passthroughCommand(context3, jj, ["edit", "@+"]);
  });
}
function moveBookmark(context3, name, target) {
  return passthroughCommand(context3, jj, [
    "bookmark",
    "move",
    name,
    "--to",
    target
  ]);
}
function bookmarkAt(context3, revision) {
  return Effect_exports.gen(function* () {
    const result4 = yield* execAt(context3.stateDir, jj, [
      "bookmark",
      "list",
      "--revision",
      revision,
      "--template",
      'name ++ "\\n"'
    ]);
    if (result4.code !== 0) {
      return fail2(
        result4.stderr === "" ? failureLine(
          "vcs-op: unable to inspect bookmark at '" + revision + "'"
        ) : fromExec(result4)
      );
    }
    return succeed2(nonEmpty(firstLine(result4.stdout)) ?? null);
  });
}
function push(context3, ref) {
  const strategy = strategyFor(context3.vcs);
  if (strategy === null) return Effect_exports.succeed(noVcsOutcome);
  return strategy.push(context3, ref);
}
function gitPush(context3, ref) {
  if (ref !== null) {
    return withRemote(
      context3,
      (remote) => passthroughCommand(context3, git, [
        "push",
        "--set-upstream",
        remote,
        "--",
        ref
      ])
    );
  }
  return passthroughCommand(context3, git, ["push"]);
}
function jjPush(context3, ref) {
  return Effect_exports.gen(function* () {
    if (ref !== null && context3.base === ref) {
      return failureLine(
        "vcs-op: bookmark '" + ref + "' is the base; refusing jj trunk push"
      );
    }
    let bookmark;
    if (ref !== null) {
      bookmark = succeed2(ref);
    } else {
      bookmark = yield* currentFeatureBookmark(context3);
    }
    if (isFailure2(bookmark)) return failureLine(bookmark.failure);
    const value2 = bookmark.success;
    return yield* withRemote(
      context3,
      (remote) => passthroughCommand(context3, jj, [
        "git",
        "push",
        "--remote",
        remote,
        "--bookmark",
        value2
      ])
    );
  });
}
function fixCommit(context3, message, files) {
  return Effect_exports.gen(function* () {
    const committed = yield* commit(context3, message, files);
    if (committed.exit !== 0) return committed;
    return yield* push(context3, null);
  });
}
function valueResult(result4, value2) {
  return {
    code: result4.code,
    value: value2,
    stdout: result4.stdout,
    stderr: result4.stderr
  };
}
function renderValue(result4) {
  const stdout = result4.code === 0 ? result4.value === "" ? "" : result4.value + "\n" : result4.stdout;
  return {
    exit: result4.code,
    output: Output.Captured({
      output: {
        stdout,
        stderr: result4.stderr,
        stderrFirst: false
      }
    }),
    value: result4.code === 0 ? result4.value : null
  };
}
function scalarCommand(context3, command, args2) {
  return Effect_exports.gen(function* () {
    const result4 = yield* execAt(context3.stateDir, command, args2);
    return renderValue(valueResult(result4, result4.stdout.trim()));
  });
}
function headCommitShaGit(context3) {
  return scalarCommand(context3, git, ["rev-parse", "HEAD"]);
}
function jjHeadCommitSha(context3) {
  return headCommitShaJj(context3);
}
function strategyFor(kind) {
  return valueTags2(kind, {
    git: () => gitStrategy,
    jj: () => jjStrategy,
    unknown: () => null
  });
}
var gitStrategy = {
  fetch: gitFetch,
  refreshDefault: gitRefreshDefault,
  fastForward: gitFastForward,
  headRevision: gitHeadRevision,
  defaultBranch: gitDefaultBranch,
  currentBranch: gitCurrentBranch,
  currentAtDefault: gitCurrentAtDefault,
  validateBase: gitValidateBase,
  workingCopy: gitWorkingCopy,
  diffRange: gitDiffRange,
  diffNames: gitDiffNames,
  diffStat: gitDiffStat,
  newFiles: gitNewFiles,
  logRange: gitLogRange,
  headCommitSha: headCommitShaGit,
  logHead: gitLogHead,
  branch: gitBranch,
  validateDirty: gitValidateDirty,
  commit: stageThenCommit,
  push: gitPush,
  remoteEntries: gitRemoteEntries
};
var jjStrategy = {
  fetch: jjFetch,
  refreshDefault: jjRefreshDefault,
  fastForward: jjFastForward,
  headRevision: jjBranchValue,
  defaultBranch: jjDefaultBranch,
  currentBranch: jjBranchValue,
  currentAtDefault: jjCurrentAtDefault,
  validateBase: jjValidateBase,
  workingCopy: jjWorkingCopy,
  diffRange: jjDiffRange,
  diffNames: jjDiffNames,
  diffStat: jjDiffStat,
  newFiles: jjNewFiles,
  logRange: jjLogRange,
  headCommitSha: jjHeadCommitSha,
  logHead: jjLogHead,
  branch: jjBranch,
  validateDirty: jjValidateDirty,
  commit: jjCommit,
  push: jjPush,
  remoteEntries: jjRemoteEntries
};
function capturedCommand(command, args2, context3) {
  return Effect_exports.map(
    execAt(context3.stateDir, command, args2),
    fromExec
  );
}
function passthroughCommand(context3, command, args2) {
  if (context3.captureOutput) {
    return Effect_exports.map(
      execAt(context3.stateDir, command, args2),
      fromExec
    );
  }
  return Effect_exports.gen(function* () {
    const result4 = yield* execInheritAt(context3.stateDir, command, args2);
    if (result4.error !== null) {
      return failure(
        1,
        "vcs-op: " + command + " failed to spawn: " + result4.error + "\n"
      );
    }
    return passthrough2(result4.code);
  });
}
function withRemote(context3, action) {
  return Effect_exports.gen(function* () {
    const selected = yield* remoteName(context3);
    if (isFailure2(selected)) return failureLine(selected.failure);
    return yield* action(selected.success);
  });
}
function remoteName(context3) {
  return Effect_exports.gen(function* () {
    const entries = yield* remoteEntries(context3);
    if (isFailure2(entries)) return fail2(entries.failure);
    const selected = selectRemote(entries.success);
    return isFailure2(selected) ? fail2(selected.failure) : succeed2(selected.success.name);
  });
}
function remoteEntries(context3) {
  const strategy = strategyFor(context3.vcs);
  if (strategy === null) {
    return Effect_exports.succeed(fail2("vcs-op: no VCS detected"));
  }
  return strategy.remoteEntries(context3);
}
function gitRemoteEntries(context3) {
  return Effect_exports.gen(function* () {
    const listed = yield* execAt(context3.stateDir, git, [
      "remote"
    ]);
    if (listed.code !== 0) {
      return fail2(
        commandError("vcs-op: unable to list git remotes", listed)
      );
    }
    const remotes = [];
    for (const name of lines(listed.stdout)) {
      const url = yield* execAt(context3.stateDir, git, [
        "remote",
        "get-url",
        name
      ]);
      remotes.push(
        url.code === 0 && url.stdout.trim() !== "" ? succeed2({ name, url: url.stdout.trim() }) : fail2(
          commandError("vcs-op: unable to read remote '" + name + "'", url)
        )
      );
    }
    const collected = [];
    for (const remote of remotes) {
      if (isFailure2(remote)) return fail2(remote.failure);
      collected.push(remote.success);
    }
    return succeed2(collected);
  });
}
function jjRemoteEntries(context3) {
  return Effect_exports.gen(function* () {
    const listed = yield* execAt(context3.stateDir, jj, [
      "git",
      "remote",
      "list"
    ]);
    if (listed.code !== 0) {
      return fail2(
        commandError("vcs-op: unable to list jj remotes", listed)
      );
    }
    return succeed2(
      lines(listed.stdout).map(parseJjRemote).filter((remote) => remote !== null)
    );
  });
}
function selectRemote(remotes) {
  const origin = remotes.find((remote) => remote.name === "origin");
  if (origin !== void 0) return succeed2(origin);
  if (remotes.length === 1) return succeed2(remotes[0]);
  if (remotes.length === 0) {
    return fail2("vcs-op: no remote configured");
  }
  return fail2(
    "vcs-op: multiple remotes configured but none is named origin"
  );
}
function parseJjRemote(line) {
  const parts2 = line.trim().split(" ").filter((part) => part !== "");
  if (parts2.length === 0) return null;
  if (parts2.length < 2) return null;
  return { name: parts2[0], url: parts2[1] };
}
function remoteGitDefault(context3, remote) {
  return Effect_exports.gen(function* () {
    const main = yield* gitRefExists(
      context3,
      "refs/remotes/" + remote + "/main"
    );
    if (isFailure2(main)) return failureValue(main.failure);
    if (main.success) {
      return { code: 0, value: "main", stdout: "main\n", stderr: "" };
    }
    const master = yield* gitRefExists(
      context3,
      "refs/remotes/" + remote + "/master"
    );
    if (isFailure2(master)) return failureValue(master.failure);
    if (master.success) {
      return { code: 0, value: "master", stdout: "master\n", stderr: "" };
    }
    return yield* localGitDefault(context3);
  });
}
function localGitDefault(context3) {
  return Effect_exports.gen(function* () {
    const main = yield* gitLocalRef(context3, "main");
    if (isFailure2(main)) return failureValue(main.failure);
    if (main.success) {
      return { code: 0, value: "main", stdout: "main\n", stderr: "" };
    }
    const master = yield* gitLocalRef(context3, "master");
    if (isFailure2(master)) return failureValue(master.failure);
    if (master.success) {
      return { code: 0, value: "master", stdout: "master\n", stderr: "" };
    }
    return failureValue(
      "vcs-op: unable to resolve default branch (no remote HEAD and no verified local main/master) \u2014 pass --base <branch> explicitly"
    );
  });
}
function localJjDefault(context3) {
  return Effect_exports.gen(function* () {
    const main = yield* jjBookmarkCommit(context3, "main", null);
    if (isFailure2(main)) return failureValue(main.failure);
    if (main.success !== null) {
      return { code: 0, value: "main", stdout: "main\n", stderr: "" };
    }
    const master = yield* jjBookmarkCommit(context3, "master", null);
    if (isFailure2(master)) return failureValue(master.failure);
    if (master.success !== null) {
      return { code: 0, value: "master", stdout: "master\n", stderr: "" };
    }
    return failureValue(
      "vcs-op: unable to resolve default branch (no remote main/master bookmark and no verified local main/master) \u2014 pass --base <branch> explicitly"
    );
  });
}
function firstKnownDefault(names) {
  for (const name of names) {
    if (name === "main" || name === "master") return name;
  }
  return null;
}
function gitReadBase(context3, base) {
  return Effect_exports.gen(function* () {
    const remote = yield* remoteName(context3);
    if (isSuccess2(remote)) {
      const name = remote.success;
      const exists = yield* gitRefExists(
        context3,
        "refs/remotes/" + name + "/" + base
      );
      if (isFailure2(exists)) return fail2(exists.failure);
      if (exists.success) return succeed2(name + "/" + base);
      return yield* gitLocalBase(context3, base);
    }
    return yield* gitLocalBase(context3, base);
  });
}
function withGitReadBase(context3, base, action) {
  return Effect_exports.gen(function* () {
    const resolved = yield* gitReadBase(context3, base);
    if (isFailure2(resolved)) return failureLine(resolved.failure);
    return yield* action(resolved.success);
  });
}
function gitLocalBase(context3, base) {
  return Effect_exports.gen(function* () {
    const exists = yield* gitRefExists(context3, "refs/heads/" + base);
    if (isFailure2(exists)) return fail2(exists.failure);
    if (exists.success) return succeed2(base);
    return fail2(
      "vcs-op: base '" + base + "' does not name a local or selected-remote branch"
    );
  });
}
function gitRefExists(context3, ref) {
  return Effect_exports.gen(function* () {
    const result4 = yield* execAt(context3.stateDir, git, [
      "show-ref",
      "--verify",
      "--quiet",
      ref
    ]);
    switch (result4.code) {
      case 0:
        return succeed2(true);
      case 1:
        return succeed2(false);
      default:
        return fail2(
          commandError(
            "vcs-op: unable to verify git ref '" + ref + "'",
            result4
          )
        );
    }
  });
}
function gitLocalRef(context3, name) {
  return gitRefExists(context3, "refs/heads/" + name);
}
function jjResolveBase(context3, base) {
  return Effect_exports.gen(function* () {
    const local = yield* jjBookmarkCommit(context3, base, null);
    if (isFailure2(local)) return fail2(local.failure);
    if (local.success !== null) return succeed2(local.success);
    const split = splitRemoteRef(base);
    if (split !== null) {
      return yield* remoteCommit(split.name, split.scope);
    }
    const remote = yield* remoteName(context3);
    if (isFailure2(remote)) return fail2(baseNotBookmark(base));
    return yield* remoteCommit(base, remote.success);
  });
  function remoteCommit(name, scope3) {
    return Effect_exports.gen(function* () {
      const found = yield* jjBookmarkCommit(context3, name, scope3);
      if (isFailure2(found)) return fail2(found.failure);
      if (found.success !== null) return succeed2(found.success);
      return fail2(baseNotBookmark(base));
    });
  }
}
function splitRemoteRef(value2) {
  const parts2 = value2.split("@");
  if (parts2.length === 2 && parts2[0] !== "" && parts2[1] !== "" && parts2[0] !== void 0 && parts2[1] !== void 0) {
    return { name: parts2[0], scope: parts2[1] };
  }
  return null;
}
function jjCommitIds(context3, revset) {
  return Effect_exports.gen(function* () {
    const result4 = yield* execAt(context3.stateDir, jj, [
      "log",
      "--revision",
      revset,
      "--no-graph",
      "--template",
      'commit_id ++ "\\n"'
    ]);
    if (result4.code !== 0) return fail2(result4);
    return succeed2(lines(result4.stdout));
  });
}
function jjBookmarkCommit(context3, name, remote) {
  return Effect_exports.gen(function* () {
    const label = remote === null ? name : name + "@" + remote;
    const revset = remote === null ? "bookmarks(" + exactPattern(name) + ")" : "remote_bookmarks(" + exactPattern(name) + ", remote=" + exactPattern(remote) + ")";
    const result4 = yield* jjCommitIds(context3, revset);
    if (isFailure2(result4)) {
      return fail2(
        commandError(
          "vcs-op: unable to resolve jj bookmark '" + label + "'",
          result4.failure
        )
      );
    }
    const shas = result4.success;
    if (shas.length === 0) return succeed2(null);
    if (shas.length === 1) return succeed2(shas[0]);
    return fail2(
      joinLines([
        "vcs-op: jj bookmark '" + label + "' is conflicted (targets: " + shas.join(", ") + ")",
        remote === null ? "        Nothing can be pinned while it names several revisions; point it at one with `jj bookmark set " + name + " -r <commit-id>`." : "        Nothing can be pinned while the remote bookmark '" + name + "' names several revisions on '" + remote + "'; re-sync its record with `jj git fetch --remote " + remote + "` and retry, or resolve the remote ref to a single target."
      ])
    );
  });
}
function exactPattern(value2) {
  return "exact:" + revsetString(value2);
}
function revsetString(value2) {
  return '"' + value2.replaceAll('"', '\\"').replaceAll("\\", "\\\\") + '"';
}
function baseNotBookmark(base) {
  return "vcs-op: base '" + base + "' does not name a local or selected-remote bookmark";
}
function sameGitRevision(context3, left, right) {
  return Effect_exports.gen(function* () {
    const leftResult = yield* execAt(context3.stateDir, git, [
      "rev-parse",
      left
    ]);
    const rightResult = yield* execAt(context3.stateDir, git, [
      "rev-parse",
      right
    ]);
    if (leftResult.code !== 0 || rightResult.code !== 0) {
      return fail2(
        "vcs-op: unable to compare current branch with default"
      );
    }
    return succeed2(
      leftResult.stdout.trim() === rightResult.stdout.trim()
    );
  });
}
function jjPickedUpWork(context3) {
  return Effect_exports.gen(function* () {
    const inspectFallback = "vcs-op: unable to inspect jj working copy for branch";
    const described = yield* execAt(context3.stateDir, jj, [
      "log",
      "--revisions",
      "@",
      "--no-graph",
      "--template",
      "description"
    ]);
    if (described.code !== 0) {
      return fail2(commandError(inspectFallback, described));
    }
    if (described.stdout.trim() !== "") return succeed2(false);
    const probe = yield* execAt(context3.stateDir, jj, [
      "diff",
      "--revisions",
      "@",
      "--name-only"
    ]);
    if (probe.code !== 0) {
      return fail2(commandError(inspectFallback, probe));
    }
    return succeed2(
      lines(probe.stdout).some((path) => path !== ".do-results.json")
    );
  });
}
function sameJjRevision(context3, left, rightSha, fallback) {
  return Effect_exports.gen(function* () {
    const result4 = yield* jjCommitIds(context3, left);
    if (isFailure2(result4)) return fail2(fallback);
    const shas = result4.success;
    if (shas.length === 1) return succeed2(shas[0] === rightSha);
    return succeed2(false);
  });
}
function currentFeatureBookmark(context3) {
  return Effect_exports.gen(function* () {
    const current = yield* currentBranchValue(context3);
    if (current.code !== 0) {
      return fail2(
        commandError("vcs-op: unable to resolve current feature bookmark", {
          code: current.code,
          stdout: current.stdout,
          stderr: current.stderr
        })
      );
    }
    if (current.value === "") {
      return fail2(
        "vcs-op: no feature bookmark is checked out; refusing broad jj push"
      );
    }
    if (context3.base === current.value) {
      return fail2(
        "vcs-op: current bookmark '" + current.value + "' is the base; refusing broad jj push"
      );
    }
    return succeed2(current.value);
  });
}
function validateBranchName(name) {
  if (name === "" || startsWith("-", name) || startsWith(".", name) || name.includes("..") || name.includes("@{") || [" ", "~", "^", ":", "?", "*", "[", "\\", ";"].some(
    (invalid2) => name.includes(invalid2)
  )) {
    return fail2("vcs-op branch: invalid branch name '" + name + "'");
  }
  return succeed2(void 0);
}
function failureValue(message) {
  return { code: 1, value: "", stdout: "", stderr: message + "\n" };
}
function commandError(fallback, result4) {
  return result4.stderr.trim() === "" ? fallback : result4.stderr.trim();
}
function lines(value2) {
  return value2.split("\n").map((line) => line.trim()).filter((line) => line !== "");
}
function joinWithSpace(values) {
  return values.join(" ");
}
function jjSplitPath(path) {
  return startsWith("-", path) ? "./" + path : path;
}
var noVcsOutcome = failureLine("vcs-op: no VCS detected");
function failureLine(value2) {
  return failure(1, value2 + "\n");
}
function failureLines(values) {
  return failure(1, joinLines(values) + "\n");
}
function joinLines(values) {
  return values.join("\n");
}
function firstLine(output) {
  return output.split("\n")[0].trim();
}
function stripRemote(remote, value2) {
  return startsWith(remote + "/", value2) ? value2.slice(remote.length + 1) : value2;
}

// src/do/results.ts
var runInit = Effect_exports.fn("Results.runInit")(function* (context3) {
  const existing = yield* readState(context3);
  const blocking = isSuccess2(existing) && isSome2(existing.success) ? unfinishedJobs(existing.success.value) : [];
  if (blocking.length === 0) {
    const timestamp = yield* Effect_exports.sync(nowIso);
    const state = initState(timestamp);
    yield* writeState(context3, state);
    return withValue(
      encodeState(state),
      withStdout(`init: startedAt=${timestamp}
`)
    );
  }
  return failText(
    `do-results: unfinished job(s) block init: ${jobIdList(blocking)} \u2014 resolve with job-end first`
  );
});
function withLoadedState(context3, action) {
  return Effect_exports.gen(function* () {
    const loaded = yield* loadState(context3);
    if (isFailure2(loaded)) return failText(loaded.failure);
    return yield* action(loaded.success);
  });
}
var runStepStart = Effect_exports.fn("Results.runStepStart")(function* (context3, name) {
  return yield* withLoadedState(
    context3,
    (state) => Effect_exports.gen(function* () {
      if (isSome2(state.pendingStep)) {
        const pending2 = state.pendingStep.value;
        return failText(
          `do-results: pendingStep '${wire(pending2.name)}' already active \u2014 call step-end before starting '${wire(name)}'`
        );
      }
      const timestamp = yield* Effect_exports.sync(nowIso);
      const pending = { name, startedAt: timestamp };
      const updated = startPending(pending, state);
      yield* writeState(context3, updated);
      return withValue(
        objectValue([
          [
            "pendingStep",
            getOrNull(stateGetJson("pendingStep", updated))
          ]
        ]),
        withStdout(`pending: ${wire(name)}
`)
      );
    })
  );
});
function unfinishedJobBlocker(operation, stepName, state) {
  const open = unfinishedJobs(state);
  const blocking = StepName.$is("done")(stepName) ? open : open.filter((job) => job.step._tag === stepName._tag);
  if (blocking.length === 0) return null;
  return `do-results: unfinished job(s) block ${operation} for '${wire(stepName)}': ${jobIdList(blocking)} \u2014 resolve with job-end first (non-completed outcomes require a verification reason)`;
}
function skippedReasonGuard(status, reason) {
  return StepStatus.$is("skipped")(status) && isNone2(reason) ? "do-results: reason required for skipped status \u2014 record why the step did not run" : null;
}
var runStepEnd = Effect_exports.fn("Results.runStepEnd")(function* (context3, status, verification, reason) {
  return yield* withLoadedState(context3, (state) => {
    if (isNone2(state.pendingStep)) {
      return Effect_exports.succeed(
        failText("do-results: no pendingStep \u2014 call step-start first")
      );
    }
    const pending = state.pendingStep.value;
    const guard = skippedReasonGuard(status, reason);
    if (guard !== null) return Effect_exports.succeed(failText(guard));
    const blocker = unfinishedJobBlocker("step-end", pending.name, state);
    if (blocker !== null) return Effect_exports.succeed(failText(blocker));
    return Effect_exports.gen(function* () {
      const completed = yield* Effect_exports.sync(nowIso);
      const timing = yield* validInterval(pending.startedAt, completed);
      if (isFailure2(timing)) return failText(timing.failure);
      const step = {
        name: pending.name,
        status,
        verification,
        startedAt: pending.startedAt,
        completedAt: completed,
        reason
      };
      const appended = appendStep(step, state);
      if (isFailure2(appended)) return failText(appended.failure);
      const updated = terminalize(
        pending.name,
        status,
        finishPending(appended.success)
      );
      yield* writeState(context3, updated);
      return withValue(
        recordedStepValue(updated),
        withStdout(
          `recorded: ${wire(pending.name)} ${wire(status)} (steps=${updated.steps.length}, pending=none)
`
        )
      );
    });
  });
});
var runStep = Effect_exports.fn("Results.runStep")(function* (context3, name, status, verification, startedAt, completedAt, reason) {
  return yield* withLoadedState(context3, (state) => {
    const guard = skippedReasonGuard(status, reason);
    if (guard !== null) return Effect_exports.succeed(failText(guard));
    const blocker = unfinishedJobBlocker("step", name, state);
    if (blocker !== null) return Effect_exports.succeed(failText(blocker));
    return Effect_exports.gen(function* () {
      const actualStart = yield* resolveNow(startedAt);
      const actualEnd = yield* resolveNow(completedAt);
      const timing = yield* validInterval(actualStart, actualEnd);
      if (isFailure2(timing)) return failText(timing.failure);
      const step = {
        name,
        status,
        verification,
        startedAt: actualStart,
        completedAt: actualEnd,
        reason
      };
      const appended = appendStep(step, state);
      if (isFailure2(appended)) return failText(appended.failure);
      const updated = terminalize(name, status, appended.success);
      yield* writeState(context3, updated);
      return withValue(
        recordedStepValue(updated),
        withStdout(
          `recorded: ${wire(name)} ${wire(status)} (steps=${updated.steps.length})
`
        )
      );
    });
  });
});
var runJobStart = Effect_exports.fn("Results.runJobStart")(function* (context3, input) {
  return yield* withLoadedState(
    context3,
    (state) => Effect_exports.gen(function* () {
      const started = yield* Effect_exports.sync(nowIso);
      const deadline = deadlineAfter(started, input.budgetMinutes);
      if (isFailure2(deadline))
        return failText(`do-driver: ${deadline.failure}`);
      const limit = deadline.success;
      const job = {
        id: input.id,
        name: input.name,
        step: input.step,
        startedAt: started,
        deadline: limit,
        finished: none2()
      };
      const deadlineText = isSome2(limit) ? ` deadline=${limit.value}` : "";
      const appended = appendJob(job, state);
      if (isFailure2(appended)) return failText(appended.failure);
      yield* writeState(context3, appended.success);
      return withValue(
        jobJson(job),
        withStdout(
          `job-start: ${input.id} step=${wire(input.step)}${deadlineText}
`
        )
      );
    })
  );
});
function deadlineAfter(started, budget) {
  if (isNone2(budget)) return succeed2(none2());
  const startedEpoch = isoToEpoch(started);
  if (isFailure2(startedEpoch)) return fail2(startedEpoch.failure);
  return succeed2(
    some2(formatEpochIso(startedEpoch.success + budget.value * 60))
  );
}
var runJobEnd = Effect_exports.fn("Results.runJobEnd")(function* (context3, input) {
  return yield* withLoadedState(
    context3,
    (state) => Effect_exports.gen(function* () {
      const completed = yield* Effect_exports.sync(nowIso);
      const resolved = resolveJob(
        input.id,
        input.outcome,
        input.verification,
        completed,
        state
      );
      if (isFailure2(resolved)) return failText(resolved.failure);
      yield* writeState(context3, resolved.success);
      const finishedJob = resolved.success.jobs.find(
        (job) => job.id === input.id
      );
      const openJob = state.jobs.find(
        (job) => unfinishedJobWithId(input.id, job)
      );
      const clampNote = openJob !== void 0 && finishNeedsClamp(openJob, completed) ? ` (finish ${completed} precedes startedAt ${openJob.startedAt} \u2014 clamped to start)` : "";
      const result4 = finishedJob === void 0 ? null : objectValue([
        ["job", jobJson(finishedJob)],
        ["clamped", clampNote !== ""],
        ["finishAttemptedAt", completed],
        ["clampNote", clampNote === "" ? null : clampNote]
      ]);
      return withValue(
        result4,
        withStdout(
          `job-end: ${input.id} ${wire(input.outcome)}${clampNote}
`
        )
      );
    })
  );
});
var runSet = Effect_exports.fn("Results.runSet")(function* (context3, field, value2) {
  return yield* withLoadedState(
    context3,
    (state) => Effect_exports.gen(function* () {
      const valid = yield* validateSetValue(context3, field, value2);
      const updated = (() => {
        if (isFailure2(valid)) return fail2(valid.failure);
        const json = jsonValueFor(field, value2);
        if (isFailure2(json)) return fail2(json.failure);
        return setField(field, json.success, state);
      })();
      if (isFailure2(updated)) return failText(updated.failure);
      const final = updated.success;
      yield* writeState(context3, final);
      return withValue(
        objectValue([
          ["field", field],
          ["value", getOrNull(stateGetJson(field, final))]
        ]),
        withStdout(`set: ${field}=${value2}
`)
      );
    })
  );
});
var runState = Effect_exports.fn("Results.runState")(function* (context3) {
  const loaded = yield* loadState(context3);
  if (isFailure2(loaded)) return failText(loaded.failure);
  return withValue(
    encodeState(loaded.success),
    withStdout(`${stringifyState(loaded.success)}
`)
  );
});
var runMigrate = Effect_exports.fn("Results.runMigrate")(function* (context3) {
  return yield* Effect_exports.gen(function* () {
    const existing = yield* readState(context3);
    if (isFailure2(existing)) {
      return failText(
        stateCorruptError(
          "do-driver",
          existing.failure,
          "resolve the store error before migrating"
        )
      );
    }
    if (isSome2(existing.success)) {
      return failText(
        "do-driver: cannot migrate because this worktree already has a SQLite state snapshot"
      );
    }
    const legacy = yield* readLegacyState(context3.stateDir);
    if (isFailure2(legacy)) {
      return failText(
        `do-driver: cannot read legacy workflow state: ${legacy.failure}`
      );
    }
    if (isNone2(legacy.success)) {
      return failText(
        `do-driver: no legacy workflow state at ${legacyStatePath(context3.stateDir)}`
      );
    }
    const state = legacy.success.value;
    yield* writeState(context3, state);
    const verified = yield* readState(context3);
    if (isSuccess2(verified) && isSome2(verified.success) && stringifyState(verified.success.value) === stringifyState(state)) {
      return withValue(
        objectValue([
          ["state", encodeState(state)],
          ["legacyPath", legacyStatePath(context3.stateDir)],
          ["storePath", storePath(context3)]
        ]),
        withStdout(
          `migrated workflow state to ${storePath(context3)}; legacy source left unchanged at ${legacyStatePath(context3.stateDir)}
`
        )
      );
    }
    if (isFailure2(verified)) {
      throw new Error(
        stateCorruptError(
          "do-driver",
          verified.failure,
          "verify the imported snapshot before continuing"
        )
      );
    }
    throw new Error(
      "do-driver: migration verification did not return the imported state"
    );
  });
});
function validateSetValue(context3, field, value2) {
  if (field === "base" && value2 !== noVcsBaseValue) {
    return validateBase(context3, value2);
  }
  return Effect_exports.succeed(succeed2(void 0));
}
var runDriverInit = Effect_exports.fn("Results.runDriverInit")(function* (context3, options) {
  return yield* Effect_exports.gen(function* () {
    const existing = yield* readState(context3);
    if (isFailure2(existing) && !options.restart) {
      return failText(
        stateCorruptError(
          "do-driver",
          existing.failure,
          "restore it or run init --restart"
        )
      );
    }
    if (isSuccess2(existing) && isSome2(existing.success) && isActiveRun(existing.success.value) && !options.restart) {
      return failWithCode(
        2,
        `do-driver: a /do run is already active (task: '${stateGet("task", existing.success.value)}', steps: ${existing.success.value.steps.length}) \u2014 finish it or run init --restart to discard it`
      );
    }
    const timestamp = yield* Effect_exports.sync(nowIso);
    const prior = isSuccess2(existing) ? existing.success : none2();
    const carriedJobs = isSome2(prior) && options.restart ? unfinishedJobs(prior.value) : [];
    const base = {
      ...initState(timestamp),
      jobs: carriedJobs
    };
    const vcsDetected = !VcsKind.$is("unknown")(context3.vcs);
    const isDefaultEntry = isNone2(options.from) || EntryPoint.$is("default")(options.from.value);
    const priorBase = flatMap(
      prior,
      (previous) => flatMap(
        stateGetJson("base", previous),
        (value2) => typeof value2 === "string" ? fromUndefinedOr(nonEmpty(value2)) : none2()
      )
    );
    const initialized = gen(function* () {
      const withNoVcs = yield* setField("noVcs", options.noVcs, base);
      const withReview = yield* setField(
        "review",
        options.review,
        withNoVcs
      );
      const withMinimal = yield* setField(
        "minimal",
        options.minimal,
        withReview
      );
      const withVcs = !vcsDetected ? withMinimal : yield* setField("vcs", vcsName(context3.vcs), withMinimal);
      const withForge = yield* setField(
        "forge",
        forgeName(context3.forge),
        withVcs
      );
      const withCapabilities = yield* putCapabilities(context3.forge, withForge);
      let withBase = withCapabilities;
      if (!options.noVcs && vcsDetected && !isDefaultEntry) {
        if (isSome2(priorBase) && priorBase.value !== noVcsBaseValue) {
          withBase = yield* setField(
            "base",
            priorBase.value,
            withCapabilities
          );
        }
      }
      let withFrom = withBase;
      if (isSome2(options.from)) {
        withFrom = yield* setField(
          "from",
          wire(options.from.value),
          withBase
        );
      }
      if (options.task === "") return withFrom;
      return yield* setField("task", options.task, withFrom);
    });
    if (isFailure2(initialized)) return failText(initialized.failure);
    const final = initialized.success;
    yield* writeState(context3, final);
    const fromText = isSome2(options.from) ? wire(options.from.value) : "default";
    const carriedText = carriedJobs.length === 0 ? "" : `carried unfinished job(s): ${jobIdList(carriedJobs)}
`;
    return withValue(
      encodeState(final),
      withStdout(
        `init: review=${options.review} noVcs=${options.noVcs} minimal=${options.minimal} from=${fromText} vcs=${vcsName(context3.vcs)}
${carriedText}`
      )
    );
  });
});
var runDriverSkip = Effect_exports.fn("Results.runDriverSkip")(function* (context3, step, reason) {
  return yield* withLoadedState(context3, (state) => {
    const blocker = unfinishedJobBlocker("step-end", step, state);
    if (blocker !== null) return Effect_exports.succeed(failText(blocker));
    return Effect_exports.gen(function* () {
      const started = yield* runStepStart(context3, step);
      if (started.exit !== 0) return started;
      const ended = yield* runStepEnd(
        context3,
        StepStatus.skipped(),
        "",
        fromUndefinedOr(nonEmpty(reason))
      );
      return withValue(ended.value, append(started, ended));
    });
  });
});
var validInterval = Effect_exports.fn("Results.validInterval")(function* (startedAt, completedAt) {
  const started = isoToEpoch(startedAt);
  const completed = isoToEpoch(completedAt);
  if (isFailure2(started)) {
    return fail2(`do-results: ${started.failure}`);
  }
  if (isFailure2(completed)) {
    return fail2(`do-results: ${completed.failure}`);
  }
  if (completed.success < started.success) {
    return fail2(
      `do-results: completedAt '${completedAt}' precedes startedAt '${startedAt}'`
    );
  }
  return succeed2(void 0);
});
var booleanFields = [
  "review",
  "noVcs",
  "minimal",
  "hasEvidence",
  "supportsPrCreate",
  "supportsPrComment",
  "supportsIssueView",
  "supportsPrChecks",
  "requireRemote"
];
function jsonValueFor(field, value2) {
  if (field === "steps" || field === "pendingStep") {
    try {
      return succeed2(JSON.parse(value2));
    } catch (error) {
      return fail2(errorText(error));
    }
  }
  if (booleanFields.includes(field)) {
    if (value2 === "true") return succeed2(true);
    if (value2 === "false") return succeed2(false);
    return fail2(`do-results: field '${field}' must be true or false`);
  }
  return succeed2(value2);
}
function putCapabilities(forge, state) {
  return gen(function* () {
    const withCreate = yield* setField(
      "supportsPrCreate",
      supports(forge, "pr-create"),
      state
    );
    const withComment = yield* setField(
      "supportsPrComment",
      supports(forge, "pr-comment"),
      withCreate
    );
    const withIssue = yield* setField(
      "supportsIssueView",
      supports(forge, "issue-view"),
      withComment
    );
    return yield* setField(
      "supportsPrChecks",
      supports(forge, "pr-checks"),
      withIssue
    );
  });
}
var loadState = Effect_exports.fn("Results.loadState")(function* (context3) {
  const result4 = yield* readState(context3);
  if (isFailure2(result4)) {
    return fail2(
      stateCorruptError(
        "do-results",
        result4.failure,
        "restore it or run do-results init --restart"
      )
    );
  }
  if (isNone2(result4.success)) {
    return fail2(
      "do-results: workflow state not found \u2014 run do-results init first"
    );
  }
  return succeed2(result4.success.value);
});
function resolveNow(value2) {
  return value2 === "now" ? Effect_exports.sync(nowIso) : Effect_exports.succeed(value2);
}
function terminalize(name, status, state) {
  if (!StepName.$is("done")(name)) return state;
  return finishWorkflow(
    StepStatus.$is("failed")(status) ? WorkflowStatus.failed() : WorkflowStatus.completed(),
    state
  );
}
function isActiveRun(state) {
  return ActiveStatus.$is("working")(state.active) || ActiveStatus.$is("waiting")(state.active);
}
function objectValue(fields) {
  return Object.fromEntries(fields);
}
function recordedStepValue(state) {
  const recorded = state.steps[state.steps.length - 1];
  const step = recorded === void 0 ? null : stepJson(recorded);
  return objectValue([
    ["step", step],
    ["steps", state.steps.length],
    ["pendingStep", getOrNull(stateGetJson("pendingStep", state))]
  ]);
}

// src/do/done-summary.ts
var run = Effect_exports.fn("DoneSummary.run")(function* (context3) {
  const loaded = yield* loadState(context3);
  if (isFailure2(loaded)) {
    const error = loaded.failure;
    return failText(
      startsWith("do-results: ", error) ? `done: ${error.slice(12)}` : error
    );
  }
  const state = loaded.success;
  const jobs = unfinishedJobs(state);
  if (jobs.length === 0) {
    const summary = yield* compute(state);
    if (isFailure2(summary)) {
      return failText(`done: ${summary.failure}`);
    }
    const value2 = summary.success;
    return withValue(
      summaryValue(state, value2),
      withStdout(renderMarkdown(value2) + renderFacts(value2))
    );
  }
  const now = yield* Effect_exports.sync(nowIso);
  const current = isoToEpoch(now);
  if (isFailure2(current)) {
    return failText(`done: invalid current time: ${current.failure}`);
  }
  const described = jobs.map((job) => describeUnfinished(current.success, job));
  return failText(
    `done: unfinished job(s): ${described.join(", ")} \u2014 resolve with job-end before summary (non-completed outcomes require a verification reason)`
  );
});
function describeUnfinished(nowEpoch, job) {
  const detail = valueTags2(deadlineStatus(nowEpoch, job), {
    Stalled: () => ` (stalled past deadline ${getOrElse(job.deadline, () => "")})`,
    Unparsable: (value2) => ` (deadline unparsable "${value2.raw}")`,
    Ok: () => "",
    None: () => " (no deadline \u2014 unbounded)"
  });
  return `'${job.id}'${detail}`;
}
var compute = Effect_exports.fn("DoneSummary.compute")(function* (state) {
  const now = yield* Effect_exports.sync(nowIso);
  const firstStep = state.steps[0];
  const firstStarted = firstStep !== void 0 ? firstStep.startedAt : isSome2(state.pendingStep) ? state.pendingStep.value.startedAt : state.startedAt;
  const lastStep = state.steps[state.steps.length - 1];
  const lastCompleted = isSome2(state.pendingStep) ? now : lastStep !== void 0 ? lastStep.completedAt : state.startedAt;
  const totalStart = isoToEpoch(firstStarted);
  const totalEnd = isoToEpoch(lastCompleted);
  const timed3 = state.steps.map(timedStep);
  if (isFailure2(totalStart)) {
    return fail2(totalStart.failure);
  }
  if (isFailure2(totalEnd)) return fail2(totalEnd.failure);
  const rows = [];
  for (const item of timed3) {
    if (isFailure2(item)) return fail2(item.failure);
    rows.push(item.success);
  }
  let pending = none2();
  if (isSome2(state.pendingStep)) {
    const timedPendingResult = timedPending(now, state.pendingStep.value);
    if (isFailure2(timedPendingResult)) {
      return fail2(timedPendingResult.failure);
    }
    pending = some2(timedPendingResult.success);
  }
  const totalDuration = Math.max(0, totalEnd.success - totalStart.success);
  const nonSkipped = rows.filter(
    (item) => !StepStatus.$is("skipped")(item.step.status)
  );
  const durations = nonSkipped.map((item) => ({
    step: item.step,
    seconds: item.seconds
  }));
  const slowest = slowestStep(durations);
  const dominant = durations.map((item) => dominantName(totalDuration, item)).filter(isSome2).map((name) => name.value);
  const skipped = rows.filter((item) => StepStatus.$is("skipped")(item.step.status)).map((item) => ({
    name: item.step.name,
    reason: item.step.reason
  }));
  const failed = rows.filter((item) => StepStatus.$is("failed")(item.step.status)).map((item) => item.step.name);
  return succeed2({
    rows,
    pending,
    totalSeconds: totalDuration,
    slowest,
    dominant,
    skipped,
    failed,
    jobs: state.jobs
  });
});
function renderMarkdown(summary) {
  const completedRows = summary.rows.map(
    (item) => renderTimedRow(summary.totalSeconds, item)
  );
  const pendingRows = isSome2(summary.pending) ? [
    `| ${wire(summary.pending.value.name)} | \u22EF | ${fmtDur(summary.pending.value.seconds)} | (in progress) |`
  ] : [];
  const rows = [...completedRows, ...pendingRows];
  const table = "| Step | Status | Duration | Verification |\n|------|--------|----------|--------------|\n" + rows.join("\n") + (rows.length === 0 ? "" : "\n") + "| **Total** | | **" + fmtDur(summary.totalSeconds) + "** | |\n\n";
  const slowLine = isSome2(summary.slowest) ? `**Slowest step**: \`${wire(summary.slowest.value.name)}\` (${fmtDur(summary.slowest.value.seconds)})
` : "";
  const jobsSection = summary.jobs.length === 0 ? "" : "**Jobs**\n\n| Job | Name | Step | Started | Deadline | Outcome | Verification |\n|-----|------|------|---------|----------|---------|--------------|\n" + summary.jobs.map(jobRow).join("\n") + "\n";
  return table + slowLine + jobsSection + "\n";
}
function jobRow(job) {
  const finished = job.finished;
  return "| " + escapeVerification(job.id) + " | " + escapeVerification(job.name) + " | " + wire(job.step) + " | " + escapeVerification(job.startedAt) + " | " + escapeVerification(getOrElse(job.deadline, () => "\u2014")) + " | " + (isSome2(finished) ? wire(finished.value.outcome) : "\u2014") + " | " + (isSome2(finished) && isSome2(finished.value.verification) ? escapeVerification(finished.value.verification.value) : "") + " |";
}
function renderFacts(summary) {
  const slowestName = match(summary.slowest, {
    onNone: () => "",
    onSome: (slowest) => wire(slowest.name)
  });
  const slowestSeconds = match(summary.slowest, {
    onNone: () => 0,
    onSome: (slowest) => slowest.seconds
  });
  const pendingName = match(summary.pending, {
    onNone: () => "",
    onSome: (pending) => wire(pending.name)
  });
  return `
<<<FACTS
totalSeconds=${summary.totalSeconds}
slowestStep=${slowestName}
slowestSeconds=${slowestSeconds}
dominantSteps=${summary.dominant.map(wire).join(",")}
skippedSteps=${summary.skipped.map(skippedText).join(",")}
failedSteps=${summary.failed.map(wire).join(",")}
pendingStep=${pendingName}
FACTS
`;
}
function timedStep(step) {
  const started = isoToEpoch(step.startedAt);
  const completed = isoToEpoch(step.completedAt);
  if (isFailure2(started)) return fail2(started.failure);
  if (isFailure2(completed)) return fail2(completed.failure);
  return succeed2({
    step,
    seconds: Math.max(0, completed.success - started.success)
  });
}
function timedPending(now, pending) {
  const started = isoToEpoch(pending.startedAt);
  const ended = isoToEpoch(now);
  if (isFailure2(started)) return fail2(started.failure);
  if (isFailure2(ended)) return fail2(ended.failure);
  return succeed2({
    name: pending.name,
    seconds: Math.max(0, ended.success - started.success)
  });
}
var dominantPercentThreshold = 30;
function renderTimedRow(totalDuration, item) {
  const step = item.step;
  const seconds = item.seconds;
  const icon = valueTags2(step.status, {
    passed: () => "\u2713",
    failed: () => "\u2717",
    skipped: () => "\u2014"
  });
  const bold = !StepStatus.$is("skipped")(step.status) && totalDuration > 0 && Math.floor(seconds * 100 / totalDuration) >= dominantPercentThreshold;
  const durationText = bold ? `**${fmtDur(seconds)}**` : fmtDur(seconds);
  const verification = escapeVerification(step.verification);
  return `| ${wire(step.name)} | ${icon} | ${durationText} | ${verification} |`;
}
function slowestStep(values) {
  let best = none2();
  for (const item of values) {
    best = isNone2(best) || item.seconds > best.value.seconds ? some2({ name: item.step.name, seconds: item.seconds }) : best;
  }
  return best;
}
function dominantName(totalDuration, item) {
  return totalDuration > 0 && Math.floor(item.seconds * 100 / totalDuration) >= dominantPercentThreshold ? some2(item.step.name) : none2();
}
function skippedText(entry) {
  return `${wire(entry.name)}:${getOrElse(entry.reason, () => "unspecified")}`;
}
function fmtDur(seconds) {
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}
function summaryValue(state, summary) {
  const pendingStep = match(summary.pending, {
    onNone: () => null,
    onSome: (pending) => ({
      name: wire(pending.name),
      seconds: pending.seconds
    })
  });
  const slowest = match(summary.slowest, {
    onNone: () => null,
    onSome: (slowest2) => ({
      name: wire(slowest2.name),
      seconds: slowest2.seconds
    })
  });
  return {
    workflow: {
      workflow: wire(state.workflow),
      startedAt: state.startedAt,
      active: wire(state.active),
      status: wire(state.status)
    },
    steps: summary.rows.map(rowValue),
    pendingStep,
    jobs: summary.jobs.map(jobJson),
    totalSeconds: summary.totalSeconds,
    slowest,
    dominantSteps: summary.dominant.map(wire),
    skippedSteps: summary.skipped.map(skippedText),
    failedSteps: summary.failed.map(wire)
  };
}
function rowValue(row) {
  const value2 = {
    name: wire(row.step.name),
    status: wire(row.step.status),
    verification: row.step.verification,
    startedAt: row.step.startedAt,
    completedAt: row.step.completedAt,
    seconds: row.seconds
  };
  if (isSome2(row.step.reason)) value2["reason"] = row.step.reason.value;
  return value2;
}
function escapeVerification(value2) {
  return value2.replaceAll("\n", " ").replaceAll("|", "\\|");
}

// src/do/nickel-bridge.ts
function bridgePath(bundle) {
  return `${bundle}/../nickel-vm/scripts/cli-bridge.mjs`;
}
function bridgeRequest(context3, stateSource, seed) {
  return seed === null ? JSON.stringify({
    operation: "cli",
    cwd: context3.stateDir,
    state_source: stateSource
  }) : JSON.stringify({
    operation: "cli_seed",
    seed,
    cwd: context3.stateDir,
    state_source: stateSource
  });
}
function bridgeOutcome(result4) {
  if (result4.code !== 0) return fromExec(result4);
  let parsed;
  try {
    parsed = JSON.parse(result4.stdout);
  } catch (error) {
    return failure(
      1,
      `nickel-cli: invalid bridge response: ${errorText(error)}
`
    );
  }
  const decoded = decodeBridge(parsed);
  if (isFailure2(decoded)) {
    return failure(
      1,
      `nickel-cli: invalid bridge response: ${decoded.failure}
`
    );
  }
  const value2 = decoded.success;
  return withValue(value2.value, {
    exit: value2.exit,
    output: Output.Captured({
      output: {
        stdout: value2.stdout,
        stderr: value2.stderr,
        stderrFirst: false
      }
    }),
    value: null
  });
}
function decodeBridge(json) {
  if (typeof json !== "object" || json === null || Array.isArray(json)) {
    return fail2("response must be an object");
  }
  const object = json;
  const exitValue = "exit" in object ? object["exit"] : void 0;
  if (typeof exitValue !== "number") {
    return fail2("response exit must be a number");
  }
  const exit3 = floorInt(exitValue);
  const stdout = requiredJsonString("stdout", object);
  if (isFailure2(stdout)) return fail2(stdout.failure);
  const stderr = requiredJsonString("stderr", object);
  if (isFailure2(stderr)) return fail2(stderr.failure);
  if (!("value" in object)) {
    return fail2("response value is required");
  }
  return succeed2({
    exit: exit3,
    stdout: stdout.success,
    stderr: stderr.success,
    value: object["value"]
  });
}
function requiredJsonString(field, object) {
  const value2 = field in object ? object[field] : void 0;
  return typeof value2 === "string" ? succeed2(value2) : fail2(`response ${field} must be a string`);
}
function floorInt(value2) {
  if (!Number.isFinite(value2)) return 0;
  const floored = Math.floor(value2);
  if (floored >= 2147483647) return 2147483647;
  if (floored <= -2147483648) return -2147483648;
  return floored;
}

// src/do/nickel-runtime.ts
var run2 = Effect_exports.fn("NickelRuntime.run")(function* (context3, seed) {
  const bundle = yield* bundleDir();
  const loaded = yield* readState(context3);
  if (isFailure2(loaded)) {
    return failure(
      1,
      `nickel-cli: unable to read workflow state: ${loaded.failure}
`
    );
  }
  if (isNone2(loaded.success)) {
    return failure(
      1,
      "nickel-cli: workflow state not found \u2014 run do-driver init first\n"
    );
  }
  const request3 = bridgeRequest(
    context3,
    stringifyState(loaded.success.value),
    seed
  );
  const result4 = yield* execInputAt(
    context3.stateDir,
    "node",
    [bridgePath(bundle)],
    request3
  );
  return bridgeOutcome(result4);
});

// src/do/sync.ts
var run3 = Effect_exports.fn("Sync.run")(function* (context3, options) {
  const startedAt = yield* Effect_exports.sync(nowIso);
  const fetched = yield* fetchPhase(context3, options.noVcs);
  if (isFailure2(fetched)) {
    return yield* failSync3(context3, fetched.failure);
  }
  const phases = fetched.success;
  const inspected = options.noVcs ? null : yield* inspectDirty(context3);
  if (inspected !== null && Dirty.$is("InspectionFailed")(inspected)) {
    return yield* failSync3(
      context3,
      append(phaseOutput(phases), inspected.outcome)
    );
  }
  const resolvedContext = yield* resolveContext(context3, options, startedAt);
  if (isFailure2(resolvedContext)) {
    return yield* failSync3(context3, resolvedContext.failure);
  }
  const resolved = yield* basePhase(context3, options, resolvedContext.success);
  if (isFailure2(resolved)) {
    return yield* failSync3(context3, resolved.failure);
  }
  const base = resolved.success;
  const dirtyWarning = inspected !== null && Dirty.$is("DirtyDetected")(inspected) ? failure(
    0,
    "Dirty tree detected. Continuing will create a fresh branch on top of these changes. If you wanted the agent to extend your WIP in place without touching git, re-run with --no-vcs.\n"
  ) : success;
  const protocol = yield* recordPhase(context3, options, startedAt, base);
  return append(
    append(phaseOutput(phases), dirtyWarning),
    protocol
  );
});
function fetchPhase(context3, noVcs) {
  return Effect_exports.gen(function* () {
    if (noVcs) {
      return succeed2({
        quietFetch: success,
        quietRefresh: success,
        forwarded: success
      });
    }
    const fetched = yield* fetchValue(context3);
    const quietFetch = quietResult(fetched);
    if (fetched.exit !== 0) return fail2(quietFetch);
    const refreshed = yield* refreshDefaultBranchValue(context3);
    const quietRefresh = quietResult(refreshed);
    if (refreshed.exit !== 0) {
      return fail2(append(quietFetch, quietRefresh));
    }
    const forwarded = yield* runVcsOp(
      context3,
      VcsOp.FastForwardIfSafe()
    );
    if (forwarded.exit !== 0) {
      return fail2(
        append(append(quietFetch, quietRefresh), forwarded)
      );
    }
    return succeed2({ quietFetch, quietRefresh, forwarded });
  });
}
function phaseOutput(phase) {
  return append(
    append(phase.quietFetch, phase.quietRefresh),
    phase.forwarded
  );
}
function failSync3(context3, outcome) {
  return Effect_exports.gen(function* () {
    const existing = yield* readState(context3);
    if (isFailure2(existing)) {
      return append(
        outcome,
        failText(
          `sync: unable to read state while recording failure: ${existing.failure}`
        )
      );
    }
    if (isNone2(existing.success)) {
      return outcome;
    }
    const written = yield* Effect_exports.catchDefect(
      Effect_exports.map(
        writeState(
          context3,
          finishWorkflow(WorkflowStatus.failed(), existing.success.value)
        ),
        () => succeed2(void 0)
      ),
      (error) => Effect_exports.succeed(fail2(errorText(error)))
    );
    if (isFailure2(written)) {
      return append(
        outcome,
        failText(`sync: unable to mark workflow as failed: ${written.failure}`)
      );
    }
    return outcome;
  });
}
function resolveContext(context3, options, startedAt) {
  return Effect_exports.gen(function* () {
    const initial = yield* readState(context3);
    if (isFailure2(initial)) {
      return fail2(failText(`sync: ${initial.failure}`));
    }
    const state0 = getOrElse(
      initial.success,
      () => initState(startedAt)
    );
    const state1 = putSyncFields(context3, options.noVcs, state0);
    if (isFailure2(state1)) {
      return fail2(failText(`sync: ${state1.failure}`));
    }
    return succeed2(state1.success);
  });
}
function noVcsBase(state1) {
  const state2 = setField("base", noVcsBaseValue, state1);
  if (isFailure2(state2)) {
    return fail2(failText(`sync: ${state2.failure}`));
  }
  return succeed2({
    state: state2.success,
    branch: noVcsBaseValue,
    defaultRef: noVcsBaseValue,
    base: noVcsBaseValue
  });
}
function basePhase(context3, options, state1) {
  if (options.noVcs) return Effect_exports.succeed(noVcsBase(state1));
  return Effect_exports.gen(function* () {
    const branchResult = yield* headRevisionValue(context3);
    const defaultResult = yield* defaultBranchValue(context3);
    if (branchResult.code !== 0) {
      return fail2(renderValue(branchResult));
    }
    if (defaultResult.code !== 0) {
      return fail2(renderValue(defaultResult));
    }
    const baseResult = yield* resolveSyncBase(
      options,
      defaultResult.value,
      context3
    );
    if (isFailure2(baseResult)) {
      return fail2(failWithCode(2, baseResult.failure));
    }
    const base = baseResult.success;
    const state2 = setField("base", base, state1);
    if (isFailure2(state2)) {
      return fail2(failText(`sync: ${state2.failure}`));
    }
    return succeed2({
      state: state2.success,
      branch: branchResult.value,
      defaultRef: defaultResult.value,
      base
    });
  });
}
function recordPhase(context3, options, startedAt, resolved) {
  return Effect_exports.gen(function* () {
    const completed = yield* Effect_exports.sync(nowIso);
    const contextWithBase = {
      ...context3,
      base: resolved.base
    };
    const fetchState = options.noVcs ? "fetch skipped" : "fetch ok";
    const step = {
      name: StepName.sync(),
      status: StepStatus.passed(),
      verification: `${fetchState}; vcs=${vcsName(context3.vcs)}; forge=${forgeName(context3.forge)}; noVcs=${options.noVcs}; base=${resolved.base}`,
      startedAt,
      completedAt: completed,
      reason: none2()
    };
    const appended = appendStep(step, resolved.state);
    if (isFailure2(appended)) {
      return failText(appended.failure);
    }
    const updated = appended.success;
    yield* writeState(context3, updated);
    return withStdout(
      `vcs=${vcsName(contextWithBase.vcs)}
forge=${forgeName(contextWithBase.forge)}
branch=${resolved.branch}
defaultBranch=${resolved.defaultRef}
base=${resolved.base}
`
    );
  });
}
function quietResult(result4) {
  if (Output.$is("Passthrough")(result4.output)) return result4;
  const output = result4.output.output;
  return {
    exit: result4.exit,
    value: null,
    output: Output.Captured({
      output: {
        stdout: "",
        stderr: output.stderr,
        stderrFirst: output.stderr !== ""
      }
    })
  };
}
function putSyncFields(context3, noVcs, state) {
  const withVcs = setField("vcs", vcsName(context3.vcs), state);
  if (isFailure2(withVcs)) return withVcs;
  const withForge = setField(
    "forge",
    forgeName(context3.forge),
    withVcs.success
  );
  if (isFailure2(withForge)) return withForge;
  const withNoVcs = setField("noVcs", noVcs, withForge.success);
  if (isFailure2(withNoVcs)) return withNoVcs;
  return putCapabilities(context3.forge, withNoVcs.success);
}
function resolveSyncBase(options, defaultRef, context3) {
  if (isSome2(options.base)) {
    const requested = options.base.value;
    return Effect_exports.gen(function* () {
      const valid = yield* validateBase(context3, requested);
      return isFailure2(valid) ? fail2(`sync: invalid --base '${requested}': ${valid.failure}`) : succeed2(requested);
    });
  }
  if (options.stack) {
    return Effect_exports.gen(function* () {
      const current = yield* currentBranchValue(context3);
      if (current.code !== 0) {
        return fail2(
          current.stderr === "" ? "sync: unable to resolve current branch" : current.stderr.trim()
        );
      }
      if (current.value === "" || current.value === defaultRef || current.value === "HEAD") {
        return noFeatureBranch(current.value, defaultRef);
      }
      const atDefault = yield* currentAtDefault(context3, defaultRef);
      if (isFailure2(atDefault)) {
        return fail2(
          `sync: unable to compare current branch with default: ${atDefault.failure}`
        );
      }
      return atDefault.success ? noFeatureBranch(current.value, defaultRef) : succeed2(current.value);
    });
  }
  return Effect_exports.succeed(succeed2(defaultRef));
}
function noFeatureBranch(current, defaultRef) {
  return fail2(
    "sync: --stack found no feature branch to stack onto\n       current branch is '" + (current === "" ? "<none>" : `${current}' (default is '${defaultRef}').
       checkout the feature branch first, or pass --base <branch> explicitly.`)
  );
}

// src/do/ops.ts
var ResultsOp = Data_exports.taggedEnum();
var DriverOp = Data_exports.taggedEnum();
var SyncOp = Data_exports.taggedEnum();
var DoneOp = Data_exports.taggedEnum();
var NickelOp = Data_exports.taggedEnum();
var resultsCommandNames = "init|step-start|step-end|step|set";
var resultsUsage = `Usage: do-results <${resultsCommandNames}> ...`;
var driverOperationNames = [
  "init",
  "start",
  "end",
  "skip",
  "set",
  "summary",
  "state",
  "migrate",
  "job-start",
  "job-end"
];
var doDriverUsage = `Usage: do-driver <${driverOperationNames.join("|")}> ...`;
var fiveRequiredMessage = "name, status, verification, startedAt, and completedAt are required";
function takeFive(values) {
  const name = requiredNonEmpty(values);
  if (name === void 0)
    return fail2(parseError(1, fiveRequiredMessage));
  const status = requiredNonEmpty(name.rest);
  if (status === void 0)
    return fail2(parseError(1, fiveRequiredMessage));
  const verification = status.rest[0];
  if (verification === void 0)
    return fail2(parseError(1, fiveRequiredMessage));
  const startedAt = requiredNonEmpty(status.rest.slice(1));
  if (startedAt === void 0)
    return fail2(parseError(1, fiveRequiredMessage));
  const completedAt = requiredNonEmpty(startedAt.rest);
  if (completedAt === void 0)
    return fail2(parseError(1, fiveRequiredMessage));
  return succeed2({
    name: name.value,
    status: status.value,
    verification,
    startedAt: startedAt.value,
    completedAt: completedAt.value,
    tail: completedAt.rest
  });
}
function optionalHead(values) {
  const head3 = values[0];
  return head3 === void 0 ? none2() : fromUndefinedOr(nonEmpty(head3));
}
function headOrEmpty(values) {
  return values[0] ?? "";
}
function parseResultsOp(args2) {
  const parsed = requiredNonEmpty(args2);
  if (parsed === void 0) return fail2(parseError(1, resultsUsage));
  const { value: command, rest } = parsed;
  switch (command) {
    case "init":
      return succeed2(ResultsOp.ResultsInit());
    case "step-start": {
      const required = requiredNonEmpty(rest);
      if (required === void 0)
        return fail2(parseError(1, "name required"));
      const valid = validWorkflowStep(required.value);
      if (isFailure2(valid)) return fail2(valid.failure);
      return succeed2(
        ResultsOp.ResultsStepStart({ name: valid.success })
      );
    }
    case "step-end": {
      const required = requiredNonEmpty(rest);
      if (required === void 0)
        return fail2(
          parseError(1, "status required (passed|failed|skipped)")
        );
      const valid = validStepStatus(required.value);
      if (isFailure2(valid)) return fail2(valid.failure);
      return succeed2(
        ResultsOp.ResultsStepEnd({
          status: valid.success,
          verification: headOrEmpty(required.rest),
          reason: optionalHead(required.rest.slice(1))
        })
      );
    }
    case "step": {
      const five = takeFive(rest);
      if (isFailure2(five)) return fail2(five.failure);
      const { name, status, verification, startedAt, completedAt, tail } = five.success;
      const validName = validWorkflowStep(name);
      if (isFailure2(validName)) return fail2(validName.failure);
      const validStatus = validStepStatus(status);
      if (isFailure2(validStatus))
        return fail2(validStatus.failure);
      return succeed2(
        ResultsOp.ResultsStep({
          name: validName.success,
          status: validStatus.success,
          verification,
          startedAt,
          completedAt,
          reason: optionalHead(tail)
        })
      );
    }
    case "set": {
      const field = requiredNonEmpty(rest);
      if (field === void 0)
        return fail2(parseError(1, "field required"));
      const value2 = requiredNonEmpty(field.rest);
      if (value2 === void 0)
        return fail2(parseError(1, "value required"));
      return succeed2(
        ResultsOp.ResultsSet({ field: field.value, value: value2.value })
      );
    }
    default:
      return fail2(
        parseError(1, `Unknown command: ${command}
${resultsUsage}`)
      );
  }
}
function parseDriverOp(args2) {
  const parsed = requiredNonEmpty(args2);
  if (parsed === void 0) return fail2(parseError(1, doDriverUsage));
  const { value: command, rest } = parsed;
  switch (command) {
    case "init":
      return parseDriverInit(rest);
    case "start": {
      const required = requiredNonEmpty(rest);
      if (required === void 0)
        return fail2(parseError(1, "step required"));
      const valid = validWorkflowStep(required.value);
      if (isFailure2(valid)) return fail2(valid.failure);
      return succeed2(DriverOp.DriverStart({ step: valid.success }));
    }
    case "end": {
      const required = requiredNonEmpty(rest);
      if (required === void 0)
        return fail2(
          parseError(1, "status required (passed|failed|skipped)")
        );
      const valid = validStepStatus(required.value);
      if (isFailure2(valid)) return fail2(valid.failure);
      return succeed2(
        DriverOp.DriverEnd({
          status: valid.success,
          verification: headOrEmpty(required.rest),
          reason: optionalHead(required.rest.slice(1))
        })
      );
    }
    case "skip": {
      const required = requiredNonEmpty(rest);
      if (required === void 0)
        return fail2(parseError(1, "step required"));
      const valid = validWorkflowStep(required.value);
      if (isFailure2(valid)) return fail2(valid.failure);
      const reason = requiredNonEmpty(required.rest);
      if (reason === void 0)
        return fail2(parseError(1, "reason required"));
      return succeed2(
        DriverOp.DriverSkip({ step: valid.success, reason: reason.value })
      );
    }
    case "set": {
      const field = requiredNonEmpty(rest);
      if (field === void 0)
        return fail2(parseError(1, "field required"));
      const value2 = requiredNonEmpty(field.rest);
      if (value2 === void 0)
        return fail2(parseError(1, "value required"));
      return succeed2(
        DriverOp.DriverSet({ field: field.value, value: value2.value })
      );
    }
    case "summary":
      return succeed2(DriverOp.DriverSummary());
    case "state":
      return succeed2(DriverOp.DriverState());
    case "migrate":
      return succeed2(DriverOp.DriverMigrate());
    case "job-start":
      return parseJobStart(rest);
    case "job-end":
      return parseJobEnd(rest);
    default:
      return fail2(
        parseError(1, `Unknown command: ${command}
${doDriverUsage}`)
      );
  }
}
function parseDriverInit(args2) {
  let state = {
    review: false,
    noVcs: false,
    minimal: false,
    restart: false,
    from: none2(),
    task: ""
  };
  let remaining = args2;
  for (; ; ) {
    if (remaining.length === 0) {
      if (state.review && isSome2(state.from) && !EntryPoint.$is("default")(state.from.value)) {
        const fromText = wire(state.from.value);
        return fail2(
          parseError(
            2,
            `do-driver: --review is incompatible with --from=${fromText}
         --from=${fromText} starts past research, where the plan-approval pause lives.
         drop --review if the plan is already approved, or drop --from for a full workflow.`
          )
        );
      }
      return succeed2(DriverOp.DriverInit(state));
    }
    const arg = remaining[0];
    const after = remaining.slice(1);
    if (arg === "--review") {
      state = { ...state, review: true };
    } else if (arg === "--no-vcs") {
      state = { ...state, noVcs: true };
    } else if (arg === "--minimal") {
      state = { ...state, minimal: true };
    } else if (arg === "--restart") {
      state = { ...state, restart: true };
    } else if (arg === "--base") {
      return fail2(
        parseError(
          2,
          "do-driver: --base is a sync flag, not an init flag.\n         pass it to sync <true|false> --base <branch>, not to do-driver init."
        )
      );
    } else if (arg === "--stack") {
      return fail2(
        parseError(
          2,
          "do-driver: --stack is a sync flag, not an init flag.\n         pass it to sync <true|false> --stack, not to do-driver init."
        )
      );
    } else if (startsWith("--from=", arg)) {
      const from = nonEmpty(arg.slice(7));
      if (from === void 0) {
        return fail2(
          parseError(2, "do-driver: --from requires a non-empty step")
        );
      }
      const valid = validEntryPoint(from);
      if (isFailure2(valid)) return fail2(valid.failure);
      state = { ...state, from: some2(valid.success) };
    } else if (startsWith("--", arg)) {
      return fail2(parseError(2, `do-driver: unknown flag: ${arg}`));
    } else if (state.task !== "") {
      return fail2(
        parseError(
          2,
          `do-driver: multiple task arguments given (already have '${state.task}')`
        )
      );
    } else {
      state = { ...state, task: arg };
    }
    remaining = after;
  }
}
var minJobBudgetMinutes = 1;
var maxJobBudgetMinutes = 120;
function requiredOperand(message, remaining) {
  const operand = requiredNonEmpty(remaining);
  return operand === void 0 ? fail2(parseError(1, message)) : succeed2(operand);
}
function rejectTrailingOperands(op, remaining) {
  if (remaining.length === 0) return succeed2(void 0);
  const head3 = remaining[0];
  return fail2(parseError(1, `${op}: unexpected operand '${head3}'`));
}
function parseJobStart(values) {
  const jobId = requiredOperand("id required", values);
  if (isFailure2(jobId)) return fail2(jobId.failure);
  const jobName = requiredOperand("name required", jobId.success.rest);
  if (isFailure2(jobName)) return fail2(jobName.failure);
  const jobStep = requiredOperand("step required", jobName.success.rest);
  if (isFailure2(jobStep)) return fail2(jobStep.failure);
  const validStep2 = validWorkflowStep(jobStep.success.value);
  if (isFailure2(validStep2)) return fail2(validStep2.failure);
  const budget = parseBudget(jobStep.success.rest);
  if (isFailure2(budget)) return fail2(budget.failure);
  const trailing = rejectTrailingOperands(
    "job-start",
    jobStep.success.rest.slice(1)
  );
  if (isFailure2(trailing)) return fail2(trailing.failure);
  return succeed2(
    DriverOp.DriverJobStart({
      id: jobId.success.value,
      name: jobName.success.value,
      step: validStep2.success,
      budgetMinutes: budget.success
    })
  );
}
function parseBudget(remaining) {
  if (remaining.length === 0) return succeed2(none2());
  const text2 = remaining[0];
  const minutes = parseIntStrict2(text2);
  if (minutes !== null && minutes >= minJobBudgetMinutes && minutes <= maxJobBudgetMinutes) {
    return succeed2(some2(minutes));
  }
  return fail2(
    parseError(
      1,
      `job-start: budgetMinutes must be an integer between ${minJobBudgetMinutes} and ${maxJobBudgetMinutes}`
    )
  );
}
function parseIntStrict2(text2) {
  if (!/^[+-]?[0-9]+$/.test(text2)) return null;
  const value2 = parseInt(text2, 10);
  return (value2 | 0) === value2 ? value2 : null;
}
function parseJobEnd(values) {
  const jobId = requiredOperand("id required", values);
  if (isFailure2(jobId)) return fail2(jobId.failure);
  const outcomeValue2 = requiredOperand(
    `outcome required (${jobOutcomeNames.join("|")})`,
    jobId.success.rest
  );
  if (isFailure2(outcomeValue2)) return fail2(outcomeValue2.failure);
  const outcome = validJobOutcome(outcomeValue2.success.value);
  if (isFailure2(outcome)) return fail2(outcome.failure);
  const trailing = rejectTrailingOperands(
    "job-end",
    outcomeValue2.success.rest.slice(1)
  );
  if (isFailure2(trailing)) return fail2(trailing.failure);
  return succeed2(
    DriverOp.DriverJobEnd({
      id: jobId.success.value,
      outcome: outcome.success,
      verification: optionalHead(outcomeValue2.success.rest)
    })
  );
}
function parseSyncOp(args2) {
  let state = { noVcs: null, base: none2(), stack: false };
  let remaining = args2;
  for (; ; ) {
    if (remaining.length === 0) break;
    const arg = remaining[0];
    const after = remaining.slice(1);
    if (arg === "--stack") {
      if (state.stack) {
        return fail2(
          parseError(2, "sync: --stack may be passed only once")
        );
      }
      state = { ...state, stack: true };
      remaining = after;
    } else if (arg === "--base") {
      const branch2 = requiredNonEmpty(after);
      if (branch2 === void 0) {
        return fail2(
          parseError(2, "sync: --base requires a branch argument")
        );
      }
      if (isSome2(state.base)) {
        return fail2(
          parseError(2, "sync: --base may be passed only once")
        );
      }
      state = { ...state, base: some2(branch2.value) };
      remaining = branch2.rest;
    } else if (startsWith("--", arg)) {
      return fail2(
        parseError(
          2,
          `sync: unknown flag: ${arg}
Usage: sync <noVcs> [--base <branch> | --stack]`
        )
      );
    } else {
      const value2 = parseBoolean(arg);
      if (value2 === null) {
        return fail2(
          parseError(2, `sync: noVcs must be 'true' or 'false', got '${arg}'`)
        );
      }
      if (state.noVcs !== null) {
        return fail2(
          parseError(2, "sync: noVcs may be passed only once")
        );
      }
      state = { ...state, noVcs: value2 };
      remaining = after;
    }
  }
  if (state.noVcs === null) {
    return fail2(
      parseError(
        2,
        "sync: noVcs is required (true or false)\nUsage: sync <noVcs> [--base <branch> | --stack]"
      )
    );
  }
  if (isSome2(state.base) && state.stack) {
    return fail2(
      parseError(2, "sync: --base and --stack are mutually exclusive")
    );
  }
  if (state.noVcs && (isSome2(state.base) || state.stack)) {
    return fail2(
      parseError(
        2,
        "sync: --base/--stack are incompatible with --no-vcs\n       --no-vcs skips branch/commit/PR; the base has no effect."
      )
    );
  }
  return succeed2(
    SyncOp.Sync({
      noVcs: state.noVcs,
      base: state.base,
      stack: state.stack
    })
  );
}
function parseBoolean(value2) {
  switch (value2) {
    case "true":
      return true;
    case "false":
      return false;
    default:
      return null;
  }
}
function validEntryPoint(entry) {
  const parsed = entryPointCodec.parse(entry);
  return isNone2(parsed) ? fail2(
    parseError(
      2,
      `do-driver: unknown --from entry point '${entry}' (allowed: ${workflowEntryPoints.join(", ")})`
    )
  ) : succeed2(parsed.value);
}
function validWorkflowStep(step) {
  const parsed = stepNameCodec.parse(step);
  return isNone2(parsed) ? fail2(
    parseError(
      2,
      `do-driver: unknown step '${step}' (steps: ${workflowSteps.join(", ")})`
    )
  ) : succeed2(parsed.value);
}
function validStepStatus(status) {
  const parsed = stepStatusCodec.parse(status);
  return isNone2(parsed) ? fail2(
    parseError(
      1,
      `do-results: invalid status '${status}' (${stepStatuses.join("|")})`
    )
  ) : succeed2(parsed.value);
}
function validJobOutcome(value2) {
  const outcome = jobOutcomeCodec.parse(value2);
  return isNone2(outcome) ? fail2(
    parseError(
      1,
      `do-driver: invalid outcome '${value2}' (${jobOutcomeNames.join("|")})`
    )
  ) : succeed2(outcome.value);
}
function parseError(code, message) {
  return { code, message };
}
var resolveWorkflowContext = Effect_exports.fn("Ops.resolveWorkflowContext")(
  function* (captureOutput, allowCorruptState, stateRoot, workspaceDir) {
    let rootResult;
    if (workspaceDir === null) {
      rootResult = succeed2(yield* cwd());
    } else {
      const workspace = workspaceDir;
      const resolved = yield* Effect_exports.result(realpath(workspace));
      rootResult = isFailure2(resolved) ? fail2(
        `workflow: workspace directory '${workspace}' does not exist or is unreadable: ${errorText(resolved.failure)}`
      ) : succeed2(resolved.success);
    }
    if (isFailure2(rootResult)) return fail2(rootResult.failure);
    const root = rootResult.success;
    const vcsOverrideText = yield* getEnv("VCS_OVERRIDE");
    const forgeOverrideText = yield* getEnv("FORGE_OVERRIDE");
    const store = yield* resolveStore({
      stateDir: root,
      stateRoot: fromNullishOr(stateRoot)
    });
    const stateResult = yield* readState({ store });
    if (isFailure2(stateResult) && !allowCorruptState) {
      return fail2(
        stateCorruptError(
          "workflow",
          stateResult.failure,
          "resolve the reported state-read error before choosing a run or base"
        )
      );
    }
    const jjPresent = yield* isDir(`${root}/.jj`);
    const gitPresent = yield* isDir(`${root}/.git`);
    const state = isFailure2(stateResult) ? none2() : stateResult.success;
    const stateVcs = match(state, {
      onNone: () => null,
      onSome: (current) => nonEmpty(stateGet("vcs", current)) ?? null
    });
    const stateForge = match(state, {
      onNone: () => null,
      onSome: (current) => nonEmpty(stateGet("forge", current)) ?? null
    });
    const vcsOverride = stateVcs !== null ? null : nonEmpty(vcsOverrideText) ?? null;
    const forgeOverride = stateForge !== null ? null : nonEmpty(forgeOverrideText) ?? null;
    const baseValue = match(state, {
      onNone: () => void 0,
      onSome: (current) => nonEmpty(stateGet("base", current))
    });
    const vcs = detectVcs(vcsOverride, stateVcs, jjPresent, gitPresent);
    const partial = {
      stateDir: root,
      store,
      vcs,
      forge: ForgeKind.unknown(),
      base: baseValue,
      captureOutput
    };
    const remote = yield* remoteUrlValue(partial);
    const forge = detectForge(forgeOverride, stateForge, remote);
    return succeed2({ ...partial, forge });
  }
);
var runResolved = Effect_exports.fn("Ops.runResolved")(function* (captureOutput, allowCorruptState, stateRoot, workspaceDir, runner, operation) {
  const resolved = yield* resolveWorkflowContext(
    captureOutput,
    allowCorruptState,
    stateRoot,
    workspaceDir
  );
  if (isFailure2(resolved)) return fail2(resolved.failure);
  const outcome = yield* runner(resolved.success, operation);
  return succeed2(outcome);
});
function allowsCorruptState(operation) {
  return DriverOp.$is("DriverInit")(operation) ? operation.restart : false;
}
var runResultsOp = Effect_exports.fn("Ops.runResultsOp")(function* (context3, operation) {
  return yield* valueTags2(operation, {
    ResultsInit: () => withStateMutation(context3, runInit(context3)),
    ResultsStepStart: (op) => withStateMutation(context3, runStepStart(context3, op.name)),
    ResultsStepEnd: (op) => withStateMutation(
      context3,
      runStepEnd(context3, op.status, op.verification, op.reason)
    ),
    ResultsStep: (op) => withStateMutation(
      context3,
      runStep(
        context3,
        op.name,
        op.status,
        op.verification,
        op.startedAt,
        op.completedAt,
        op.reason
      )
    ),
    ResultsSet: (op) => withStateMutation(context3, runSet(context3, op.field, op.value))
  });
});
var runDriverOp = Effect_exports.fn("Ops.runDriverOp")(function* (context3, operation) {
  return yield* valueTags2(operation, {
    DriverInit: (op) => withStateMutation(
      context3,
      runDriverInit(context3, {
        review: op.review,
        noVcs: op.noVcs,
        minimal: op.minimal,
        restart: op.restart,
        from: op.from,
        task: op.task
      })
    ),
    DriverStart: (op) => withStateMutation(context3, runStepStart(context3, op.step)),
    DriverEnd: (op) => withStateMutation(
      context3,
      runStepEnd(context3, op.status, op.verification, op.reason)
    ),
    DriverSkip: (op) => withStateMutation(
      context3,
      runDriverSkip(context3, op.step, op.reason)
    ),
    DriverSet: (op) => withStateMutation(context3, runSet(context3, op.field, op.value)),
    DriverSummary: () => run(context3),
    DriverState: () => runState(context3),
    DriverMigrate: () => withStateMutation(context3, runMigrate(context3)),
    DriverJobStart: (op) => withStateMutation(
      context3,
      runJobStart(context3, {
        id: op.id,
        name: op.name,
        step: op.step,
        budgetMinutes: op.budgetMinutes
      })
    ),
    DriverJobEnd: (op) => withStateMutation(
      context3,
      runJobEnd(context3, {
        id: op.id,
        outcome: op.outcome,
        verification: op.verification
      })
    )
  });
});
var runSyncOp = Effect_exports.fn("Ops.runSyncOp")(function* (context3, operation) {
  return yield* withStateMutation(
    context3,
    run3(context3, {
      noVcs: operation.noVcs,
      base: operation.base,
      stack: operation.stack
    })
  );
});
function withStateMutation(context3, action) {
  return Effect_exports.gen(function* () {
    const result4 = yield* withStateTransaction(context3, action);
    return isFailure2(result4) ? failure(1, `${result4.failure}
`) : result4.success;
  });
}
var runDoneOp = Effect_exports.fn("Ops.runDoneOp")(function* (context3, _operation) {
  return yield* run(context3);
});
var runNickelOp = Effect_exports.fn("Ops.runNickelOp")(function* (context3, operation) {
  return yield* valueTags2(operation, {
    NickelCli: () => run2(context3, null),
    NickelCliSeed: (op) => run2(context3, wire(op.from))
  });
});

// src/do/api.ts
var resultsOperationNames = ["step-start", "step-end", "step"];
var driverOperationNames2 = driverOperationNames;
var agencyDriverUsage = `agency_driver: operation required (${[...driverOperationNames2, "sync", ...resultsOperationNames].join("|")})`;
function messageParseError(message) {
  return { code: 1, message };
}
function outcomeResult(outcome) {
  return valueTags2(outcome.output, {
    Captured: (captured2) => ({
      exit: outcome.exit,
      stdout: captured2.output.stdout,
      stderr: captured2.output.stderr,
      value: outcome.value
    }),
    Passthrough: () => ({
      exit: outcome.exit,
      stdout: "",
      stderr: "",
      value: outcome.value
    })
  });
}
function failureResult(exit3, message) {
  return { exit: exit3, stdout: "", stderr: message + "\n", value: null };
}
function parseMessageError(parsed) {
  return mapError(parsed, messageParseError);
}
var VcsAccess = Data_exports.taggedEnum();
function classifyVcsOperation(operation) {
  return valueTags2(operation, {
    Detect: () => VcsAccess.Read(),
    Fetch: () => VcsAccess.Fetch(),
    RemoteUrl: () => VcsAccess.Read(),
    HeadRevision: () => VcsAccess.Read(),
    HeadCommitSha: () => VcsAccess.Read(),
    DefaultBranch: () => VcsAccess.Read(),
    CurrentBranch: () => VcsAccess.Read(),
    Base: () => VcsAccess.Read(),
    Dirty: () => VcsAccess.Read(),
    WorkingCopyStatus: () => VcsAccess.Read(),
    DiffRange: () => VcsAccess.Read(),
    DiffNames: () => VcsAccess.Read(),
    DiffStat: () => VcsAccess.Read(),
    NewFiles: () => VcsAccess.Read(),
    LogRange: () => VcsAccess.Read(),
    LogHead: () => VcsAccess.Read(),
    Branch: () => VcsAccess.Write(),
    Commit: () => VcsAccess.Write(),
    Push: () => VcsAccess.Write(),
    FixCommit: () => VcsAccess.Write(),
    RefreshDefaultBranch: () => VcsAccess.Neither(),
    FastForwardIfSafe: () => VcsAccess.Neither()
  });
}
function parseVcsRead(args2) {
  const parsed = parseVcsOp(args2);
  if (isFailure2(parsed)) return parsed;
  const operation = parsed.success;
  return valueTags2(classifyVcsOperation(operation), {
    Read: () => succeed2(operation),
    // Fetch mutates remote-tracking refs, so vcs_read rejects it with a
    // dedicated redirect to sync rather than the generic write-only message.
    Fetch: () => fail2(
      "vcs_read: fetch updates remote-tracking refs; use agency_driver sync instead"
    ),
    Write: () => fail2(
      "vcs_read: mutating operation rejected; use vcs_write instead"
    ),
    Neither: () => fail2(
      "vcs_read: mutating operation rejected; use vcs_write instead"
    )
  });
}
function parseVcsWrite(args2) {
  const parsed = parseVcsOp(args2);
  if (isFailure2(parsed)) return parsed;
  const operation = parsed.success;
  return valueTags2(classifyVcsOperation(operation), {
    Write: () => succeed2(operation),
    Read: () => fail2(
      "vcs_write: read-only operation rejected; use vcs_read instead"
    ),
    Fetch: () => fail2(
      "vcs_write: read-only operation rejected; use vcs_read instead"
    ),
    Neither: () => fail2(
      "vcs_write: read-only operation rejected; use vcs_read instead"
    )
  });
}
function runParsed(parsed, runner, request3) {
  return runParsedWith(
    request3.captureOutput,
    () => false,
    parsed,
    runner,
    request3
  );
}
function runParsedWith(captureOutput, allowCorruptState, parsed, runner, request3) {
  if (isFailure2(parsed)) {
    return Effect_exports.succeed(
      failureResult(parsed.failure.code, parsed.failure.message)
    );
  }
  const operation = parsed.success;
  return runOperation(
    captureOutput,
    allowCorruptState(operation),
    runner,
    operation,
    request3
  );
}
function runOperation(captureOutput, allowCorruptState, runner, operation, request3) {
  return Effect_exports.gen(function* () {
    const run4 = yield* runResolved(
      captureOutput,
      allowCorruptState,
      request3.stateRoot ?? null,
      request3.workspaceDir ?? null,
      runner,
      operation
    );
    return isFailure2(run4) ? failureResult(1, run4.failure) : outcomeResult(run4.success);
  });
}
async function runTool(request3) {
  const effect2 = (() => {
    switch (request3.tool) {
      case "vcs_read": {
        const parsed = parseVcsRead(request3.args);
        return isFailure2(parsed) ? Effect_exports.succeed(failureResult(1, parsed.failure)) : runOperation(
          request3.captureOutput,
          false,
          runVcsOp,
          parsed.success,
          request3
        );
      }
      case "vcs_write": {
        const parsed = parseVcsWrite(request3.args);
        return isFailure2(parsed) ? Effect_exports.succeed(failureResult(1, parsed.failure)) : runOperation(
          request3.captureOutput,
          false,
          runVcsOp,
          parsed.success,
          request3
        );
      }
      case "forge":
        return runParsed(
          parseMessageError(parseForgeOp(request3.args)),
          (context3, operation) => ForgeOp.$is("Supports")(operation) ? Effect_exports.succeed(
            withValue(
              supports(context3.forge, operation.name),
              success
            )
          ) : runForgeOp(context3, operation),
          request3
        );
      case "agency_driver": {
        const [operation, ...operands] = request3.args;
        if (operation === void 0) {
          return Effect_exports.succeed(failureResult(1, agencyDriverUsage));
        }
        if (operation === "sync") {
          return dispatchWith(
            () => false,
            parseSyncOp,
            runSyncOp,
            operands,
            request3
          );
        }
        if (resultsOperationNames.includes(operation)) {
          return dispatchWith(
            () => false,
            parseResultsOp,
            runResultsOp,
            [operation, ...operands],
            request3
          );
        }
        if (driverOperationNames2.includes(operation)) {
          return dispatchWith(
            allowsCorruptState,
            parseDriverOp,
            runDriverOp,
            [operation, ...operands],
            request3
          );
        }
        return Effect_exports.succeed(failureResult(1, agencyDriverUsage));
      }
      default:
        return Effect_exports.succeed(
          failureResult(1, `agency: unknown tool '${request3.tool}'`)
        );
    }
  })();
  return Effect_exports.runPromise(Effect_exports.provide(effect2, StateStoreLive));
}
function dispatchWith(allowCorruptState, parser, runner, args2, request3) {
  return runParsedWith(
    request3.captureOutput,
    allowCorruptState,
    parser(args2),
    runner,
    request3
  );
}
export {
  runTool
};
