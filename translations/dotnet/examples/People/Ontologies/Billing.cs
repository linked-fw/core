namespace People.Ontologies;

/// <summary>The ontology of this application itself. What a store is to know of it is in the file.</summary>
[Ontology("billing", SuggestedPrefix = "bill", Data = ["data/billing.ttl"])]
public static class Billing
{
    public const string Namespace = "https://example.org/billing#";

    public const string Invoice = Namespace + "Invoice";
    public const string InvoiceLine = Namespace + "InvoiceLine";
    public const string Period = Namespace + "Period";

    public const string number = Namespace + "number";
    public const string customer = Namespace + "customer";
    public const string currency = Namespace + "currency";
    public const string status = Namespace + "status";
    public const string line = Namespace + "line";
    public const string product = Namespace + "product";
    public const string quantity = Namespace + "quantity";
    public const string unitPrice = Namespace + "unitPrice";
    public const string servicePeriod = Namespace + "servicePeriod";

    public const string overlaps = Namespace + "overlaps";
    public const string days = Namespace + "days";
    public const string whole = Namespace + "whole";
}
