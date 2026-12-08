# Pre-publication validation

**Date:** 8 December 2026, Asia/Almaty  
**Tested source commit:** `ef0b0228ae743425c790d3e001bdbdb537bc9fd3`  
**Scope:** Integrated UI fixes, regression tests and final-exam documentation, with the existing Manager clock change from `ef77c13` preserved.

## Results

| Check | Result |
|---|---|
| Frontend suite | 36 files; 192 passed, 0 failed, 0 skipped |
| Backend suite | 18 files passed, 2 integration files skipped; 284 cases passed, 20 skipped, 0 failed |
| Backend and frontend typecheck | Passed through the root typecheck script |
| Backend and frontend production build | Passed through the root build script |
| Qualification preview component cases | All 8 enabled and passing |
| Patient cancellation component cases | Original 3 and repaired 4 passing |
| Public export credential-pattern review | No credential findings in selected publication files |

The test run used a non-working local test database URL and an empty `SPRINT4_DATABASE_URL`, `RESEND_API_KEY` and `GROQ_API_KEY`. It did not connect to an application/production database or send provider messages. The 20 skipped cases are the two opt-in PostgreSQL suites; no qualification or cancellation case is skipped.

```sh
DATABASE_URL='postgresql://test:test@127.0.0.1:1/test' \
SPRINT4_DATABASE_URL= RESEND_API_KEY= GROQ_API_KEY= \
NODE_OPTIONS=--no-experimental-webstorage npm test
npm run typecheck
npm run build
```

The host used Node 26.11.1. The command disables its native webstorage so jsdom supplies localStorage. The application Dockerfiles target Node 22; no dependency or project configuration was changed for this host-specific flag.

## Test recovery and change scope

Qualification tests now stub fetch and blob URL browser APIs, use the iframe title, and assert PDF/image/download/error/close/cleanup behavior through the real dialog. The skipped-test explanation about a portal was incorrect: AdminDialog renders directly, and screen queries can inspect document.body. Cancellation tests wait for initial rendering with real timers, then advance only the ten-second cancellation delay asynchronously. They cover the deadline, submitted reason, failed-request recovery, duplicate prevention and refreshed Cancelled/Upcoming state. Password tests use the correct input-element type.

The published application changes preserve password input during visibility toggles, remove doctor favorites and replace the walk-in form with its confirmation. The existing cancellation, receipt and qualification implementations were not replaced merely to satisfy tests. The directory regression test verifies the active-city query branch; it is not a database data repair.

## Evidence limits and submission relationship

These are local automated checks. They do not establish production deployment, PostgreSQL integration at this revision, actual inbox delivery, a native PDF viewer, an actual download/print dialog or visual layout at browser viewports. All six originally reported user-facing issues are not certified resolved solely by these counts.

The final report and submission exports retain the fully migrated PostgreSQL baseline from 7 December at `1027739` and distinguish it from later local evidence. This later publication record supplements that baseline; it does not rewrite it. The documentation-only commit adding this record does not change the tested application or test source.

Private credential-bearing Sprint 6 submissions, .claude configuration and unrelated untracked submission files were excluded from publication. Existing work was preserved locally.
