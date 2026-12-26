package com.acme.bikes;

import cm.linked.Ref;
import cm.linked.ontology.LinkedOntology;

/** The words that the data of the shop is written with. */
@LinkedOntology(name = "shop", suggestedPrefix = "shop", data = "shop.ttl")
public final class Shop {

    public static final String NAMESPACE = "https://acme.example/shop/";

    public static final String Customer = NAMESPACE + "Customer";
    public static final String Address = NAMESPACE + "Address";
    public static final String Bike = NAMESPACE + "Bike";
    public static final String Brand = NAMESPACE + "Brand";
    public static final String Repair = NAMESPACE + "Repair";

    public static final String name = NAMESPACE + "name";
    public static final String email = NAMESPACE + "email";
    public static final String address = NAMESPACE + "address";
    public static final String street = NAMESPACE + "street";
    public static final String postcode = NAMESPACE + "postcode";
    public static final String owns = NAMESPACE + "owns";
    public static final String kind = NAMESPACE + "kind";
    public static final String brand = NAMESPACE + "brand";
    public static final String bike = NAMESPACE + "bike";
    public static final String minutes = NAMESPACE + "minutes";
    public static final String finishedOn = NAMESPACE + "finishedOn";

    /** A term, or anything else in this namespace, as a node. */
    public static Ref ns(String term) {
        return Ref.of(NAMESPACE + term);
    }

    private Shop() {}
}
