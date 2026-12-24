# Features

What the contract asks of a library, and how it reads here. The rows are those of `features.json`; the suite fails when they differ. The queries of every feature are in `linked-core/tests/contract/cases`, one test per feature: `cargo test --test contract features::select_fields`.

| Status | Meaning |
| --- | --- |
| `done` | every case gives the JSON of the contract, or is refused where the contract refuses it |
| `done, 1 n/a` | the same, but for a case that Rust cannot express |

## Layer `dsl`

| Feature | Status | How it reads | Tests |
| --- | --- | --- | --- |
| `shape.iri` | done | `#[shape(package = "@example/notes", name = "Article")]`, `Package::new("acme").base_uri("…")` | `shape::shape_iri`, 3 |
| `shape.options` | done | `#[shape(target_class = "…", description = "…", closed, ignored_properties = […], dependent, shared_target_class)]` | `metadata` |
| `shape.cardinality` | done | the type: `T`, `Option<T>`, `Vec<T>`; `min_count`, `max_count`, `required` | `metadata` |
| `shape.literal` | done | the type: `String`, numbers, `bool`, `DateTime`, `Date`; `datatype = xsd::decimal` | `metadata` |
| `shape.relation` | done | `Option<Box<Person>>`, `Vec<Person>`, `Resource`; `class = "…"` | `metadata` |
| `shape.node-kind` | done | `node_kind = shacl::IRIOrLiteral`; `Anything` for nodes and literals | `metadata` |
| `shape.owned` | done | `contains` on the property, `dependent` on the shape | `metadata` |
| `shape.constraints` | done | `one_of`, `has_value`, `pattern`, `min_length`, `max_inclusive`, `less_than`, `disjoint`, … | `metadata` |
| `shape.display` | done | `name`, `description`, `order`, `group`, `display_rank`, `display_hidden`, `sort_by`, `deactivated` | `metadata` |
| `shape.lists` | done | `keywords: List<String>` | `shape::shape_lists`, 4 |
| `shape.paths` | done | `path = "^<https://…/knows>/<https://…/name>"`, `path = [inv(iri("…")), iri("…").into()]` | `shape::shape_paths`, 3 |
| `shape.inheritance` | done | `#[shape(extends = Person)]`, `disallow`; checked by `ShapeMeta::check` and by every query | `shape::shape_inheritance`, 10 |
| `shape.labels` | done | field names in camel case, or `label = "…"` | `shape::shape_labels`, 2 |
| `shape.owned-refusals` | done | `contains` needs a shape as the type | `shape::shape_owned_refusals`, 1 |
| `select.fields` | done | `Person::select(\|p\| (p.name(), p.friends().name()))` | `select::select_fields`, 22 |
| `select.object` | done | `p.name().named("title")`, `fields! { title: p.name() }` | `select::select_object`, 7 |
| `select.subselect` | done | `p.friends().select(\|f\| (f.name(), f.hobby()))` | `select::select_subselect`, 14 |
| `select.class-relation` | done | `a.topics().as_::<Topic>().name()` | `select::select_class_relation`, 12 |
| `select.all` | done | `Person::select_all()`, `p.friends().select_all()` | `select::select_all`, 9 |
| `select.inline-filter` | done | `p.friends().where_(\|f\| f.name().equals("Moa")).hobby()` | `select::select_inline_filter`, 17 |
| `select.size` | done | `p.friends().size()` | `select::select_size`, 7 |
| `select.nested-paging` | done | `p.friends().select(…).order_by(\|f\| f.name()).limit(3)` | `select::select_nested_paging`, 10 |
| `select.cast` | done | `p.pets().as_::<Dog>().guard_dog_level()` | `select::select_cast`, 16 |
| `select.type` | done | `p.types()` | `select::select_type`, 13 |
| `select.preload` | done | `p.best_friend().preload_for(&card)`, `.preload(\|p\| p.best_friend(), &card)` | `select::select_preload`, 7 |
| `select.target` | done | `.for_("https://…/moa")`, `.for_all([…])`, `.for_all()`, `.one()`, `Person::select_all().for_("https://…/moa")` | `select::select_target`, 32 |
| `select.paging` | done | `.limit(10).offset(20)` | `select::select_paging`, 5 |
| `select.sort` | done | `.order_by(\|p\| (p.hobby(), p.name()))`, `.order_by_desc(…)` | `select::select_sort`, 20 |
| `select.minus` | done | `.minus(\|p\| p.hobby().equals("Chess"))`, `.minus(\|p\| p.friends())`, `.minus_shape::<Employee>()` | `select::select_minus`, 12 |
| `select.graphs` | done | `.from("urn:graph:a")`, `.from([a, graph::graphs::default])` | `select::select_graphs`, 9 |
| `select.builder` | done | `Person::query().select_fields(["name", "friends.name"])`, `Select::from_iri("…")` | `select::select_builder`, 11 |
| `select.combinations` | done | all of the above | `select::select_combinations`, 17 |
| `select.list-refusals` | done | a `ListProp` has no methods to compare, count or walk it | `select::select_list_refusals`, 6 |
| `transactions` | done | `.in_transaction("t-1")`, the last step | `select::transactions`, 8 |
| `where.equals` | done | `.where_(\|p\| p.name().equals("Moa"))` | `where_::where_equals`, 22 |
| `where.implicit-some` | done | `p.friends().name().equals("Moa")` | `where_::where_implicit_some`, 7 |
| `where.compare` | done | `ne`, `gt`, `ge`, `lt`, `le` | `where_::where_compare`, 21 |
| `where.one-of` | done | `is_in(["Chess", "Go"])`, `not_in([…])` | `where_::where_one_of`, 15 |
| `where.logic` | done | `a & b`, `a \| b`, `!a` | `where_::where_logic`, 21 |
| `where.quantifiers` | done | `p.friends().any(\|f\| …)`, `all`, `none` | `where_::where_quantifiers`, 24 |
| `where.quantifier-nesting` | done | `p.friends().any(\|f\| f.friends().none(\|g\| …))` | `where_::where_quantifier_nesting`, 13 |
| `where.quantifier-logic` | done | `p.friends().any(…) & p.name().equals("Moa")`, in either order | `where_::where_quantifier_logic`, 18 |
| `where.cast` | done | `p.pets().as_::<Dog>().any(\|d\| d.guard_dog_level().gt(2))` | `where_::where_cast`, 14 |
| `where.existence` | done | `is_defined()`, `is_not_defined()` | `where_::where_existence`, 7 |
| `where.terms` | done | `is_iri()`, `is_blank()`, `str()` | `where_::where_terms`, 7 |
| `where.size` | done | `p.friends().size().gt(2)` | `where_::where_size`, 16 |
| `where.special-labels` | done | `p.label()`, `p.type_property()` | `where_::where_special_labels`, 3 |
| `context` | done | `let user = Person::context("user"); p.best_friend().equals(&user)`, `with_value(…)` | `context::context`, 34 |
| `expr.arithmetic` | done | `(m.count() + 1) * 2`, `abs`, `round`, `ceil`, `floor`, `pow(3)` | `expr::expr_arithmetic`, 18 |
| `expr.compare` | done | `p.name().equals("Moa").named("isMoa")` | `expr::expr_compare`, 11 |
| `expr.string` | done | `concat`, `contains`, `starts_with`, `substr`, `replace`, `matches`, `to_uppercase`, `len`, … | `expr::expr_string`, 21 |
| `expr.date` | done | `year`, `month`, `day`, `hours`, `minutes`, `seconds`, `timezone`, `tz` | `expr::expr_date`, 10 |
| `expr.null` | done | `default_to("none")`, `is_defined()` | `expr::expr_null`, 6 |
| `expr.type` | done | `str`, `iri`, `lang`, `datatype`, `is_literal`, `is_numeric`, … | `expr::expr_type`, 10 |
| `expr.hash` | done | `md5`, `sha256`, `sha512` | `expr::expr_hash`, 3 |
| `expr.functions` | done | `expr::now`, `count`, `concat`, `first_defined`, `if_then` | `expr::expr_functions`, 11 |
| `expr.aggregates` | done | `m.scores().max()`, `min()`, `count_distinct()` | `expr::expr_aggregates`, 10 |
| `expr.fields` | done | `(m.score() * 2).named("double")` | `expr::expr_fields`, 9 |
| `expr.where` | done | `.where_(\|p\| p.name().strlen().gt(5))` | `expr::expr_where`, 10 |
| `values.numbers` | done | integers and floats of Rust | `values::values_numbers`, 12 |
| `values.strings` | done, 1 n/a | `&str`, `String` | `values::values_strings`, 10 |
| `values.dates` | done | `DateTime`, `Date`; from `SystemTime`, and from `chrono` and `time` with a feature | `values::values_dates`, 8 |
| `values.booleans` | done | `bool` | `values::values_booleans`, 2 |
| `create` | done | `Person::create(\|p\| (p.name().set("Moa"), p.friends().set([…])))`, `.with_id(…)` | `mutation::create`, 24 |
| `create.nested` | done | `p.best_friend().set(Person::node(\|f\| f.name().set("Jinx")))` | `mutation::create_nested`, 15 |
| `mutation.lists` | done | `a.keywords().set(["b", "a"])`, `rdf_list(["a", "b"])` | `mutation::mutation_lists`, 14 |
| `update` | done | `Person::update(\|p\| p.hobby().unset()).for_("https://…/moa")` | `mutation::update`, 26 |
| `update.set-change` | done | `p.friends().add(…)`, `p.friends().remove(…)` | `mutation::update_set_change`, 10 |
| `update.expression` | done | `m.count().set(m.count() + 1)` | `mutation::update_expression`, 10 |
| `update.bulk` | done | `.for_all()`, `.where_(\|p\| …)`; a second `where_` adds, any other second target is refused | `mutation::update_bulk`, 8 |
| `upsert` | done | `Person::upsert(…).for_("https://…/moa")` | `mutation::upsert`, 8 |
| `delete` | done | `Person::delete(["https://…/a", "https://…/b"])`, `delete_all()`, `delete_where(\|p\| …)` | `mutation::delete`, 15 |
| `delete.shapeless` | done | `Resource::delete("https://…/a")`; by the name of a shape `Delete::from_iri`, `where_from_iri`, `all_from_iri` | `mutation::delete_shapeless`, 7 |
| `validation` | done | errors of `to_json()`: all that is wrong at once | `mutation::validation`, 34 |
| `validation.patterns` | done | `pattern = r"^\d+$"`, with the rules of JavaScript | `mutation::validation_patterns`, 25 |
| `count` | done | `Person::count()`, `query.count()` | `answers::count`, 15 |
| `ask` | done | `Person::exists("https://…/moa")`, `query.exists()`, `Resource::exists("https://…/moa")` | `answers::ask`, 12 |
| `group-by` | done | `.group_by(["hobby"]).having("n", \|n\| n.gt(1)).order_by_desc(["n"])` | `group::group_by`, 37 |
| `group-by.refusals` | done | errors of `to_json()` | `group::group_by_refusals`, 17 |
| `triples` | done | `Triples::for_node(…)`, `to_object`, `of_predicate`, `DraftGraph::read_content(…)` | `graphs::triples`, 17 |
| `triples.terms` | done | `Triples::to_any_of([…])`, `of_any_predicate([…])` | `graphs::triples_terms`, 17 |
| `graph-queries` | done | `OntologyGraph::create("…").set(\|g\| …).with_content(Content::turtle("…"))`, `update`, `delete`; `.text_first()` writes the text before its media type | `graphs::graph_queries`, 30 |
| `fieldset` | done | `Person::fields(\|p\| …)`, `FieldSet::labels::<Person>(["name"])`, `nested("friends", […])` | `fieldset::fieldset`, 16 |
| `fieldset.all` | done | `FieldSet::all::<Person>()`, `all_to_depth::<Person>(2)` | `fieldset::fieldset_all`, 6 |
| `fieldset.compose` | done | `add`, `remove`, `pick`, `set`, `FieldSet::merge(&[a, b])` | `fieldset::fieldset_compose`, 12 |
| `fixtures.queries` | done | as above | `fixtures::queries`, 136 |
| `fixtures.counts` | done | as above | `fixtures::counts`, 9 |
| `fixtures.asks` | done | as above | `fixtures::asks`, 4 |

`values.strings/lone-surrogate` is the case that is not expressible: a Rust string is valid Unicode, so it cannot hold half a character.

Of the 167 cases that the contract refuses, 119 are errors of `to_json()` here and 46 do not compile: `linked-core/tests/refused` shows each of those with what the compiler says. The other two, `where.quantifier-logic/condition-first` and `condition-first-or`, work and give the JSON of the quantifier first.

A second target on an update is refused here, where in core the last one counts. The cases `update/last-target-wins`, `update.bulk/one-after-one`, `all-after-one` and `one-after-where` are met by the query that results. The cases `context/path` and `path-nested` have a context with a value, as in the contract; without one they are refused. `update/plain-id` has the id `p1`, which is written `iri("p1")`: a string has to be a whole IRI.

## Layer `shapes`

`registry` is a `Registry`: `registry::current()` is that of the program.

| Feature | Status | How it reads | Tests |
| --- | --- | --- | --- |
| `registry.lookup` | done | `registry::register::<(Person, Pet)>()`, `registry::shapes()`, `registry::shape("https://…")` | `registry::registry_lookup`, 6 |
| `registry.inheritance` | done | `shape.super_shapes()`, `registry.sub_shapes(shape)`, `shape.is_sub_shape_of(other)` | `registry::registry_inheritance`, 9 |
| `registry.target-class` | done | `shape.target_class()`, `registry.shapes_for_class("https://…")` | `registry::registry_target_class`, 8 |
| `registry.properties` | done | `shape.properties()`, `shape.all_properties()`, `shape.property("name")` | `registry::registry_properties`, 8 |
| `registry.packages` | done | `registry.packages()`, `registry.package_shapes("@example/notes")` | `registry::registry_packages`, 6 |
| `turtle.shapes` | done | `Turtle::new().prefix("ex", "https://…").shapes([Person::shape()])`, also of a `ShapeData` | `turtle::turtle_shapes`, 22 |
| `turtle.options` | done | `.prefix(…)`, `.own_namespace(…)` | `turtle::turtle_options`, 18 |
| `turtle.single-owner` | done | `Turtle::new().single_owner_shapes([Article::shape()])` | `turtle::turtle_single_owner`, 6 |
| `turtle.packages` | done | `Turtle::new().package(&registry::current(), "@example/notes")` | `turtle::turtle_packages`, 5 |
| `shape-hash.values` | done | inside of the hash | `hash::shape_hash_values`, 11 |
| `shape-hash.shapes` | done | `ShapeData::from(Person::shape()).hash()` | `hash::shape_hash_shapes`, 30 |
| `shape-sync.data` | done | what a task sends: `task.run(&store)`, `task.requests()` | `sync::shape_sync_data`, 11 |
| `shape-sync.one` | done | `registry.sync_shape(Person::shape().id())`, then `.tasks(&store)`, or `.plan()` without a store | `sync::shape_sync_one`, 8 |
| `shape-sync.all` | done | `registry.sync_shapes()`, `.force()` | `sync::shape_sync_all`, 7 |
| `shape-sync.orphans` | done | `.orphans(Orphans::OwnedNamespaces)`, `Orphans::All`, `Keep` | `sync::shape_sync_orphans`, 6 |
| `shape-sync.failures` | done | errors of `tasks`, `plan` and each task | `sync::shape_sync_failures`, 14 |

Each of the 175 cases gives what the contract has, or is refused where the contract refuses it; `shape-sync.failures/no-shape` does not compile.
