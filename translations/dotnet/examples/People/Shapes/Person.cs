using People.Ontologies;

[assembly: LinkedPackage("people")]

namespace People.Shapes;

[Shape(Schema.Person)]
public class Person : Shape
{
    // A string that cannot be null: every person has exactly one name.
    [Property(Schema.name, MinLength = 1, MaxLength = 80)]
    public string Name { get; set; } = "";

    [Property(Schema.alternateName, MaxLength = 40)]
    public IReadOnlyList<string> NickNames { get; set; } = [];

    // At most one, as it can be null.
    [Property(Schema.email, Pattern = @"^[^@\s]+@[^@\s]+$")]
    public string? Email { get; set; }

    [Property(Schema.birthDate)]
    public DateOnly? BirthDate { get; set; }

    // A node that has no shape here, but is no text either.
    [Property(Schema.url, NodeKind = NodeKind.Iri)]
    public Shape? Homepage { get; set; }

    [Property(Schema.knows)]
    public IReadOnlyList<Person> Knows { get; set; } = [];

    // Owned: the address is deleted with the person.
    [Property(Schema.address, Contains = true)]
    public PostalAddress? Address { get; set; }
}

[Shape(Schema.PostalAddress)]
public class PostalAddress : Shape
{
    [Property(Schema.streetAddress)]
    public string Street { get; set; } = "";

    [Property(Schema.postalCode, Pattern = @"^[0-9]{4} ?[A-Z]{2}$")]
    public string? PostalCode { get; set; }

    [Property(Schema.addressCountry, In = ["BE", "DE", "NL"])]
    public string Country { get; set; } = "NL";
}
