using People.Ontologies;

namespace People.Shapes;

public enum InvoiceStatus
{
    Draft,
    Sent,
    Paid,
}

[Shape(Billing.Invoice)]
public class Invoice : Shape
{
    [Property(Billing.number, Pattern = "^[0-9]{4}-[0-9]{3}$")]
    public string Number { get; set; } = "";

    // A person, who is in another store.
    [Property(Billing.customer, Class = Schema.Person)]
    public Shape Customer { get; set; } = null!;

    [Property(Billing.currency, In = ["EUR", "USD"])]
    public string Currency { get; set; } = "EUR";

    // One of "draft", "sent" and "paid".
    [Property(Billing.status)]
    public InvoiceStatus Status { get; set; }

    // A datatype of this application, with a C# type of its own.
    [Property(Billing.servicePeriod)]
    public Period? Period { get; set; }

    // A list may be empty unless it is required.
    [Property(Billing.line, Contains = true, Required = true)]
    public IReadOnlyList<InvoiceLine> Lines { get; set; } = [];
}

[Shape(Billing.InvoiceLine)]
public class InvoiceLine : Shape
{
    [Property(Billing.product, MaxLength = 120)]
    public string Product { get; set; } = "";

    [Property(Billing.quantity, MinInclusive = 1, MaxInclusive = 1000)]
    public int Quantity { get; set; } = 1;

    [Property(Billing.unitPrice, MinExclusive = 0)]
    public decimal UnitPrice { get; set; }
}
