---
summary: The .NET library `Linked.Core`, `dsl` layer - shapes as attributed classes and LINQ queries that write the wire JSON of contract 1.10.0. What it covers, how it was checked, and the decisions behind it.
packages: [core]
---

# .NET library: from C# to the wire JSON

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

- **Coverage:** all 1075 `dsl` cases of contract 1.10.0. 1054 are written in C#. The other 21 are queries core refuses: 19 do not compile in C#, and two are accepted here (a condition before a quantifier). No case with a JSON form is missing. [`FEATURES.md`](../FEATURES.md) has the table per feature.
- **Checks:** the suite compares bytes, pins the contract's version and digest, compares the shapes' metadata, compiles and runs the README, and proves with the compiler what does not compile.
- **CI:** `.github/workflows/translations-dotnet.yml` builds, tests on both runtimes and checks the formatting.
- **Not in this PR:** listing shapes as Turtle and syncing them. The registry (`Shapes.All`) and `ILinkedDataset` are ready for it. The package is not published.

To review, start with the [README](../README.md), then `Translation/Translator.cs` (C# to terms) and `Encoding/` (terms to JSON).

## Details

### How it is built

| Folder of `src/Linked.Core` | What it does |
| --- | --- |
| `Shapes/` | attributes, the registry, metadata read from C# types and their nullability |
| `Translation/` | expression trees to terms; the only place that knows what the compiler makes of C# |
| `Model/` | the terms: immutable records, no JSON |
| `Encoding/` | terms to JSON, with the oddities of the wire (SPEC section 19) |
| `Queries/`, `Mutations/`, `Graphs/` | the public builders, and validation of data |

### Decisions

- **`Linked<Person>.Select(…)`** is the entry point. `Linked.Select<Person>` would bind to the namespace `Linked`.
- **LINQ's meaning wins where it differs from TypeScript's.** Two `Where` calls must both hold (in TypeScript the second replaces the first). `Take` never widens an earlier `Take`, and `Skip` after `Take` stays within the page.
- **Inference.** `string` is one value, `string?` at most one, a list any number. Attributes override.
- **Data in two forms.** `Create(() => new Person { … })` sends what is written, in that order, with `null` as "clear". `Create(person)` reads an object: nulls and empty lists are left out, in the order of the properties.
- **Ids.** A prefix is expanded only in the id a query is about, given as a string (`For`, `ForAll`, `Exists`, `Delete`), as in core. Everywhere else an id is written as given.
- **Refused, with the fix in the message:** whole-number division and casts that cut off a fraction, a `long` a double cannot hold, `NaN` and infinity (core writes `null`), a filter inside a condition or a size (core drops it), `Select(p => p.Id)` (core writes no field).
- **Time.** `DateTime.UtcNow` is read when the query is built; `Expr.Now()` is the store's clock. A `DateTime` without a kind is UTC.
- **A sub-select sorts by one property of its own members**; the wire has no other form.
- **Trimming and native AOT are not claimed**: shapes and expressions are read by reflection.
- **An assembly with several packages** names the package on each shape.

### Beyond core

Core's builder cannot write these, but its `fromJSON` reads the JSON and encodes the same bytes again:

- a condition before a quantifier, `p.Name == "a" && p.Friends.Any(…)`; the quantifier is written first
- a boolean property as a condition, `p => p.Active && …`; it is written as a comparison with `true`
- `OrderBy(…).ThenByDescending(…)`: a direction per key, also in sub-selects
- filters on sets of values, `p.NickNames.Where(n => n.Contains("a"))`
- a relation compared with another or with the node itself, `p.BestFriend == p`
- sizes compared with each other and calculated with, `p.Friends.Count > p.Pets.Count`; `p.Friends.Any()`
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
| `where.quantifier-logic/condition-first`, `where.quantifier-logic/condition-first-or` | accepted here, see above |

### Checks

- The suite passes on .NET 8 and .NET 10. No warnings (they are errors), `dotnet format` clean.
- 113 new queries, written in TypeScript and in C#, compared byte for byte. 107 are the same. In four, core refuses or crashes; two were transcribed wrongly for the comparison. None is an unexplained difference.
- 4000 random conditions: 3711 give the same bytes as core. Core's builder refuses the other 289, and they come back unchanged through `fromJSON`.
- About 200,000 numbers and all 65,536 UTF-16 code units are written as `JSON.stringify` writes them.

These comparisons were scripts, and are not in the repository.

### Found in core and the contract

- `fixtures.counts/count-by-context-subject` needs the context `user` to be the entity `p3`; the contract does not say so. The test sets it.
- Core writes a bare boolean property on the left of `and`/`or`, or under `not`, as `{"@path": …}`, and `select(p => p)` as `"fields":[""]`. Its own `fromJSON` crashes on both.
- `select` with a filter inside a condition or a size loses the filter without an error.
