using System.Runtime.CompilerServices;

namespace Linked.Tests.Fixtures;

/// <summary>What must happen before the first test touches a shape.</summary>
internal static class Setup
{
    /// <summary>
    /// The fixture PathNode has the IRI of the built-in shape (SPEC section 20). That is refused unless it is asked for.
    /// </summary>
    [ModuleInitializer]
    internal static void TakeThePlaceOfPathNode() => Shapes.Registry.Replace<PathNodeShape>();
}
