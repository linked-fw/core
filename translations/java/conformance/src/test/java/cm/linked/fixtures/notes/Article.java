package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.XSD;
import cm.linked.fixtures.people.Person;
import cm.linked.shape.LinkedShape;
import cm.linked.shape.NodeKind;
import cm.linked.shape.Property;
import cm.linked.shape.Shape;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;

@LinkedShape(targetClass = NS + "Article", closed = true, ignoredProperties = NS + "importedFrom")
public interface Article extends Entry {

    @Property(path = NS + "title", datatype = XSD.STRING, required = true, minLength = 1)
    String title();

    @Property(
            path = NS + "status",
            in = {"draft", "published", "archived"},
            defaultValue = "draft")
    String status();

    @Property(path = NS + "rating", minInclusive = 0, maxInclusive = 5)
    BigDecimal rating();

    @Property(path = NS + "wordCount", minExclusive = 0, maxExclusive = 1_000_000)
    Integer wordCount();

    @Property(path = NS + "tag", disjoint = NS + "title")
    Set<String> tags();

    @Property(path = NS + "published")
    boolean published();

    @Property(path = NS + "publishedOn", lessThanOrEquals = NS + "updatedAt", lessThan = NS + "expiresAt")
    LocalDate publishedOn();

    @Property(path = NS + "updatedAt")
    Instant updatedAt();

    @Property(path = NS + "embargo", datatype = XSD.TIME)
    String embargo();

    @Property(path = NS + "author")
    Person author();

    @Property(path = NS + "section", owned = true, sortBy = NS + "position")
    Set<Section> sections();

    @Property(path = NS + "related")
    Set<Article> related();

    @Property(path = NS + "topic", valueClass = NS + "Topic")
    Set<Shape> topics();

    @Property(path = NS + "mainTopic", valueClass = NS + "Topic")
    Shape mainTopic();

    /** A relation that states neither a value shape nor a class. */
    @Property(
            path = NS + "license",
            in = {NS + "CC0", NS + "CC-BY"})
    Shape license();

    @Property(path = NS + "publisher", hasValue = NS + "FieldPress")
    Shape publisher();

    @Property(
            path = NS + "source",
            nodeKind = {NodeKind.IRI, NodeKind.LITERAL})
    Set<Object> sources();

    @Property(path = NS + "location", nodeKind = NodeKind.BLANK_NODE_OR_IRI)
    Shape location();

    @Property(path = NS + "extra")
    Set<Object> extra();

    @Property(path = NS + "keyword")
    List<String> keywords();

    @Property(path = NS + "contributor")
    List<Shape> contributors();

    @Property(path = NS + "reference")
    List<Object> references();
}
