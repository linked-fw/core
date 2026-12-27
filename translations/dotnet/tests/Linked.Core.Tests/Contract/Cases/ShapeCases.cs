using Linked.Tests.Fixtures;
using static Linked.Tests.Fixtures.Nodes;

namespace Linked.Tests.Contract.Cases;

[Corpus]
internal static class ShapeCases
{
    public static readonly Feature ShapeIriCases = new("shape.iri")
    {
        ["package"] = () => Article.Select(),
        ["own-root"] = () => Part.Select(),
        ["explicit-name"] = () => PressReleaseShape.Select(),
    };

    public static readonly Feature ShapeListsCases = new("shape.lists")
    {
        ["with-shape"] = () => Shapes.Get<BadListShape>(),
        ["with-datatype"] = () => Shapes.Get<BadListDatatype>(),
        ["with-max-count"] = () => Shapes.Get<BadListMaxCount>(),
        ["with-node-kind"] = () => Shapes.Get<BadListNodeKind>(),
    };

    public static readonly Feature ShapePathsCases = new("shape.paths")
    {
        ["empty-step"] = () => Shapes.Get<BadPath>(),
        ["no-iri"] = () => Shapes.Get<RelativePath>(),
        ["unclosed"] = () => Shapes.Get<UnclosedPath>(),
    };

    public static readonly Feature ShapeInheritanceCases = new("shape.inheritance")
    {
        ["lower-min"] = () => Shapes.Get<LowerMin>(),
        ["higher-max"] = () => Shapes.Get<HigherMax>(),
        ["other-datatype"] = () => Shapes.Get<OtherDatatype>(),
        ["other-path"] = () => Shapes.Get<OtherPath>(),
        ["other-shape"] = () => Shapes.Get<OtherShape>(),
        ["wider-kind"] = () => Shapes.Get<WiderKind>(),
        ["not-owned"] = () => Shapes.Get<NotOwned>(),
        ["list"] = () => Shapes.Get<NowAList>(),
        ["deactivate"] = () => Shapes.Get<Deactivates>(),
        ["same-path"] = () => Shapes.Get<SamePath>(),
        ["disallow-required"] = () => Shapes.Get<DisallowRequired>(),
        ["disallow-required-above"] = () => Shapes.Get<DisallowRequiredAbove>(),
        ["max-below-min"] = () => Shapes.Get<MaxBelowMin>(),
        ["min-above-max"] = () => Shapes.Get<MinAboveMax>(),
        ["require-disallowed"] = () => Shapes.Get<RequireDisallowed>(),
    };

    public static readonly Feature ShapeLabelsCases = new("shape.labels")
    {
        ["dollar"] = () => Shapes.Get<DollarLabel>(),
        ["and"] = () => Shapes.Get<AndLabel>(),
    };

    public static readonly Feature ShapeOwnedRefusalsCases = new("shape.owned-refusals")
    {
        ["without-shape"] = () => Shapes.Get<OwnsNothing>(),
    };
}
