# Evidence gaps and maintenance decisions

**Revision:** 8 December 2026. This list records remaining evidence limits, not requests for an AI agent to sign in or repeat owner-confirmed observations.

## Established facts

- The designated Google Sheet defines US01–US30; the 34-ID TSV/XLSX is historical and includes Parking.
- The Figma design is complete and owner-reviewed, with components; it was created after the working application.
- The owner confirmed all 300 doctors now appear.
- P1 performed all four role workflows in a recorded moderated study. Three situations required help; other performed tasks were independently completed. Reported task times ranged approximately 5–20 seconds.
- IIN accepts exactly 12 ASCII digits; uniqueness is retained. Manager time controls were restored in ef77c13.
- The dated 1027739 baseline passed 151 frontend and 268 backend tests, including 20 PostgreSQL cases after all 25 migrations.

## Remaining evidence

1. Per-story execution logs for the performed usability tasks, P1's prior experience and individual timings were not recorded. Do not infer demographic details or a success percentage.
2. The QA matrix maps actual named tests and expected Given/When/Then scenarios. It does not establish an independent manual replay of every complete story.
3. The release containing the ongoing six UI fixes needs its own verification record after those changes settle. Preserve the dated baseline and working-tree counts separately.
4. Hosted build revision, production scheduler execution, actual inbox delivery and live optional Groq acceptance have no current demonstration in the local evidence.
5. Direct doctor-profile read-after-save is not covered by the database baseline; search readback and historical snapshots are covered.

## Maintenance decisions

- Remove or archive legacy Parking implementation while preserving current US22/US24 exclusion and any historical rows.
- Decide whether optional EX01 should expand beyond Patient-only access.
- Set measurable future performance, accessibility, audit-retention and operational monitoring targets.
- Retain MANAGER @map("ADMIN") unless a separately planned schema migration is useful; it is an established mapping, not a blocker.
