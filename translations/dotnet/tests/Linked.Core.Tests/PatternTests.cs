namespace Linked.Tests;

/// <summary>A pattern means here what it means in JavaScript. The answers are Node's.</summary>
public class PatternTests
{
    [Theory]
    [InlineData("^a$", "a", true)]
    [InlineData("^a$", "a\n", false)]
    [InlineData(@"^\d$", "\u0663", false)]
    [InlineData(@"^\w$", "\u00e9", false)]
    [InlineData(@"^\s$", "\ufeff", true)]
    [InlineData(@"^\s$", "\u0085", false)]
    [InlineData(@"^\S$", "\u0085", true)]
    [InlineData(@"^[\s]$", "\u00a0", true)]
    [InlineData("^.$", "\r", false)]
    [InlineData("^.$", "\u2028", false)]
    [InlineData("^.$", "\U0001f600", false)]
    [InlineData("^..$", "\U0001f600", true)]
    [InlineData(@"\bcaf\b", "caf\u00e9", true)]
    [InlineData(@"^[a-\d]+$", "a-1", true)]
    [InlineData(@"^[\w-.]+$", "a-b.c", true)]
    [InlineData("^[[a]$", "[", true)]
    [InlineData("^[a-z-[aeiou]]$", "b]", true)]
    [InlineData("^[^]$", "\n", true)]
    [InlineData("^[]$", "", false)]
    [InlineData(@"^\A\z\p\_$", "Azp_", true)]
    [InlineData(@"^\x41\u0042\103\cI$", "ABC\t", true)]
    [InlineData(@"^\u{3}$", "uuu", true)]
    [InlineData(@"^(a)|b\1$", "b", true)]
    [InlineData(@"^(?<x>a)(b)\2\k<x>$", "abba", true)]
    [InlineData(@"^\k<x>$", "k<x>", true)]
    [InlineData(@"^a\/b$", "a/b", true)]
    public void Matches_what_JavaScript_matches(string pattern, string text, bool expected) =>
        Assert.Equal(expected, JavaScriptPattern.IsMatch(text, pattern, null));

    [Theory]
    [InlineData("^b.c$", "a\nb\nc", "ms", true)]
    [InlineData("^b.c$", "a\nb\nc", "m", false)]
    [InlineData("^b$", "a\u2028b", "m", true)]
    [InlineData("MOA", "moa", "i", true)]
    public void And_so_do_the_flags(string pattern, string text, string flags, bool expected) =>
        Assert.Equal(expected, JavaScriptPattern.IsMatch(text, pattern, flags));

    [Theory]
    [InlineData("", "(?:)")]
    [InlineData("^a/b$", @"^a\/b$")]
    [InlineData(@"a\/b", @"a\/b")]
    [InlineData("[/]/", @"[/]\/")]
    [InlineData("[[/]/", @"[[/]\/")]
    [InlineData(@"\[/", @"\[\/")]
    [InlineData("[\\]/]/", "[\\]/]\\/")]
    [InlineData("a\n[\r]\\\n\u2028\t", "a\\n[\\r]\\n\\u2028\t")]
    public void Is_kept_as_JavaScript_writes_it(string pattern, string source)
    {
        Assert.Equal(source, JavaScriptPattern.Source(pattern));
        Assert.Equal(source, JavaScriptPattern.Source(source));
    }

    [Theory]
    [InlineData("(", null)]
    [InlineData("[a", null)]
    [InlineData("(?i)a", null)]
    [InlineData("[b-a]", null)]
    public void Is_refused_when_it_is_none(string pattern, string? flags) =>
        Assert.Throws<ShapeException>(() => JavaScriptPattern.Check(pattern, flags));

    [Fact]
    public void Flags_are_kept_in_the_order_of_JavaScript()
    {
        Assert.Equal("ims", JavaScriptPattern.Flags("smi"));
        Assert.Throws<ShapeException>(() => JavaScriptPattern.Flags("g"));
        Assert.Throws<ShapeException>(() => JavaScriptPattern.Flags("ii"));
    }
}
