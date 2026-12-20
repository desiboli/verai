# Feature specification

Use the [canonical spec template](../specs/_template.md) for a new file under `docs/specs/`. Keep one authoritative revision. If the approved spec already lives in Linear, link that revision and retain its criterion IDs.

## Synthetic example

`DEMO-MISSING-REPORT` · Revision 1 · Draft for rehearsal only

| ID  | Given                                                      | When            | Observable result                                                                          | Test and synthetic input                                         |
| --- | ---------------------------------------------------------- | --------------- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------- |
| AC1 | A check requires a time report and the submission has none | The review runs | The typed result is not reviewed because data is missing. The calculated amount is absent. | Unit test of the public check with an invoice and no time report |

The web app labels this outcome “Ej granskad – underlag saknas”. Checking that wording belongs in a separate UI test. An unreadable report is a different case with its own outcome.
