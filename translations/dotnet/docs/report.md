---
summary: The .NET library `Linked.Core` - shapes as attributed classes, LINQ queries that write the wire JSON of contract 1.10.4, and the registry, Turtle, hash and sync of shapes. What it covers, how it was checked, and the decisions behind it.
packages: [core]
---

# .NET library: queries and shapes in C#

## PR

Adds `translations/dotnet`: `Linked.Core`, a library for .NET 8 and .NET 10 without dependencies. Shapes are C# classes with attributes, queries are C# expressions, and the JSON is byte for byte what the TypeScript core writes.

```csharp
[Shape("https://schema.org/Person")]
public class Person : Shape
{
    [Property("https://schema.org/name")] public string Name { get; set; } = "";
    [Property("https://schema.org/spouse")] public Person? Spouse { get; set; }
    [Property("https://schema.org/knows")] public IReadOnlyList<Person> Friends { get; set; } = [];
}

var query = Linked<Person>
    .Where(p => p.Friends.Any(f => f.Name == "Moa"))
    .OrderBy(p => p.Name)
    .Select(p => new { p.Name, Spouse = p.Spouse!.Name, Friends = p.Friends.Count });
```

Shapes can be listed, written as SHACL in Turtle, and synced to a store:

```csharp
string? turtle = ShapeTurtle.WritePackage("my-app");
await dataset.SyncShapesAsync(cancellationToken: stop.Token);   // writes only what changed
```

- **Coverage:** contract 1.10.4, both layers. All 1174 `dsl` cases: 1153 are written in C#, 19 are refusals of core that do not compile in C#, and two are accepted here (a condition before a quantifier). All 175 `shapes` cases: 174, and one that does not compile. No case with a JSON form is missing. [`FEATURES.md`](../FEATURES.md) has the table per feature.
- **Checks:** the suite compares bytes, pins the contract's version and digest, compares the shapes' metadata, compiles and runs the README, and proves with the compiler what does not compile.
- **CI:** `.github/workflows/translations-dotnet.yml` builds, tests on both runtimes and checks the formatting.
- **One rule:** a query gives the bytes core gives, or an exception that names the fix. The lists below say where the library refuses what core would garble, and what it offers beyond core's builder.
- **Not in this PR:** the package is not published, and there is no client for a store: `ILinkedDataset` is one method to implement.

To review, start with the [README](../README.md), then `Translation/Translator.cs` (C# to terms), `Encoding/` (terms to JSON) and `Shapes/ShapeSync.cs`.

## Details

### How it is built

| Folder of `src/Linked.Core` | What it does |
| --- | --- |
| `Shapes/` | attributes, metadata read from C# types and their nullability, the registry, shapes as data (`ShapeData`), Turtle, hash and sync |
| `Translation/` | expression trees to terms; the only place that knows what the compiler makes of C# |
| `Model/` | the terms: immutable records, no JSON |
| `Encoding/` | terms to JSON, with the oddities of the wire (SPEC section 19) |
| `Queries/`, `Mutations/`, `Graphs/` | the public builders, and validation of data |

### Decisions

- **`Linked<Person>.Select(…)`** is the entry point. `Linked.Select<Person>` would bind to the namespace `Linked`.
- **LINQ's meaning wins where it differs from TypeScript's.** Two `Where` calls must both hold (in TypeScript the second replaces the first). `Take` never widens an earlier `Take`, and `Skip` after `Take` stays within the page.
- **Inference.** `string` is one value, `string?` at most one, a list any number. Attributes override.
- **Data in two forms.** `Create(() => new Person { … })` sends what is written, in that order, with `null` as "clear". `Create(person)` reads an object: nulls and empty lists are left out, in the order of the properties. An update takes only the first form, or `NodeData`: an object cannot tell a `false` that was set from the one C# gave it, and would overwrite what is stored. The same goes for an object with an id among the values of an update.
- **Ids.** A prefix is expanded only in the id a query is about, given as a string (`For`, `ForAll`, `Exists`, `Delete`), as in core. Everywhere else an id is written as given.
- **The node outside a condition on members.** Core writes `p.Friends.Any(f => f.Name == p.Name)` with the name of the member twice. A select gives core's bytes, and the README warns. The condition of an update or a delete refuses every such path, and so does every query for the outer node itself, where core crashes or means the member.
- **Refused when the query is built:** conditions, fields and sort keys are written once at that moment. Data is checked against the shape by `ToJson()`.
- **The size, `Min` and `Max` of a set of a context are refused**: core writes them without the context, so they would read each node's own set.
- **A method of the program in a query runs once** for each query.
- **`Take(5).Count()` counts everything**, as core does (`count/projection-dropped`); the README says so. `Take` after `One` writes its number, as core does; the answer is one node anyway. A `Skip` that leaves nothing of the page, `One().Skip(1)`, is refused.
- **Refused as only C# knows it:** order and arithmetic on an enum, a set with a comparer of its own, two fields that get one name.
- **Refused in a shape:** `[Property]` on a property that is not public or is static, `[Shape]` on a generic class, and an assembly that loads only in part: without its other shapes, a sync that removes orphans would delete them from the store.
- **Refused, with the fix in the message:** a boolean property alone as a condition where core refuses it (`p.Active && …` is accepted, `… && p.Active` is not), the size of a set anywhere but first in a calculation, a comparison or a text (after a constant it is fine), the size of a filtered set of literals or of a set behind a filter, a set read as another shape inside a computed value, a set inside text, an empty field name, a target and a filter on one update, expressions too deep for the stack, whole-number division and casts that cut off a fraction, a `long` a double cannot hold, `NaN` and infinity (core writes `null`), a filter inside a condition or a size (core drops it), `Select(p => p.Id)` (core writes no field).
- **Time.** `DateTime.UtcNow` is read when the query is built; `Expr.Now()` is the store's clock. A `DateTime` without a kind is UTC.
- **A sub-select sorts by one property of its own members**; the wire has no other form.
- **Trimming and native AOT are not claimed**: shapes and expressions are read by reflection.
- **An assembly with several packages** names the package on each shape.
- **A context has a value within a scope**, `using (LinkedContext.Set("user", id))`, that travels with the async flow. There is no value for the whole process. `For` and `ForAll` read it when they are called, `Remove(…)` when the query is written, so a removal is sent within the scope.
- **`InTransaction` comes last.** In core, a step after it leaves the transaction without a word.
- **A shape given as data** loses what says nothing (empty texts and lists, false marks) before it is hashed or written, as in core. An empty `defaultValue` or `hasValue` is a value and stays.
- **Graph content** has `TextFirst`, to write the text before the notation as a TypeScript caller can. It exists for the same bytes only; the meaning does not change.
- **A graph patch** is `Graph.Patch<DraftGraph>(iri).Delete(…).Insert(…)`, written in that order.
- **Two shapes with one IRI are refused** when registered, by the names of both classes. `ShapeRegistry.Replace<T>()` is the deliberate way.
- **A sync runs one step after the other** and stops at the first failure. `PlanShapeSyncAsync` gives the steps to an app that wants to go on. Cancelling between the delete and the create of a shape has no effect until the shape is written.
- **A sync that removes every other shape is refused without registered shapes**, as it would empty the store of shapes. The other two scopes do what core does: they write the shapes of the library, and remove nothing.
- **Patterns run as in JavaScript.** `JavaScriptPattern` rewrites them for .NET's engine, with the flags `i`, `m`, `s` and `u`. Of `\p{…}` only general categories are supported, by their short names; .NET has no table of scripts. Others, as `\p{Script=Greek}`, are refused when the shape is read. One difference is left: a group in a repetition keeps what it matched in an earlier round, where JavaScript forgets it, so `/^(?:(a)|b)*\1$/` can answer differently. A pattern on which .NET's engine fails, or takes more than five seconds, gives a `ShapeException`; one of the random patterns made the engine fail.
- **A property cannot be called `Id`** in C#, as that is the node. Its label can be `id`.
- **A set without an order** (`ImmutableHashSet`, `FrozenSet`) is written sorted, as its own order changes from run to run.
- **Nested data is checked at every depth.** Core stops checking after ten levels.

### Beyond core

Core's builder cannot write these, but its `fromJSON` reads the JSON and encodes the same bytes again:

- a condition before a quantifier, `p.Name == "a" && p.Friends.Any(…)`; the quantifier is written first
- `OrderBy(…).ThenByDescending(…)`: a direction per key, also in sub-selects
- a text compared with a property that takes nodes and literals, `a.Sources.Contains("Archive")`
- filters on sets of values, `p.NickNames.Where(n => n.Contains("a"))`
- a relation compared with another or with the node itself, `p.BestFriend == p`; `p.Friends.Each() != x`
- `?:` with a bare property as a result, `p.Active == true ? p.Name : "guest"`; `??` over three values or more; text that begins with a constant, `$"Hi {p.Name}"`
- a function or a comparison of each value of a set: `p.NickNames.Each().ToUpper()`, `p.Scores.Each() > 3`, `list.Contains(p.NickNames.Each())`
- a condition on a property of a subclass, `p.Pets.OfType<Dog>().Each().Height > 1`
- sizes calculated with, `p.Friends.Count + 1`, or in text, `$"{p.Friends.Count} friends"`; `p.Friends.Any()`
- an update value read from a path, `Hobby = p.BestFriend.Name`
- in groups: functions of a key in the condition, aggregates of computed values, a field compared with a field

### Not expressible

Each is a query core refuses as well. `NotExpressible.cs` has the C# and the compiler's error for each.

| Cases | Reason |
| --- | --- |
| `create/into`, `create/into-empty`, `update/into`, `delete/into`, `delete.shapeless/into` | the wire has no graph for writes, so there is no method |
| `create/no-data`, `update/no-data`, `group-by.refusals/no-keys` | the argument is required |
| `upsert/for-all`, `upsert/where` | an upsert has one target |
| `delete.shapeless/where`, `delete.shapeless/all` | deleting without a shape is by id only |
| `select.inline-filter/not-a-condition`, `where.quantifiers/not-a-condition`, `where.equals/node-invalid`, `triples/limit-fraction` | the types do not fit |
| `triples.terms/two-lists`, `triples.terms/exec`, `triples.terms/one-term` | terms and triples are queries of different types |
| `shape-sync.failures/no-shape` | `SyncShapeAsync<T>` takes shape classes only |
| `where.quantifier-logic/condition-first`, `where.quantifier-logic/condition-first-or` | accepted here, see above |

### Checks

- The suite passes on .NET 8 and .NET 10. No warnings (they are errors), `dotnet format` clean.
- 113 new queries, written in TypeScript and in C#, compared byte for byte. 108 are the same. Core refuses or crashes on three; the library refuses one that core writes, a size as a column of a grouped row. In the fifth both refuse, with different messages.
- 12,000 random conditions in three runs: 11,137 give the same bytes as core. Core's builder refuses the other 863, and they come back unchanged through `fromJSON`.
- 24,000 random patterns, 25 texts each, with every flag: the same answers as Node, but for one on which .NET's engine fails, and the same patterns refused. They have no captures that a later round of a repetition skips, and no `\p{Script=…}`, the two limits above. The tables of upper and lower case agree with Node's but for letters that Unicode 17 added.
- An independent review compared 353 more queries and calls: 255 are the same and both refuse 37. The library refuses 16 that core writes, each with the reason. 42 are beyond core: 41 come back unchanged through `fromJSON`, and one was a slip in the script. In three the TypeScript that means the same is written another way: `title.concat(year.str())`, `notOneOf`, and `none` with `!=`.
- 41 queries with a path of the outer node: 27 give the bytes of core, 14 are refused.
- 490 random shapes in seven runs, with inheritance, long and nested paths, constraints and odd text: the Turtle, the generated constraints, the hash and the envelopes of a sync are the same for 475. One is refused by both. The other 14 have a property that core refuses, or inherit one, and were not compared. This found a limit of ten levels on nested data, which refused long paths; it is gone.
- About 200,000 numbers and all 65,536 UTF-16 code units are written as `JSON.stringify` writes them.

These comparisons were scripts, and are not in the repository.

### Found in core and the contract

- Some of core's own rules are odd, and kept: `[Disallowed]` has no effect on a property without a stated `MaxCount` (SPEC section 2).
- `fixtures.counts/count-by-context-subject` needs the context `user` to be the entity `p3`; the contract does not say so. The test sets it.
- Core writes a bare boolean property on the left of `and`/`or`, or under `not`, as `{"@path": …}`, and `select(p => p)` as `"fields":[""]`. Its own `fromJSON` crashes on both.
- Core checks nested data ten levels deep, and sends deeper levels unchecked.
- `select` with a filter inside a condition or a size loses the filter without an error.
