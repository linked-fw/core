using Linked.Tests.Fixtures;
using static Linked.Tests.Fixtures.Nodes;

namespace Linked.Tests.Contract.Cases;

[Corpus]
internal static class GroupCases
{
    public static readonly Feature GroupByCases = new("group-by")
    {
        ["count"] = () => from p in Linked<Person>.All
                          group p by p.Hobby into g
                          select new { Hobby = g.Key, N = g.Count() },
        ["two-keys"] = () => Linked<Person>.All.GroupBy(p => new { Real = p.IsRealPerson, p.Hobby })
            .Select(g => new { g.Key.Hobby, g.Key.Real, N = g.Count() }),
        ["key-only"] = () => Linked<Person>.All.GroupBy(p => p.Hobby).Select(g => new { Hobby = g.Key }),
        ["relation-key"] = () => Linked<Person>.All.GroupBy(p => p.BestFriend).Select(g => new { Friend = g.Key, N = g.Count() }),
        ["nested-key"] = () => Linked<Person>.All.GroupBy(p => p.BestFriend!.Hobby).Select(g => new { Hobby = g.Key, N = g.Count() }),
        ["set-key"] = () => Linked<Person>.All.GroupBy(p => p.NickNames).Select(g => new { Nick = g.Key, N = g.Count() }),
        ["subject-key"] = () => Linked<Person>.All.GroupBy(p => p)
            .Select(g => new { Person = g.Key, N = g.SelectMany(p => p.Friends).Count() }),
        ["type-key"] = () => Linked<Person>.All.GroupBy(p => p.Types()).Select(g => new { Kind = g.Key, N = g.Count() }),
        ["cast-key"] = () => Linked<Person>.All.GroupBy(p => ((Dog)p.FirstPet!).GuardDogLevel)
            .Select(g => new { Level = g.Key, N = g.Count() }),
        ["count-distinct"] = () => Linked<Person>.All.GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, Names = g.Select(p => p.Name).Distinct().Count() }),
        ["size"] = () => Linked<Person>.All.GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, Friends = g.SelectMany(p => p.Friends).Count() }),
        ["min-max"] = () => Linked<Person>.All.GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, First = g.Min(p => p.BirthDate), Last = g.Max(p => p.BirthDate) }),
        ["max"] = () => Linked<Person>.All.GroupBy(p => p.Hobby).Select(g => new { Hobby = g.Key, Last = g.Max(p => p.BirthDate) }),
        ["arithmetic"] = () => Linked<Person>.All.GroupBy(p => p.Hobby).Select(g => new { Hobby = g.Key, N = (g.Count() + 1) * 2 }),
        ["having"] = () => Linked<Person>.All.GroupBy(p => p.Hobby).Select(g => new { Hobby = g.Key, N = g.Count() }).Where(r => r.N > 1),
        ["having-key"] = () => Linked<Person>.All.GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, N = g.Count() })
            .Where(r => r.Hobby != "Chess"),
        ["having-size"] = () => Linked<Person>.All.GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, F = g.SelectMany(p => p.Friends).Count() })
            .Where(r => r.F >= 2),
        ["having-two"] = () => Linked<Person>.All.GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, N = g.Count() })
            .Where(r => r.N > 1)
            .Where(r => r.Hobby == "Chess"),
        ["having-or"] = () => Linked<Person>.All.GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, N = g.Count() })
            .Where(r => r.N > 10 || r.N == 1),
        ["having-names"] = () => Linked<Person>.All.GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, N = g.Count() })
            .Where(r => r.N > 1 && r.N >= 2 && r.N < 9 && r.N <= 8 && r.N != 5 && r.N == 6 && r.N < 7 && r.N <= 7),
        ["having-date"] = () => Linked<Person>.All.GroupBy(p => p.BestFriend)
            .Select(g => new { Friend = g.Key, Last = g.Max(p => p.BirthDate) })
            .Where(r => r.Last > new DateTime(2000, 1, 1)),
        ["order"] = () => Linked<Person>.All.GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, N = g.Count() })
            .OrderByDescending(r => r.N),
        ["order-list"] = () => Linked<Person>.All.GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, N = g.Count() })
            .OrderBy(r => r.N)
            .ThenBy(r => r.Hobby),
        ["paging"] = () => Linked<Person>.All.GroupBy(p => p.Hobby).Select(g => new { Hobby = g.Key, N = g.Count() }).Skip(20).Take(10),
        ["where"] = () => Linked<Person>.Where(p => p.Name != null)
            .GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, N = g.Count() }),
        ["graphs"] = () => Linked<Person>.All.From("urn:graph:a").GroupBy(p => p.Hobby).Select(g => new { Hobby = g.Key, N = g.Count() }),
        ["subjects"] = () => Linked<Person>.All.ForAll(Entity("p1"), Entity("p2"))
            .GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, N = g.Count() }),
        ["everything"] = () => Linked<Person>.Where(p => p.Name != null)
            .Minus<Employee>()
            .From("urn:graph:a")
            .GroupBy(p => p.Hobby)
            .Where(g => g.Count() > 1)
            .Select(g => new { Hobby = g.Key, N = g.Count() })
            .OrderByDescending(r => r.N)
            .Skip(5)
            .Take(10),
        ["everything-max"] = () => Linked<Person>.Where(p => p.Name != null)
            .GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, Last = g.Max(p => p.BirthDate) })
            .Where(r => r.Last < new DateTime(2020, 1, 1))
            .OrderBy(r => r.Last)
            .Take(10),
        ["having-relation"] = () => Linked<Person>.All.GroupBy(p => p.BestFriend)
            .Select(g => new { Friend = g.Key, N = g.Count() })
            .Where(r => r.Friend == Entity("p2")),
        // Each() reads the key as the one value a group has.
        ["having-set"] = () => Linked<Person>.All.GroupBy(p => p.Friends.Each())
            .Select(g => new { Friend = g.Key, N = g.Count() })
            .Where(r => r.Friend == Entity("p2")),
        ["having-literals"] = () => Linked<Person>.All.GroupBy(p => p.NickNames.Each())
            .Select(g => new { Nick = g.Key, N = g.Count() })
            .Where(r => r.Nick != "Sem"),
        ["having-type"] = () => Linked<Person>.All.GroupBy(p => p.Types().Each())
            .Select(g => new { Kind = g.Key, N = g.Count() })
            .Where(r => r.Kind == Node.Ref(Field("Person"))),
        ["having-class-relation"] = () => Linked<Article>.All.GroupBy(a => a.Topics.Each())
            .Select(g => new { Topic = g.Key, N = g.Count() })
            .Where(r => r.Topic == Node.Ref(Field("Birds"))),
        ["having-subject"] = () => Linked<Person>.All.GroupBy(p => p)
            .Select(g => new { Person = g.Key, N = g.SelectMany(p => p.Friends).Count() })
            .Where(r => r.Person == Entity("p1")),
        ["having-cast"] = () => Linked<Person>.All.GroupBy(p => ((Dog)p.FirstPet!).GuardDogLevel)
            .Select(g => new { Level = g.Key, N = g.Count() })
            .Where(r => r.Level > 1),
        ["having-literal-or-node"] = () => Linked<Notice>.All.GroupBy(n => n.About)
            .Select(g => new { About = g.Key, N = g.Count() })
            .Where(r => Equals(r.About, "x")),
    };

    public static readonly Feature GroupByRefusalsCases = new("group-by.refusals")
    {
        ["unknown-key"] = () => Linked<Person>.All.GroupBy(p => p.Get<string>("nope")).Select(g => new { Hobby = g.Key, N = g.Count() }),
        ["list-form"] = () => Linked<Person>.All.GroupBy(p => p.Hobby).Select(g => new object?[] { g.Key }),
        ["field-not-key"] = () => Linked<Person>.All.GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, Name = g.Select(p => p.Name), N = g.Count() }),
        ["aggregate-key"] = () => Linked<Person>.All.GroupBy(p => new { p.Hobby, N = Expr.Count() }).Select(g => new { g.Key.Hobby, g.Key.N }),
        ["computed-key"] = () => Linked<Person>.All.GroupBy(p => p.Name!.Length).Select(g => new { Len = g.Key, N = g.Count() }),
        ["subselect-field"] = () => Linked<Person>.All.GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, F = g.Select(p => p.Friends.Select(f => new { f.Name })) }),
        ["filtered-field"] = () => Linked<Person>.All.GroupBy(p => p.Friends.Where(f => f.Name == "Moa").Each().Name)
            .Select(g => new { X = g.Key, N = g.Count() }),
        ["mixed-aggregate"] = () => Linked<Metric>.All.GroupBy(m => m.Count)
            .Select(g => new { C = g.Key, X = g.Max(m => m.Score) + Math.Abs(g.Key!.Value) }),
        ["after-for"] = () => Linked<Person>.All.For(Entity("p1")).GroupBy(p => p.Hobby).Select(g => new { Hobby = g.Key, N = g.Count() }),
        ["after-one"] = () => Linked<Person>.All.One().GroupBy(p => p.Hobby).Select(g => new { Hobby = g.Key, N = g.Count() }),
        ["after-order"] = () => Linked<Person>.All.OrderBy(p => p.Name)
            .GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, N = g.Count() }),
        ["after-preload"] = () => Linked<Person>.All.Preload(p => p.BestFriend, PersonCard)
            .GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, N = g.Count() }),
        ["aggregate-where"] = () => Linked<Person>.Where(p => p.Friends.Count > 1)
            .GroupBy(p => p.Hobby)
            .Select(g => new { Hobby = g.Key, N = g.Count() }),
        ["order-unknown"] = () => Linked<Person>.All.GroupBy(p => p.Hobby)
            .OrderBy(g => g.Max(p => p.Name))
            .Select(g => new { Hobby = g.Key, N = g.Count() }),
        ["having-unknown"] = () => Linked<Person>.All.GroupBy(p => p.Hobby)
            .Where(g => g.Max(p => p.Name) != "x")
            .Select(g => new { Hobby = g.Key, N = g.Count() }),
        ["having-not-a-condition"] = () => Linked<Person>.All.GroupBy(p => p.Hobby).Where(_ => true).Select(g => new { Hobby = g.Key, N = g.Count() }),
    };
}
