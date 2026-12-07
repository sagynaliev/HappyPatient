# Open questions and evidence gaps

This list distinguishes unresolved requirements, unverified claims, and unavailable evidence from confirmed source facts. No application behavior was changed or tested during this collection.

## Requirements and story identity

1. **Resolved backlog source:** the project-owner-designated Google Sheet main tab was inspected 2026-12-07. US01–US30 now have sprint, feature, role, wording and acceptance scope from it. This is owner designation, not independent instructor approval.
2. **Old 34-ID backlog:** staged TSV/XLSX files remain historical conflicting sources. They contain 34 IDs, include Parking and use Administrator terminology. No crosswalk or renumbering is fabricated.
3. **EX01 role discrepancy:** the Sheet defines EX01 as Registered user; current assistant endpoint is Patient-only. Confirm scope or implementation alignment.
4. **Front Desk and Manager terminology:** the Sheet includes Front Desk. The stored enum remains `MANAGER @map("ADMIN")`; confirm whether legacy `ADMIN` wording is retained or migrated.
5. **Parking:** designated scope excludes Parking in US22 and US24. Legacy parking code remains a maintenance discrepancy.
6. **Non-functional targets:** the Sheet has feature-level privacy/timing constraints but no numeric NFR/SLO, audit-retention or measurable accessibility targets.

## Hosted doctor count and deployment evidence

7. **300-versus-3:** The 2026-12-07 UI report records an unauthenticated default `GET /api/doctors?timeZone=Asia%2FAlmaty` returning HTTP 200 with three doctors. It also records that a prior report claimed 302 DB records, 301 approved, and 300 API matches without preserving the request, response, database identity, or record-level eligibility. The current backend filters on approval, active category, eligible active location, and inactive office status. The cause of the difference is not established.
8. **Hosted database unavailable:** There is no authorized hosted database access in the evidence reviewed. Therefore the exact hosted doctor rows/count, per-record approval/category/location/office eligibility, database contents, and whether the dataset/build changed cannot be established. Do not infer the cause from a local/mock/seeded dataset.
9. **Live deployment state:** The report records the frontend and API hostnames and one GET response, but this collection did not contact either host. Confirm deployed commit/build and current endpoint result when authorized. Do not treat historical response data as a current deployment check.
10. **Background jobs:** README says a sleeping Render service needs an external scheduler to run reminders/no-show/email jobs on time. Obtain evidence that the production scheduler is configured and executing authenticated jobs; no such current configuration/execution proof was found here.
11. **External providers:** The Assistant is an optional extra and its source requires a configured Groq key; historical report says it was not newly accepted against a live provider. Email provider tests were mocked. Confirm live provider configuration/delivery only through approved non-patient test accounts and synthetic data.

## Persistence, testing, and usability evidence

12. **Current Profile persistence:** The latest Profile address tests/browser checks recorded in the UI report use intercepted synthetic API responses. The report says no disposable `SPRINT4_DATABASE_URL` database was available, so reload persistence for the latest address changes was not checked against a real backend. Existing booking-location snapshots were not independently queried in that latest pass.
13. **Acceptance evidence per story:** The 2026-12-05 report says 20 PostgreSQL acceptance tests passed and gives story-level claims, but it is based on `29dfc88`, not the current HEAD. Obtain the exact run logs, schema/migration version, test commit, and story-to-test crosswalk before representing any story as currently passed.
14. **Test-count conflict:** README reports 268 backend/108 frontend; the 2026-12-05 report reports 268/114. Older reports show 137/68 and 167/68. The latest dated UI report records 33 frontend files/143 tests. These are historical report claims for different baselines, not test results from this evidence collection.
15. **Real persistence vs mocks:** Component tests and later browser checks frequently mock APIs/providers. Identify which rows have real migrated PostgreSQL evidence, which are mocked tests, which are acceptance tests, and which involve external services. Do not treat a mocked API response or test-file presence as persistence evidence.
16. **Human usability study:** The owner-reviewed [Happy Patient D Figma design](https://www.figma.com/design/gz2dT0Qs0gS15JEM2NnuA5/Happy-Patient-D?node-id=6-18) is complete and correct, including the interface and components; the project team confirms it was created after the working application. The UI design documentation and US01–US30/EX01 screen/task map are complete. Human usability testing remains pending: no participant-based study, recruitment, method, or outcomes are documented.
17. **Current release verification:** This collection intentionally did not run typecheck, builds, tests, browser flows, migrations, or a database check. The latest recorded frontend typecheck/build claims are historical. The final exam pack should be refreshed against the exact release commit with the authorized validation plan.

## Source handling and deliverable limits

- The staged `submissions/user-stories.tsv` and `.xlsx`, `HANDOFF.md`, and demo script were not modified. Credentials/account details in project materials are excluded.
- The concurrent `docs/final-exam/architecture/` and `docs/final-exam/ui-evidence/` directories were not written to or reviewed as part of this evidence pack.
- The traceability CSV uses the designated Google Sheet for US01–US30 and separately records implementation/test evidence. It does not treat a Sheet status or implementation result as independent approval; it does not invent or renumber legacy IDs.
