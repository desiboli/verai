# Ready to implement

Use this before changing behavior. A direct, unambiguous user request can supply the criteria for a local task. Drafting a spec or investigating a bug can start with partial information.

- **Intent** — Identify who needs the change, the observable outcome, exclusions and the approved issue or spec revision. Resolve conflicts with the relevant design doc section. A proposal still needs a decision.
- **Proof** — Give each criterion a stable ID and a concrete example. Map it to a public interface, a test and synthetic inputs. Include a counterexample that must fail, such as a missing invoice row that must never produce a pass.
- **Impact** — Identify the owning module, existing pattern, contracts and dependencies. For tenant data, name the lowest allowed role and the denial cases. For review results, identify the evidence, calculation and uncertainty rules. For UI, pin the approved frame, state and desktop size.
- **Execution** — Confirm the necessary source material and test environment are available. Inspect the base revision, existing work and any linked PR. Separate existing failures from new regressions. Identify affected [feature IDs](feature-map.json), prior corrections and gaps in coverage.

Report the specific missing decision if it would change behavior, access or scope. Continue independent work. Never substitute invented values or a guessed design. A ready task confers no permission to publish, migrate or deploy.
