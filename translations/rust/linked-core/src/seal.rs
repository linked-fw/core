/// The argument of a method that only this crate can implement or call: the type has no name
/// outside of it. A trait with such a method is for use, and may get more methods later.
#[derive(Clone, Copy, Debug)]
pub struct Seal;
