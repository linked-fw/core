using System.Text.RegularExpressions;
using Linked.Tests.Fixtures;
using static Linked.Tests.Fixtures.Nodes;

namespace Linked.Tests.Contract.Cases;

[Corpus]
internal static class ExpressionCases
{
    public static readonly Feature ExprArithmeticCases = new("expr.arithmetic")
    {
        ["plus"] = () => Linked<Metric>.Select(m => new { X = m.Count + 1 }),
        ["minus"] = () => Linked<Metric>.Select(m => new { X = m.Count - 1 }),
        ["times"] = () => Linked<Metric>.Select(m => new { X = m.Count * 2.5 }),
        ["divide"] = () => Linked<Metric>.Select(m => new { X = (decimal?)m.Count / 4 }),
        ["abs"] = () => Linked<Metric>.Select(m => new { X = Math.Abs(m.Score!.Value) }),
        ["round"] = () => Linked<Metric>.Select(m => new { X = Math.Round(m.Score!.Value) }),
        ["ceil"] = () => Linked<Metric>.Select(m => new { X = Math.Ceiling(m.Score!.Value) }),
        ["floor"] = () => Linked<Metric>.Select(m => new { X = Math.Floor(m.Score!.Value) }),
        ["power"] = () => Linked<Metric>.Select(m => new { X = Math.Pow(m.Count!.Value, 3) }),
        ["power-one"] = () => Linked<Metric>.Select(m => new { X = Math.Pow(m.Count!.Value, 1) }),
        ["power-of-computed"] = () => Linked<Metric>.Select(m => new { X = Math.Pow((m.Count + 1)!.Value, 2) }),
        ["chain"] = () => Linked<Metric>.Select(m => new { X = (m.Count + 10) * 2 - 1 }),
        ["other-property"] = () => Linked<Metric>.Select(m => new { X = m.Score * (decimal?)m.Rating }),
        ["nested-argument"] = () => Linked<Metric>.Select(m => new { X = m.Score * (decimal?)(m.Rating + 1) }),
        ["nested-path"] = () => Linked<Article>.Select(a => new { X = a.WordCount + a.Author!.Name!.Length }),
        ["power-zero"] = () => Linked<Metric>.Select(m => new { X = Math.Pow(m.Count!.Value, 0) }),
        ["power-fraction"] = () => Linked<Metric>.Select(m => new { X = Math.Pow(m.Count!.Value, 1.5) }),
        ["power-large"] = () => Linked<Metric>.Select(m => new { X = Math.Pow(m.Count!.Value, 21) }),
    };

    public static readonly Feature ExprCompareCases = new("expr.compare")
    {
        ["equals"] = () => Linked<Person>.Select(p => new { IsMoa = p.Name == "Moa" }),
        ["node-equals"] = () => Linked<Person>.Select(p => new { IsBest = p.BestFriend == Entity("p3") }),
        ["neq"] = () => Linked<Metric>.Select(m => new { X = m.Count != 1 }),
        ["gt"] = () => Linked<Metric>.Select(m => new { X = m.Count > 1 }),
        ["gte"] = () => Linked<Metric>.Select(m => new { X = m.Count >= 1 }),
        ["lt"] = () => Linked<Metric>.Select(m => new { X = m.Count < 1 }),
        ["lte"] = () => Linked<Metric>.Select(m => new { X = m.Count <= 1 }),
        ["one-of"] = () => Linked<Person>.Select(p => new { X = new[] { "Chess", "Go" }.Contains(p.Hobby!) }),
        ["not-one-of"] = () => Linked<Person>.Select(p => new { X = Expr.NotOneOf(p.Hobby, "Chess") }),
        ["and-or-not"] = () => Linked<Person>.Select(p => new { X = !(p.Name == "Moa" && (p.Hobby == "Go" || p.IsRealPerson == true)) }),
        ["boolean-logic"] = () => Linked<Person>.Select(p => new { X = p.IsRealPerson!.Value && p.Name == "Moa", Y = !p.IsRealPerson!.Value }),
    };

    public static readonly Feature ExprStringCases = new("expr.string")
    {
        ["concat"] = () => Linked<Person>.Select(p => new { X = p.Name + " says hello" }),
        ["concat-many"] = () => Linked<Person>.Select(p => new { X = p.Name + " (" + p.Hobby + ")" }),
        ["contains"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Name!.Contains("em")),
        ["starts-with"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Name!.StartsWith("S", StringComparison.Ordinal)),
        ["ends-with"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Name!.EndsWith("y", StringComparison.Ordinal)),
        ["contains-path"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Name!.Contains(p.Hobby!)),
        ["substr"] = () => Linked<Person>.Select(p => new { X = p.Name!.Substring(1) }),
        ["substr-length"] = () => Linked<Person>.Select(p => new { X = p.Name!.Substring(1, 3) }),
        ["before"] = () => Linked<Person>.Select(p => new { X = Expr.Before(p.Name, " ") }),
        ["after"] = () => Linked<Person>.Select(p => new { X = Expr.After(p.Name, " ") }),
        ["replace"] = () => Linked<Person>.Select(p => new { X = Regex.Replace(p.Name!, "a", "b") }),
        ["replace-flags"] = () => Linked<Person>.Select(p => new { X = Regex.Replace(p.Name!, "^A", "b", RegexOptions.IgnoreCase) }),
        ["replace-empty-flags"] = () => Linked<Person>.Select(p => new { X = Regex.Replace(p.Name!, "a", "b") }),
        ["matches"] = () => Linked<Person>.Select(p => p.Name).Where(p => Regex.IsMatch(p.Name!, "^S.*y$")),
        ["matches-flags"] = () => Linked<Person>.Select(p => p.Name)
            .Where(p => Regex.IsMatch(p.Name!, "^s", RegexOptions.IgnoreCase | RegexOptions.Multiline | RegexOptions.Singleline)),
        ["ucase"] = () => Linked<Person>.Select(p => new { X = p.Name!.ToUpper() }),
        ["lcase"] = () => Linked<Person>.Select(p => new { X = p.Name!.ToLower() }),
        ["strlen"] = () => Linked<Person>.Select(p => new { X = p.Name!.Length }),
        ["encode-for-uri"] = () => Linked<Person>.Select(p => new { X = Uri.EscapeDataString(p.Name!) }),
        ["bad-flag"] = () => Linked<Person>.Select(p => p.Name).Where(p => Regex.IsMatch(p.Name!, "a", RegexOptions.RightToLeft)),
        ["bad-replace-flag"] = () => Linked<Person>.Select(p => new { X = Regex.Replace(p.Name!, "a", "b", RegexOptions.IgnorePatternWhitespace) }),
    };

    public static readonly Feature ExprDateCases = new("expr.date")
    {
        ["year"] = () => Linked<Person>.Select(p => new { X = p.BirthDate!.Value.Year }),
        ["month"] = () => Linked<Person>.Select(p => new { X = p.BirthDate!.Value.Month }),
        ["day"] = () => Linked<Person>.Select(p => new { X = p.BirthDate!.Value.Day }),
        ["hours"] = () => Linked<Person>.Select(p => new { X = p.BirthDate!.Value.Hour }),
        ["minutes"] = () => Linked<Person>.Select(p => new { X = p.BirthDate!.Value.Minute }),
        ["seconds"] = () => Linked<Person>.Select(p => new { X = p.BirthDate!.Value.Second }),
        ["timezone"] = () => Linked<Person>.Select(p => new { X = Expr.Timezone(p.BirthDate) }),
        ["tz"] = () => Linked<Person>.Select(p => new { X = Expr.Tz(p.BirthDate) }),
        ["date-property"] = () => Linked<Metric>.Select(m => new { X = m.JoinedOn!.Value.Year }),
        ["where"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.BirthDate!.Value.Year >= 2000),
    };

    public static readonly Feature ExprNullCases = new("expr.null")
    {
        ["defined"] = () => Linked<Person>.Select(p => new { X = p.Hobby != null }),
        ["not-defined"] = () => Linked<Person>.Select(p => new { X = p.Hobby == null }),
        ["relation-defined"] = () => Linked<Person>.Select(p => new { X = p.BestFriend != null, Y = p.BestFriend == null }),
        ["default"] = () => Linked<Person>.Select(p => new { X = p.Hobby ?? "none" }),
        ["default-path"] = () => Linked<Person>.Select(p => new { X = p.Hobby ?? p.Name }),
        ["default-where"] = () => Linked<Person>.Select(p => p.Name).Where(p => (p.Hobby ?? "none") == "none"),
    };

    public static readonly Feature ExprTypeCases = new("expr.type")
    {
        ["str"] = () => Linked<Metric>.Select(m => new { X = m.Count!.Value.ToString() }),
        ["str-node"] = () => Linked<Person>.Select(p => new { X = p.Id!.ToString(), Y = p.BestFriend!.Id!.ToString() }),
        ["iri"] = () => Linked<Person>.Select(p => new { X = Expr.Iri(p.Name) }),
        ["is-iri"] = () => Linked<Person>.Select(p => new { X = Expr.IsIri(p.Name), Y = Expr.IsIri(p), Z = Expr.IsIri(p.BestFriend) }),
        ["is-blank"] = () => Linked<Person>.Select(p => new { X = Expr.IsBlank(p.Name), Y = Expr.IsBlank(p), Z = Expr.IsBlank(p.BestFriend) }),
        ["is-literal"] = () => Linked<Person>.Select(p => new { X = Expr.IsLiteral(p.Name) }),
        ["is-numeric"] = () => Linked<Metric>.Select(m => new { X = Expr.IsNumeric(m.Count) }),
        ["lang"] = () => Linked<Person>.Select(p => new { X = Expr.Lang(p.Name) }),
        ["datatype"] = () => Linked<Metric>.Select(m => new { X = Expr.Datatype(m.Count) }),
        ["lang-where"] = () => Linked<Person>.Select(p => p.Name).Where(p => Expr.Lang(p.Name) == "en"),
    };

    public static readonly Feature ExprHashCases = new("expr.hash")
    {
        ["md5"] = () => Linked<Person>.Select(p => new { X = Expr.Md5(p.Name) }),
        ["sha256"] = () => Linked<Person>.Select(p => new { X = Expr.Sha256(p.Name) }),
        ["sha512"] = () => Linked<Person>.Select(p => new { X = Expr.Sha512(p.Name) }),
    };

    public static readonly Feature ExprFunctionsCases = new("expr.functions")
    {
        ["now"] = () => Linked<Person>.Select(p => new { p.Name, At = Expr.Now() }),
        ["now-where"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.BirthDate < Expr.Now()),
        ["concat"] = () => Linked<Person>.Select(p => new { X = Expr.Concat(p.Name!.ToString(), " & ", p.BestFriend!.Name!.ToUpper()) }),
        ["first-defined"] = () => Linked<Person>.Select(p => new { X = p.Hobby!.ToString() ?? p.Name!.ToString() ?? "Unknown" }),
        ["if-then"] = () => Linked<Person>.Select(p => new { X = p.Name == "Moa" ? "yes" : "no" }),
        ["if-then-nested"] = () => Linked<Metric>.Select(m => new { X = m.Count > 10 ? m.Count - 10 : (m.Count > 5 ? 1 : 0) }),
        ["if-then-where"] = () => Linked<Person>.Select(p => p.Name).Where(p => (p.Name == "Quinn" ? "quinn" : p.Hobby!.ToString()) == "quinn"),
        ["not"] = () => Linked<Person>.Select(p => new { X = !(p.Name == "Moa") }),
        ["count"] = () => Linked<Person>.Select(_ => new { N = Expr.Count() }),
        ["concat-one"] = () => Linked<Person>.Select(p => new { X = Expr.Concat(p.Name!.ToString()) }),
        ["first-defined-one"] = () => Linked<Person>.Select(p => new { X = Expr.FirstDefined(p.Name) }),
    };

    public static readonly Feature ExprAggregatesCases = new("expr.aggregates")
    {
        ["count-distinct"] = () => Linked<Person>.Select(p => new { X = Expr.CountDistinct(p.Hobby) }),
        ["count-distinct-relation"] = () => Linked<Person>.Select(p => new { X = Expr.CountDistinct(p.BestFriend) }),
        ["min"] = () => Linked<Person>.Select(p => new { First = p.NickNames.Min() }),
        ["max"] = () => Linked<Metric>.Select(m => new { Best = m.Scores.Max() }),
        ["min-max"] = () => Linked<Metric>.Select(m => new { Low = m.Scores.Min(), High = m.Scores.Max() }),
        ["min-single"] = () => Linked<Metric>.Select(m => new { X = Expr.Min(m.Score) }),
        ["subselect"] = () => Linked<Person>.Select(p => p.Friends.Select(f => new { First = f.NickNames.Min() })),
        ["where"] = () => Linked<Metric>.Select(m => m.Count).Where(m => m.Scores.Max() > 10),
        ["arithmetic"] = () => Linked<Metric>.Select(m => new { Spread = Math.Round((m.Scores.Max() - m.Scores.Min())) }),
        ["arithmetic-all"] = () => Linked<Metric>.Select(m => new { A = m.Scores.Max() + 1, B = m.Scores.Max() * 2, C = m.Scores.Max() / 2, D = Math.Abs(m.Scores.Max()), E = Math.Ceiling(m.Scores.Max()), F = Math.Floor(m.Scores.Max()) }),
    };

    public static readonly Feature ExprFieldsCases = new("expr.fields")
    {
        ["unnamed"] = () => Linked<Person>.Select(p => p.Name!.Length),
        ["unnamed-list"] = () => Linked<Person>.Select(p => new object?[] { p.Name, p.Name!.Length, p.Hobby!.ToUpper() }),
        ["named"] = () => Linked<Person>.Select(p => new { p.Name, Len = p.Name!.Length }),
        ["nested-path"] = () => Linked<Person>.Select(p => new { X = p.BestFriend!.Name!.ToUpper() }),
        ["subselect"] = () => Linked<Person>.Select(p => p.Friends.Select(f => new { f.Name, Len = f.Name!.Length })),
        ["subselect-list"] = () => Linked<Person>.Select(p => p.Friends.Select(f => new object?[] { f.Name, f.Name!.Length })),
        ["subselect-deep"] = () => Linked<Person>.Select(p => p.Friends.Select(f => f.BestFriend!.Select(b => new { X = b.Name + "!" }))),
        ["cast"] = () => Linked<Person>.Select(p => new { X = ((Dog)p.FirstPet!).GuardDogLevel + 1 }),
        ["sort-cast"] = () => Linked<Person>.Select(p => p.Name).OrderBy(p => ((Dog)p.FirstPet!).GuardDogLevel + 1),
    };

    public static readonly Feature ExprWhereCases = new("expr.where")
    {
        ["length"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Name!.Length > 5),
        ["equals"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Name!.ToLower() == "moa"),
        ["right-side"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Name == p.Hobby!.ToUpper()),
        ["and-two"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Name!.Length > 5 && p.Name!.Length < 20),
        ["and-mixed"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Name == "Bob" && p.Name!.Length > 3),
        ["or-mixed"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Name!.Length > 3 || p.Name == "Bob"),
        ["chain"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Name!.Substring(0, 1).ToUpper() == "S"),
        ["nested"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.BestFriend!.Name!.Length > 3),
        ["not"] = () => Linked<Person>.Select(p => p.Name).Where(p => !p.Name!.Contains("x")),
        ["compare-computed"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Name!.Length > p.Hobby!.Length),
    };

    public static readonly Feature ValuesNumbersCases = new("values.numbers")
    {
        ["integer"] = () => Linked<Metric>.Create(() => new Metric { Count = 1, Score = 1.0m }),
        ["negative"] = () => Linked<Metric>.Create(() => new Metric { Count = -17, Score = -0.25m }),
        ["decimal"] = () => Linked<Metric>.Create(() => new Metric { Score = 0.1m, Rating = 3.141592653589793 }),
        ["sum"] = () => Linked<Metric>.Create(new NodeData { { "score", 0.1 + 0.2 } }),
        ["large"] = () => Linked<Metric>.Create(() => new Metric { Rating = 100000000000000000000d, Score = 123456789012345680000m }),
        ["exponent"] = () => Linked<Metric>.Create(new NodeData { { "rating", 1e21 }, { "score", 1.5e300 } }),
        ["small"] = () => Linked<Metric>.Create(() => new Metric { Rating = 0.000001, Score = 0.00000123m }),
        ["small-exponent"] = () => Linked<Metric>.Create(() => new Metric { Rating = 1e-7, Score = 1.5e-10m }),
        ["negative-zero"] = () => Linked<Metric>.Create(new NodeData { { "score", -0.0 } }),
        ["max-safe"] = () => Linked<Metric>.Create(() => new Metric { Views = 9007199254740991 }),
        ["where"] = () => Linked<Metric>.Select(m => m.Count).Where(m => m.Rating > 1e21 && m.Score < 1e-7m),
        ["double-extremes"] = () => Linked<Metric>.Create(new NodeData { { "rating", double.MaxValue }, { "score", double.Epsilon } }),
    };

    public static readonly Feature ValuesStringsCases = new("values.strings")
    {
        ["quotes"] = () => Linked<Person>.Create(() => new Person { Name = "Say \"hi\" \\ bye" }),
        ["control"] = () => Linked<Person>.Create(() => new Person { Name = "a\nb\tc\rd\u0008e\u000cf\u0000g\u001fh\u007fi" }),
        ["unicode"] = () => Linked<Person>.Create(() => new Person { Name = "Zoë Größe 日本語 ñ", Hobby = "\ud83c\udfbb\ud83e\uddd7\ud83c\udffd" }),
        ["line-separators"] = () => Linked<Person>.Create(() => new Person { Name = "a\u2028b\u2029c" }),
        ["slash-html"] = () => Linked<Person>.Create(() => new Person { Name = "</script> & <b>'x'</b>" }),
        ["lone-surrogate"] = () => Linked<Person>.Create(() => new Person { Name = "a\ud83dz" }),
        ["empty"] = () => Linked<Person>.Create(() => new Person { Name = "" }),
        ["where"] = () => Linked<Person>.Select(p => p.Name).Where(p => p.Name == "\"Zoë\"\n"),
        ["looks-like-iri"] = () => Linked<Person>.Create(() => new Person { Name = "https://example.org/x" }),
        ["looks-like-tag"] = () => Linked<Person>.Create(() => new Person { Name = "@id" }),
    };

    public static readonly Feature ValuesDatesCases = new("values.dates")
    {
        ["midnight"] = () => Linked<Person>.Create(() => new Person { BirthDate = new DateTime(2020, 1, 1) }),
        ["milliseconds"] = () => Linked<Person>.Create(() => new Person { BirthDate = new DateTime(2020, 2, 29, 23, 59, 59, 7, DateTimeKind.Utc) }),
        ["offset"] = () => Linked<Person>.Create(new NodeData { { "birthDate", new DateTimeOffset(2020, 1, 1, 0, 30, 0, TimeSpan.FromHours(2)) } }),
        ["before-epoch"] = () => Linked<Person>.Create(() => new Person { BirthDate = new DateTime(1899, 12, 31, 12, 0, 0, DateTimeKind.Utc) }),
        ["early-year"] = () => Linked<Person>.Create(() => new Person { BirthDate = new DateTime(99, 3, 1, 0, 0, 0, DateTimeKind.Utc) }),
        ["date-only-datatype"] = () => Linked<Metric>.Create(() => new Metric { JoinedOn = new DateOnly(2024, 12, 31) }),
        ["time"] = () => Linked<Article>.Update(new NodeData { { "embargo", "14:30:00.250Z" } }).For(Entity("a1")),
        ["date-only-with-time"] = () => Linked<Metric>.Create(new NodeData { { "joinedOn", new DateTime(2024, 12, 31, 14, 30, 0) } }),
    };

    public static readonly Feature ValuesBooleansCases = new("values.booleans")
    {
        ["true"] = () => Linked<Person>.Create(() => new Person { IsRealPerson = true }),
        ["false"] = () => Linked<Person>.Create(() => new Person { IsRealPerson = false }),
    };
}
