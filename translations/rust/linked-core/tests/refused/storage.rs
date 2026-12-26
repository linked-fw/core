use linked_core::LinkedStorage;

fn main() {
    let tx = LinkedStorage::begin();
    // routing.transactions/nested
    let _ = tx.begin();
}
