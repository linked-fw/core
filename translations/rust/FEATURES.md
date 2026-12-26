# Features

What the contract asks of a library, and how it reads here. The rows are those of `features.json`; the suite fails when they differ. The queries of every feature are in `linked-core/tests/contract/cases`, one test per feature: `cargo test --test contract features::select_fields`.

| Status | Meaning |
| --- | --- |
| `done` | every case gives the JSON of the contract, or is refused where the contract refuses it |
| `done, 1 n/a` | the same, but for a case that Rust cannot express |

## Layer `dsl`

| Feature | Status | How it reads | Tests |
| --- | --- | --- | --- |
| `shape.iri` | done | `linked_core::package!("@example/notes")` for a crate, `#[shape(package = "@example/notes", name = "Article")]`, `Package::new("acme").base_uri("…")` | `shape::shape_iri`, 3 |
| `shape.options` | done | `#[shape(target_class = schema::Person, description = "…", closed, ignored_properties = […], dependent, shared_target_class)]` | `metadata` |
| `shape.cardinality` | done | the type: `T`, `Option<T>`, `Vec<T>`; `min_count`, `max_count`, `required` | `metadata` |
| `shape.literal` | done | the type: `String`, numbers, `bool`, `DateTime`, `Date`; `datatype = xsd::decimal` | `metadata` |
| `shape.relation` | done | `Option<Box<Person>>`, `Vec<Person>`, `Resource`; `class = schema::Country` | `metadata` |
| `shape.node-kind` | done | `node_kind = shacl::IRIOrLiteral`; `Anything` for nodes and literals | `metadata` |
| `shape.owned` | done | `contains` on the property, `dependent` on the shape | `metadata` |
| `shape.constraints` | done | `in`, `has_value`, `pattern`, `min_length`, `max_inclusive`, `less_than`, `disjoint`, … | `metadata` |
| `shape.display` | done | `name`, `description`, `order`, `group`, `display_rank`, `display_hidden`, `sort_by`, `deactivated` | `metadata` |
| `shape.lists` | done | `keywords: List<String>` | `shape::shape_lists`, 4 |
| `shape.paths` | done | `path = [ex::author, ex::name]`, `path = [inv(ex::knows), ex::name.into()]`, `path = "^<https://…/knows>/<https://…/name>"` | `shape::shape_paths`, 3 |
| `shape.inheritance` | done | `#[shape(extends = Person)]`, `disallow`; checked by `ShapeMeta::check` and by every query | `shape::shape_inheritance`, 15 |
| `shape.labels` | done | field names in camel case, or `label = "…"` | `shape::shape_labels`, 2 |
| `shape.owned-refusals` | done | `contains` needs a shape as the type | `shape::shape_owned_refusals`, 1 |
| `select.fields` | done | `Person::select(\|p\| (p.name(), p.friends().name()))` | `select::select_fields`, 22 |
| `select.object` | done | `p.name().named("title")`, `fields! { title: p.name() }` | `select::select_object`, 7 |
| `select.subselect` | done | `p.friends().select(\|f\| (f.name(), f.hobby()))` | `select::select_subselect`, 25 |
| `select.class-relation` | done | `a.topics().as_::<Topic>().name()` | `select::select_class_relation`, 12 |
| `select.all` | done | `Person::select_all()`, `p.friends().select_all()` | `select::select_all`, 9 |
| `select.inline-filter` | done | `p.friends().where_(\|f\| f.name().equals("Moa")).hobby()` | `select::select_inline_filter`, 27 |
| `select.match` | done | `Article::match_(\|a\| a.author().equals(&p)).select(\|a\| a.title()).named("articles")`, `Article::match_all()` | `select::select_match`, 11 |
| `select.shared-nodes` | done | `p.hobby().shared_as("hobby")`, `p.friends().hobby().shared_with(&hobby)`, `shared("friends.hobby", "hobby")` in a list of names | `select::select_shared_nodes`, 21 |
| `select.size` | done | `p.friends().size()` | `select::select_size`, 7 |
| `select.nested-paging` | done | `p.friends().select(…).order_by(\|f\| f.name()).limit(3)` | `select::select_nested_paging`, 14 |
| `select.cast` | done | `p.pets().as_::<Dog>().guard_dog_level()` | `select::select_cast`, 18 |
| `select.type` | done | `p.types()` | `select::select_type`, 13 |
| `select.preload` | done | `p.best_friend().preload_for(&card)`, `.preload(\|p\| p.best_friend(), &card)` | `select::select_preload`, 8 |
| `select.target` | done | `.for_("https://…/moa")`, `.for_all([…])`, `.all()`, `.one()`, `Person::select_all().for_("https://…/moa")`; an empty list is nobody | `select::select_target`, 37 |
| `select.paging` | done | `.limit(10).offset(20)` | `select::select_paging`, 8 |
| `select.sort` | done | `.order_by(\|p\| (p.hobby(), p.name()))`, `.order_by_desc(…)` | `select::select_sort`, 20 |
| `select.minus` | done | `.minus(\|p\| p.hobby().equals("Chess"))`, `.minus(\|p\| p.friends())`, `.minus_shape::<Employee>()` | `select::select_minus`, 14 |
| `select.graphs` | done | `.from("urn:graph:a")`, `.from([a, graph::graphs::default])` | `select::select_graphs`, 9 |
| `select.builder` | done | `Person::query().select_fields(["name", "friends.name"])`, `Select::from_shape("…")` | `select::select_builder`, 14 |
| `select.combinations` | done | all of the above | `select::select_combinations`, 17 |
| `select.list-refusals` | done | a `ListProp` has no methods to compare, count or walk it | `select::select_list_refusals`, 6 |
| `transactions` | done | `.in_transaction("t-1")` | `select::transactions`, 12 |
| `where.equals` | done | `.where_(\|p\| p.name().equals("Moa"))` | `where_::where_equals`, 22 |
| `where.implicit-some` | done | `p.friends().name().equals("Moa")` | `where_::where_implicit_some`, 7 |
| `where.compare` | done | `not_equals`, `gt`, `gte`, `lt`, `lte` | `where_::where_compare`, 21 |
| `where.one-of` | done | `one_of(["Chess", "Go"])`, `not_one_of([…])` | `where_::where_one_of`, 15 |
| `where.logic` | done | `a.and(b)`, `a.or(b)`, `a.not()`, or `a & b`, `a \| b`, `!a`; a boolean property is a condition | `where_::where_logic`, 44 |
| `where.quantifiers` | done | `p.friends().some(\|f\| …)`, `every`, `none` | `where_::where_quantifiers`, 40 |
| `where.quantifier-bare` | done | `p.friends().some_exist()`, `p.friends().where_(…).none_exist()`, `p.friends().where_(…).pets().some(…)` | `where_::where_quantifier_bare`, 11 |
| `where.outer` | done | `p.friends().some(\|f\| f.hobby().equals(p.hobby()))` | `where_::where_outer`, 23 |
| `where.node-path` | done | `p.best_friend().equals(&p)`, `p.best_friend().equals(p.first_friend())` | `where_::where_node_path`, 3 |
| `where.match` | done | `Article::match_(\|a\| a.author().equals(&p)).some_exist()`, `Article::match_all().every(\|a\| …)` | `where_::where_match`, 12 |
| `where.quantifier-nesting` | done | `p.friends().some(\|f\| f.friends().none(\|g\| …))` | `where_::where_quantifier_nesting`, 13 |
| `where.quantifier-logic` | done | `p.friends().some(…) & p.name().equals("Moa")`, in either order | `where_::where_quantifier_logic`, 20 |
| `where.cast` | done | `p.pets().as_::<Dog>().some(\|d\| d.guard_dog_level().gt(2))` | `where_::where_cast`, 14 |
| `where.existence` | done | `is_defined()`, `is_not_defined()` | `where_::where_existence`, 7 |
| `where.terms` | done | `is_iri()`, `is_blank()`, `str()` | `where_::where_terms`, 7 |
| `where.size` | done | `p.friends().size().gt(2)` | `where_::where_size`, 27 |
| `where.special-labels` | done | `p.label()`, `p.type_property()` | `where_::where_special_labels`, 3 |
| `context` | done | `let user = Person::context("user"); p.best_friend().equals(&user)`, `with_value(…)` | `context::context`, 47 |
| `expr.arithmetic` | done | `(m.count() + 1) * 2`, `abs`, `round`, `ceil`, `floor`, `power(3)` | `expr::expr_arithmetic`, 18 |
| `expr.compare` | done | `p.name().equals("Moa").named("isMoa")` | `expr::expr_compare`, 11 |
| `expr.string` | done | `concat`, `contains`, `starts_with`, `substr`, `replace`, `matches`, `ucase`, `strlen`, … | `expr::expr_string`, 21 |
| `expr.date` | done | `year`, `month`, `day`, `hours`, `minutes`, `seconds`, `timezone`, `tz` | `expr::expr_date`, 10 |
| `expr.null` | done | `default_to("none")`, `is_defined()` | `expr::expr_null`, 6 |
| `expr.type` | done | `str`, `iri`, `lang`, `datatype`, `is_literal`, `is_numeric`, … | `expr::expr_type`, 10 |
| `expr.hash` | done | `md5`, `sha256`, `sha512` | `expr::expr_hash`, 3 |
| `expr.functions` | done | `expr::now`, `count`, `concat`, `first_defined`, `if_then` | `expr::expr_functions`, 18 |
| `expr.aggregates` | done | `m.scores().max()`, `min()`, `count_distinct()` | `expr::expr_aggregates`, 10 |
| `expr.fields` | done | `(m.score() * 2).named("double")` | `expr::expr_fields`, 11 |
| `expr.where` | done | `.where_(\|p\| p.name().strlen().gt(5))` | `expr::expr_where`, 10 |
| `values.numbers` | done | integers and floats of Rust | `values::values_numbers`, 12 |
| `values.strings` | done, 1 n/a | `&str`, `String` | `values::values_strings`, 10 |
| `values.dates` | done | `DateTime`, `Date`; from `SystemTime`, and from `chrono` and `time` with a feature | `values::values_dates`, 8 |
| `values.typed-literals` | done | `TypedLiteral::new("A-1", field::code)`; `#[derive(Literal)]` for a type of your own | `values::values_typed_literals`, 12 |
| `values.booleans` | done | `bool` | `values::values_booleans`, 2 |
| `create` | done | `Person::create(\|p\| (p.name().set("Moa"), p.friends().set([…])))`, `.with_id(…)` | `mutation::create`, 24 |
| `create.nested` | done | `p.best_friend().set(Person::node(\|f\| f.name().set("Jinx")))` | `mutation::create_nested`, 15 |
| `mutation.lists` | done | `a.keywords().set(["b", "a"])`, `rdf_list(["a", "b"])` | `mutation::mutation_lists`, 14 |
| `update` | done | `Person::update(\|p\| p.hobby().unset()).for_("https://…/moa")` | `mutation::update`, 26 |
| `update.set-change` | done | `p.friends().add(…)`, `p.friends().remove(…)` | `mutation::update_set_change`, 10 |
| `update.expression` | done | `m.count().set(m.count() + 1)` | `mutation::update_expression`, 11 |
| `update.bulk` | done | `.for_all()`, `.where_(\|p\| …)`; a second `where_` adds, `.for_all()` and `where_` is that condition; any other second target is refused | `mutation::update_bulk`, 15 |
| `upsert` | done | `Person::upsert(…).for_("https://…/moa")` | `mutation::upsert`, 8 |
| `delete` | done | `Person::delete(["https://…/a", "https://…/b"])`, `delete_all()`, `delete_where(\|p\| …)` | `mutation::delete`, 21 |
| `delete.shapeless` | done | `Resource::delete("https://…/a")`; by the name of a shape `Delete::from_shape`, `where_from_shape`, `all_from_shape` | `mutation::delete_shapeless`, 7 |
| `validation` | done | errors of `to_json()`: all that is wrong at once | `mutation::validation`, 37 |
| `validation.patterns` | done | `pattern = r"^\d+$"`, with the rules of JavaScript | `mutation::validation_patterns`, 25 |
| `count` | done | `Person::count()`, `query.count()` | `answers::count`, 18 |
| `ask` | done | `Person::exists("https://…/moa")`, `query.exists()`, `Resource::exists("https://…/moa")` | `answers::ask`, 16 |
| `group-by` | done | `.group_by(["hobby"]).having("n", \|n\| n.gt(1)).order_by_desc(["n"])` | `group::group_by`, 45 |
| `group-by.refusals` | done | errors of `to_json()` | `group::group_by_refusals`, 17 |
| `triples` | done | `Triples::for_node(…)`, `to_node`, `of_predicate`, `DraftGraph::read_content(…)` | `graphs::triples`, 17 |
| `triples.terms` | done | `Triples::to_any_of([…])`, `of_any_predicate([…])` | `graphs::triples_terms`, 17 |
| `graph-queries` | done | `OntologyGraph::create("…").set(\|g\| …).with_content(Content::turtle("…"))`, `update`, `delete`; `.text_first()` writes the text before its media type | `graphs::graph_queries`, 30 |
| `fieldset` | done | `Person::fields(\|p\| …)`, `FieldSet::labels::<Person>(["name"])`, `nested("friends", […])` | `fieldset::fieldset`, 16 |
| `fieldset.all` | done | `FieldSet::all::<Person>()`, `all_to_depth::<Person>(2)` | `fieldset::fieldset_all`, 6 |
| `fieldset.compose` | done | `add`, `remove`, `pick`, `set`, `FieldSet::merge([&a, &b])` | `fieldset::fieldset_compose`, 20 |
| `extensions.calls` | done | the methods of a trait that calls `SPAN.call("overlaps", [arg(self), arg(other)])` | `extension::extensions_calls`, 22 |
| `extensions.register` | done | `Extension::define("span").function("overlaps", iri).aggregate("hull", iri).datatype::<Span>().register()` | `extension::extensions_register`, 7 |
| `fixtures.queries` | done | as above | `fixtures::queries`, 136 |
| `fixtures.counts` | done | as above | `fixtures::counts`, 9 |
| `fixtures.asks` | done | as above | `fixtures::asks`, 4 |

`values.strings/lone-surrogate` is the case that is not expressible: a Rust string is valid Unicode, so it cannot hold half a character.

Of the 233 cases that the contract refuses, 165 are errors of `to_json()` here and 66 do not compile: `linked-core/tests/refused` shows each of those with what the compiler says. The other two, `where.quantifier-logic/condition-first` and `condition-first-or`, work and give the JSON of the quantifier first.

A second target on an update is refused here, where in core the last one of `for` and `forAll` counts. The cases `update/last-target-wins`, `update.bulk/one-after-one` and `all-after-one` are met by the query that results. The two cases marked `untyped`, `values.dates/date-only-with-time` and `where.equals/date-with-time`, are refused: a day is a `Date`. `update/plain-id` has the id `p1`, which is written `iri("p1")`: a string has to be a whole IRI.

## Layer `shapes`

`registry` is a `Registry`: `registry::current()` is that of the program.

| Feature | Status | How it reads | Tests |
| --- | --- | --- | --- |
| `registry.lookup` | done | `registry::register::<(Person, Pet)>()`, `registry::shapes()`, `registry::shape("https://…")` | `registry::registry_lookup`, 6 |
| `registry.inheritance` | done | `shape.super_shapes()`, `registry.sub_shapes(shape)`, `shape.is_sub_shape_of(other)` | `registry::registry_inheritance`, 9 |
| `registry.target-class` | done | `shape.target_class()`, `registry.shapes_for_class("https://…")` | `registry::registry_target_class`, 8 |
| `registry.properties` | done | `shape.properties()`, `shape.all_properties()`, `shape.property("name")` | `registry::registry_properties`, 8 |
| `registry.packages` | done | `registry.packages()`, `registry.package_shapes("@example/notes")` | `registry::registry_packages`, 6 |
| `turtle.shapes` | done | `Turtle::new().prefix("ex", "https://…").shapes([Person::shape()])`, also of a `ShapeData` | `turtle::turtle_shapes`, 25 |
| `turtle.options` | done | `.prefix(…)`, `.own_namespace(…)` | `turtle::turtle_options`, 18 |
| `turtle.single-owner` | done | `Turtle::new().single_owner_shapes([Article::shape()])` | `turtle::turtle_single_owner`, 6 |
| `turtle.packages` | done | `Turtle::new().package(&registry::current(), "@example/notes")` | `turtle::turtle_packages`, 5 |
| `shape-hash.values` | done | inside of the hash | `hash::shape_hash_values`, 11 |
| `shape-hash.shapes` | done | `ShapeData::from(Person::shape()).hash()` | `hash::shape_hash_shapes`, 34 |
| `shape-sync.data` | done | what a task sends: `task.run()`, `task.run_on(&store)`, `task.requests()` | `sync::shape_sync_data`, 11 |
| `shape-sync.one` | done | `registry.sync_shape(Person::shape().id())`, then `.tasks()` or `.tasks_on(&store)`, or `.plan()` without a store | `sync::shape_sync_one`, 8 |
| `shape-sync.all` | done | `registry.sync_shapes()`, `.force()` | `sync::shape_sync_all`, 7 |
| `shape-sync.orphans` | done | `.orphans(Orphans::OwnedNamespaces)`, `Orphans::All`, `Keep` | `sync::shape_sync_orphans`, 6 |
| `shape-sync.failures` | done | errors of `tasks`, `plan` and each task | `sync::shape_sync_failures`, 14 |

Each of the 182 cases gives what the contract has, or is refused where the contract refuses it; `shape-sync.failures/no-shape` does not compile.

## Layer `ontologies`

| Feature | Status | How it reads | Tests |
| --- | --- | --- | --- |
| `ontologies.names` | done | the closest Rust name, `type_`, `_3DModel`; `model = "3DModel"` for one of your own | `ontologies::vocabularies`, 10 |
| `ontologies.register` | done | `ontology! { … }`, `register_ontologies([billing::ONTOLOGY])`, `get_registered_ontologies()` | `ontologies::registering`, 20 |
| `prefixes.load` | done | `Prefix::load([("ex", ex::NAMESPACE)])`, `add`, `delete`, `clear`; `PrefixMap` as a value | `ontologies::prefixes`, 8 |
| `prefixes.expand` | done | `Prefix::to_full("ex:Person")` | `ontologies::prefixes`, 8 |
| `prefixes.compact` | done | `Prefix::to_prefixed(iri)`, `to_prefixed_if_possible`, `get_prefix` | `ontologies::prefixes`, 6 |

## Layer `results`

| Feature | Status | How it reads | Tests |
| --- | --- | --- | --- |
| `results.fields` | done | `(p.name(), p.age())` is a tuple, `fields!` a struct | `results::every_result_is_read`, 12 |
| `results.labels` | done | the names in `fields!`; the labels in the JSON of `select_fields` | `results::every_result_is_read`, 13 |
| `results.nested` | done | `p.knows().name()` is a `Vec`; `p.knows().select(…)` a `Vec<Row<_>>` | `results::every_result_is_read`, 25 |
| `results.conditions` | done | a comparison with a missing value is false, its negation true | `results::every_result_is_read`, 20 |
| `results.outer` | done | as any other condition | `results::every_result_is_read`, 11 |
| `results.match` | done | a `Vec<Row<_>>`, for any relation | `results::every_result_is_read`, 7 |
| `results.shared-nodes` | done | rows without a common value are not there | `results::every_result_is_read`, 3 |
| `results.rows` | done | `Vec<Row<T>>`; `Option<Row<T>>` after `for_` and `one` | `results::every_result_is_read`, 8 |
| `results.grouped` | done | `Vec<T>`, without ids | `results::every_result_is_read`, 23 |
| `results.min-max` | done | `Option` of the type of the property | `results::every_result_is_read`, 5 |
| `results.scalars` | done | `u64`, `bool` | `results::every_result_is_read`, 17 |
| `results.writes` | done | `Row<Value>`, `DeleteResponse`; `()` for writes to many | `results::every_result_is_read`, 19 |
| `results.lenient` | done | dates as text, `3.0` for a whole number | `results::every_result_is_read`, 4 |
| `results.misfits` | done | `ExecError::Answer`, which names the field | `results::every_result_is_read`, 16 |

## Layer `routing`

| Feature | Status | How it reads | Tests |
| --- | --- | --- | --- |
| `routing.shapes` | done | `LinkedStorage::set_default_dataset(a)`, `set_dataset_for_shapes::<(Invoice, Line)>(b)`; `Storage` as a value | `routing::queries_go_where_the_contract_says`, 16 |
| `routing.shapeless` | done | `Resource::exists(…)`, `Resource::delete(…)` | `routing::queries_go_where_the_contract_says`, 11 |
| `routing.features` | done | `Dataset::supports()` | `routing::queries_go_where_the_contract_says`, 9 |
| `routing.ask` | done | `Person::exists(…)` | `routing::queries_go_where_the_contract_says`, 2 |
| `routing.count` | done | an answer that is no count is an error | `routing::queries_go_where_the_contract_says`, 2 |
| `routing.triples` | done | `Triples::for_node(…)`, joined from every dataset | `routing::queries_go_where_the_contract_says`, 3 |
| `routing.graphs` | done | `DraftGraph::create(…)`, by its kind of record | `routing::queries_go_where_the_contract_says`, 4 |
| `routing.transactions` | done | `LinkedStorage::begin()`, `LinkedStorage::transaction(\|tx\| …)`, `exec_on(&tx)` | `routing::queries_go_where_the_contract_says`, 52 |

## Layer `store`

| Feature | Status | How it reads | Tests |
| --- | --- | --- | --- |
| `store.methods` | done | `RemoteDataset::new("https://…").with_token("…")` | `store::a_data_server_gets_what_the_contract_says`, 13 |
| `store.features` | done | sent to the server, which refuses what its store cannot run | `store::a_data_server_gets_what_the_contract_says`, 6 |
| `store.graphs` | done | `GraphQueryError` with its code | `store::a_data_server_gets_what_the_contract_says`, 9 |
| `store.contexts` | done | `Person::context("user").with_value(id)`, sent as the node it stands for | `store::a_data_server_gets_what_the_contract_says`, 23 |
| `store.config` | done | `RemoteDataset::from_config(&config)` | `store::a_data_server_gets_what_the_contract_says`, 8 |
| `store.ping` | done | `dataset.init()`, `info()` | `store::a_data_server_gets_what_the_contract_says`, 17 |
| `store.answers` | done | `RemoteDatasetError`: `outcome_unknown()`, `is_unreachable()`, `is_unauthorized()`, `status()`, `code()` | `store::a_data_server_gets_what_the_contract_says`, 22 |
| `store.transactions` | done | by itself, with `LinkedStorage::begin()` | `store::a_data_server_gets_what_the_contract_says`, 11 |
| `store.user-token` | done | `.with_user_token(\|request\| async { … })` | `store::a_data_server_gets_what_the_contract_says`, 7 |

## Layer `config`

| Feature | Status | How it reads | Tests |
| --- | --- | --- | --- |
| `config.file` | done | `parse_datasets_config(file, env)`, `load_stores(&config)` | `config::config_files_are_read_as_the_contract_says`, 8 |
| `config.variables` | done | `${URL}`, `${URL:-default}` | `config::config_files_are_read_as_the_contract_says`, 14 |
| `config.refused` | done | an error that names the entry | `config::config_files_are_read_as_the_contract_says`, 16 |
| `config.graph-targets` | done | `GraphTargets::from_env(env)` | `config::config_files_are_read_as_the_contract_says`, 14 |

## Layer `turtle`

Reading data files is the first step of the sync of ontologies, behind the feature `ontology-sync`.

| Feature | Status | How it reads | Tests |
| --- | --- | --- | --- |
| `turtle.data` | done | `ontology! { #[ontology(data = ["words.ttl"])] … }`, `Ontology::new(…).with_data([…])` | `ontology_graphs::data_files_are_read_as_the_contract_says`, 19 |
| `turtle.blank-nodes` | done | labels are numbered over all files; the triples of a list come in another order | `ontology_graphs::data_files_are_read_as_the_contract_says`, 5 |
| `turtle.other` | done | a graph in braces is refused, not dropped | `ontology_graphs::data_files_are_read_as_the_contract_says`, 5 |
| `turtle.refused` | done | a warning, and the package is left out | `ontology_graphs::data_files_are_read_as_the_contract_says`, 4 |

## Layer `sync`

| Feature | Status | How it reads | Tests |
| --- | --- | --- | --- |
| `ontology-sync.package` | done | `sync_ontologies().run()`, `.run_on(&store)`, `.packages([…])`, `.force()`; feature `ontology-sync` | `ontology_graphs::ontologies_go_into_graphs_as_the_contract_says`, 13 |
| `ontology-sync.orphans` | done | `.drop_unregistered()` | `ontology_graphs::ontologies_go_into_graphs_as_the_contract_says`, 5 |
| `ontology-sync.shared` | done | `.target(GraphTarget::Shared("https://…".into()))`, or `LINKED_ONTOLOGY_GRAPH` | `ontology_graphs::ontologies_go_into_graphs_as_the_contract_says`, 6 |
| `ontology-sync.default` | done | refused before anything is sent | `ontology_graphs::ontologies_go_into_graphs_as_the_contract_says`, 1 |
| `ontology-sync.other-modes` | done | a warning | `ontology_graphs::ontologies_go_into_graphs_as_the_contract_says`, 2 |
| `ontology-sync.probe` | done | before the first write to a store; `.data_root("https://…")` | `ontology_graphs::ontologies_go_into_graphs_as_the_contract_says`, 5 |
| `ontology-sync.failures` | done | the error of the store. A file is part of the program, so one that is not Turtle stands for one that cannot be read | `ontology_graphs::ontologies_go_into_graphs_as_the_contract_says`, 9 |
| `shape-graphs.package` | done | `registry.sync_shape_graphs().run_on(&store)`, `.packages([…])`, `.force()`, `.drop_unregistered()` | `shape_graphs::shapes_go_into_graphs_as_the_contract_says`, 8 |
| `shape-graphs.app` | done | `.app_graph("https://…").app_package("my-app")` | `shape_graphs::shapes_go_into_graphs_as_the_contract_says`, 5 |
| `shape-graphs.shared` | done | `.target(GraphTarget::Shared("https://…".into()))`, or `LINKED_SHAPE_GRAPH` | `shape_graphs::shapes_go_into_graphs_as_the_contract_says`, 4 |
| `shape-graphs.default` | done | `.target(GraphTarget::Default)`; by itself for a store without graph queries, `result.fallback` | `shape_graphs::shapes_go_into_graphs_as_the_contract_says`, 3 |
| `shape-graphs.failures` | done | the error of the store | `shape_graphs::shapes_go_into_graphs_as_the_contract_says`, 3 |
| `routed-sync.ontologies` | done | `.run_routed()`, `.run_routed_on(&storage)`, `.routes(&storage)`, `.keep_moved()` | `ontology_graphs::ontologies_go_into_graphs_as_the_contract_says`, 8 |
| `routed-sync.shapes` | done | `.run_routed()`, `.run_routed_on(&storage)`, `.routes(&storage)` | `shape_graphs::shapes_go_into_graphs_as_the_contract_says`, 8 |

## Layer `catalogs`

| Feature | Status | How it reads | Tests |
| --- | --- | --- | --- |
| `catalogs.contents` | done | `ShapeCatalog::from_json("name", json)`, `ShapeCatalog::new("name", shapes)` | `catalogs::catalogs_do_what_the_contract_says`, 6 |
| `catalogs.queries` | done | `Select::from_shape(catalog.shape("https://…")?)` | `catalogs::catalogs_do_what_the_contract_says`, 9 |
| `catalogs.kept` | done | a query keeps the shape it was made with | `catalogs::catalogs_do_what_the_contract_says`, 4 |
| `catalogs.decode` | done, 17 n/a | the same query, built with shapes of the catalog. DSL-JSON is not read back; the 17 are texts for a reader: malformed, contradicting, of another version, or with paths that the builders make in other features | `catalogs::catalogs_do_what_the_contract_says`, 22 |
| `catalogs.routing` | done | by the IRI of the shape, or of the nearest one it extends | `catalogs::catalogs_do_what_the_contract_says`, 4 |
