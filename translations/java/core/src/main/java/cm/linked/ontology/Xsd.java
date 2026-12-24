package cm.linked.ontology;

import cm.linked.Ref;

/** The terms of the datatypes of XML Schema. */
public final class Xsd {

    /** The namespace of the terms. */
    public static final String NAMESPACE = "http://www.w3.org/2001/XMLSchema#";

    /** The ontology itself. */
    public static final String _ontologyResource = "http://www.w3.org/2001/XMLSchema#";

    /** {@code xsd:string}. */
    public static final String string = NAMESPACE + "string";

    /** {@code xsd:boolean}. */
    public static final String boolean_ = NAMESPACE + "boolean";

    /** {@code xsd:date}. */
    public static final String date = NAMESPACE + "date";

    /** {@code xsd:integer}. */
    public static final String integer = NAMESPACE + "integer";

    /** {@code xsd:float}. */
    public static final String float_ = NAMESPACE + "float";

    /** {@code xsd:double}. */
    public static final String double_ = NAMESPACE + "double";

    /** {@code xsd:time}. */
    public static final String time = NAMESPACE + "time";

    /** {@code xsd:duration}. */
    public static final String duration = NAMESPACE + "duration";

    /** {@code xsd:decimal}. */
    public static final String decimal = NAMESPACE + "decimal";

    /** {@code xsd:gYear}. */
    public static final String gYear = NAMESPACE + "gYear";

    /** {@code xsd:long}. */
    public static final String long_ = NAMESPACE + "long";

    /** {@code xsd:dateTime}. */
    public static final String dateTime = NAMESPACE + "dateTime";

    private Xsd() {}

    /** A term of the namespace by its local name. */
    public static Ref ns(String term) {
        return Ref.of(NAMESPACE + term);
    }
}
