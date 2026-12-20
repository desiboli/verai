---
paths:
  - "apps/web/**"
  - "packages/ui/src/**"
  - "apps/backend/**"
---

# Performance budget and measurement

How fast Verai must be, what is measured and how, and what speed may never cost. The budgets are proposals in the design doc (§7.18), and measurement during the pilot calibrates them. The metrics come from §7.12, the document engine's figures from §7.7 and AI cost from §7.8. A budget changes here, together with the measurement behind the change, never in code alone.

## Budgets

- Common views in the web app respond within 300 ms at p95, measured in the browser from the user's action until the view shows its content. The common views are:
  - the project overview
  - a business relationship's tabs
  - a review run with its check results
  - a finding with its evidence, including moving between findings with J and K
- A submission of 30 pages is read and structured within 5 minutes, from upload until every document is done or flagged for review.
- A review run is done within 10 minutes, from its start until it has a final status.
- A new organization's first review run goes first in the queue, because it decides the impression in onboarding. With the budgets above, it can take up to 15 minutes from upload.
- AI has a cost budget per review run and per organization. CostCheck, which NCC uses today, costs 20 000 kr a month per project, and Verai's review must hold up against that. The limits are not set yet. When they are, each lives in one named setting in the backend config, never as a number inside a condition (`coding-standards.md`).
- The volume is moderate: hundreds of invoices per customer and month, which means thousands of pages. The bottlenecks are OCR time and the language model's limits, not the database, so optimize those first.

## What speed may never cost

- Precision beats coverage (`AGENTS.md`). A check that a timeout or a budget cuts short ends as a technical error with its reason, never as passed.
- Never skip evidence validation, the rotation check or the table structure check to save time.
- A change that makes reading faster also changes what Verai reads, for example a lower OCR resolution or fewer TableFormer passes. It needs the full evaluation, just like a Docling upgrade (`testing.md`).
- A cache key includes everything that shaped the cached value, and no cache is shared between organizations.
  - A model answer is cached on a hash of its input, its model, its prompt version and its schema version, within one organization.
  - A shared cache would reveal that another customer has the same document.
- A review run freezes what it used (`architecture.md`), so no cache or materialized view may change the outcome of a run that has finished.

## Backend

- Keep the number of database queries per request small and fixed: listing 50 rows takes as many queries as listing one. Load related rows in one query, never one query per row. Each round trip to Neon costs 1–2 ms from Frankfurt, so ten of them are noticeable (design doc 7.19).
- Page every list with a cursor and a capped `limit` (`backend.md`). Never return a whole collection.
- Indexes, query plans and the materialized reconciliation follow `database.md`. Search stays on Postgres full text: never add a search engine or a vector database to gain speed (design doc §11).
- A request never waits for document reading or a model call. That work runs in a workflow, and the request answers `202` with a status resource (`backend.md`).
- Each organization has its own concurrency limit in the workers, so one large customer can't starve the others.
- In the MVP, each worker pool has a fixed number of instances, tuned by measurement. Don't build autoscaling until a measurement shows it is needed.

## Document engine and AI

- The POC sets the reference figures. A 2-page digital document took 1–6 s to read, and 5 pages that all needed OCR took 35–45 s on 14 cores.
- A Cloud Run instance has at most 8 vCPU and 32 GiB. Split long documents by page range across instances, and have long activities send heartbeats.
- Send a model normalized text with element ids by default. Add page images only where the evaluation shows a task needs them, since they cost more.
- Choose the model per task through the evaluation: Opus where the interpretation needs it, and smaller models for classification and extraction.
- Use the provider's prompt cache as well as the answer cache above.
- Store each model call's tokens, latency and cost on its call record. Calculate the cost of a review run by adding up those records, from day one.

## Web app

- Keep route-based code splitting on: `autoCodeSplitting: true` in `apps/web/vite.config.ts`. Load a heavy dependency such as PDF.js only in the route that uses it, never in the entry chunk. When you add a dependency, check the chunk sizes in the `pnpm run build` output.
- The document viewer renders only the pages near the viewport, never the whole document. PDF.js parses the file in its web worker, off the main thread.
- Poll a status resource only while the operation runs. Stop at its final status, pause while the tab is hidden, and keep the interval in one named constant.
- Never show a decision, correction or confirmed term as saved before the server has answered. The server owns history (design doc 5.3), so speed never comes from guessing at its answer.
- Add memoization, virtualization or a client cache only when a measurement shows the need (`coding-standards.md`).

## Measuring

- Back every claim that something got faster or slower with numbers from before and after the change, and say how they were taken.
- In staging and production, measure with OpenTelemetry (design doc 7.12), which isn't added yet.
  - A trace follows a call from the browser through the API and the workflow to each activity and model call.
  - Telemetry goes over OTLP to Cloud Monitoring and Cloud Trace in the EU.
  - Ask before you send telemetry anywhere else, because whoever receives it becomes a sub-processor (`security.md`).
- These are the metrics:
  - the backlog of each task queue, which is the scaling signal
  - failed workflows and activities
  - processing time per page
  - the distribution of OCR and extraction confidence
  - model calls per organization and review run: tokens, latency and cost
  - the p95 of the common views
  - review time: how long a reviewer spends on a month's submissions, which should be at most half the time of a manual review (design doc 3.2)
  - the share of findings per decision type, as a signal of precision
- Alert on failed workflows above a threshold, growing queues, authentication errors and cost anomalies.
- Metrics, traces and logs carry ids, never document content, file names or personal data (`security.md`).
  - Keep metric attributes low-cardinality, such as organization, queue, task and model.
  - Put document and review run ids on spans and logs instead.
- Measure locally, on synthetic data of realistic size, such as a 30-page submission that includes scanned pages, or a review run with many check results:
  - **Web:** build with `pnpm run build`, serve the build with `vp run --filter web serve`, and record a performance trace with the Chrome DevTools MCP. The dev server's numbers are not representative.
  - **Workflows:** read each activity's duration from its Temporal history.
  - **Document engine:** measure processing time per page on the synthetic corpus, digital and scanned pages separately, and compare it with the POC figures above.
  - **AI:** take latency and cost per task from the AI evaluation (`testing.md`), never from a single call.
- Never attach a browser trace, a HAR file or a heap snapshot from production to an issue or a pull request. They hold tokens, presigned URLs and document content.
- Tests never assert on wall-clock time, which varies from machine to machine. Instead, test what is deterministic:
  - that the number of database queries for a request is the same for 1 row as for 50
  - the number of model calls in a review run
  - that a check cut short by a timeout or a budget never ends as passed

## Before and after a change that can affect a budget

- Before: work out which budget the change affects. Measure its current value in the same way you will measure it afterwards.
- After:
  - measure again in the same way, and put both numbers and the method in the report (`docs/definition-of-done.md`)
  - if a budget is exceeded, say so. Don't loosen a budget to make the change pass: ask before you change one.
  - if you could not measure, say so
