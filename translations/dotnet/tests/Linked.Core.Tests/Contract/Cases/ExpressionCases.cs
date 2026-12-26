using System.Text.RegularExpressions;
using Linked.Tests.Fixtures;
using static Linked.Tests.Fixtures.Nodes;

namespace Linked.Tests.Contract.Cases;

[Corpus]
internal static class ExpressionCases
{
    public static readonly Feature ExprArithmeticCases = new("expr.arithmetic")
    {
        ["plus"] = () => Metric.Select(m => new { X = m.Count + 1 }),
        ["minus"] = () => Metric.Select(m => new { X = m.Count - 1 }),
        ["times"] = () => Metric.Select(m => new { X = m.Count * 2.5 }),
        ["divide"] = () => Metric.Select(m => new { X = (decimal?)m.Count / 4 }),
        ["abs"] = () => Metric.Select(m => new { X = Math.Abs(m.Score!.Value) }),
        ["round"] = () => Metric.Select(m => new { X = Math.Round(m.Score!.Value) }),
        ["ceil"] = () => Metric.Select(m => new { X = Math.Ceiling(m.Score!.Value) }),
        ["floor"] = () => Metric.Select(m => new { X = Math.Floor(m.Score!.Value) }),
        ["power"] = () => Metric.Select(m => new { X = Math.Pow(m.Count!.Value, 3) }),
        ["power-one"] = () => Metric.Select(m => new { X = Math.Pow(m.Count!.Value, 1) }),
        ["power-of-computed"] = () => Metric.Select(m => new { X = Math.Pow((m.Count + 1)!.Value, 2) }),
        ["chain"] = () => Metric.Select(m => new { X = (m.Count + 10) * 2 - 1 }),
        ["other-property"] = () => Metric.Select(m => new { X = m.Score * (decimal?)m.Rating }),
        ["nested-argument"] = () => Metric.Select(m => new { X = m.Score * (decimal?)(m.Rating + 1) }),
        ["nested-path"] = () => Article.Select(a => new { X = a.WordCount + a.Author!.Name!.Length }),
        ["power-zero"] = () => Metric.Select(m => new { X = Math.Pow(m.Count!.Value, 0) }),
        ["power-fraction"] = () => Metric.Select(m => new { X = Math.Pow(m.Count!.Value, 1.5) }),
        ["power-large"] = () => Metric.Select(m => new { X = Math.Pow(m.Count!.Value, 21) }),
    };

    public static readonly Feature ExprCompareCases = new("expr.compare")
    {
        ["equals"] = () => Person.Select(p => new { IsMoa = p.Name == "Moa" }),
        ["node-equals"] = () => Person.Select(p => new { IsBest = p.BestFriend == Entity("p3") }),
        ["neq"] = () => Metric.Select(m => new { X = Expr.HasOther(m.Count, 1) }),
        ["gt"] = () => Metric.Select(m => new { X = m.Count > 1 }),
        ["gte"] = () => Metric.Select(m => new { X = m.Count >= 1 }),
        ["lt"] = () => Metric.Select(m => new { X = m.Count < 1 }),
        ["lte"] = () => Metric.Select(m => new { X = m.Count <= 1 }),
        ["one-of"] = () => Person.Select(p => new { X = new[] { "Chess", "Go" }.Contains(p.Hobby!) }),
        ["not-one-of"] = () => Person.Select(p => new { X = Expr.NotOneOf(p.Hobby, "Chess") }),
        ["and-or-not"] = () => Person.Select(p => new { X = !(p.Name == "Moa" && (p.Hobby == "Go" || p.IsRealPerson == true)) }),
        ["boolean-logic"] = () => Person.Select(p => new { X = p.IsRealPerson!.Value && p.Name == "Moa", Y = !p.IsRealPerson!.Value }),
    };

    public static readonly Feature ExprStringCases = new("expr.string")
    {
        ["concat"] = () => Person.Select(p => new { X = p.Name + " says hello" }),
        ["concat-many"] = () => Person.Select(p => new { X = p.Name + " (" + p.Hobby + ")" }),
        ["contains"] = () => Person.Select(p => p.Name).Where(p => p.Name!.Contains("em")),
        ["starts-with"] = () => Person.Select(p => p.Name).Where(p => p.Name!.StartsWith("S", StringComparison.Ordinal)),
        ["ends-with"] = () => Person.Select(p => p.Name).Where(p => p.Name!.EndsWith("y", StringComparison.Ordinal)),
        ["contains-path"] = () => Person.Select(p => p.Name).Where(p => p.Name!.Contains(p.Hobby!)),
        ["substr"] = () => Person.Select(p => new { X = p.Name!.Substring(1) }),
        ["substr-length"] = () => Person.Select(p => new { X = p.Name!.Substring(1, 3) }),
        ["before"] = () => Person.Select(p => new { X = Expr.Before(p.Name, " ") }),
        ["after"] = () => Person.Select(p => new { X = Expr.After(p.Name, " ") }),
        ["replace"] = () => Person.Select(p => new { X = Regex.Replace(p.Name!, "a", "b") }),
        ["replace-flags"] = () => Person.Select(p => new { X = Regex.Replace(p.Name!, "^A", "b", RegexOptions.IgnoreCase) }),
        ["replace-empty-flags"] = () => Person.Select(p => new { X = Regex.Replace(p.Name!, "a", "b") }),
        ["matches"] = () => Person.Select(p => p.Name).Where(p => Regex.IsMatch(p.Name!, "^S.*y$")),
        ["matches-flags"] = () => Person.Select(p => p.Name)
            .Where(p => Regex.IsMatch(p.Name!, "^s", RegexOptions.IgnoreCase | RegexOptions.Multiline | RegexOptions.Singleline)),
        ["ucase"] = () => Person.Select(p => new { X = p.Name!.ToUpper() }),
        ["lcase"] = () => Person.Select(p => new { X = p.Name!.ToLower() }),
        ["strlen"] = () => Person.Select(p => new { X = p.Name!.Length }),
        ["encode-for-uri"] = () => Person.Select(p => new { X = Uri.EscapeDataString(p.Name!) }),
        ["bad-flag"] = () => Person.Select(p => p.Name).Where(p => Regex.IsMatch(p.Name!, "a", RegexOptions.RightToLeft)),
        ["bad-replace-flag"] = () => Person.Select(p => new { X = Regex.Replace(p.Name!, "a", "b", RegexOptions.IgnorePatternWhitespace) }),
    };

    public static readonly Feature ExprDateCases = new("expr.date")
    {
        ["year"] = () => Person.Select(p => new { X = (int?)p.BirthDate!.Value.Year }),
        ["month"] = () => Person.Select(p => new { X = p.BirthDate!.Value.Month }),
        ["day"] = () => Person.Select(p => new { X = p.BirthDate!.Value.Day }),
        ["hours"] = () => Person.Select(p => new { X = p.BirthDate!.Value.Hour }),
        ["minutes"] = () => Person.Select(p => new { X = p.BirthDate!.Value.Minute }),
        ["seconds"] = () => Person.Select(p => new { X = p.BirthDate!.Value.Second }),
        ["timezone"] = () => Person.Select(p => new { X = Expr.Timezone(p.BirthDate) }),
        ["tz"] = () => Person.Select(p => new { X = Expr.Tz(p.BirthDate) }),
        ["date-property"] = () => Metric.Select(m => new { X = m.JoinedOn!.Value.Year }),
        ["where"] = () => Person.Select(p => p.Name).Where(p => p.BirthDate!.Value.Year >= 2000),
    };

    public static readonly Feature ExprNullCases = new("expr.null")
    {
        ["defined"] = () => Person.Select(p => new { X = p.Hobby != null }),
        ["not-defined"] = () => Person.Select(p => new { X = p.Hobby == null }),
        ["relation-defined"] = () => Person.Select(p => new { X = p.BestFriend != null, Y = p.BestFriend == null }),
        ["default"] = () => Person.Select(p => new { X = p.Hobby ?? "none" }),
        ["default-path"] = () => Person.Select(p => new { X = p.Hobby ?? p.Name }),
        ["default-where"] = () => Person.Select(p => p.Name).Where(p => (p.Hobby ?? "none") == "none"),
    };

    public static readonly Feature ExprTypeCases = new("expr.type")
    {
        ["str"] = () => Metric.Select(m => new { X = m.Count!.Value.ToString() }),
        ["str-node"] = () => Person.Select(p => new { X = p.Id!.ToString(), Y = p.BestFriend!.Id!.ToString() }),
        ["iri"] = () => Person.Select(p => new { X = Expr.Iri(p.Name) }),
        ["is-iri"] = () => Person.Select(p => new { X = Expr.IsIri(p.Name), Y = Expr.IsIri(p), Z = (bool?)Expr.IsIri(p.BestFriend) }),
        ["is-blank"] = () => Person.Select(p => new { X = Expr.IsBlank(p.Name), Y = Expr.IsBlank(p), Z = Expr.IsBlank(p.BestFriend) }),
        ["is-literal"] = () => Person.Select(p => new { X = Expr.IsLiteral(p.Name) }),
        ["is-numeric"] = () => Metric.Select(m => new { X = Expr.IsNumeric(m.Count) }),
        ["lang"] = () => Person.Select(p => new { X = Expr.Lang(p.Name) }),
        ["datatype"] = () => Metric.Select(m => new { X = Expr.Datatype(m.Count) }),
        ["lang-where"] = () => Person.Select(p => p.Name).Where(p => Expr.Lang(p.Name) == "en"),
    };

    public static readonly Feature ExprHashCases = new("expr.hash")
    {
        ["md5"] = () => Person.Select(p => new { X = Expr.Md5(p.Name) }),
        ["sha256"] = () => Person.Select(p => new { X = Expr.Sha256(p.Name) }),
        ["sha512"] = () => Person.Select(p => new { X = Expr.Sha512(p.Name) }),
    };

    public static readonly Feature ExprFunctionsCases = new("expr.functions")
    {
        ["now"] = () => Person.Select(p => new { p.Name, At = Expr.Now() }),
        ["now-where"] = () => Person.Select(p => p.Name).Where(p => p.BirthDate < Expr.Now()),
        ["concat"] = () => Person.Select(p => new { X = Expr.Concat(p.Name!.ToString(), " & ", p.BestFriend!.Name!.ToUpper()) }),
        ["first-defined"] = () => Person.Select(p => new { X = p.Hobby!.ToString() ?? p.Name!.ToString() ?? "Unknown" }),
        ["if-then"] = () => Person.Select(p => new { X = p.Name == "Moa" ? "yes" : "no" }),
        ["if-then-nested"] = () => Metric.Select(m => new { X = m.Count > 10 ? m.Count - 10 : (m.Count > 5 ? 1 : 0) }),
        ["if-then-where"] = () => Person.Select(p => p.Name).Where(p => (p.Name == "Quinn" ? "quinn" : p.Hobby!.ToString()) == "quinn"),
        ["not"] = () => Person.Select(p => new { X = !(p.Name == "Moa") }),
        ["count"] = () => Person.Select(_ => new { N = Expr.Count() }),
        ["concat-properties"] = () => Person.Select(p => new { X = Expr.Concat(p.Name, " ", p.Hobby) }),
        ["first-defined-size"] = () => Person.Select(p => new { X = Expr.FirstDefined<int?>(p.Friends.Count, 0) }),
        ["if-then-property"] = () => Person.Select(p => new { X = p.IsRealPerson!.Value ? p.Name : p.Hobby }),
        ["not-property"] = () => Person.Select(p => p.Name).Where(p => !p.IsRealPerson!.Value),
        ["computed-argument"] = () => Person.Select(p => new { X = p.Name!.ToUpper() + p.Hobby }),
        ["computed-argument-size"] = () => Person.Select(p => p.Name).Where(p => p.Name!.Length > p.Friends.Count),
        ["relation-argument"] = () => Person.Select(p => new { X = Expr.FirstDefined<Shape>(p.BestFriend, p.FirstPet) }),
        ["concat-one"] = () => Person.Select(p => new { X = Expr.Concat(p.Name!.ToString()) }),
        ["first-defined-one"] = () => Person.Select(p => new { X = Expr.FirstDefined(p.Name) }),
    };

    public static readonly Feature ExprAggregatesCases = new("expr.aggregates")
    {
        ["count-distinct"] = () => Person.Select(p => new { X = Expr.CountDistinct(p.Hobby) }),
        ["count-distinct-relation"] = () => Person.Select(p => new { X = Expr.CountDistinct(p.BestFriend) }),
        ["min"] = () => Person.Select(p => new { First = p.NickNames.Min() }),
        ["max"] = () => Metric.Select(m => new { Best = (decimal?)m.Scores.Max() }),
        ["min-max"] = () => Metric.Select(m => new { Low = (decimal?)m.Scores.Min(), High = (decimal?)m.Scores.Max() }),
        ["min-single"] = () => Metric.Select(m => new { X = Expr.Min(m.Score) }),
        ["subselect"] = () => Person.Select(p => p.Friends.Select(f => new { First = f.NickNames.Min() })),
        ["where"] = () => Metric.Select(m => m.Count).Where(m => m.Scores.Max() > 10),
        ["arithmetic"] = () => Metric.Select(m => new { Spread = Math.Round((m.Scores.Max() - m.Scores.Min())) }),
        ["arithmetic-all"] = () => Metric.Select(m => new { A = m.Scores.Max() + 1, B = m.Scores.Max() * 2, C = m.Scores.Max() / 2, D = Math.Abs(m.Scores.Max()), E = Math.Ceiling(m.Scores.Max()), F = Math.Floor(m.Scores.Max()) }),
    };

    public static readonly Feature ExprFieldsCases = new("expr.fields")
    {
        ["unnamed"] = () => Person.Select(p => p.Name!.Length),
        ["unnamed-list"] = () => Person.Select(p => new object?[] { p.Name, p.Name!.Length, p.Hobby!.ToUpper() }),
        ["named"] = () => Person.Select(p => new { p.Name, Len = p.Name!.Length }),
        ["nested-path"] = () => Person.Select(p => new { X = p.BestFriend!.Name!.ToUpper() }),
        ["subselect"] = () => Person.Select(p => p.Friends.Select(f => new { f.Name, Len = f.Name!.Length })),
        ["subselect-list"] = () => Person.Select(p => p.Friends.Select(f => new object?[] { f.Name, f.Name!.Length })),
        ["subselect-deep"] = () => Person.Select(p => p.Friends.Select(f => f.BestFriend!.Select(b => new { X = b.Name + "!" }))),
        ["cast"] = () => Person.Select(p => new { X = ((Dog)p.FirstPet!).GuardDogLevel + 1 }),
        ["sort-cast"] = () => Person.Select(p => p.Name).OrderBy(p => ((Dog)p.FirstPet!).GuardDogLevel + 1),
        ["update-cast"] = () => Person.Update(p => new Person { Hobby = ((Dog)p.FirstPet!).GuardDogLevel!.ToString() }).For(Entity("p1")),
        ["size-argument"] = () => Article.Select(a => new { Total = a.WordCount + a.Sections.Count }),
    };

    public static readonly Feature ExprWhereCases = new("expr.where")
    {
        ["length"] = () => Person.Select(p => p.Name).Where(p => p.Name!.Length > 5),
        ["equals"] = () => Person.Select(p => p.Name).Where(p => p.Name!.ToLower() == "moa"),
        ["right-side"] = () => Person.Select(p => p.Name).Where(p => p.Name == p.Hobby!.ToUpper()),
        ["and-two"] = () => Person.Select(p => p.Name).Where(p => p.Name!.Length > 5 && p.Name!.Length < 20),
        ["and-mixed"] = () => Person.Select(p => p.Name).Where(p => p.Name == "Bob" && p.Name!.Length > 3),
        ["or-mixed"] = () => Person.Select(p => p.Name).Where(p => p.Name!.Length > 3 || p.Name == "Bob"),
        ["chain"] = () => Person.Select(p => p.Name).Where(p => p.Name!.Substring(0, 1).ToUpper() == "S"),
        ["nested"] = () => Person.Select(p => p.Name).Where(p => p.BestFriend!.Name!.Length > 3),
        ["not"] = () => Person.Select(p => p.Name).Where(p => !p.Name!.Contains("x")),
        ["compare-computed"] = () => Person.Select(p => p.Name).Where(p => p.Name!.Length > p.Hobby!.Length),
    };

    public static readonly Feature ValuesNumbersCases = new("values.numbers")
    {
        ["integer"] = () => Metric.Create(() => new Metric { Count = 1, Score = 1.0m }),
        ["negative"] = () => Metric.Create(() => new Metric { Count = -17, Score = -0.25m }),
        ["decimal"] = () => Metric.Create(() => new Metric { Score = 0.1m, Rating = 3.141592653589793 }),
        ["sum"] = () => Metric.Create(new NodeData { { "score", 0.1 + 0.2 } }),
        ["large"] = () => Metric.Create(() => new Metric { Rating = 100000000000000000000d, Score = 123456789012345680000m }),
        ["exponent"] = () => Metric.Create(new NodeData { { "rating", 1e21 }, { "score", 1.5e300 } }),
        ["small"] = () => Metric.Create(() => new Metric { Rating = 0.000001, Score = 0.00000123m }),
        ["small-exponent"] = () => Metric.Create(() => new Metric { Rating = 1e-7, Score = 1.5e-10m }),
        ["negative-zero"] = () => Metric.Create(new NodeData { { "score", -0.0 } }),
        ["max-safe"] = () => Metric.Create(() => new Metric { Views = 9007199254740991 }),
        ["where"] = () => Metric.Select(m => m.Count).Where(m => m.Rating > 1e21 && m.Score < 1e-7m),
        ["double-extremes"] = () => Metric.Create(new NodeData { { "rating", double.MaxValue }, { "score", double.Epsilon } }),
    };

    public static readonly Feature ValuesStringsCases = new("values.strings")
    {
        ["quotes"] = () => Person.Create(() => new Person { Name = "Say \"hi\" \\ bye" }),
        ["control"] = () => Person.Create(() => new Person { Name = "a\nb\tc\rd\u0008e\u000cf\u0000g\u001fh\u007fi" }),
        ["unicode"] = () => Person.Create(() => new Person { Name = "Zoë Größe 日本語 ñ", Hobby = "\ud83c\udfbb\ud83e\uddd7\ud83c\udffd" }),
        ["line-separators"] = () => Person.Create(() => new Person { Name = "a\u2028b\u2029c" }),
        ["slash-html"] = () => Person.Create(() => new Person { Name = "</script> & <b>'x'</b>" }),
        ["lone-surrogate"] = () => Person.Create(() => new Person { Name = "a\ud83dz" }),
        ["empty"] = () => Person.Create(() => new Person { Name = "" }),
        ["where"] = () => Person.Select(p => p.Name).Where(p => p.Name == "\"Zoë\"\n"),
        ["looks-like-iri"] = () => Person.Create(() => new Person { Name = "https://example.org/x" }),
        ["looks-like-tag"] = () => Person.Create(() => new Person { Name = "@id" }),
    };

    public static readonly Feature ValuesDatesCases = new("values.dates")
    {
        ["midnight"] = () => Person.Create(() => new Person { BirthDate = new DateTime(2020, 1, 1) }),
        ["milliseconds"] = () => Person.Create(() => new Person { BirthDate = new DateTime(2020, 2, 29, 23, 59, 59, 7, DateTimeKind.Utc) }),
        ["offset"] = () => Person.Create(new NodeData { { "birthDate", new DateTimeOffset(2020, 1, 1, 0, 30, 0, TimeSpan.FromHours(2)) } }),
        ["before-epoch"] = () => Person.Create(() => new Person { BirthDate = new DateTime(1899, 12, 31, 12, 0, 0, DateTimeKind.Utc) }),
        ["early-year"] = () => Person.Create(() => new Person { BirthDate = new DateTime(99, 3, 1, 0, 0, 0, DateTimeKind.Utc) }),
        ["date-only-datatype"] = () => Metric.Create(() => new Metric { JoinedOn = new DateOnly(2024, 12, 31) }),
        ["time"] = () => Article.Update(new NodeData { { "embargo", "14:30:00.250Z" } }).For(Entity("a1")),
        ["date-only-with-time"] = () => Metric.Create(new NodeData { { "joinedOn", new DateTime(2024, 12, 31, 14, 30, 0) } }),
    };

    public static readonly Feature ValuesBooleansCases = new("values.booleans")
    {
        ["true"] = () => Person.Create(() => new Person { IsRealPerson = true }),
        ["false"] = () => Person.Create(() => new Person { IsRealPerson = false }),
    };

    private const string Code = Ns.Field + "code";

    public static readonly Feature ValuesTypedLiteralsCases = new("values.typed-literals")
    {
        ["equals"] = () => Topic.Select(t => t.Name).Where(t => t.Get<TypedLiteral>("name") == new TypedLiteral("A-1", Code)),
        ["not-equals"] = () => Topic.Select(t => t.Name).Where(t => Expr.HasOther(t.Get<TypedLiteral>("name"), new TypedLiteral("A-1", Code))),
        ["one-of"] = () => Topic.Select(t => t.Name).Where(t => new object[] { new TypedLiteral("A-1", Code), "x" }.Contains(t.Name)),
        ["argument"] = () => Topic.Select(t => new { X = Expr.FirstDefined<object>(t.Name, new TypedLiteral("A-1", Code)) }),
        ["empty"] = () => Booking.Select(b => b.Name).Where(b => b.Code == new TypedLiteral("", Code)),
        ["create"] = () => Booking.Create(() => new Booking { Name = "Hall", Code = new TypedLiteral("A-1", Code) }),
        ["create-with-id"] = () => Booking.Create(new Booking { Id = Entity("b2").Id, Code = new TypedLiteral("A-1", Code) }),
        ["fields"] = () => Booking.Select(b => new object?[] { b.Name, b.Code }),
        ["update"] = () => Booking.Update(b => new Booking { Code = new TypedLiteral("A-1", Code) }).For(Entity("b1")),
        ["list"] = () => Article.Update(new NodeData { { "keywords", new object[] { new TypedLiteral("A-1", Code), "b" } } }).For(Entity("a1")),
        ["no-datatype"] = () => Booking.Select(b => b.Name).Where(b => b.Code == new TypedLiteral("A-1", "")),
        ["other-datatype"] = () => Article.Update(new NodeData { { "title", new TypedLiteral("A-1", Code) } }).For(Entity("a1")),
    };
}
