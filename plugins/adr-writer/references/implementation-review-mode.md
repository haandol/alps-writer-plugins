# Implementation review mode

Read this when the deep implementation review selects its mode. Choose from the
changed protected surfaces, actual impact and unresolved risk.

Use `full` when a change touches requirement values or rules, public API or wire
form, schema or persistence, states or transitions, permissions or visibility,
security boundaries, external fallback, concurrency, transactions, resource
lifetime or error semantics; spans bounded contexts or broad modules; is
explicitly requested as full; or cannot be classified clearly.

Use `standard` for localized implementation or reinforcement of an existing
decision that touches none of those surfaces. Implementation size alone does not
force `full`, and a standard request does not override a protected change or an
unclear classification.

Both modes verify the complete ADR implementation and every contract
obligation, keeping the diff as separate change context, and neither passes
missing evidence, a core test gap or an unverified contract/safety premise.
Record the mode and its change/impact evidence once; explanation depth is chosen
afterwards and is not review risk.
