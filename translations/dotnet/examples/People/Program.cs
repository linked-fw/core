using People;
using People.Shapes;

// Without servers of your own, two small ones answer here, and show what they are sent.
using var demo = Demo.StartWhenNeeded();

// Two stores, named in a file that differs per deployment. What goes where is said here.
var config = Path.Combine(AppContext.BaseDirectory, "linked.datasets.json");
var stores = DatasetsConfig.Load(config).LoadStores();
LinkedStorage.SetDefaultDataset(stores["people"]);
LinkedStorage.SetDatasetForShapes(stores["billing"], typeof(Invoice), typeof(InvoiceLine));

// A query is checked by the compiler, and so is its result. Select the person itself to go on with it later.
var people = await Person
    .Select(p => new { Person = p, p.Name, p.BirthDate, Friends = p.Knows.Select(f => f.Name) })
    .Where(p => p.Name == "Semmy");

foreach (var row in people)
{
    Console.WriteLine($"{row.Name}, born in {row.BirthDate?.Year}, knows {string.Join(" and ", row.Friends)}");
}

// Goes to the other store, as Invoice does.
var customer = people[0].Person;
var open = await Invoice
    .Select(i => new { i.Number, Lines = i.Lines.Select(l => new { l.Product, l.Quantity, l.UnitPrice }) })
    .Where(i => i.Customer == customer && i.Status == InvoiceStatus.Sent)
    .OrderBy(i => i.Number);

foreach (var invoice in open)
{
    Console.WriteLine($"{invoice.Number}: {invoice.Lines.Sum(l => l.Quantity * l.UnitPrice)}");
}

// Only what is written here is sent. The address is a node of its own, made with the person.
var jinx = await Person.Create(() => new Person
{
    Name = "Jinx",
    Email = "jinx@example.org",
    Address = new PostalAddress { Street = "Kerkstraat 1", Country = "NL" },
});
Console.WriteLine($"{jinx.Name} is {jinx.Id}");

await Person.Update(p => new Person { Knows = p.Knows.Add(jinx) }).For(customer);
await Invoice.Update(i => new Invoice { Status = InvoiceStatus.Paid }).Where(i => i.Number == "2026-001");

// What does not fit the shape is not sent.
try
{
    await Person.Create(() => new Person { Name = "", Email = "nowhere" });
}
catch (ShapeValidationException error)
{
    Console.WriteLine(error.Message);
}
