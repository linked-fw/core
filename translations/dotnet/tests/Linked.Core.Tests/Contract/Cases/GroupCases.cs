using Linked.Tests.Fixtures;
using static Linked.Tests.Fixtures.Nodes;

namespace Linked.Tests.Contract.Cases;

[Corpus]
internal static class GroupCases
{
    public static readonly Feature GroupByCases = new("group-by")
    {
        ["nobody"] = () => from p in Person.Select().ForAll(Array.Empty<NodeId>())
                           group p by p.Hobby into g
                           select new { Hobby = g.Key, N = g.Count() },
        ["count"] = () => from p in Person.Select()
                          group p by p.Hobby into g
                          select new { Hobby = g.Key, N = g.Count() },
        ["two-keys"] = () => Person.Select().GroupBy(p => new { Real = p.IsRealPerson, p.Hobby })
            .Select(g => new { g.Key.Hobby, g.Key.Real, N = g.Count() }),
        ["key-only"] = () => Person.Select().GroupBy(p => p.Hobby).Select(g => new { Hobby = g.Key }),
        ["relation-key"] = () => Person.Select().GroupBy(p => p.BestFriend).Select(g => new { Friend = g.Key, N = g.Count() }),
        ["nested-key"] = () => Person.Select().GroupBy(p => p.BestFriend!.Hobby).Select(g => new { Hobby = g.Key, N = g.Count() }),
        ["set-key"] = () => Person.Select().GroupBy(p => p.NickNames.Each()).Select(g => new { Nick = g.Key, N = g.Count() }),
        ["subject-key"] = () => Person.Select().GroupBy(p => p)
            .Select(g => new { Person = g.Key, N = g.SelectMany(p => p.Friends).Count() }),
        ["type-key"] = () => Person.Select().GroupBy(p => p.Types().Each()).Select(g => new { Kind = g.Key, N = g.Count() }),
        ["cast-key"] = () => Person.Select().GroupBy(p => ((Dog)p.FirstPet!).GuardDogLevel)
            .Select(g => new { Level = g.Key, N = g.Count() }),
        ["count-distinct"] = () => Person.Select().GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, Names = g.Select(p => p.Name).Distinct().Count() }),
        ["size"] = () => Person.Select().GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, Friends = g.SelectMany(p => p.Friends).Count() }),
        ["min-max"] = () => Person.Select().GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, First = g.Min(p => p.BirthDate), Last = g.Max(p => p.BirthDate) }),
        ["max"] = () => Person.Select().GroupBy(p => p.Hobby).Select(g => new { Hobby = g.Key, Last = g.Max(p => p.BirthDate) }),
        ["arithmetic"] = () => Person.Select().GroupBy(p => p.Hobby).Select(g => new { Hobby = g.Key, N = (g.Count() + 1) * 2 }),
        ["having"] = () => Person.Select().GroupBy(p => p.Hobby).Select(g => new { Hobby = g.Key, N = g.Count() }).Where(r => r.N > 1),
        ["having-key"] = () => Person.Select().GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, N = g.Count() })
            .Where(r => Expr.HasOther(r.Hobby, "Chess")),
        ["having-size"] = () => Person.Select().GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, F = g.SelectMany(p => p.Friends).Count() })
            .Where(r => r.F >= 2),
        ["having-two"] = () => Person.Select().GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, N = g.Count() })
            .Where(r => r.N > 1)
            .Where(r => r.Hobby == "Chess"),
        ["having-or"] = () => Person.Select().GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, N = g.Count() })
            .Where(r => r.N > 10 || r.N == 1),
        ["having-names"] = () => Person.Select().GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, N = g.Count() })
            .Where(r => r.N > 1 && r.N >= 2 && r.N < 9 && r.N <= 8 && Expr.HasOther(r.N, 5) && r.N == 6 && r.N < 7 && r.N <= 7),
        ["having-date"] = () => Person.Select().GroupBy(p => p.BestFriend)
            .Select(g => new { Friend = g.Key, Last = g.Max(p => p.BirthDate) })
            .Where(r => r.Last > new DateTime(2000, 1, 1)),
        ["order"] = () => Person.Select().GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, N = g.Count() })
            .OrderByDescending(r => r.N),
        ["order-list"] = () => Person.Select().GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, N = g.Count() })
            .OrderBy(r => r.N)
            .ThenBy(r => r.Hobby),
        ["paging"] = () => Person.Select().GroupBy(p => p.Hobby).Select(g => new { Hobby = g.Key, N = g.Count() }).Skip(20).Take(10),
        ["where"] = () => Person.Select().Where(p => p.Name != null)
            .GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, N = g.Count() }),
        ["graphs"] = () => Person.Select().From("urn:graph:a").GroupBy(p => p.Hobby).Select(g => new { Hobby = g.Key, N = g.Count() }),
        ["subjects"] = () => Person.Select().ForAll(Entity("p1"), Entity("p2"))
            .GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, N = g.Count() }),
        ["everything"] = () => Person.Select().Where(p => p.Name != null)
            .Minus<Employee>()
            .From("urn:graph:a")
            .GroupBy(p => p.Hobby)
            .Where(g => g.Count() > 1)
            .Select(g => new { Hobby = g.Key, N = g.Count() })
            .OrderByDescending(r => r.N)
            .Skip(5)
            .Take(10),
        ["everything-max"] = () => Person.Select().Where(p => p.Name != null)
            .GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, Last = g.Max(p => p.BirthDate) })
            .Where(r => r.Last < new DateTime(2020, 1, 1))
            .OrderBy(r => r.Last)
            .Take(10),
        ["having-relation"] = () => Person.Select().GroupBy(p => p.BestFriend)
            .Select(g => new { Friend = g.Key, N = g.Count() })
            .Where(r => r.Friend == Entity("p2")),
        ["missing-values"] = () => Person.Select().GroupBy(p => p.IsRealPerson).Select(g => new
        {
            Real = g.Key,
            N = g.Count(),
            First = g.Min(p => p.BirthDate),
            Last = g.Max(p => p.BirthDate),
            Hobbies = g.Select(p => p.Hobby).Distinct().Count(),
            Nicks = g.SelectMany(p => p.NickNames).Count(),
        }),
        ["two-paths"] = () => Person.Select().GroupBy(p => p.Types().Each()).Select(g => new
        {
            Kind = g.Key,
            N = g.Count(),
            Friends = g.SelectMany(p => p.Friends).Count(),
            Nicks = g.SelectMany(p => p.NickNames).Count(),
            Hobbies = g.Select(p => p.Hobby).Distinct().Count(),
            Last = g.Max(p => p.BirthDate),
        }),
        ["having-missing"] = () => Person.Select().GroupBy(p => p.IsRealPerson)
            .Select(g => new { Real = g.Key, Last = g.Max(p => p.BirthDate) })
            .Where(r => r.Last > new DateTime(1980, 1, 1, 0, 0, 0, DateTimeKind.Utc)),
        ["having-missing-not"] = () => Person.Select().GroupBy(p => p.IsRealPerson)
            .Select(g => new { Real = g.Key, Last = g.Max(p => p.BirthDate) })
            .Where(r => !(r.Last > new DateTime(1987, 1, 1, 0, 0, 0, DateTimeKind.Utc))),
        ["order-missing"] = () => Person.Select().GroupBy(p => p.IsRealPerson)
            .Select(g => new { Real = g.Key, Last = g.Max(p => p.BirthDate) })
            .OrderBy(r => r.Last),
        ["order-missing-descending"] = () => Person.Select().GroupBy(p => p.IsRealPerson)
            .Select(g => new { Real = g.Key, Last = g.Max(p => p.BirthDate) })
            .OrderByDescending(r => r.Last),
        // Each() reads the key as the one value a group has.
        ["having-set"] = () => Person.Select().GroupBy(p => p.Friends.Each())
            .Select(g => new { Friend = g.Key, N = g.Count() })
            .Where(r => r.Friend == Entity("p2")),
        ["having-literals"] = () => Person.Select().GroupBy(p => p.NickNames.Each())
            .Select(g => new { Nick = g.Key, N = g.Count() })
            .Where(r => Expr.HasOther(r.Nick, "Sem")),
        ["having-type"] = () => Person.Select().GroupBy(p => p.Types().Each())
            .Select(g => new { Kind = g.Key, N = g.Count() })
            .Where(r => r.Kind == Node.Ref(Field("Person"))),
        ["having-class-relation"] = () => Article.Select().GroupBy(a => a.Topics.Each())
            .Select(g => new { Topic = g.Key, N = g.Count() })
            .Where(r => r.Topic == Node.Ref(Field("Birds"))),
        ["having-subject"] = () => Person.Select().GroupBy(p => p)
            .Select(g => new { Person = g.Key, N = g.SelectMany(p => p.Friends).Count() })
            .Where(r => r.Person == Entity("p1")),
        ["having-cast"] = () => Person.Select().GroupBy(p => ((Dog)p.FirstPet!).GuardDogLevel)
            .Select(g => new { Level = g.Key, N = g.Count() })
            .Where(r => r.Level > 1),
        ["having-literal-or-node"] = () => Notice.Select().GroupBy(n => n.About)
            .Select(g => new { About = g.Key, N = g.Count() })
            .Where(r => Equals(r.About, "x")),
        ["context"] = () => Person.Select().Where(p => p.BestFriend == QueryContext.Get("user"))
            .GroupBy(p => p.Hobby).Select(g => new { Hobby = g.Key, N = g.Count() }),
    };

    public static readonly Feature GroupByRefusalsCases = new("group-by.refusals")
    {
        ["unknown-key"] = () => Person.Select().GroupBy(p => p.Get<string>("nope")).Select(g => new { Hobby = g.Key, N = g.Count() }),
        ["list-form"] = () => Person.Select().GroupBy(p => p.Hobby).Select(g => new object?[] { g.Key }),
        ["field-not-key"] = () => Person.Select().GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, Name = g.Select(p => p.Name), N = g.Count() }),
        ["aggregate-key"] = () => Person.Select().GroupBy(p => new { p.Hobby, N = Expr.Count() }).Select(g => new { g.Key.Hobby, g.Key.N }),
        ["computed-key"] = () => Person.Select().GroupBy(p => p.Name!.Length).Select(g => new { Len = g.Key, N = g.Count() }),
        ["subselect-field"] = () => Person.Select().GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, F = g.Select(p => p.Friends.Select(f => new { f.Name })) }),
        ["filtered-field"] = () => Person.Select().GroupBy(p => p.Friends.Where(f => f.Name == "Moa").Each().Name)
            .Select(g => new { X = g.Key, N = g.Count() }),
        ["mixed-aggregate"] = () => Metric.Select().GroupBy(m => m.Count)
            .Select(g => new { C = g.Key, X = g.Max(m => m.Score) + Math.Abs(g.Key!.Value) }),
        ["after-for"] = () => Person.Select().For(Entity("p1")).GroupBy(p => p.Hobby).Select(g => new { Hobby = g.Key, N = g.Count() }),
        ["after-one"] = () => Person.Select().One().GroupBy(p => p.Hobby).Select(g => new { Hobby = g.Key, N = g.Count() }),
        ["after-order"] = () => Person.Select().OrderBy(p => p.Name)
            .GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, N = g.Count() }),
        ["after-preload"] = () => Person.Select(p => p.BestFriend.PreloadFor(PersonCard))
            .GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, N = g.Count() }),
        ["aggregate-where"] = () => Person.Select().Where(p => p.Friends.Count > 1)
            .GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, N = g.Count() }),
        ["order-unknown"] = () => Person.Select().GroupBy(p => p.Hobby)
            .OrderBy(g => g.Max(p => p.Name))
            .Select(g => new { Hobby = g.Key, N = g.Count() }),
        ["having-unknown"] = () => Person.Select().GroupBy(p => p.Hobby)
            .Where(g => Expr.HasOther(g.Max(p => p.Name), "x"))
            .Select(g => new { Hobby = g.Key, N = g.Count() }),
        ["having-not-a-condition"] = () => Person.Select().GroupBy(p => p.Hobby).Where(_ => true).Select(g => new { Hobby = g.Key, N = g.Count() }),
    };
}
