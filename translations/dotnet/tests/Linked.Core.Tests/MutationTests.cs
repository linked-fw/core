using Linked.Tests.Fixtures;
using static Linked.Tests.Fixtures.Nodes;

namespace Linked.Tests;

/// <summary>The forms in which data can be written, and what is wrong with it.</summary>
public class MutationTests
{
    [Fact]
    public void An_object_the_program_made_can_be_created()
    {
        var moa = new Person { Name = "Moa", Friends = [Node.Ref<Person>("urn:jinx"), new Person { Name = "Quinn" }] };
        Assert.Equal(
            Linked<Person>.Create(() => new Person { Name = "Moa", Friends = new[] { Node.Ref<Person>("urn:jinx"), new Person { Name = "Quinn" } } }).ToJson(),
            Linked<Person>.Create(moa).ToJson());
    }

    [Fact]
    public void Such_an_object_leaves_out_what_was_not_set()
    {
        // An expression says what was written; an object cannot tell "null" from "never set".
        Assert.EndsWith("""{"name":"Moa"},"targetId":"urn:moa"}""", Linked<Person>.Update(new Person { Name = "Moa" }).For("urn:moa").ToJson(), StringComparison.Ordinal);
        Assert.Contains("""{"name":"Moa","hobby":{"@unset":true}}""",
            Linked<Person>.Update(p => new Person { Name = "Moa", Hobby = null }).For("urn:moa").ToJson(), StringComparison.Ordinal);
    }

    [Fact]
    public void Data_can_come_from_the_program()
    {
        var names = new[] { "Jinx", "Quinn" };
        var json = Linked<Person>.Create(() => new Person { Friends = names.Select(n => new Person { Name = n }).ToList() }).ToJson();
        Assert.Contains("""{"@list":[{"name":"Jinx"},{"name":"Quinn"}]}""", json, StringComparison.Ordinal);
    }

    [Fact]
    public void Every_problem_is_reported_at_once()
    {
        var error = Assert.Throws<ShapeValidationException>(
            () => Linked<Article>.Create(new NodeData { { "title", "" }, { "rating", 9 }, { "code", "ab-12" } }).ToJson());
        Assert.Contains("'title' must be at least 1", error.Message, StringComparison.Ordinal);
        Assert.Contains("'rating' must be at most 5", error.Message, StringComparison.Ordinal);
    }

    [Fact]
    public void A_change_is_assigned_to_the_property_it_changes()
    {
        var error = Assert.Throws<QueryException>(
            () => Linked<Person>.Update(p => new Person { Friends = p.PluralTestProp.Add(Entity<Person>("p2")) }).For("urn:moa").ToJson());
        Assert.Contains("friends", error.Message, StringComparison.Ordinal);
    }

    [Fact]
    public void An_update_has_one_target()
    {
        var update = Linked<Person>.Update(p => new Person { Hobby = "Go" });
        Func<UpdateQuery<Person>>[] mistakes =
        [
            () => update.For("urn:moa").Where(p => p.Name == "Moa"), () => update.Where(p => p.Name == "Moa").For("urn:moa"),
            () => update.ForAll().Where(p => p.Name == "Moa"), () => update.Where(p => p.Name == "Moa").ForAll(),
            () => update.For("urn:moa").ForAll(), () => update.For("urn:moa").For("urn:jinx"),
        ];
        Assert.All(mistakes, mistake => Assert.Contains("one target", Assert.Throws<QueryException>(mistake).Message, StringComparison.Ordinal));
        Assert.Contains(
            """where":{"":{"@id":"urn:moa"},"name":"Moa"}""",
            update.Where(p => p.Id == "urn:moa" && p.Name == "Moa").ToJson(), StringComparison.Ordinal);
    }

    [Fact]
    public void Removing_a_context_needs_its_value() => Assert.Throws<QueryException>(
        () => Linked<Person>.Update(p => new Person { Friends = p.Friends.Remove(Node.Context<Person>("user")) }).For("urn:moa").ToJson());
}
