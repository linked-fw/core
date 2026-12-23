using System.Reflection;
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

    public static (IReadOnlyList<Diagnostic> Errors, Assembly? Assembly) Compile(string source, string name)
    {
        var compilation = CSharpCompilation.Create(name, [CSharpSyntaxTree.ParseText(source)], References,
            new CSharpCompilationOptions(
                OutputKind.DynamicallyLinkedLibrary,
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
        return (errors, Assembly.Load(image.ToArray()));
    }
}
