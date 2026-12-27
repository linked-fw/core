package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.fixtures.people.Person;
import cm.linked.ontology.Xsd;
import cm.linked.shape.LinkedProperty;
import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;
import cm.linked.shape.NodeKind;
import cm.linked.shape.ObjectProperty;
import cm.linked.shape.Shape;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;

@LinkedShape(targetClass = NS + "Article", closed = true, ignoredProperties = NS + "importedFrom")
public interface Article extends Entry {

    @LiteralProperty(path = NS + "title", datatype = Xsd.string, required = true, minLength = 1)
    String title();

    @LiteralProperty(
            path = NS + "status",
            in = {"draft", "published", "archived"},
            defaultValue = "draft")
    String status();

    @LiteralProperty(path = NS + "rating", minInclusive = 0, maxInclusive = 5)
    BigDecimal rating();

    @LiteralProperty(path = NS + "wordCount", minExclusive = 0, maxExclusive = 1_000_000)
    Integer wordCount();

    @LiteralProperty(path = NS + "tag", disjoint = NS + "title")
    Set<String> tags();

    @LiteralProperty(path = NS + "published")
    boolean published();

    @LiteralProperty(path = NS + "publishedOn", lessThanOrEquals = NS + "updatedAt", lessThan = NS + "expiresAt")
    LocalDate publishedOn();

    @LiteralProperty(path = NS + "updatedAt")
    Instant updatedAt();

    @LiteralProperty(path = NS + "embargo", datatype = Xsd.time)
    String embargo();

    @ObjectProperty(path = NS + "author")
    Person author();

    @ObjectProperty(path = NS + "section", contains = true, sortBy = NS + "position")
    Set<Section> sections();

    @ObjectProperty(path = NS + "related")
    Set<Article> related();

    @ObjectProperty(path = NS + "topic", valueClass = NS + "Topic")
    Set<Shape> topics();

    @ObjectProperty(path = NS + "mainTopic", valueClass = NS + "Topic")
    Shape mainTopic();

    /** A relation that states neither a value shape nor a class. */
    @ObjectProperty(
            path = NS + "license",
            in = {NS + "CC0", NS + "CC-BY"})
    Shape license();

    @ObjectProperty(path = NS + "publisher", hasValue = NS + "FieldPress")
    Shape publisher();

    @LinkedProperty(
            path = NS + "source",
            nodeKind = {NodeKind.IRI, NodeKind.LITERAL})
    Set<Object> sources();

    @ObjectProperty(path = NS + "location", nodeKind = NodeKind.BLANK_NODE_OR_IRI)
    Shape location();

    @LinkedProperty(path = NS + "extra")
    Set<Object> extra();

    @LiteralProperty(path = NS + "keyword")
    List<String> keywords();

    @ObjectProperty(path = NS + "contributor")
    List<Shape> contributors();

    @LinkedProperty(path = NS + "reference")
    List<Object> references();
}
