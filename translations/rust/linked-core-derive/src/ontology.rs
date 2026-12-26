//! `ontology!`: a module of constants, one for each term of a vocabulary.

use proc_macro2::{Span, TokenStream};
use quote::quote;
use syn::ext::IdentExt;
use syn::parse::{Parse, ParseStream};
use syn::punctuated::Punctuated;
use syn::spanned::Spanned;
use syn::{braced, Attribute, Error, Ident, LitStr, Result, Token, Visibility};

use crate::attributes::{as_text, crate_package, settings, unknown};

pub struct Ontology {
    attributes: Vec<Attribute>,
    vis: Visibility,
    module: Ident,
    namespace: LitStr,
    terms: Vec<Term>,
}

struct Term {
    docs: Vec<Attribute>,
    /// The constant.
    ident: Ident,
    /// What follows the namespace.
    local: String,
}

impl Parse for Ontology {
    fn parse(input: ParseStream) -> Result<Self> {
        let attributes = input.call(Attribute::parse_outer)?;
        let vis = input.parse()?;
        input.parse::<Token![mod]>()?;
        let module = input.parse()?;
        input.parse::<Token![=]>()?;
        let namespace = input.parse()?;
        let body;
        braced!(body in input);
        let terms: Vec<Term> = Punctuated::<Term, Token![,]>::parse_terminated(&body)?.into_iter().collect();
        for (index, term) in terms.iter().enumerate() {
            if let Some(known) = terms[..index].iter().find(|known| known.ident == term.ident) {
                let problem = if known.local == term.local {
                    format!("the term `{}` is listed twice", term.local)
                } else {
                    format!(
                        "the terms `{}` and `{}` both have the name `{}`: name one yourself, `other = \"{}\"`",
                        known.local, term.local, term.ident, term.local
                    )
                };
                return Err(Error::new(term.ident.span(), problem));
            }
        }
        Ok(Ontology { attributes, vis, module, namespace, terms })
    }
}

impl Parse for Term {
    fn parse(input: ParseStream) -> Result<Self> {
        let docs = input.call(Attribute::parse_outer)?;
        if let Some(other) = docs.iter().find(|attribute| !attribute.path().is_ident("doc")) {
            return Err(Error::new(other.span(), "a term takes doc comments only"));
        }
        if input.peek(LitStr) {
            let text: LitStr = input.parse()?;
            let ident = rust_name(&text.value(), text.span())?;
            return Ok(Term { docs, ident, local: text.value() });
        }
        let name = input.call(Ident::parse_any)?;
        if input.peek(Token![=]) {
            input.parse::<Token![=]>()?;
            let text: LitStr = input.parse()?;
            return Ok(Term {
                docs,
                ident: rust_name(&name.unraw().to_string(), name.span())?,
                local: text.value(),
            });
        }
        let local = name.unraw().to_string();
        Ok(Term { docs, ident: rust_name(&local, name.span())?, local })
    }
}

/// The names that every module has besides those of its terms.
const RESERVED: [&str; 3] = ["ns", "NAMESPACE", "ONTOLOGY"];

/// The term as a Rust name: what cannot be in a name is `_`, a digit in front gets one before it, and
/// a word that means something else gets one after it.
fn rust_name(term: &str, span: Span) -> Result<Ident> {
    let fits = |(index, c): (usize, char)| {
        let start = index == 0 && !c.is_numeric();
        c == '_' || if start { unicode_ident::is_xid_start(c) } else { unicode_ident::is_xid_continue(c) }
    };
    let mut name: String =
        term.chars().enumerate().map(|(index, c)| if fits((index, c)) { c } else { '_' }).collect();
    if name.starts_with(|c: char| c.is_numeric()) {
        name.insert(0, '_');
    }
    if RESERVED.contains(&name.as_str()) || syn::parse_str::<Ident>(&name).is_err() {
        name.push('_');
    }
    let mut ident = syn::parse_str::<Ident>(&name).map_err(|_| {
        Error::new(span, format!("`{term}` gives no name for a constant: write `name = \"{term}\"`"))
    })?;
    ident.set_span(span);
    Ok(ident)
}

fn is_name(name: &str) -> bool {
    name.split(['-', '_'])
        .all(|word| !word.is_empty() && word.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit()))
}

fn is_prefix(text: &str) -> bool {
    text.starts_with(|c: char| c.is_ascii_alphabetic())
        && !text.ends_with('.')
        && text.chars().all(|c| c.is_ascii_alphanumeric() || "_.-".contains(c))
}

impl Ontology {
    pub fn expand(&self) -> Result<TokenStream> {
        const KEYS: [&str; 5] = ["name", "package", "suggested_prefix", "data", "crate"];
        let Ontology { attributes, vis, module, namespace, terms } = self;
        let mut krate = quote!(::linked_core);
        let mut package = None;
        let mut name = module.unraw().to_string();
        let mut name_span = module.span();
        let mut prefix = quote!(::core::option::Option::None);
        let mut files = Vec::new();
        for setting in settings(attributes, "ontology")? {
            let key = &setting.key;
            match key.to_string().as_str() {
                "name" => {
                    name = setting.text()?;
                    name_span = setting.value()?.span();
                }
                "package" => {
                    package = Some(setting.value()?.clone());
                }
                "crate" => {
                    let value = setting.value()?;
                    krate = quote!(#value);
                }
                "suggested_prefix" => {
                    let value = setting.text()?;
                    if !is_prefix(&value) {
                        return Err(Error::new(
                            setting.value()?.span(),
                            "a prefix is a letter, then letters, digits, `_`, `-` and dots that are not at the end",
                        ));
                    }
                    prefix = quote!(::core::option::Option::Some(#value));
                }
                "data" => {
                    for file in setting.list()? {
                        as_text(file)
                            .ok_or_else(|| Error::new(file.span(), "a data file is named by a string"))?;
                        files.push(file.clone());
                    }
                }
                _ => return Err(unknown(key, &KEYS)),
            }
        }
        if !is_name(&name) {
            return Err(Error::new(
                name_span,
                format!(
                    "`{name}` is no name for an ontology: lowercase letters and digits, in words joined by `-` or \
                     `_`; give one with `#[ontology(name = \"…\")]`"
                ),
            ));
        }
        let package = match package {
            None => crate_package(&krate),
            Some(name) if as_text(&name).is_some() => quote!(#krate::Package::new(#name)),
            Some(package) => quote!(#package),
        };
        let base = namespace.value();
        if base.is_empty() {
            return Err(Error::new(namespace.span(), "an ontology needs a namespace"));
        }
        let kept = attributes.iter().filter(|attribute| !attribute.path().is_ident("ontology"));
        let constants = terms.iter().map(|Term { docs, ident, local }| {
            let iri = format!("{base}{local}");
            let title = docs.is_empty().then(|| {
                let text = format!("`{iri}`");
                quote!(#[doc = #text])
            });
            quote! {
                #title
                #(#docs)*
                #[allow(non_upper_case_globals, dead_code)]
                pub const #ident: #krate::Iri = #krate::Iri::from_static(#iri);
            }
        });
        let idents = terms.iter().map(|term| &term.ident);
        // The paths are relative to the file with the declaration, so the caller's tokens name them.
        let texts = files.iter().map(|file| quote!(#krate::DataFile::of(#file, ::core::include_str!(#file))));
        Ok(quote! {
            #(#kept)*
            #vis mod #module {
                /// The IRI that every term starts with.
                #[allow(dead_code)]
                pub const NAMESPACE: &::core::primitive::str = #base;

                /// The term with this name, also when it is not listed here.
                #[allow(dead_code)]
                pub fn ns(local_name: &::core::primitive::str) -> #krate::Iri {
                    #krate::Iri::new(::std::format!("{NAMESPACE}{local_name}"))
                }

                #(#constants)*

                /// The ontology as a whole, to register it.
                #[allow(dead_code)]
                pub const ONTOLOGY: #krate::Ontology = {
                    const __TERMS: &[#krate::Iri] = &[#(#idents),*];
                    const __DATA: &[#krate::DataFile] = &[#(#texts),*];
                    #krate::Ontology::of(#package, #name, NAMESPACE, #prefix, __TERMS, __DATA)
                };
            }
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_term_has_the_closest_rust_name() {
        for (term, name) in [
            ("name", "name"),
            ("3DModel", "_3DModel"),
            ("yield", "yield_"),
            ("type", "type_"),
            ("Self", "Self_"),
            ("ns", "ns_"),
            ("ISO639-2", "ISO639_2"),
            ("a.b", "a_b"),
            ("_", "__"),
        ] {
            assert_eq!(rust_name(term, Span::call_site()).expect(term), name);
        }
        assert!(rust_name("", Span::call_site()).is_err());
    }

    /// The names that the contract gives, but for its words that are free in Rust.
    #[test]
    fn the_names_are_those_of_the_contract() {
        let contract = std::env::var("LINKED_CONTRACT_DIR")
            .unwrap_or_else(|_| concat!(env!("CARGO_MANIFEST_DIR"), "/../../contract").to_owned());
        let Ok(file) = std::fs::read_to_string(format!("{contract}/cases/ontologies/ontologies.names.json"))
        else {
            return println!("this version of the contract has no names of ontologies");
        };
        let file: serde_json::Value = serde_json::from_str(&file).expect("JSON");
        let texts = |value: &serde_json::Value| -> Vec<String> {
            let texts = value.as_array().into_iter().flatten();
            texts.map(|text| text.as_str().expect("a text").to_owned()).collect()
        };
        for case in file["cases"].as_array().expect("cases") {
            let terms = texts(&case["names"]);
            let names: Vec<_> = terms
                .iter()
                .map(|term| rust_name(term, Span::call_site()).expect(term).to_string())
                .collect();
            for (own, wanted) in names.iter().zip(texts(&case["named"])) {
                let reserved = wanted.strip_suffix('_').is_some_and(|word| word == own);
                assert!(*own == wanted || reserved, "{}: {own}, not {wanted}", case["id"]);
            }
            for clash in case["clashes"].as_array().into_iter().flatten() {
                let same = texts(&clash["localNames"]);
                let same: Vec<_> = same
                    .iter()
                    .map(|term| rust_name(term, Span::call_site()).expect(term).to_string())
                    .collect();
                let reserved = same[0] == "class";
                assert!(reserved || same.iter().all(|name| *name == same[0]), "{}: {same:?}", case["id"]);
            }
        }
    }
}
