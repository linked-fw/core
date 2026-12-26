using Linked.Tests.Fixtures;
using static Linked.Tests.Fixtures.Nodes;

namespace Linked.Tests;

/// <summary>The forms in which data can be written, and what is wrong with it.</summary>
public class MutationTests
{
    /// <summary>As <c>ForAll</c> does.</summary>
    [Fact]
    public void Delete_takes_ids_as_texts_too()
    {
        string[] ids = ["urn:a", "urn:b"];
        foreach (var query in new[] { Person.Delete(ids), Person.Delete(ids.ToList()), Linked<Person>.Delete(ids), Shape.Delete(ids), Shapes.Open(Shapes.Get<Person>().Id).Delete(ids) })
        {
            Assert.Contains("urn:a", query.ToJson(), StringComparison.Ordinal);
            Assert.Contains("urn:b", query.ToJson(), StringComparison.Ordinal);
        }

        Assert.Equal(Person.Delete(["urn:a", "urn:b"]).ToJson(), Person.Delete(ids).ToJson());
        Assert.Equal(Linked<Person>.Delete("urn:a", "urn:b").ToJson(), Person.Delete(ids).ToJson());
        Assert.Contains("at least one node", Assert.Throws<QueryException>(() => Linked<Person>.Delete().ToJson()).Message, StringComparison.Ordinal);
    }

    [Fact]
    public void An_object_the_program_made_can_be_created()
    {
        var moa = new Person { Name = "Moa", Friends = [Node.Ref<Person>("urn:jinx"), new Person { Name = "Quinn" }] };
        Assert.Equal(
            Person.Create(() => new Person { Name = "Moa", Friends = new[] { Node.Ref<Person>("urn:jinx"), new Person { Name = "Quinn" } } }).ToJson(),
            Person.Create(moa).ToJson());
    }

    [Fact]
    public void An_update_sends_only_what_is_written()
    {
        // An object cannot tell a value that was set from the one C# gave it, and an update would write both over what is stored.
        var moa = new Person { Name = "Moa" };
        Assert.Contains("name what changes", Assert.Throws<QueryException>(() => Person.Update(p => moa)).Message, StringComparison.Ordinal);
        Assert.Contains("name what changes", Assert.Throws<QueryException>(() => Person.Upsert(p => moa)).Message, StringComparison.Ordinal);

        Assert.Contains("""data":{},"targetId""", Metric.Update(m => new Metric()).For("urn:m").ToJson(), StringComparison.Ordinal);

        var stored = new Person { Id = "urn:jinx", Name = "Jinx" };
        Assert.Contains("<urn:jinx>", Assert.Throws<QueryException>(() => Person.Update(p => new Person { BestFriend = stored })).Message, StringComparison.Ordinal);
        Assert.Contains("<urn:jinx>", Assert.Throws<QueryException>(() => Person.Update(p => new Person { Friends = p.Friends.Add(stored) })).Message, StringComparison.Ordinal);

        Assert.Contains("""{"name":"Moa","hobby":{"@unset":true}}""",
            Person.Update(p => new Person { Name = "Moa", Hobby = null }).For("urn:moa").ToJson(), StringComparison.Ordinal);
    }

    [Fact]
    public void Data_can_come_from_the_program()
    {
        var names = new[] { "Jinx", "Quinn" };
        var json = Person.Create(() => new Person { Friends = names.Select(n => new Person { Name = n }).ToList() }).ToJson();
        Assert.Contains("""{"@list":[{"name":"Jinx"},{"name":"Quinn"}]}""", json, StringComparison.Ordinal);
    }

    [Fact]
    public void Every_problem_is_reported_at_once()
    {
        var error = Assert.Throws<ShapeValidationException>(
            () => Article.Create(new NodeData { { "title", "" }, { "rating", 9 }, { "code", "ab-12" } }).ToJson());
        Assert.Contains("'title' must be at least 1", error.Message, StringComparison.Ordinal);
        Assert.Contains("'rating' must be at most 5", error.Message, StringComparison.Ordinal);
    }

    [Fact]
    public void A_disallowed_property_takes_no_value_of_any_kind()
    {
        Func<UpdateQuery<PressReleaseShape>, string> json = update => update.For("urn:r").ToJson();
        Func<UpdateQuery<Sealed>, string> jsonOfList = update => update.For("urn:r").ToJson();
        Assert.All(
            new Func<string>[]
            {
                () => json(PressReleaseShape.Update(r => new PressReleaseShape { LegacyId = r.Title.ToUpper() })),
                () => jsonOfList(Sealed.Update(new NodeData { { "listed", new[] { "a" } } })),
                () => jsonOfList(Sealed.Update(new NodeData { { "listed", Array.Empty<string>() } })),
                () => jsonOfList(Sealed.Update(new NodeData { { "stated", new[] { "a" } } })),
            },
            write => Assert.Contains("allows at most 0", Assert.Throws<ShapeValidationException>(write).Message, StringComparison.Ordinal));
        Assert.Contains("""{"listed":{"@unset":true}}""", jsonOfList(Sealed.Update(new NodeData { { "listed", null } })), StringComparison.Ordinal);
    }

    [Fact]
    public void A_change_is_assigned_to_the_property_it_changes()
    {
        var error = Assert.Throws<QueryException>(
            () => Person.Update(p => new Person { Friends = p.PluralTestProp.Add(Entity<Person>("p2")) }).For("urn:moa").ToJson());
        Assert.Contains("friends", error.Message, StringComparison.Ordinal);
    }

    [Fact]
    public void An_update_has_one_target()
    {
        var update = Person.Update(p => new Person { Hobby = "Go" });
        Func<UpdateQuery<Person>>[] mistakes =
        [
            () => update.Where(p => p.Name == "Moa").ForAll(), () => update.ForAll().ForAll(),
        ];
        Assert.Contains("one target", Assert.Throws<QueryException>(() => update.Where(p => p.Name == "Moa").For("urn:moa")).Message, StringComparison.Ordinal);
        Assert.Contains("one target", Assert.Throws<QueryException>(() => update.ForAll().For("urn:moa")).Message, StringComparison.Ordinal);
        Assert.All(mistakes, mistake => Assert.Contains("one target", Assert.Throws<QueryException>(mistake).Message, StringComparison.Ordinal));
        Assert.Contains(
            """where":{"":{"@id":"urn:moa"},"name":"Moa"}""",
            update.Where(p => p.Id == "urn:moa" && p.Name == "Moa").ToJson(), StringComparison.Ordinal);
    }

    [Fact]
    public void Removing_a_context_needs_its_value() => Assert.Throws<UnresolvedContextException>(
        () => Person.Update(p => new Person { Friends = p.Friends.Remove(QueryContext.Get<Person>("user")) }).For("urn:moa").ToJson());
}
