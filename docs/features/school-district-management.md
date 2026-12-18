# 彰化縣學區管理 P1

Status: feature branch; staging database validation; not released. P2 existing property matching and P3 append automation are explicitly out of scope.

## Source and review

- 彰化縣國小學區.pdf, 115/05/08 (2026-05-08), 175 school rows.
- 彰化縣國中學區.pdf, 114/01/17 (2025-01-17), 43 school rows.
- Extraction yields 1,099 reviewable clauses; 731 elementary and 368 junior. Each preserves immutable source file, date, page, school, raw school-row text and individual clause. Candidate schools are arrays, not comma-separated DB scalars.
- All imported rules are pending. Mixed and free rules cannot be marked confirmed; split mixed rules into individually reviewed basic/shared rows and deactivate their original rule after verification. Geographic conditions are suggestions from PDF parsing, not an authoritative automated match. Duplicate shared clauses from multiple schools are intentionally retained for provenance; P2 must deduplicate candidate school names.
- No property fields are modified.
- UI: /admin/school-districts, /admin/school-districts/new, /admin/school-districts/[id], /admin/school-districts/import. Filters, editing, activation, review, import preview, row history. Editors read; admins/owners create/update/import and see history. Public and anonymous access denied. Changes use optimistic timestamp checks; atomic DB history trigger. No hard deletion via UI or authenticated grants.
- Source keys make imports insert-only and idempotent, with no overwriting manual edits. For updated official releases use a new date and review old/new differences before disabling prior rules. Imported records remain pending regardless of JSON values.

## Reproducible import

Install Python pdfplumber, then:
```sh
python scripts/extract-school-districts.py 彰化縣國小學區.pdf 彰化縣國中學區.pdf
python scripts/build-school-district-seed.py data/school-districts/changhua-official.json /tmp/school-seed
```
The extractor is configured for these two specific releases, including merged-cell overrides and expected row counts. For new releases review the source/date and update the extractor. After applying the schema migration, use the admin import page to preview/import the JSON (or apply generated SQL batches through an authorized database session). Do not run against production before release approval. For SQL seed runs audit actor is null (system import); UI imports capture auth.uid().
