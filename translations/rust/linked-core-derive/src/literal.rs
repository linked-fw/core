//! `#[derive(Literal)]`.

use proc_macro2::TokenStream;
use quote::quote;
use syn::spanned::Spanned;
use syn::{DeriveInput, Error, Result};

use crate::attributes::{settings, unknown};

const KEYS: [&str; 4] = ["datatype", "extension", "equals", "crate"];

pub fn literal(input: &DeriveInput) -> Result<TokenStream> {
    if !input.generics.params.is_empty() {
        return Err(Error::new(
            input.generics.span(),
            "a type for literals has no type parameters or lifetimes",
        ));
    }
    let name = &input.ident;
    let mut krate = quote!(::linked_core);
    let (mut datatype, mut extension, mut equals) = (None, None, None);
    for setting in settings(&input.attrs, "literal")? {
        match setting.key.to_string().as_str() {
            "datatype" => datatype = Some(setting.value()?.clone()),
            "extension" => extension = Some(setting.value()?.clone()),
            "equals" => equals = Some((setting.key.span(), setting.text()?)),
            "crate" => {
                let path = setting.value()?;
                krate = quote!(#path);
            }
            _ => return Err(unknown(&setting.key, &KEYS)),
        }
    }
    let Some(datatype) = datatype else {
        return Err(Error::new(
            name.span(),
            "a type for literals says which datatype they have: `#[literal(datatype = …)]`",
        ));
    };
    let equality = match (extension, equals) {
        (Some(extension), Some((_, equals))) => quote! {
            fn equality() -> ::core::option::Option<(&'static #krate::Extension, &'static str)> {
                ::core::option::Option::Some((&#extension, #equals))
            }
        },
        (None, Some((span, _))) => {
            return Err(Error::new(
                span,
                "`equals` names a function of an extension: give `extension = …` too",
            ))
        }
        (Some(extension), None) => {
            return Err(Error::new(
                extension.span(),
                "`extension` says where the function of `equals` is: give that too",
            ))
        }
        (None, None) => TokenStream::new(),
    };
    let own = [quote!(#name), quote!(&#name)];
    Ok(quote! {
        const _: () = {
            impl #krate::Literal for #name {
                type Read = ::core::result::Result<#name, #krate::TypedLiteral>;

                fn datatype() -> ::core::option::Option<#krate::Iri> {
                    ::core::option::Option::Some(::core::convert::Into::into(#datatype))
                }

                fn literal_ast(&self) -> #krate::__private::Ast {
                    #krate::__private::literal_ast(self)
                }

                fn of_literal(literal: &#krate::TypedLiteral) -> ::core::option::Option<Self> {
                    #krate::__private::of_literal(literal)
                }

                #equality
            }

            impl #krate::ListMember for #name {}
            impl #krate::ValueType for #name {
                type Handle<__C: #krate::Cardinality> = #krate::Prop<#name, __C>;
                type Slot = #krate::Literals<#name>;
                type Value = <#name as #krate::Literal>::Read;

                fn value() -> #krate::__private::ValueSpec {
                    #krate::__private::literal_value::<#name>()
                }

                fn handle<__C: #krate::Cardinality>(trail: #krate::__private::Trail) -> Self::Handle<__C> {
                    #krate::__private::literal_handle(trail)
                }
            }

            #(
                impl #krate::expr::Typed for #own {
                    type Kind = #name;
                    fn sealed(_: #krate::__private::Seal) {}
                }

                impl #krate::expr::Operand<#krate::expr::kind::Any> for #own {
                    fn into_ast(self) -> #krate::__private::Ast {
                        #krate::__private::literal_ast(::core::borrow::Borrow::<#name>::borrow(&self))
                    }
                }
                impl #krate::expr::Assignable<#krate::expr::kind::Any> for #own {}

                impl #krate::NodeValue<#krate::Anything> for #own {
                    fn into_data(self) -> #krate::__private::Data {
                        #krate::__private::literal_data(::core::borrow::Borrow::<#name>::borrow(&self))
                    }
                }

                impl<__Slot> #krate::OneOrMore<__Slot> for #own
                where
                    Self: #krate::Storable<__Slot>,
                {
                    fn into_whole(self) -> #krate::__private::Data {
                        #krate::Storable::<__Slot>::into_data(self)
                    }
                }
            )*
        };
    })
}
