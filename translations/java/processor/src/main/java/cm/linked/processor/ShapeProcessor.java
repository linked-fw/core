package cm.linked.processor;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.Writer;
import java.nio.file.NoSuchFileException;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.function.Predicate;
import javax.annotation.processing.AbstractProcessor;
import javax.annotation.processing.ProcessingEnvironment;
import javax.annotation.processing.RoundEnvironment;
import javax.lang.model.SourceVersion;
import javax.lang.model.element.AnnotationValue;
import javax.lang.model.element.Element;
import javax.lang.model.element.TypeElement;
import javax.lang.model.util.ElementFilter;
import javax.tools.Diagnostic;
import javax.tools.FileObject;
import javax.tools.StandardLocation;

/**
 * Generates the query model of every interface with {@code @LinkedShape}, and lists the shapes for {@code
 * ShapeRegistry} and the classes with {@code @LinkedOntology} for {@code Ontologies}. javac finds this processor on its processor path; there is nothing to configure.
 */
public final class ShapeProcessor extends AbstractProcessor {

    private static final String SHAPES = "META-INF/services/cm.linked.shape.ShapeProvider";
    private static final String ONTOLOGIES = "META-INF/services/cm.linked.ontology.OntologyProvider";

    private static final Set<String> OWN = Set.of(
            Annotations.LINKED_SHAPE,
            Annotations.LITERAL_PROPERTY,
            Annotations.OBJECT_PROPERTY,
            Annotations.LINKED_PROPERTY,
            Annotations.DISALLOWED,
            Annotations.LINKED_ONTOLOGY);

    private ShapeReader reader;
    private final Map<String, TypeElement> shapesByIri = new HashMap<>();
    private final Map<String, TypeElement> ontologiesByName = new HashMap<>();
    private final Map<String, TypeElement> shapes = new TreeMap<>();
    private final Map<String, TypeElement> ontologies = new TreeMap<>();

    /** For javac. */
    public ShapeProcessor() {}

    @Override
    public Set<String> getSupportedAnnotationTypes() {
        // Not every one: Gradle would then compile the whole module again after each change.
        Set<String> all = new HashSet<>(OWN);
        all.add(Annotations.LINKED_PACKAGE);
        return all;
    }

    @Override
    public SourceVersion getSupportedSourceVersion() {
        return SourceVersion.latestSupported();
    }

    @Override
    public synchronized void init(ProcessingEnvironment environment) {
        super.init(environment);
        this.reader = new ShapeReader(environment.getElementUtils());
    }

    @Override
    public boolean process(Set<? extends TypeElement> annotations, RoundEnvironment round) {
        for (TypeElement annotation : annotations) {
            if (!OWN.contains(annotation.getQualifiedName().toString())) {
                continue;
            }
            for (Element element : round.getElementsAnnotatedWith(annotation)) {
                if (annotation.getQualifiedName().contentEquals(Annotations.LINKED_SHAPE)) {
                    generate((TypeElement) element);
                } else if (annotation.getQualifiedName().contentEquals(Annotations.LINKED_ONTOLOGY)) {
                    announce((TypeElement) element);
                } else if (Annotations.find(element.getEnclosingElement(), Annotations.LINKED_SHAPE) == null) {
                    error(
                            element,
                            "@" + annotation.getSimpleName() + " only means something in an interface with "
                                    + "@LinkedShape.");
                }
            }
        }
        if (round.processingOver()) {
            writeProviders(SHAPES, shapes, ShapeProcessor::isDiscovered);
            writeProviders(ONTOLOGIES, ontologies, ShapeProcessor::isOntology);
        }
        return false;
    }

    private void generate(TypeElement type) {
        try {
            ShapeModel shape = reader.read(type);
            reader.checkValueShapes(shape);
            warnAboutValues(shape);
            ModelNames.check(shape);
            boolean discovered =
                    !Annotations.find(type, Annotations.LINKED_SHAPE).denies("discovered");
            if (discovered) {
                checkIriIsNew(shape);
            }
            write(shape.qualifiedModelName(), type, new ModelWriter(shape).write());
            if (discovered) {
                shapes.put(shape.qualifiedModelName() + "$Provider", type);
            }
        } catch (DeclarationException e) {
            // An error in a shape that this one extends or names is reported there as well.
            error(e.element(), e.getMessage());
        } catch (IOException e) {
            error(type, "Cannot write the query model: " + e.getMessage());
        }
    }

    /** Generates what announces an ontology. */
    private void announce(TypeElement type) {
        try {
            OntologyModel ontology = OntologyModel.read(type, reader.packageInfo(type));
            TypeElement other = ontologiesByName.putIfAbsent(ontology.key(), type);
            if (other != null) {
                throw new DeclarationException(
                        type,
                        "The ontology " + other.getQualifiedName() + " has the name \"" + ontology.name()
                                + "\" in this package too. Give one of them another.");
            }
            write(Source.modelName(type), type, ontology.write());
            ontologies.put(Source.modelName(type) + "$Provider", type);
        } catch (DeclarationException e) {
            error(e.element(), e.getMessage());
        } catch (IOException e) {
            error(type, "Cannot write the provider of the ontology: " + e.getMessage());
        }
    }

    private void write(String name, TypeElement type, String source) throws IOException {
        try (Writer out = processingEnv.getFiler().createSourceFile(name, type).openWriter()) {
            out.write(source);
        }
    }

    private void checkIriIsNew(ShapeModel shape) throws DeclarationException {
        String iri = shape.definition().id();
        TypeElement other = shapesByIri.putIfAbsent(iri, shape.type());
        if (other != null) {
            throw new DeclarationException(
                    shape.type(),
                    "The shape " + other.getQualifiedName() + " has the IRI " + iri + " too. Give one of them another "
                            + "name: @LinkedShape(name = \"…\").");
        }
    }

    /** Warns about a property that is disallowed and still takes values, because nothing says how many it has. */
    private void warnAboutValues(ShapeModel shape) {
        for (PropertyModel property : shape.properties()) {
            Integer most = shape.definition().property(property.label()).maxCount();
            SuppressWarnings silenced = property.method().getAnnotation(SuppressWarnings.class);
            if (property.disallowed()
                    && !Integer.valueOf(0).equals(most)
                    && (silenced == null || !List.of(silenced.value()).contains("linked"))) {
                processingEnv
                        .getMessager()
                        .printMessage(
                                Diagnostic.Kind.WARNING,
                                "@Disallowed does nothing here: the declaration of '" + property.label()
                                        + "' that this one inherits from states no maxCount. Give it one.",
                                property.method());
            }
        }
    }

    private void writeProviders(String services, Map<String, TypeElement> providers, Predicate<Element> isOne) {
        try {
            List<String> earlier = earlierProviders(services);
            Set<String> lines = new TreeSet<>(providers.keySet());
            earlier.stream().filter(line -> isStill(isOne, line)).forEach(lines::add);
            if (providers.isEmpty() && lines.size() == earlier.size()) {
                return;
            }
            FileObject file = processingEnv
                    .getFiler()
                    .createResource(
                            StandardLocation.CLASS_OUTPUT,
                            "",
                            services,
                            providers.values().toArray(Element[]::new));
            try (Writer out = file.openWriter()) {
                for (String line : lines) {
                    out.write(line + "\n");
                }
            }
        } catch (IOException e) {
            error(null, "Cannot write " + services + ": " + e.getMessage());
        }
    }

    /** The providers of an earlier run. This one may compile only what changed, and not see them. */
    private List<String> earlierProviders(String services) throws IOException {
        try {
            FileObject file = processingEnv.getFiler().getResource(StandardLocation.CLASS_OUTPUT, "", services);
            try (BufferedReader in = new BufferedReader(file.openReader(true))) {
                return in.lines().filter(line -> !line.isBlank()).toList();
            }
        } catch (NoSuchFileException | java.io.FileNotFoundException e) {
            return List.of();
        }
    }

    /** Whether what a provider announces is there, and still is one. */
    private boolean isStill(Predicate<Element> isOne, String provider) {
        TypeElement found = processingEnv.getElementUtils().getTypeElement(provider.replace('$', '.'));
        if (found == null) {
            return false;
        }
        return ElementFilter.typesIn(List.of(found.getEnclosingElement())).stream()
                .flatMap(model -> model.getAnnotationMirrors().stream())
                .filter(mirror -> ((TypeElement) mirror.getAnnotationType().asElement())
                        .getQualifiedName()
                        .contentEquals(Annotations.MODEL_OF))
                .flatMap(mirror -> mirror.getElementValues().values().stream())
                .map(AnnotationValue::getValue)
                .map(name -> processingEnv.getElementUtils().getTypeElement((String) name))
                .anyMatch(type -> type != null && isOne.test(type));
    }

    private static boolean isDiscovered(Element type) {
        Annotations.Values shape = Annotations.find(type, Annotations.LINKED_SHAPE);
        return shape != null && !shape.denies("discovered");
    }

    private static boolean isOntology(Element type) {
        return Annotations.find(type, Annotations.LINKED_ONTOLOGY) != null;
    }

    private void error(Element element, String message) {
        processingEnv.getMessager().printMessage(Diagnostic.Kind.ERROR, message, element);
    }
}
