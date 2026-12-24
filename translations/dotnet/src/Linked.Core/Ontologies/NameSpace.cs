using System.Text;

namespace Linked.Ontologies;

/// <summary>Makes the terms of a vocabulary from its namespace.</summary>
public static class NameSpace
{
    // The words a constant cannot be called, and yield, which reads as a statement.
    private static readonly HashSet<string> Reserved =
    [
        "abstract", "as", "base", "bool", "break", "byte", "case", "catch", "char", "checked", "class", "const", "continue", "decimal", "default",
        "delegate", "do", "double", "else", "enum", "event", "explicit", "extern", "false", "finally", "fixed", "float", "for", "foreach", "goto",
        "if", "implicit", "in", "int", "interface", "internal", "is", "lock", "long", "namespace", "new", "null", "object", "operator", "out",
        "override", "params", "private", "protected", "public", "readonly", "ref", "return", "sbyte", "sealed", "short", "sizeof", "stackalloc",
        "static", "string", "struct", "switch", "this", "throw", "true", "try", "typeof", "uint", "ulong", "unchecked", "unsafe", "ushort",
        "using", "virtual", "void", "volatile", "while", "yield",
    ];

    /// <summary>A function from a local name to the IRI of the term: <c>Ns = NameSpace.Create("https://schema.org/")</c>, <c>Ns("Person")</c>.</summary>
    public static Func<string, string> Create(string iri)
    {
        ArgumentException.ThrowIfNullOrEmpty(iri);
        return name => iri + name;
    }

    /// <summary>
    /// The name of the constant for a term: the local name itself, where C# allows it. <c>3DModel</c> becomes <c>_3DModel</c>,
    /// <c>ISO639-2</c> becomes <c>ISO639_2</c> and <c>class</c> becomes <c>class_</c>. For programs that write a terms class.
    /// </summary>
    public static string TermName(string localName)
    {
        ArgumentException.ThrowIfNullOrEmpty(localName);
        var name = new StringBuilder();
        foreach (var rune in localName.EnumerateRunes())
        {
            if (name.Length == 0 && Rune.IsDigit(rune))
            {
                name.Append('_');
            }

            name.Append(rune.IsBmp && (Rune.IsLetterOrDigit(rune) || rune.Value == '_') ? rune.ToString() : "_");
        }

        return Reserved.Contains(name.ToString()) ? name.Append('_').ToString() : name.ToString();
    }
}
