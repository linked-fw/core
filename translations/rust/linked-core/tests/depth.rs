//! Input that is deep or long gives JSON or an error, on a thread with the smallest usual stack.
#![allow(dead_code)]

use linked_core::path::{inv, seq};
use linked_core::prelude::*;
use linked_core::{
    rdf_list, Anything, Error, Exists, Field, FieldSet, List, Many, Node, NodeData, Path, PropertyData,
    Select, ShapeData, Single, Turtle, Value, MAX_DEPTH,
};

#[derive(Shape)]
struct Item {
    #[property(path = "https://example.org/weight")]
    weight: Option<f64>,
    #[property(path = "https://example.org/next")]
    next: Option<Box<Item>>,
    #[property(path = "https://example.org/items")]
    items: Vec<Item>,
    #[property(path = "https://example.org/cells")]
    cells: Option<Anything>,
    #[property(path = "https://example.org/list")]
    list: List<i32>,
}

const MANY: i32 = 10_000;

/// Runs with the 2 MB that a thread of the standard library gets.
fn on_a_thread<T: Send + 'static>(run: impl FnOnce() -> T + Send + 'static) -> T {
    std::thread::Builder::new().stack_size(2 << 20).spawn(run).expect("a thread").join().expect("no panic")
}

fn too_deep(result: Result<String, Error>) {
    let problem = result.expect_err("a refusal").to_string();
    assert!(problem.contains(&format!("nests deeper than {MAX_DEPTH} levels")), "{problem}");
}

fn filters(count: i32) -> Select<Item> {
    (0..count).fold(Item::query(), |query, size| query.where_(move |i| i.weight().not_equals(size)))
}

fn nodes(count: usize) -> NodeData {
    (1..count).fold(Item::node(|i| i.weight().set(1)), |inner, _| Item::node(|i| i.next().set(inner)))
}

fn selects<C: Single>(node: Node<Item, C>, left: usize) -> Field<Value> {
    let fields = node.select(move |i| match left {
        1 => i.weight().not_equals(1).named("size").untyped(),
        left => selects(i.next().this(), left - 1),
    });
    fields.untyped()
}

#[test]
fn as_deep_as_it_goes() {
    on_a_thread(|| {
        let deepest = MAX_DEPTH as i32;
        // Every way to nest, written, printed, copied and dropped.
        let query = filters(deepest);
        assert!(query.to_json().is_ok());
        assert!(format!("{query:?}").len() > 1000);
        let quantified = (2..deepest)
            .fold(Item::query().where_(|i| i.items().some(|i| i.weight().equals(0))), |q, n| {
                q.where_(move |i| i.weight().not_equals(n))
            });
        assert!(quantified.to_json().is_ok());
        let update = Item::update(|i| i.next().set(nodes(MAX_DEPTH - 1))).for_all();
        assert!(update.clone().to_json().is_ok());
        assert!(!format!("{update:?} {:?}", nodes(MAX_DEPTH)).is_empty());
        let list = rdf_list((2..deepest).collect::<Vec<_>>());
        assert!(Item::update(|i| i.cells().set(list)).for_all().to_json().is_ok());
        let nested = Item::query().select(|i| selects(i.this(), MAX_DEPTH - 1));
        assert!(nested.to_json().is_ok(), "{:?}", nested.to_json().err());
        let path = (2..MAX_DEPTH).fold(Path::from("urn:a"), |path, _| inv(path));
        let mut shape = ShapeData::new("urn:shape");
        shape.properties.push(PropertyData::new("a", path));
        assert!(shape.hash().is_ok(), "{:?}", shape.hash());
        assert!(Turtle::new().shapes([shape]).is_ok());
    });
}

#[test]
fn conditions_too_deep_are_refused() {
    on_a_thread(|| {
        too_deep(filters(MANY).to_json());
        too_deep(filters(MAX_DEPTH as i32 + 2).to_json());
        let any = |i: &ItemFields| i.items().some(|i| i.weight().gt(1));
        too_deep((0..MANY).fold(Item::query(), |query, _| query.where_(|i| any(&i))).to_json());
        let sum = |i: ItemFields| (0..MANY).fold(i.weight() + 1, |sum, n| sum + n);
        too_deep(Item::select(|i| sum(i).named("sum")).to_json());
        too_deep(Item::query().order_by(sum).to_json());
        too_deep(Item::update(|i| i.weight().set(sum(i))).for_all().to_json());
        let no = |i: ItemFields| (0..MANY).fold(i.weight().gt(1), |condition, _| !condition);
        too_deep(Item::delete_where(no).to_json());
        // Powers of powers are not deep but have as many factors as there are atoms.
        let powers =
            Item::query().where_(|i| (0..MANY).fold(i.weight().power(20), |power, _| power.power(20)).gt(1));
        let problem = powers.to_json().expect_err("a refusal").to_string();
        assert!(problem.contains("nests deeper") || problem.contains("operations"), "{problem}");
    });
}

#[test]
fn nodes_and_lists_too_deep_are_refused() {
    on_a_thread(|| {
        too_deep(Item::create(|i| i.next().set(nodes(MANY as usize))).to_json());
        too_deep(Item::create(|i| i.cells().set(rdf_list((0..MANY).collect::<Vec<_>>()))).to_json());
        too_deep(Item::select(|i| selects(i.this(), MAX_DEPTH + 1)).to_json());
        let sets = (0..MANY).fold(Item::fields(|i| i.weight()).untyped(), |set, _| {
            Item::fields(|i| i.next().preload_for(&set)).untyped()
        });
        too_deep(FieldSet::to_json(&sets));

        let path = (0..MANY).fold(Path::from("urn:a"), |path, _| inv(path));
        let steps = seq(vec!["urn:a"; MANY as usize]);
        for path in [path, steps] {
            let mut shape = ShapeData::new("urn:shape");
            shape.properties.push(PropertyData::new("a", path));
            too_deep(shape.hash());
            too_deep(Turtle::new().shapes([shape]));
        }
        let mut shape = ShapeData::new("urn:shape");
        shape.and_shapes = vec!["urn:other".to_owned(); MANY as usize];
        too_deep(shape.hash());
    });
}

#[test]
fn what_is_only_long_is_written() {
    on_a_thread(|| {
        let numbers = || (0..MANY).collect::<Vec<_>>();
        assert!(Item::query().where_(|i| i.weight().one_of(numbers())).to_json().is_ok());
        assert!(Item::create(|i| i.list().set(numbers())).to_json().is_ok());
        let ids: Vec<_> = numbers().iter().map(|n| format!("urn:{n}")).collect();
        assert!(Item::select(|i| i.weight()).for_all(&ids).to_json().is_ok());
        let long = |i: ItemFields| (0..MANY).fold(i.next(), |next, _| next.next());
        assert!(Item::select(|i| long(i).weight()).to_json().is_ok());
    });
}

fn any_in_any(items: Node<Item, Many>, left: usize) -> Exists {
    items.some(|i| match left {
        1 => i.items().some(|i| i.weight().equals(1)),
        left => any_in_any(i.items().this(), left - 1),
    })
}

fn node_in_node(left: usize) -> NodeData {
    Item::node(|i| match left {
        1 => i.weight().set(1),
        left => i.next().set(node_in_node(left - 1)),
    })
}

fn set_in_set(left: usize) -> FieldSet {
    let fields = Item::fields(|i| match left {
        1 => i.next().select_all().untyped(),
        left => i.next().preload_for(&set_in_set(left - 1)).untyped(),
    });
    fields.untyped()
}

/// A function that calls itself inside of the closures would fill the stack before anything is
/// written.
#[test]
fn closures_in_closures_are_stopped() {
    on_a_thread(|| {
        for deep in [MAX_DEPTH + 1, MANY as usize] {
            too_deep(Item::query().where_(|i| any_in_any(i.items().this(), deep)).to_json());
            too_deep(Item::create(|i| i.next().set(node_in_node(deep))).to_json());
            too_deep(Item::select(|i| selects(i.this(), deep)).to_json());
            too_deep(set_in_set(deep).to_json());
        }
        // The count starts again with each query.
        let most = MAX_DEPTH - 2;
        assert!(Item::query().where_(|i| any_in_any(i.items().this(), most)).to_json().is_ok());
        assert!(Item::create(|i| i.next().set(node_in_node(most))).to_json().is_ok());
        assert!(Item::select(|i| selects(i.this(), most)).to_json().is_ok());
    });
}
