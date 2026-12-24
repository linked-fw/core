package cm.linked.shape;

import cm.linked.Iri;
import cm.linked.Prefix;
import cm.linked.UnknownPrefixException;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;

/** How a property is reached from a node: one step, or a SPARQL property path of several. */
public sealed interface PathExpression {

    /**
     * One step along a property.
     *
     * @param iri a full IRI or a prefixed name
     * @param full whether it is taken as an IRI, which one between {@code <} and {@code >} always is
     */
    record Step(String iri, boolean full) implements PathExpression {
        /** Refuses what is neither a full IRI nor a prefixed name. */
        public Step {
            Objects.requireNonNull(iri, "iri");
            if (!Iri.isAbsolute(iri) || iri.endsWith(":")) {
                throw new IllegalArgumentException("Invalid step \"" + iri
                        + "\" in a property path: it must be a full IRI or a prefixed name such as ex:name.");
            }
            full = full || Iri.looksFull(iri);
        }

        /** A step written as a bare name: a full IRI when it looks like one, and otherwise a prefixed name. */
        public Step(String iri) {
            this(iri, false);
        }

        @Override
        public String toString() {
            return full ? "<" + iri + ">" : iri;
        }
    }

    /** One path after another. */
    record Sequence(List<PathExpression> steps) implements PathExpression {
        /** Copies the list. */
        public Sequence {
            steps = List.copyOf(steps);
        }

        @Override
        public String toString() {
            return join(steps, "/");
        }
    }

    /** Any of several paths. */
    record Alternative(List<PathExpression> branches) implements PathExpression {
        /** Copies the list. */
        public Alternative {
            branches = List.copyOf(branches);
        }

        @Override
        public String toString() {
            return join(branches, "|");
        }
    }

    /** A path walked backwards. */
    record Inverse(PathExpression path) implements PathExpression {
        @Override
        public String toString() {
            return "^" + nested(path);
        }
    }

    /** A path walked any number of times, or not at all. */
    record ZeroOrMore(PathExpression path) implements PathExpression {
        @Override
        public String toString() {
            return nested(path) + "*";
        }
    }

    /** A path walked at least once. */
    record OneOrMore(PathExpression path) implements PathExpression {
        @Override
        public String toString() {
            return nested(path) + "+";
        }
    }

    /** A path walked once or not at all. */
    record ZeroOrOne(PathExpression path) implements PathExpression {
        @Override
        public String toString() {
            return nested(path) + "?";
        }
    }

    /** Any property but these; each is a {@link Step} or the {@link Inverse} of one. */
    record Negated(List<PathExpression> steps) implements PathExpression {
        /** Copies the list. */
        public Negated {
            steps = List.copyOf(steps);
        }

        @Override
        public String toString() {
            return "!(" + join(steps, "|") + ")";
        }
    }

    /**
     * Reads a path: a bare IRI, a prefixed name, or a SPARQL property path in which full IRIs stand between {@code <}
     * and {@code >}.
     *
     * @throws IllegalArgumentException when it is none of these
     */
    static PathExpression parse(String path) {
        String operators = path.matches("[A-Za-z][A-Za-z0-9+.-]*://.*") ? "|^*+?()!<>" : "/|^*+?()!<";
        boolean bare = path.chars().noneMatch(c -> operators.indexOf(c) >= 0);
        return bare ? new Step(path) : new Parser(path).parse();
    }

    /**
     * The path with every prefixed name written out, as it is stored and compared.
     *
     * @throws UnknownPrefixException when a prefix is not registered
     */
    default PathExpression expanded() {
        if (this instanceof Step step) {
            return step.full() ? step : new Step(Prefix.toFull(step.iri()), true);
        } else if (this instanceof Sequence sequence) {
            return new Sequence(expandAll(sequence.steps()));
        } else if (this instanceof Alternative alternative) {
            return new Alternative(expandAll(alternative.branches()));
        } else if (this instanceof Inverse inverse) {
            return new Inverse(inverse.path().expanded());
        } else if (this instanceof ZeroOrMore repeated) {
            return new ZeroOrMore(repeated.path().expanded());
        } else if (this instanceof OneOrMore repeated) {
            return new OneOrMore(repeated.path().expanded());
        } else if (this instanceof ZeroOrOne optional) {
            return new ZeroOrOne(optional.path().expanded());
        }
        return new Negated(expandAll(((Negated) this).steps()));
    }

    private static List<PathExpression> expandAll(List<PathExpression> paths) {
        return paths.stream().map(PathExpression::expanded).toList();
    }

    private static String join(List<PathExpression> paths, String separator) {
        return paths.stream().map(PathExpression::nested).collect(Collectors.joining(separator));
    }

    private static String nested(PathExpression path) {
        boolean grouped = path instanceof Sequence || path instanceof Alternative;
        return grouped ? "(" + path + ")" : path.toString();
    }

    /** Reads the grammar of SPARQL property paths. */
    final class Parser {

        private final String input;
        private int position;

        private Parser(String input) {
            this.input = input;
        }

        private PathExpression parse() {
            PathExpression path = alternative();
            if (position < input.length()) {
                throw error("unexpected '" + input.charAt(position) + "'");
            }
            return path;
        }

        private PathExpression alternative() {
            List<PathExpression> branches = new ArrayList<>(List.of(sequence()));
            while (take('|')) {
                branches.add(sequence());
            }
            return branches.size() == 1 ? branches.get(0) : new Alternative(branches);
        }

        private PathExpression sequence() {
            List<PathExpression> steps = new ArrayList<>(List.of(unary()));
            while (take('/')) {
                steps.add(unary());
            }
            return steps.size() == 1 ? steps.get(0) : new Sequence(steps);
        }

        private PathExpression unary() {
            if (take('^')) {
                return new Inverse(unary());
            }
            PathExpression path = primary();
            if (take('*')) {
                return new ZeroOrMore(path);
            } else if (take('+')) {
                return new OneOrMore(path);
            } else if (take('?')) {
                return new ZeroOrOne(path);
            }
            return path;
        }

        private PathExpression primary() {
            if (take('(')) {
                PathExpression path = alternative();
                expect(')');
                return path;
            }
            return take('!') ? negated() : step();
        }

        private PathExpression negated() {
            if (!take('(')) {
                return new Negated(List.of(negatedStep()));
            }
            List<PathExpression> steps = new ArrayList<>(List.of(negatedStep()));
            while (take('|')) {
                steps.add(negatedStep());
            }
            expect(')');
            return new Negated(steps);
        }

        private PathExpression negatedStep() {
            return take('^') ? new Inverse(step()) : step();
        }

        private PathExpression step() {
            skipSpace();
            int start = position;
            if (take('<')) {
                int end = input.indexOf('>', position);
                if (end < 0) {
                    throw error("a '<' without its '>'");
                }
                String iri = input.substring(position, end);
                position = end + 1;
                skipSpace();
                return newStep(iri, true, start);
            }
            while (position < input.length()
                    && !Character.isWhitespace(input.charAt(position))
                    && "/|*+?()^!".indexOf(input.charAt(position)) < 0) {
                position++;
            }
            String name = input.substring(start, position);
            skipSpace();
            return newStep(name, false, start);
        }

        private Step newStep(String iri, boolean full, int start) {
            if (iri.isEmpty()) {
                position = start;
                throw error("expected an IRI or a prefixed name");
            }
            return new Step(iri, full);
        }

        private boolean take(char expected) {
            skipSpace();
            if (position < input.length() && input.charAt(position) == expected) {
                position++;
                skipSpace();
                return true;
            }
            return false;
        }

        private void expect(char expected) {
            if (!take(expected)) {
                throw error("expected '" + expected + "'");
            }
        }

        private void skipSpace() {
            while (position < input.length() && Character.isWhitespace(input.charAt(position))) {
                position++;
            }
        }

        private IllegalArgumentException error(String problem) {
            return new IllegalArgumentException(
                    "Cannot read the property path \"" + input + "\": " + problem + " at position " + position + ".");
        }
    }
}
