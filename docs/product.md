# Verai product guide

Verai helps a reviewer check an inbound construction invoice against the agreement and supporting documents before payment. The reviewer decides how to respond. The MVP covers fixed price, cost-plus, unit price and combinations in one agreement.

Start with the [product rules](../AGENTS.md). Use the relevant section of [Verai – designdokument](https://linear.app/verai/document/verai-designdokument-354495db1d3c) for behavior, the approved spec for the slice being delivered, Linear team VER for status and [Figma](https://www.figma.com/design/eygDns2ZWabCPvl3G8zruc) for appearance. Preserve the distinction between proposals and decisions.

## Questions to ask about a review

- Can the reviewer see which checks ran, which lacked data and which failed technically?
- Can they trace a finding to the right source location and follow the calculation back to the charged and agreed values?
- Does the review preserve uncertainty and keep AI suggestions separate from deterministic results?
- Can only the right people see the evidence and record a decision? Can history explain the result later?

Use the [domain names](../.claude/rules/coding-standards.md#naming) and the [module map](architecture.md#repo-mapping). The architecture guide distinguishes the existing scaffold from planned capabilities.
