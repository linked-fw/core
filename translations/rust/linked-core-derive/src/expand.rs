use proc_macro2::TokenStream;
use quote::{format_ident, quote, quote_spanned};
use syn::ext::IdentExt;
use syn::spanned::Spanned;
use syn::{Attribute, Data, DeriveInput, Error, Expr, Field, Fields, Ident, Result};

use crate::attributes::{as_text, crate_package, settings, unknown, Setting};
use crate::{methods, path};

pub fn shape(input: &DeriveInput) -> Result<TokenStream> {
    let Data::Struct(data) = &input.data else {
        return Err(Error::new(input.span(), "a shape is a struct"));
    };
    if !input.generics.params.is_empty() {
        return Err(Error::new(input.generics.span(), "a shape has no type parameters or lifetimes"));
    }
    let fields = match &data.fields {
        Fields::Named(fields) => fields.named.iter().collect(),
        Fields::Unit => Vec::new(),
        Fields::Unnamed(fields) => {
            return Err(Error::new(
                fields.span(),
                "a shape has fields with names, which become its properties",
            ));
        }
    };
    let options = ShapeOptions::read(input)?;
    let properties = read_properties(&fields, &options.krate)?;
    Ok(write(input, &fields, &options, &properties))
}

struct ShapeOptions {
    name: String,
    package: TokenStream,
    parent: TokenStream,
    krate: TokenStream,
    graph: bool,
    /// Calls on the `ShapeDef`.
    calls: TokenStream,
}

impl ShapeOptions {
    fn read(input: &DeriveInput) -> Result<Self> {
        const KEYS: [&str; 10] = [
            "target_class",
            "extends",
            "name",
            "package",
            "description",
            "closed",
            "ignored_properties",
            "dependent",
            "shared_target_class",
            "crate",
        ];
        let mut options = ShapeOptions {
            name: input.ident.unraw().to_string(),
            package: TokenStream::new(),
            parent: TokenStream::new(),
            krate: quote!(::linked_core),
            graph: false,
            calls: TokenStream::new(),
        };
        let mut calls = Vec::new();
        for setting in settings(&input.attrs, "shape")? {
            let key = &setting.key;
            match key.to_string().as_str() {
                "name" => options.name = setting.text()?,
                "package" => {
                    let package = setting.value()?;
                    options.package = quote!(#package);
                }
                "extends" => {
                    let parent = setting.value()?;
                    if !matches!(parent, Expr::Path(_)) {
                        return Err(Error::new(parent.span(), "`extends` takes a shape: `extends = Person`"));
                    }
                    options.parent = quote!(#parent);
                }
                "crate" => {
                    let krate = setting.value()?;
                    options.krate = quote!(#krate);
                }
                "target_class" | "description" => {
                    let value = setting.value()?;
                    calls.push(quote!(.#key(#value)));
                }
                "ignored_properties" => {
                    let items = setting.list()?;
                    calls.push(quote!(#(.ignored_property(#items))*));
                }
                "closed" => {
                    let closed = setting.flag()?;
                    calls.push(quote!(.closed(#closed)));
                }
                "dependent" | "shared_target_class" | "built_in" => {
                    calls.extend(setting.flag()?.then(|| quote!(.#key())));
                }
                "graph" => options.graph = setting.flag()?,
                _ => return Err(unknown(key, &KEYS)),
            }
        }
        if options.package.is_empty() {
            options.package = crate_package(&options.krate);
        }
        if options.parent.is_empty() {
            let krate = &options.krate;
            options.parent = quote!(#krate::Resource);
        } else {
            let (krate, parent) = (&options.krate, &options.parent);
            calls.insert(0, quote!(.extends(<#parent as #krate::Shape>::shape)));
        }
        options.calls = calls.into_iter().collect();
        Ok(options)
    }
}

struct Property {
    label: String,
    path: TokenStream,
    /// Calls on the `PropertyDef`.
    calls: TokenStream,
    /// A key that a list does not go with.
    not_for_lists: Option<Ident>,
}

fn read_properties(fields: &[&Field], krate: &TokenStream) -> Result<Vec<Property>> {
    let mut properties: Vec<Property> = Vec::new();
    let mut problems: Option<Error> = None;
    for field in fields {
        match Property::read(field, krate) {
            Ok(property) if properties.iter().any(|known| known.label == property.label) => {
                combine(
                    &mut problems,
                    Error::new(field.span(), format!("two properties have the label `{}`", property.label)),
                );
            }
            Ok(property) => properties.push(property),
            Err(problem) => combine(&mut problems, problem),
        }
    }
    problems.map_or(Ok(properties), Err)
}

fn combine(problems: &mut Option<Error>, problem: Error) {
    match problems {
        Some(known) => known.combine(problem),
        None => *problems = Some(problem),
    }
}

impl Property {
    fn read(field: &Field, krate: &TokenStream) -> Result<Self> {
        const KEYS: [&str; 37] = [
            "path",
            "label",
            "name",
            "description",
            "required",
            "min_count",
            "max_count",
            "datatype",
            "class",
            "node_kind",
            "contains",
            "in",
            "has_value",
            "default_value",
            "pattern",
            "pattern_flags",
            "language_in",
            "unique_lang",
            "min_length",
            "max_length",
            "min_inclusive",
            "max_inclusive",
            "min_exclusive",
            "max_exclusive",
            "equals",
            "disjoint",
            "less_than",
            "less_than_or_equals",
            "order",
            "group",
            "display_rank",
            "display_hidden",
            "sort_by",
            "deactivated",
            "disallow",
            "hides_method",
            "crate",
        ];
        let ident =
            field.ident.as_ref().ok_or_else(|| Error::new(field.span(), "a property needs a name"))?;
        let settings = settings(&field.attrs, "property")?;
        let find = |key: &str| settings.iter().find(|setting| setting.key == key);
        let hides_method = find("hides_method").map(Setting::flag).transpose()?.unwrap_or(false);
        let label = match find("label") {
            Some(label) => label.text()?,
            None => camel_case(&ident.unraw().to_string()),
        };
        if let Some(problem) = methods::problem(&ident.unraw().to_string(), &label, hides_method) {
            return Err(Error::new(ident.span(), problem));
        }
        let place = find("label").map_or(ident.span(), |label| label.key.span());
        if ["and", "or", "not"].contains(&label.as_str()) || label.starts_with('$') {
            return Err(Error::new(
                place,
                format!("the label `{label}` has a meaning of its own on the wire; give another with `label = \"…\"`"),
            ));
        }
        if label.is_empty() || label.contains(|c: char| c == '.' || c == '(' || c == ')' || c.is_whitespace())
        {
            return Err(Error::new(place, "a label is one word, without dots, brackets and spaces"));
        }
        let path = match find("path") {
            Some(setting) => read_path(setting, krate)?,
            // A property that is not allowed keeps the path of the one it takes back.
            None if find("disallow").is_some() => quote!("urn:disallowed"),
            None => {
                return Err(Error::new(
                    ident.span(),
                    "a property needs a path: `#[property(path = schema::name)]`",
                ));
            }
        };
        let mut calls = Vec::new();
        for setting in &settings {
            let key = &setting.key;
            match key.to_string().as_str() {
                "path" | "label" | "hides_method" => {}
                "pattern" => {
                    let pattern = setting.value()?;
                    let flags = match find("pattern_flags") {
                        Some(flags) => {
                            let flags = flags.value()?;
                            quote!(#flags)
                        }
                        None => quote!(""),
                    };
                    calls.push(quote!(.pattern(#pattern, #flags)));
                }
                "pattern_flags" if find("pattern").is_some() => {}
                "pattern_flags" => return Err(Error::new(key.span(), "`pattern_flags` needs a `pattern`")),
                "required" => calls.extend(setting.flag()?.then(|| quote!(.min_count(1)))),
                "min_count" if find("required").is_some() => {
                    return Err(Error::new(key.span(), "`required` is `min_count = 1`; give one of them"));
                }
                "min_count" | "max_count" | "min_length" | "max_length" => {
                    let value = setting.value()?;
                    calls.push(quote!(.#key({ let count: ::core::primitive::u32 = #value; count })));
                }
                "min_inclusive" | "max_inclusive" | "min_exclusive" | "max_exclusive" | "order"
                | "display_rank" => {
                    let value = setting.value()?;
                    calls.push(
                        quote!(.#key(<::core::primitive::f64 as ::core::convert::From<_>>::from(#value))),
                    );
                }
                "contains" => {
                    let contains = setting.flag()?;
                    calls.push(quote!(.contains(#contains)));
                }
                "display_hidden" | "deactivated" | "unique_lang" => {
                    let value = setting.flag()?;
                    calls.push(quote!(.#key(#value)));
                }
                "disallow" => calls.extend(setting.flag()?.then(|| quote!(.disallow()))),
                "node_kind" => {
                    let value = setting.value()?;
                    calls.push(quote!(.node_kind(#value)));
                }
                "in" => {
                    let items = setting.list()?;
                    calls.push(quote!(#(.one_of(#items))*));
                }
                "language_in" => {
                    let tags = setting.list()?;
                    calls.push(quote!(.language_in([#(#tags),*])));
                }
                "sort_by" => {
                    let path = read_path(setting, krate)?;
                    calls.push(quote!(.sort_by(#path)));
                }
                "name"
                | "description"
                | "datatype"
                | "class"
                | "has_value"
                | "default_value"
                | "equals"
                | "disjoint"
                | "less_than"
                | "less_than_or_equals"
                | "group" => {
                    let value = setting.value()?;
                    calls.push(quote!(.#key(#value)));
                }
                _ => return Err(unknown(key, &KEYS[..KEYS.len() - 1])),
            }
        }
        let not_for_lists = ["datatype", "class", "node_kind", "contains", "max_count"];
        let not_for_lists =
            settings.iter().map(|setting| &setting.key).find(|key| not_for_lists.iter().any(|no| key == no));
        Ok(Property {
            label,
            path,
            calls: calls.into_iter().collect(),
            not_for_lists: not_for_lists.cloned(),
        })
    }
}

fn read_path(setting: &Setting, krate: &TokenStream) -> Result<TokenStream> {
    let value = setting.value()?;
    match as_text(value) {
        Some(text) => path::parse(&text, krate).map_err(|problem| Error::new(value.span(), problem)),
        None => Ok(quote_spanned!(value.span()=> #krate::__private::to_path(#value))),
    }
}

/// `birth_date` → `birthDate`.
fn camel_case(name: &str) -> String {
    let mut label = String::new();
    let mut upper = false;
    for c in name.chars() {
        if c == '_' {
            upper = !label.is_empty();
        } else if std::mem::take(&mut upper) {
            label.extend(c.to_uppercase());
        } else {
            label.push(c);
        }
    }
    label
}

fn docs(attributes: &[Attribute]) -> impl Iterator<Item = &Attribute> {
    attributes.iter().filter(|attribute| attribute.path().is_ident("doc"))
}

fn write(
    input: &DeriveInput,
    fields: &[&Field],
    options: &ShapeOptions,
    properties: &[Property],
) -> TokenStream {
    let shape = &input.ident;
    let vis = &input.vis;
    let handle = format_ident!("{}Fields", shape.unraw());
    let ShapeOptions { name, package, parent, krate, graph, calls } = options;

    let idents: Vec<_> = fields.iter().filter_map(|field| field.ident.as_ref()).collect();
    let types: Vec<_> = fields.iter().map(|field| &field.ty).collect();
    let labels = properties.iter().map(|property| &property.label);
    let paths = properties.iter().map(|property| &property.path);
    let property_calls = properties.iter().map(|property| &property.calls);
    let accessors =
        fields.iter().zip(&idents).zip(properties).enumerate().map(|(index, ((field, ident), property))| {
            let (ty, docs) = (&field.ty, docs(&field.attrs));
            let title = (docs_count(field) == 0).then(|| {
                let text = format!("The property `{}`.", property.label);
                quote!(#[doc = #text])
            });
            quote_spanned! {ident.span()=>
                #title
                #(#docs)*
                #[allow(clippy::should_implement_trait, clippy::wrong_self_convention, dead_code)]
                #vis fn #ident(&self) -> <#ty as #krate::FieldType>::Handle<__C> {
                    #krate::__private::step::<#ty, __S, __C>(
                        #krate::AsNode::as_node(self),
                        <#shape as #krate::Shape>::shape(),
                        #index,
                    )
                }
            }
        });
    let list_checks = types.iter().zip(properties).filter_map(|(ty, property)| {
        let key = property.not_for_lists.as_ref()?;
        let text = format!("`{key}` does not go with a `List`: a list has its own, and its members have the type `List` names");
        Some(quote_spanned! {key.span()=>
            const _: () = ::core::assert!(!<#ty as #krate::FieldType>::LIST, #text);
        })
    });
    let writes = if *graph {
        quote!(impl #krate::GraphShape for #shape {})
    } else {
        quote!(impl #krate::Mutations for #shape {})
    };
    let title = format!("The properties of [`{}`] on a node of a query.", shape.unraw());
    let row = format_ident!("{}Row", shape.unraw());
    let row_title = format!("What `{}::select_all()` answers for one node.", shape.unraw());
    let row_labels = properties.iter().map(|property| &property.label);
    let row_docs = fields.iter().zip(properties).map(|(field, property)| {
        let docs: Vec<_> = docs(&field.attrs).collect();
        if docs.is_empty() {
            let text = format!("The property `{}`.", property.label);
            quote!(#[doc = #text])
        } else {
            quote!(#(#docs)*)
        }
    });

    quote! {
        #[doc = #row_title]
        #[derive(::core::clone::Clone, ::core::fmt::Debug, ::core::cmp::PartialEq)]
        #[allow(dead_code)]
        #vis struct #row {
            #(#row_docs pub #idents: <#types as #krate::FieldType>::Answer,)*
            __base: <#parent as #krate::Shape>::Row,
        }

        #[doc = #title]
        #vis struct #handle<__S: #krate::Shape = #shape, __C: #krate::Cardinality = #krate::One>(<#parent as #krate::Shape>::Fields<__S, __C>);

        #[automatically_derived]
        impl<__S: #krate::Shape, __C: #krate::Cardinality> #handle<__S, __C> {
            #(#accessors)*
        }

        const _: () = {
            #(#list_checks)*

            impl<__S: #krate::Shape, __C: #krate::Cardinality> ::core::clone::Clone for #handle<__S, __C> {
                fn clone(&self) -> Self {
                    #handle(::core::clone::Clone::clone(&self.0))
                }
            }

            impl<__S: #krate::Shape, __C: #krate::Cardinality> ::core::fmt::Debug for #handle<__S, __C> {
                fn fmt(&self, f: &mut ::core::fmt::Formatter<'_>) -> ::core::fmt::Result {
                    ::core::fmt::Debug::fmt(#krate::AsNode::as_node(self), f)
                }
            }

            impl<__S: #krate::Shape, __C: #krate::Cardinality> ::core::ops::Deref for #handle<__S, __C> {
                type Target = <#parent as #krate::Shape>::Fields<__S, __C>;
                fn deref(&self) -> &Self::Target {
                    &self.0
                }
            }

            impl<__S: #krate::Shape, __C: #krate::Cardinality> #krate::AsNode for #handle<__S, __C> {
                type Shape = __S;
                type Cardinality = __C;
                fn as_node(&self) -> &#krate::Node<__S, __C> {
                    #krate::AsNode::as_node(&self.0)
                }
            }

            impl<__S: #krate::Shape, __C: #krate::Cardinality> #krate::expr::Member<#krate::expr::kind::Ref> for #handle<__S, __C> {
                fn into_member(self) -> #krate::__private::Ast {
                    #krate::expr::Member::into_member(#krate::AsNode::as_node(&self).clone())
                }
            }

            impl<__S: #krate::Shape, __C: #krate::Cardinality> #krate::Handle<__S, __C> for #handle<__S, __C> {
                fn wrap(node: #krate::Node<__S, __C>) -> Self {
                    #handle(#krate::Handle::wrap(node))
                }
            }

            impl ::core::ops::Deref for #row {
                type Target = <#parent as #krate::Shape>::Row;
                fn deref(&self) -> &Self::Target {
                    &self.__base
                }
            }

            impl #krate::ShapeRow for #row {
                fn read(row: &#krate::Value) -> ::core::result::Result<Self, #krate::Misfit> {
                    ::core::result::Result::Ok(#row {
                        #(#idents: #krate::__private::property::<#types>(row, #row_labels)?,)*
                        __base: #krate::ShapeRow::read(row)?,
                    })
                }
            }

            impl #krate::Shape for #shape {
                type Row = #row;
                type Id = #krate::Iri;
                type Fields<__S: #krate::Shape, __C: #krate::Cardinality> = #handle<__S, __C>;

                fn shape() -> &'static #krate::ShapeMeta {
                    static __SHAPE: #krate::__private::OnceLock<#krate::ShapeMeta> = #krate::__private::OnceLock::new();
                    __SHAPE.get_or_init(|| {
                        #krate::__private::ShapeDef::new(#name, #package, <#shape as #krate::Shape>::shape)
                            #calls
                            .declared_by(::core::any::type_name::<#shape>())
                            #(.property(
                                #krate::__private::PropertyDef::new(#labels, #paths, <#types as #krate::FieldType>::spec())
                                    #property_calls
                            ))*
                            .build()
                    })
                }
            }

            impl #krate::ValueType for #shape {
                type Handle<__C: #krate::Cardinality> = #handle<#shape, __C>;
                type Slot = #krate::Nodes<#shape>;
                type Value = #krate::Iri;

                fn value() -> #krate::__private::ValueSpec {
                    #krate::__private::ValueSpec::shape(<#shape as #krate::Shape>::shape)
                }

                fn handle<__C: #krate::Cardinality>(trail: #krate::__private::Trail) -> Self::Handle<__C> {
                    #krate::__private::handle(trail)
                }

                fn reads_as() -> &'static #krate::ShapeMeta {
                    <#shape as #krate::Shape>::shape()
                }
            }

            impl #krate::Queries for #shape {}
            #writes

            // A shape is often only described and never made; this keeps the compiler from calling
            // its fields unused.
            #[allow(dead_code, unreachable_code, unused_variables, clippy::too_many_arguments)]
            fn uses(#(#idents: #types),*) {
                let shape = #shape { #(#idents),* };
                #(let _ = &shape.#idents;)*
            }
        };
    }
}

fn docs_count(field: &Field) -> usize {
    docs(&field.attrs).count()
}
