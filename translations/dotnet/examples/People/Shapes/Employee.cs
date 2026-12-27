using People.Ontologies;

namespace People.Shapes;

// An employee is a person: it has the properties of one, and more.
[Shape(Schema.Employee)]
public class Employee : Person
{
    [Property(Schema.jobTitle, Required = true)]
    public string? JobTitle { get; set; }

    // Kept in the order they are given.
    [Property(Schema.skills, List = true)]
    public IReadOnlyList<string>? Skills { get; set; }
}
