using Linked;

// The shapes the contract is written on belong to three packages, so each of them names its own.
[assembly: LinkedPackage(Linked.Tests.Fixtures.Packages.Core)]
[assembly: LinkedPackage(Linked.Tests.Fixtures.Packages.FieldNotes)]
[assembly: LinkedPackage(Linked.Tests.Fixtures.Packages.Inventory, BaseUri = "https://acme.example.org/")]

namespace Linked.Tests.Fixtures;

internal static class Packages
{
    public const string Core = "@_linked/core";
    public const string FieldNotes = "@example/Field_Notes";
    public const string Inventory = "acme.inventory";
}
