package com.acme.bikes;

import static cm.linked.query.Expr.count;
import static cm.linked.query.Linked.fields;
import static cm.linked.query.Linked.ref;
import static cm.linked.query.Order.DESC;

import cm.linked.Ref;
import cm.linked.query.InvalidDataException;
import cm.linked.storage.Dataset;
import cm.linked.storage.DatasetsConfig;
import cm.linked.storage.LinkedStorage;
import java.io.PrintStream;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/** What the shop asks and writes. */
final class BikeShop {

    private final PrintStream out;

    BikeShop(PrintStream out) {
        this.out = out;
    }

    /** Says once where the data is: repairs in the workshop, everything else in the main database. */
    static void connect(String config, Map<String, String> variables) {
        Map<String, Dataset> datasets = DatasetsConfig.parse(config, variables).loadStores();
        LinkedStorage.setDefaultDataset(datasets.get("main"));
        LinkedStorage.setDatasetForShapes(datasets.get("workshop"), Repair_.SHAPE);
    }

    void listCargoBikers() {
        List<Customer> customers = Customer_.select(c -> fields(c.name, c.address().postcode, c.bikes().name))
                .where(c -> c.bikes().some(b -> b.kind.eq("cargo")))
                .orderBy(c -> c.name)
                .exec();

        for (Customer customer : customers) {
            out.println(customer.name() + " in " + customer.address().postcode());
            customer.bikes().forEach(bike -> out.println("  " + bike.name()));
        }
    }

    record Workload(LocalDate day, long repairs, int longest) {}

    void showWorkload() {
        List<Workload> days = Repair_.select(r -> fields(
                        r.finishedOn.as("day"),
                        count().as("repairs"),
                        r.minutes.max().as("longest")))
                .where(r -> r.finishedOn.gte(LocalDate.of(2026, 3, 1)))
                .groupBy("day")
                .orderBy("day", DESC)
                .as(Workload.class)
                .exec();

        days.forEach(day ->
                out.println(day.day() + ": " + day.repairs() + " done, the longest in " + day.longest() + " minutes"));
    }

    record Neighbours(String name, long others) {}

    /** No relation leads from one customer to another, so they are matched by postcode. */
    void countNeighbours() {
        List<Neighbours> all = Customer_.select(c -> fields(
                        c.name,
                        Customer_.match(other -> other.address().postcode.eq(c.address().postcode))
                                .size()
                                .as("others")))
                .as(Neighbours.class)
                .exec();

        all.forEach(one -> out.println(one.name() + ": " + (one.others() - 1) + " more at the same postcode"));
    }

    Ref register() {
        Customer moa = Customer_.create(c -> c.name("Moa")
                        .email("moa@acme.example")
                        .address(a -> a.street("Kade 1").postcode("1011 AB"))
                        .bikes(ref("https://acme.example/bikes/7")))
                .exec();
        return Ref.of(moa.id());
    }

    void changeAndDelete(Ref customer) {
        Customer_.update((c, old) -> c.name(old.name.concat(" Berg")).unsetEmail())
                .forId(customer)
                .exec();
        Customer_.delete(customer).exec();
    }

    void refuseAWrongPostcode() {
        try {
            Customer_.create(c -> c.name("J").address(a -> a.street("Kade 2").postcode("1011")))
                    .exec();
        } catch (InvalidDataException e) {
            out.println(e.getMessage());
        }
    }
}
