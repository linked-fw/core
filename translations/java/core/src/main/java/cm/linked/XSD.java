package cm.linked;

/** The XSD datatypes a literal property can name: {@code @Property(datatype = XSD.INTEGER)}. */
public final class XSD {

    /** {@code http://www.w3.org/2001/XMLSchema#}. */
    public static final String NAMESPACE = "http://www.w3.org/2001/XMLSchema#";

    /** {@code xsd:string}. */
    public static final String STRING = NAMESPACE + "string";
    /** {@code xsd:boolean}. */
    public static final String BOOLEAN = NAMESPACE + "boolean";
    /** {@code xsd:integer}. */
    public static final String INTEGER = NAMESPACE + "integer";
    /** {@code xsd:long}. */
    public static final String LONG = NAMESPACE + "long";
    /** {@code xsd:decimal}. */
    public static final String DECIMAL = NAMESPACE + "decimal";
    /** {@code xsd:float}. */
    public static final String FLOAT = NAMESPACE + "float";
    /** {@code xsd:double}. */
    public static final String DOUBLE = NAMESPACE + "double";
    /** {@code xsd:date}. */
    public static final String DATE = NAMESPACE + "date";
    /** {@code xsd:dateTime}. */
    public static final String DATE_TIME = NAMESPACE + "dateTime";
    /** {@code xsd:time}. */
    public static final String TIME = NAMESPACE + "time";

    private XSD() {}
}
