---
summary: >
  In a nested select a count without a filter is per root row, not per member; ordering takes
  properties only and paging needs one subject; two filtered sizes of a row multiply.
packages: [core]
---

# 123 — Aggregates and order inside a nested select

Source: report 122.

1. **Count per member.** `p.friends.select((f) => ({n: f.friends.size()}))` groups by the root and
   answers one number per person, not per friend.
2. **Nearest first inside a row.** A nested `.orderBy()` takes properties of the member, so "the five
   nearest shops of each district" cannot be written: it needs a computed key, and paging over more
   than one subject (a window per row).
3. **Two filtered sizes in one select** join as a product before the distinct counts. The numbers are
   right; a sub-select per count would cost less on large sets.
4. **Expressions of aggregates in an ungrouped select** (`area(unionAll(…))`) are not grouped by the
   row as a plain aggregate is.
