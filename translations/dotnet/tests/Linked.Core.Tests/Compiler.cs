using System.Reflection;
using System.Runtime.Loader;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;

namespace Linked.Tests;

/// <summary>Compiles C# against the library, as a project of a user would.</summary>
internal static class Compiler
{
    private static readonly MetadataReference[] References =
    [
        .. ((string)AppContext.GetData("TRUSTED_PLATFORM_ASSEMBLIES")!)
            .Split(Path.PathSeparator)
            .Select(path => MetadataReference.CreateFromFile(path)),
    ];

    /// <param name="source">The code.</param>
    /// <param name="name">The name of the assembly.</param>
    /// <param name="isolated">Whether the assembly gets a copy of the library of its own, without the shapes of the tests.</param>
    /// <param name="kind">What it is; a program has an entry point.</param>
    public static (IReadOnlyList<Diagnostic> Errors, Assembly? Assembly) Compile(
        string source, string name, bool isolated = false, OutputKind kind = OutputKind.DynamicallyLinkedLibrary)
    {
        var compilation = CSharpCompilation.Create(name, [CSharpSyntaxTree.ParseText(source)], References,
            new CSharpCompilationOptions(
                kind,
                nullableContextOptions: NullableContextOptions.Enable,
                // Off in every SDK project: the library may be built against an older runtime than this one.
                specificDiagnosticOptions: [KeyValuePair.Create("CS1701", ReportDiagnostic.Suppress)]));
        var errors = compilation.GetDiagnostics()
            .Where(d => d.Severity is DiagnosticSeverity.Error or DiagnosticSeverity.Warning)
            .ToList();
        if (errors.Exists(d => d.Severity == DiagnosticSeverity.Error))
        {
            return (errors, null);
        }

        using var image = new MemoryStream();
        compilation.Emit(image);
        image.Position = 0;
        return (errors, (isolated ? new Isolated() : new AssemblyLoadContext(name)).LoadFromStream(image));
    }

    private sealed class Isolated : AssemblyLoadContext
    {
        protected override Assembly? Load(AssemblyName assemblyName) =>
            assemblyName.Name is "Linked.Core" or "People" ? LoadFromAssemblyPath(Path.Combine(AppContext.BaseDirectory, assemblyName.Name + ".dll")) : null;
    }
}
