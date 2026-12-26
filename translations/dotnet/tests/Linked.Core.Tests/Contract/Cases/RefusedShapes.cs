using Linked.Tests.Fixtures;

namespace Linked.Tests.Contract.Cases;

// Declarations that are wrong. Reading the metadata of one says what is wrong with it; the other shapes of the
// assembly do not suffer from it.
#pragma warning disable CA1812

[Shape(Package = Packages.Core)]
internal sealed class BadListShape : Shape
{
    [Property(Ns.Field + "x1", List = true)]
    public IReadOnlyList<Person>? Items { get; set; }
}

[Shape(Package = Packages.Core)]
internal sealed class BadListDatatype : Shape
{
    [Property(Ns.Field + "x2", List = true, Datatype = Xsd.string_)]
    public IReadOnlyList<string>? Items { get; set; }
}

[Shape(Package = Packages.Core)]
internal sealed class BadListMaxCount : Shape
{
    [Property(Ns.Field + "x3", List = true, MaxCount = 3)]
    public IReadOnlyList<string>? Items { get; set; }
}

[Shape(Package = Packages.Core)]
internal sealed class BadListNodeKind : Shape
{
    [Property(Ns.Field + "x4", List = true, NodeKind = NodeKind.Iri)]
    public IReadOnlyList<object>? Items { get; set; }
}

[Shape(Package = Packages.Core)]
internal sealed class BadPath : Shape
{
    [Property("field:a/not an iri")]
    public object? Bad { get; set; }
}

[Shape(Package = Packages.Core)]
internal sealed class RelativePath : Shape
{
    [Property("<not an iri>")]
    public object? Bad { get; set; }
}

[Shape(Package = Packages.Core)]
internal sealed class UnclosedPath : Shape
{
    [Property("(field:a/field:b")]
    public object? Bad { get; set; }
}

[Shape(Package = Packages.Core)]
internal sealed class LowerMin : Section
{
    [Property(Ns.Field + "heading", MinCount = 0)]
    public new string? Heading { get; set; }
}

[Shape(Package = Packages.Core)]
internal sealed class HigherMax : Person
{
    [Property(Ns.Props + "name", MaxCount = 2)]
    public new IReadOnlyList<string>? Name { get; set; }
}

[Shape(Package = Packages.Core)]
internal sealed class OtherDatatype : Section
{
    [Property(Ns.Field + "position", Datatype = Xsd.decimal_)]
    public new decimal? Position { get; set; }
}

[Shape(Package = Packages.Core)]
internal sealed class OtherPath : Section
{
    [Property(Ns.Field + "otherHeading")]
    public new string Heading { get; set; } = "";
}

[Shape(Package = Packages.Core)]
internal sealed class OtherShape : Person
{
    [Property(Ns.Props + "bestFriend")]
    public new Pet? BestFriend { get; set; }
}

[Shape(Package = Packages.Core)]
internal sealed class WiderKind : Person
{
    [Property(Ns.Props + "name", NodeKind = NodeKind.IriOrLiteral)]
    public new string? Name { get; set; }
}

[Shape(Package = Packages.Core)]
internal sealed class NotOwned : Section
{
    [Property(Ns.Field + "subsection", Contains = false)]
    public new IReadOnlyList<Section>? Subsections { get; set; }
}

[Shape(Package = Packages.Core)]
internal sealed class NowAList : Person
{
    [Property(Ns.Props + "nickName", List = true)]
    public new IReadOnlyList<string>? NickNames { get; set; }
}

[Shape(Package = Packages.Core)]
internal sealed class Deactivates : Person
{
    [Property(Ns.Props + "hobby", Deactivated = true)]
    public new string? Hobby { get; set; }
}

[Shape(Package = Packages.Core)]
internal sealed class SamePath : Person
{
    [Property(Ns.Props + "hobby")]
    public string? Pastime { get; set; }
}

[Shape(Package = Packages.Core)]
internal sealed class DisallowRequired : Section
{
    [Disallowed]
    public new string? Heading { get; set; }
}

[Shape(Package = Packages.Core)]
internal class PlainSection : Section;

[Shape(Package = Packages.Core)]
internal sealed class DisallowRequiredAbove : PlainSection
{
    [Disallowed]
    public new string? Heading { get; set; }
}

[Shape(Package = Packages.Core)]
internal sealed class MaxBelowMin : Section
{
    [Property(Ns.Field + "heading", MaxCount = 0)]
    public new string? Heading { get; set; }
}

[Shape(Package = Packages.Core)]
internal sealed class MinAboveMax : Section
{
    [Property(Ns.Field + "position", MinCount = 2)]
    public new int? Position { get; set; }
}

[Shape(Package = Packages.Core)]
internal class WithoutPosition : Section
{
    [Disallowed]
    public new int? Position { get; set; }
}

[Shape(Package = Packages.Core)]
internal sealed class RequireDisallowed : WithoutPosition
{
    [Property(Ns.Field + "position", MinCount = 1)]
    public new int? Position { get; set; }
}

[Shape(Package = Packages.Core)]
internal sealed class DollarLabel : Shape
{
    [Property(Ns.Field + "x5", Label = "$price")]
    public string? Price { get; set; }
}

[Shape(Package = Packages.Core)]
internal sealed class AndLabel : Shape
{
    [Property(Ns.Field + "x6")]
    public string? And { get; set; }
}

[Shape(Package = Packages.Core)]
internal sealed class OwnsNothing : Shape
{
    [Property(Ns.Field + "x7", Contains = true)]
    public IReadOnlyList<Shape>? Parts { get; set; }
}
