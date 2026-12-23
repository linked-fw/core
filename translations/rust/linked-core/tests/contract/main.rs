//! This library against the contract that the libraries of all languages share.

mod cases;
mod contract;
mod lock;
mod metadata;
mod shapes;
mod suite;

suite::features! {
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
}

#[test]
fn every_feature_has_a_test() {
    suite::check_features(COVERED);
}
