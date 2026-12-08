# Current Validation Baseline

## Baseline and scope

Inspection and validation date: 2026-12-07 (+0500). Git baseline was captured at 17:35:12; checks ran from 17:36 through 17:38.

- Branch: `sprint4-6-and-cleanup`
- HEAD: `1027739402ceb9d98d85d2c0a23445e6a52f7899`
- Node.js `v24.21.0`; npm `11.19.0`; PostgreSQL `18.6`; Prisma CLI `6.19.3`.
- Results are working-tree results. At baseline, there were no unstaged tracked changes and application source matched HEAD. Five unrelated files were already staged: `.claude/launch.json`, `submissions/HANDOFF.md`, `submissions/demo-script-sprint5-6.md`, `submissions/user-stories.tsv`, and `submissions/user-stories.xlsx`. `docs/final-exam/` was already untracked; its `testing/` directory did not yet exist.
- No dependencies were installed, no files were staged or committed, and no application server was started. Builds wrote their normal ignored output.

The frontend test script runs `vitest run` with jsdom and `frontend/src/testSetup.ts`. The backend test script runs `vitest run`. Both PostgreSQL integration files are opt-in via `SPRINT4_DATABASE_URL`; their setup uses that value as `DATABASE_URL`.

## Results

| Check | Result | Exit |
|---|---:|---:|
| Frontend tests | 33 files; 151 passed, 0 failed, 0 skipped | 0 |
| Backend tests, including PostgreSQL acceptance | 18 files; 268 passed, 0 failed, 0 skipped | 0 |
| Frontend typecheck | Passed | 0 |
| Backend typecheck | Passed | 0 |
| Frontend production build | Passed | 0 |
| Backend production build | Passed | 0 |
| Disposable-database migrations | 25 applied; schema up to date | 0 |

## Later locally reported working-tree run

The project owner also confirmed a later local run with the following reported results:

| Check | Reported result |
|---|---|
| Frontend tests | 162 passed |
| Backend tests | 259 passed; 20 database-dependent tests skipped |
| Frontend typecheck | Passed |
| Backend typecheck | Passed |
| Frontend production build | Passed |
| Backend production build | Passed |

The reported run included a pre-existing uncommitted doctor-directory test. This documentation does not attribute the 162/259 counts to a clean commit or to a repeatable clean-commit baseline. No application tests, migrations or live database checks were rerun while adding the usability study; the owner-confirmed counts are retained as working-tree evidence only.

Commands and sanitized runner summaries are in [logs/02-test-results.log](./logs/02-test-results.log) and [logs/03-typechecks-builds.log](./logs/03-typechecks-builds.log).

## PostgreSQL evidence

Docker was unavailable. Existing PostgreSQL 18.6 server binaries were used to initialize a new temporary cluster under `/tmp/happypatient-pg-20261207-1735`, listening only on `127.0.0.1:55439`, and a fresh `hp_validation_20261207` database. The cluster used trust authentication only for the disposable local test role. No seed script was run. The existing migrations were applied only to this database; `prisma migrate status` reported all 25 migrations applied and the schema up to date.

Both `DATABASE_URL` and `SPRINT4_DATABASE_URL` were explicitly set to that database for the backend suite, and prior database URL values were unset. The integration suites created synthetic fixtures. This is real PostgreSQL persistence evidence on a disposable local database, not evidence from a hosted or production database. After validation, the cluster was stopped and its temporary directory removed.

The opt-in integration suites contributed 20 passing cases: 15 in `completion.integration.test.ts` and 5 in `sprint4.integration.test.ts`. The source suite title “30-story acceptance” is not proof that all 30 stories have independent acceptance coverage.

## Practice-address coverage

The database-backed test at [completion.integration.test.ts](../../../backend/src/completion.integration.test.ts#L57) saves a custom practice address, then reads it through the public doctor-search endpoint and checks the street address. The test at [completion.integration.test.ts](../../../backend/src/completion.integration.test.ts#L75) changes the doctor's practice after booking and checks that the booked appointment retains its recorded office and charge.

The current integration suite does **not** reload the doctor's profile after saving and assert that the current practice address is returned by that profile endpoint. The frontend cases in [DoctorPracticePage.test.tsx](../../../frontend/src/pages/DoctorPracticePage.test.tsx#L57) mock both the profile fetch and `updateLocation`; they verify UI behavior, not database persistence. Therefore, a direct profile save-and-reload workflow is not established by this run.

## Limitations

- Database acceptance used a newly created local PostgreSQL database only. Hosted/production persistence and deployment configuration were not tested.
- Passing suites do not independently verify every US01–US30 story, every UI acceptance criterion, or human usability.
- The address test coverage above verifies a database-backed search read after save and historical booking snapshots, but not a fresh doctor-profile read after save.
- Browser checks, hosted-service checks, lint, and manual usability checks were not run as part of this validation request.

See [logs/00-baseline.log](./logs/00-baseline.log) for the captured Git state and [logs/01-database.log](./logs/01-database.log) for isolated database setup and cleanup evidence.

## Documentation revision 8 December

The report now records one anonymized participant (P1) performing Patient, Doctor, Manager and Front Desk tasks. Three situations were assisted; the other performed tasks were completed independently according to the team. This update adds no new application test execution. The actual named baseline cases and QA expectations are mapped in [10-story-test-and-qa-map.md](10-story-test-and-qa-map.md).
