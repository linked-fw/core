package cm.linked.processor;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.Writer;
import java.nio.file.NoSuchFileException;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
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
 * ShapeRegistry}. javac finds this processor on its processor path; there is nothing to configure.
 */
public final class ShapeProcessor extends AbstractProcessor {

    private static final String SERVICES = "META-INF/services/cm.linked.shape.ShapeProvider";

    private static final Set<String> OWN = Set.of(
            Annotations.LINKED_SHAPE,
            Annotations.LITERAL_PROPERTY,
            Annotations.OBJECT_PROPERTY,
            Annotations.LINKED_PROPERTY,
            Annotations.DISALLOWED);

    private ShapeReader reader;
    private final Map<String, TypeElement> shapesByIri = new HashMap<>();
    private final Map<String, TypeElement> providers = new TreeMap<>();

    /** For javac. */
    public ShapeProcessor() {}

    @Override
    public Set<String> getSupportedAnnotationTypes() {
        // Every one, to be there as well when the last shape of a compilation lost its annotation.
        return Set.of("*");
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
                } else if (Annotations.find(element.getEnclosingElement(), Annotations.LINKED_SHAPE) == null) {
                    error(
                            element,
                            "@" + annotation.getSimpleName() + " only means something in an interface with "
                                    + "@LinkedShape.");
                }
            }
        }
        if (round.processingOver()) {
            writeProviders();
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
            String source = new ModelWriter(shape).write();
            try (Writer out = processingEnv
                    .getFiler()
                    .createSourceFile(shape.qualifiedModelName(), type)
                    .openWriter()) {
                out.write(source);
            }
            if (discovered) {
                providers.put(shape.qualifiedModelName() + "$Provider", type);
            }
        } catch (DeclarationException e) {
            // An error in a shape that this one extends or names is reported there as well.
            error(e.element(), e.getMessage());
        } catch (IOException e) {
            error(type, "Cannot write the query model: " + e.getMessage());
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

    private void writeProviders() {
        try {
            List<String> earlier = earlierProviders();
            Set<String> lines = new TreeSet<>(providers.keySet());
            earlier.stream().filter(this::isStillShape).forEach(lines::add);
            if (providers.isEmpty() && lines.size() == earlier.size()) {
                return;
            }
            FileObject file = processingEnv
                    .getFiler()
                    .createResource(
                            StandardLocation.CLASS_OUTPUT,
                            "",
                            SERVICES,
                            providers.values().toArray(Element[]::new));
            try (Writer out = file.openWriter()) {
                for (String line : lines) {
                    out.write(line + "\n");
                }
            }
        } catch (IOException e) {
            error(null, "Cannot write " + SERVICES + ": " + e.getMessage());
        }
    }

    /** The shapes of an earlier run. This one may compile only what changed, and not see them. */
    private List<String> earlierProviders() throws IOException {
        try {
            FileObject file = processingEnv.getFiler().getResource(StandardLocation.CLASS_OUTPUT, "", SERVICES);
            try (BufferedReader in = new BufferedReader(file.openReader(true))) {
                return in.lines().filter(line -> !line.isBlank()).toList();
            }
        } catch (NoSuchFileException | java.io.FileNotFoundException e) {
            return List.of();
        }
    }

    /** Whether the interface of a provider is there, and is a shape that is discovered. */
    private boolean isStillShape(String provider) {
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
                .anyMatch(type -> type != null && isDiscovered(type));
    }

    private static boolean isDiscovered(Element type) {
        Annotations.Values shape = Annotations.find(type, Annotations.LINKED_SHAPE);
        return shape != null && !shape.denies("discovered");
    }

    private void error(Element element, String message) {
        processingEnv.getMessager().printMessage(Diagnostic.Kind.ERROR, message, element);
    }
}
