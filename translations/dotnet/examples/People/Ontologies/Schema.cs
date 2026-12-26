namespace People.Ontologies;

/// <summary>The terms of schema.org this application uses. A constant has the name of its term.</summary>
[Ontology("schema", SuggestedPrefix = "schema")]
public static class Schema
{
    public const string Namespace = "https://schema.org/";

    public const string Person = Namespace + "Person";
    public const string PostalAddress = Namespace + "PostalAddress";
    public const string Employee = Namespace + "Employee";

    public const string name = Namespace + "name";
    public const string alternateName = Namespace + "alternateName";
    public const string email = Namespace + "email";
    public const string birthDate = Namespace + "birthDate";
    public const string knows = Namespace + "knows";
    public const string url = Namespace + "url";
    public const string address = Namespace + "address";
    public const string streetAddress = Namespace + "streetAddress";
    public const string postalCode = Namespace + "postalCode";
    public const string addressCountry = Namespace + "addressCountry";
    public const string jobTitle = Namespace + "jobTitle";
    public const string skills = Namespace + "skills";

    /// <summary>Any other term: <c>Schema.Ns("jobTitle")</c>.</summary>
    public static readonly Func<string, string> Ns = NameSpace.Create(Namespace);
}
