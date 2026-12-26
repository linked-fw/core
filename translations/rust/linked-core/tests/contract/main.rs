//! This library against the contract that the libraries of all languages share.

mod cases;
mod catalogs;
mod config;
mod contract;
#[path = "../support/http.rs"]
mod http;
mod layer;
mod layer_shapes;
mod lock;
mod matrix;
mod metadata;
mod ontologies;
mod ontology_graphs;
mod results;
mod routing;
mod shape_graphs;
mod shapes;
mod store;
mod suite;
#[path = "../support/mod.rs"]
mod support;

suite::features! {
    features, DSL, crate::suite::run, fn(&mut suite::Feature);
    "shape.iri" => shape::shape_iri;
    "shape.lists" => shape::shape_lists;
    "shape.paths" => shape::shape_paths;
    "shape.inheritance" => shape::shape_inheritance;
    "shape.labels" => shape::shape_labels;
    "shape.owned-refusals" => shape::shape_owned_refusals;
    "select.fields" => select::select_fields;
    "select.object" => select::select_object;
    "select.subselect" => select::select_subselect;
    "select.class-relation" => select::select_class_relation;
    "select.all" => select::select_all;
    "select.inline-filter" => select::select_inline_filter;
    "select.size" => select::select_size;
    "select.nested-paging" => select::select_nested_paging;
    "select.cast" => select::select_cast;
    "select.type" => select::select_type;
    "select.shared-nodes" => select::select_shared_nodes;
    "select.match" => select::select_match;
    "select.preload" => select::select_preload;
    "select.target" => select::select_target;
    "select.paging" => select::select_paging;
    "select.sort" => select::select_sort;
    "select.minus" => select::select_minus;
    "select.graphs" => select::select_graphs;
    "select.builder" => select::select_builder;
    "select.combinations" => select::select_combinations;
    "select.list-refusals" => select::select_list_refusals;
    "transactions" => select::transactions;
    "where.equals" => where_::where_equals;
    "where.implicit-some" => where_::where_implicit_some;
    "where.compare" => where_::where_compare;
    "where.one-of" => where_::where_one_of;
    "where.logic" => where_::where_logic;
    "where.quantifiers" => where_::where_quantifiers;
    "where.quantifier-nesting" => where_::where_quantifier_nesting;
    "where.quantifier-logic" => where_::where_quantifier_logic;
    "where.outer" => where_::where_outer;
    "where.node-path" => where_::where_node_path;
    "where.quantifier-bare" => where_::where_quantifier_bare;
    "where.match" => where_::where_match;
    "where.cast" => where_::where_cast;
    "where.existence" => where_::where_existence;
    "where.terms" => where_::where_terms;
    "where.size" => where_::where_size;
    "where.special-labels" => where_::where_special_labels;
    "context" => context::context;
    "expr.arithmetic" => expr::expr_arithmetic;
    "expr.compare" => expr::expr_compare;
    "expr.string" => expr::expr_string;
    "expr.date" => expr::expr_date;
    "expr.null" => expr::expr_null;
    "expr.type" => expr::expr_type;
    "expr.hash" => expr::expr_hash;
    "expr.functions" => expr::expr_functions;
    "expr.aggregates" => expr::expr_aggregates;
    "expr.fields" => expr::expr_fields;
    "expr.where" => expr::expr_where;
    "values.numbers" => values::values_numbers;
    "values.strings" => values::values_strings;
    "values.dates" => values::values_dates;
    "values.booleans" => values::values_booleans;
    "values.typed-literals" => values::values_typed_literals;
    "extensions.calls" => extension::extensions_calls;
    "extensions.register" => extension::extensions_register;
    "create" => mutation::create;
    "create.nested" => mutation::create_nested;
    "mutation.lists" => mutation::mutation_lists;
    "update" => mutation::update;
    "update.set-change" => mutation::update_set_change;
    "update.expression" => mutation::update_expression;
    "update.bulk" => mutation::update_bulk;
    "upsert" => mutation::upsert;
    "delete" => mutation::delete;
    "delete.shapeless" => mutation::delete_shapeless;
    "validation" => mutation::validation;
    "validation.patterns" => mutation::validation_patterns;
    "count" => answers::count;
    "ask" => answers::ask;
    "group-by" => group::group_by;
    "group-by.refusals" => group::group_by_refusals;
    "triples" => graphs::triples;
    "triples.terms" => graphs::triples_terms;
    "graph-queries" => graphs::graph_queries;
    "fieldset" => fieldset::fieldset;
    "fieldset.all" => fieldset::fieldset_all;
    "fieldset.compose" => fieldset::fieldset_compose;
    "fixtures.queries" => fixtures::queries;
    "fixtures.counts" => fixtures::counts;
    "fixtures.asks" => fixtures::asks;
}

suite::features! {
    shape_features, SHAPES, crate::layer::run, fn(&mut layer::Feature);
    "registry.lookup" => registry::registry_lookup;
    "registry.inheritance" => registry::registry_inheritance;
    "registry.target-class" => registry::registry_target_class;
    "registry.properties" => registry::registry_properties;
    "registry.packages" => registry::registry_packages;
    "turtle.shapes" => turtle::turtle_shapes;
    "turtle.options" => turtle::turtle_options;
    "turtle.single-owner" => turtle::turtle_single_owner;
    "turtle.packages" => turtle::turtle_packages;
    "shape-hash.values" => hash::shape_hash_values;
    "shape-hash.shapes" => hash::shape_hash_shapes;
    "shape-sync.one" => sync::shape_sync_one;
    "shape-sync.data" => sync::shape_sync_data;
    "shape-sync.all" => sync::shape_sync_all;
    "shape-sync.orphans" => sync::shape_sync_orphans;
    "shape-sync.failures" => sync::shape_sync_failures;
}

#[test]
fn every_feature_has_a_test() {
    suite::check_features("dsl", DSL.iter().map(|(id, _)| *id));
    suite::check_features("shapes", SHAPES.iter().map(|(id, _)| *id));
}
