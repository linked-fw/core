package cm.linked.query;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import cm.linked.fixtures.notes.Article_;
import cm.linked.fixtures.notes.Section_;
import cm.linked.fixtures.people.Dog_;
import cm.linked.fixtures.people.Metric_;
import cm.linked.fixtures.people.Person_;
import java.util.Arrays;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.function.Executable;

/** What is said about data that does not fit its shape. */
class InvalidDataTest {

    private static InvalidDataException refusal(Executable write) {
        return assertThrows(InvalidDataException.class, write);
    }

    @Test
    void namesEveryProblemWhereItIs() {
        InvalidDataException refusal = refusal(() -> Article_.create(
                a -> a.code("NL-1").rating(9).sections(s -> s.position(1).subsections(t -> t.position(2)))));
        assertEquals(
                List.of("rating", "sections.heading", "sections.subsections.heading", "title"),
                refusal.problems().stream()
                        .map(InvalidDataException.Problem::property)
                        .sorted()
                        .toList());
        assertTrue(refusal.getMessage().contains("Article"), refusal::getMessage);
        assertTrue(refusal.getMessage().contains("'rating' must be at most 5; got 9"), refusal::getMessage);
    }

    @Test
    void refusesNothingInACollection() {
        String message = assertThrows(
                        IllegalArgumentException.class, () -> Person_.data().nickNames(Arrays.asList("a", null)))
                .getMessage();
        assertTrue(message.contains("nickNames"), message);
    }

    @Test
    void refusesANodeOfAnotherShape() {
        String message = refusal(
                        () -> Person_.create(p -> p.bestFriend(Dog_.data().guardDogLevel(1))))
                .getMessage();
        assertTrue(message.contains("takes nodes of Person; Dog does not extend it"), message);
    }

    @Test
    void refusesNumbersThatWouldChange() {
        String message = assertThrows(
                        IllegalArgumentException.class, () -> Metric_.create(m -> m.views(9007199254740993L)))
                .getMessage();
        assertTrue(message.contains("9007199254740993") && message.contains("views"), message);
    }

    @Test
    void doesNotClearWhatIsRequired() {
        String message =
                refusal(() -> Section_.update(s -> s.heading((String) null))).getMessage();
        assertTrue(message.contains("'heading' is required and cannot be cleared"), message);
    }
}
