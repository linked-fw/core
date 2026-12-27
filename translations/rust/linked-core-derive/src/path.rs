//! SPARQL property paths in string literals, read while the program compiles.

use proc_macro2::TokenStream;
use quote::quote;

/// The expression that makes the path, or what is wrong with it.
pub fn parse(text: &str, krate: &TokenStream) -> Result<TokenStream, String> {
    if text.trim().is_empty() {
        return Err("a path cannot be empty".to_owned());
    }
    let whole =
        text.contains("://") && !text.contains(|c: char| "|^*+?()!<>".contains(c) || c.is_whitespace());
    if whole || !text.contains(|c: char| "/|^*+?()!<".contains(c)) {
        return Ok(quote!(#krate::__private::to_path(#text)));
    }
    let mut parser = Parser { rest: text.trim_start(), krate };
    let path = parser.alternative()?;
    if parser.rest.is_empty() {
        Ok(path)
    } else {
        Err(format!("unexpected `{}` in the path", parser.rest))
    }
}

struct Parser<'a> {
    rest: &'a str,
    krate: &'a TokenStream,
}

impl Parser<'_> {
    fn take(&mut self, token: char) -> bool {
        match self.rest.strip_prefix(token) {
            Some(rest) => {
                self.rest = rest.trim_start();
                true
            }
            None => false,
        }
    }

    fn close(&mut self) -> Result<(), String> {
        if self.take(')') {
            Ok(())
        } else {
            Err("expected `)` in the path".to_owned())
        }
    }

    fn alternative(&mut self) -> Result<TokenStream, String> {
        self.several('|', Self::sequence, |krate, parts| quote!(#krate::path::alt([#(#parts),*])))
    }

    fn sequence(&mut self) -> Result<TokenStream, String> {
        self.several('/', Self::unary, |krate, parts| quote!(#krate::path::seq([#(#parts),*])))
    }

    fn several(
        &mut self,
        separator: char,
        part: fn(&mut Self) -> Result<TokenStream, String>,
        join: fn(&TokenStream, Vec<TokenStream>) -> TokenStream,
    ) -> Result<TokenStream, String> {
        let first = part(self)?;
        let mut parts = vec![first];
        while self.take(separator) {
            parts.push(part(self)?);
        }
        Ok(if parts.len() == 1 { parts.remove(0) } else { join(self.krate, parts) })
    }

    fn unary(&mut self) -> Result<TokenStream, String> {
        let krate = self.krate;
        if self.take('^') {
            let path = self.unary()?;
            return Ok(quote!(#krate::path::inv(#path)));
        }
        let path = self.primary()?;
        Ok(if self.take('*') {
            quote!(#krate::path::zero_or_more(#path))
        } else if self.take('+') {
            quote!(#krate::path::one_or_more(#path))
        } else if self.take('?') {
            quote!(#krate::path::zero_or_one(#path))
        } else {
            path
        })
    }

    fn primary(&mut self) -> Result<TokenStream, String> {
        let krate = self.krate;
        if self.take('(') {
            let path = self.alternative()?;
            self.close()?;
            return Ok(path);
        }
        if self.take('!') {
            let items = if self.take('(') {
                let mut items = vec![self.negated()?];
                while self.take('|') {
                    items.push(self.negated()?);
                }
                self.close()?;
                items
            } else {
                vec![self.negated()?]
            };
            return Ok(quote!(#krate::path::none_of([#(#items),*])));
        }
        self.name()
    }

    fn negated(&mut self) -> Result<TokenStream, String> {
        let krate = self.krate;
        if self.take('^') {
            let name = self.name()?;
            return Ok(quote!(#krate::path::inv(#name)));
        }
        self.name()
    }

    fn name(&mut self) -> Result<TokenStream, String> {
        let krate = self.krate;
        if let Some(rest) = self.rest.strip_prefix('<') {
            let (name, rest) = rest.split_once('>').ok_or("expected `>` after an IRI in the path")?;
            self.rest = rest.trim_start();
            return Ok(if name.contains("://") {
                quote!(#krate::__private::to_path(#name))
            } else {
                quote!(#krate::__private::to_path(#krate::path::iri(#name)))
            });
        }
        let end =
            self.rest.find(|c: char| c.is_whitespace() || "/|*+?()^!".contains(c)).unwrap_or(self.rest.len());
        let (name, rest) = self.rest.split_at(end);
        if name.is_empty() {
            return Err("expected a name in the path".to_owned());
        }
        self.rest = rest.trim_start();
        Ok(quote!(#krate::__private::to_path(#name)))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn read(text: &str) -> String {
        match parse(text, &quote!(k)) {
            Ok(tokens) => tokens
                .to_string()
                .replace([' ', '"'], "")
                .replace("k::__private::to_path", "")
                .replace("k::path::", ""),
            Err(problem) => format!("error: {problem}"),
        }
    }

    #[test]
    fn reads_every_form() {
        for (text, path) in [
            ("https://example.org/a/b#c", "(https://example.org/a/b#c)"),
            ("ex:name", "(ex:name)"),
            ("ex:a/ex:b", "seq([(ex:a),(ex:b)])"),
            ("ex:a | ^ex:b / ex:c", "alt([(ex:a),seq([inv((ex:b)),(ex:c)])])"),
            ("(ex:a|ex:b)+", "one_or_more(alt([(ex:a),(ex:b)]))"),
            ("^(ex:a/ex:b)*", "inv(zero_or_more(seq([(ex:a),(ex:b)])))"),
            ("!(ex:a|^ex:b)", "none_of([(ex:a),inv((ex:b))])"),
            ("!ex:a", "none_of([(ex:a)])"),
            ("<https://example.org/a>?", "zero_or_one((https://example.org/a))"),
            ("<urn:a>/ex:b", "seq([(iri(urn:a)),(ex:b)])"),
        ] {
            assert_eq!(read(text), path, "{text}");
        }
    }

    #[test]
    fn says_what_is_missing() {
        for (text, problem) in [
            ("(ex:a", "error: expected `)` in the path"),
            ("ex:a/", "error: expected a name in the path"),
            ("ex:a)", "error: unexpected `)` in the path"),
            ("<urn:a", "error: expected `>` after an IRI in the path"),
            (" ", "error: a path cannot be empty"),
        ] {
            assert_eq!(read(text), problem, "{text}");
        }
    }
}
