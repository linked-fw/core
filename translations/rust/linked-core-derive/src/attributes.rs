use proc_macro2::TokenStream;
use quote::quote;
use syn::parse::{Parse, ParseStream};
use syn::punctuated::Punctuated;
use syn::spanned::Spanned;
use syn::{Attribute, Error, Expr, Ident, Lit, Result, Token};

/// `key` or `key = expression`.
pub struct Setting {
    pub key: Ident,
    pub value: Option<Expr>,
}

impl Parse for Setting {
    fn parse(input: ParseStream) -> Result<Self> {
        // `crate` is a keyword, and a key here.
        let key = input.call(<Ident as syn::ext::IdentExt>::parse_any)?;
        let value = if input.peek(Token![=]) {
            input.parse::<Token![=]>()?;
            Some(input.parse()?)
        } else {
            None
        };
        Ok(Setting { key, value })
    }
}

impl Setting {
    pub fn value(&self) -> Result<&Expr> {
        self.value
            .as_ref()
            .ok_or_else(|| Error::new(self.key.span(), format!("`{0}` takes a value: `{0} = …`", self.key)))
    }

    /// For keys that stand alone; `key = false` takes them back.
    pub fn flag(&self) -> Result<bool> {
        match &self.value {
            None => Ok(true),
            Some(Expr::Lit(literal)) => match &literal.lit {
                Lit::Bool(value) => Ok(value.value),
                other => Err(Error::new(other.span(), "expected `true` or `false`")),
            },
            Some(other) => Err(Error::new(other.span(), "expected `true` or `false`")),
        }
    }

    pub fn text(&self) -> Result<String> {
        let value = self.value()?;
        as_text(value)
            .ok_or_else(|| Error::new(value.span(), format!("`{}` takes a string literal", self.key)))
    }

    pub fn list(&self) -> Result<impl Iterator<Item = &Expr>> {
        match self.value()? {
            Expr::Array(array) => Ok(array.elems.iter()),
            other => Err(Error::new(other.span(), format!("`{}` takes a list: `[a, b]`", self.key))),
        }
    }
}

pub fn as_text(value: &Expr) -> Option<String> {
    match value {
        Expr::Lit(literal) => match &literal.lit {
            Lit::Str(text) => Some(text.value()),
            _ => None,
        },
        _ => None,
    }
}

/// Every setting in the attributes with this name. A key given twice is an error.
pub fn settings(attributes: &[Attribute], name: &str) -> Result<Vec<Setting>> {
    let mut settings: Vec<Setting> = Vec::new();
    for attribute in attributes.iter().filter(|attribute| attribute.path().is_ident(name)) {
        for setting in attribute.parse_args_with(Punctuated::<Setting, Token![,]>::parse_terminated)? {
            if settings.iter().any(|known| known.key == setting.key) {
                return Err(Error::new(setting.key.span(), format!("`{}` is given twice", setting.key)));
            }
            settings.push(setting);
        }
    }
    Ok(settings)
}

pub fn unknown(key: &Ident, known: &[&str]) -> Error {
    Error::new(key.span(), format!("unknown key `{key}`; expected one of: {}", known.join(", ")))
}

/// The package of a declaration that names none: that of the crate, as `package!` says it, or the cargo
/// package.
///
/// A name that is not in the inner block is looked for in the outer one, where it is always there.
pub fn crate_package(krate: &TokenStream) -> TokenStream {
    quote! {
        #krate::__private::package(
            {
                #[allow(unused_imports)]
                use #krate::__private::no_package::*;
                {
                    #[allow(unused_imports)]
                    use crate::*;
                    LINKED_PACKAGE
                }
            },
            ::core::env!("CARGO_PKG_NAME"),
        )
    }
}
