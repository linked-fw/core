package com.acme.bikes;

import cm.linked.Ref;
import java.io.IOException;
import java.io.InputStream;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

/**
 * Runs the example. With {@code MAIN_URL} and {@code WORKSHOP_URL} it uses your data servers, and otherwise two that
 * stand in for them.
 */
public final class Main {

    private Main() {}

    public static void main(String[] arguments) throws IOException {
        run(System.getenv(), System.out);
    }

    static void run(Map<String, String> environment, PrintStream out) throws IOException {
        if (environment.containsKey("MAIN_URL")) {
            visit(environment, out);
            return;
        }
        try (StandIn main = new StandIn(read("main.answers.txt").lines().toList());
                StandIn workshop =
                        new StandIn(read("workshop.answers.txt").lines().toList())) {
            Map<String, String> variables = new HashMap<>(environment);
            variables.put("MAIN_URL", main.url());
            variables.put("WORKSHOP_URL", workshop.url());
            visit(variables, out);
        }
    }

    private static void visit(Map<String, String> variables, PrintStream out) throws IOException {
        BikeShop.connect(read("linked.backend.datasets.json"), variables);
        BikeShop shop = new BikeShop(out);
        shop.listCargoBikers();
        shop.countNeighbours();
        shop.showWorkload();
        Ref customer = shop.register();
        out.println("Registered " + customer.id());
        shop.changeAndDelete(customer);
        shop.refuseAWrongPostcode();
    }

    private static String read(String file) throws IOException {
        try (InputStream resource = Main.class.getResourceAsStream(file)) {
            return new String(resource.readAllBytes(), StandardCharsets.UTF_8);
        }
    }
}
