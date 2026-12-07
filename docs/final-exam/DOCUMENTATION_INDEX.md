# HappyPatient Final Exam — Documentation Index

**Branch:** `chore/final-exam-cleanup`  
**Baseline commit:** `1027739402ceb9d98d85d2c0a23445e6a52f7899` (d3cd26e)  
**Date:** 2026-12-08 (Asia/Almaty)

---

## Authoritative Documents

| Document | Path | Description |
|---|---|---|
| **Final Report (Markdown)** | `docs/final-exam/final-report.md` | Complete final exam report with requirements, architecture, data model, UI evidence, testing, and submission readiness |
| **Final Report (PDF)** | `docs/final-exam/export/HappyPatient-final-exam-draft.pdf` | 40-page rendered PDF (3.94 MiB) — includes all diagrams, screenshots, and link annotations |
| **Final Report (DOCX)** | `docs/final-exam/export/HappyPatient-final-exam-draft.docx` | Editable DOCX export (3.46 MiB) — same content as PDF |
| **Export Check** | `docs/final-exam/export/export-check.md` | Validation record for PDF/DOCX generation |
| **Submission Readiness** | `docs/final-exam/submission-readiness.md` | Checklist of completed and pending items |

---

## Architecture & Data Modeling

| Document | Path | Description |
|---|---|---|
| **System Architecture** | `docs/final-exam/architecture/03-system-architecture.md` | Container diagram, application components, identity/authorization, booking/check-in flow, background jobs, deployment config |
| **Container Diagram (Mermaid)** | `docs/final-exam/architecture/03-system-architecture.mmd` | Standalone Mermaid source for container diagram |
| **Booking Flow Sequence** | `docs/final-exam/architecture/03-booking-flow.mmd` | Canonical sequence diagram (search → book → check-in) with 5 explanatory Notes |
| **Data Model** | `docs/final-exam/architecture/04-data-model.md` | 19 models, 7 enums, 25 migrations, CHECK constraints, pricing specificity, relationship inventory |
| **Data Model ER (Mermaid)** | `docs/final-exam/architecture/04-data-model.mmd` | Standalone Mermaid ER diagram source |

### Rendered Diagram Assets
| Asset | Path |
|---|---|
| Container diagram (print PNG) | `docs/final-exam/architecture/rendered/03-system-architecture-print.png` |
| Container diagram (SVG) | `docs/final-exam/architecture/rendered/03-system-architecture.svg` |
| Application components (print PNG) | `docs/final-exam/architecture/rendered/03-app-components-print.png` |
| Application components (SVG) | `docs/final-exam/architecture/rendered/03-app-components.svg` |
| Booking flow (print PNG) | `docs/final-exam/architecture/rendered/03-booking-flow-print.png` |
| Booking flow (SVG) | `docs/final-exam/architecture/rendered/03-booking-flow.svg` |
| Booking flow (rendered source) | `docs/final-exam/architecture/rendered/03-booking-flow-rendered.mmd` |
| Booking flow Note fix analysis | `docs/final-exam/architecture/rendered/03-booking-flow-notes.md` |
| Essential ER overview (print PNG) | `docs/final-exam/architecture/rendered/04-data-model-essential-print.png` |
| Essential ER overview (SVG) | `docs/final-exam/architecture/rendered/04-data-model-essential.svg` |
| ER domain panels (5 panels, PNG/SVG) | `docs/final-exam/architecture/rendered/04-er-*-domain-print.png` |
| Full ER (supplementary) | `docs/final-exam/architecture/rendered/04-data-model.svg` |
| Rendering validation record | `docs/final-exam/architecture/rendered/validation.md` |

---

## Requirements & Evidence

| Document | Path | Description |
|---|---|---|
| **Requirements Mapping** | `docs/final-exam/requirements/` | Story-to-feature traceability |
| **Open Questions** | `docs/final-exam/evidence/00-open-questions.md` | Unresolved decisions and clarifications |
| **Project Facts** | `docs/final-exam/evidence/00-project-facts.md` | Repository and deployment facts |
| **Testing Evidence** | `docs/final-exam/testing/` | Test runs, acceptance criteria, browser evidence |
| **UI Evidence** | `docs/final-exam/ui-evidence/` | Screenshots, Figma design note, canonical screen/task map |
| **Figma Design Note** | `docs/final-exam/ui-evidence/05-figma-design.md` | Owner-reviewed design confirmation (post-implementation) |
| **Screen/Task Map (CSV)** | `docs/final-exam/ui-evidence/05-figma-task-map.csv` | US01–US30 + EX01 mapped to screens, routes, components, Figma, browser evidence |

---

## Submissions (Course Deliverables)

| Deliverable | Path | Notes |
|---|---|---|
| Sprint 6 Submission (private) | `submissions/sprint6/private/` | **Gitignored** — contains instructor-only credentials |
| Sprint 6 Original | `submissions/sprint6/Project 1_Practice CSS 342_03_ Sprint_6 info_task.pdf` | Original submission (course code CSS 342_03) |
| User Stories (TSV) | `submissions/user-stories.tsv` | 30 core stories US01–US30 + EX01 |
| User Stories (XLSX) | `submissions/user-stories.xlsx` | Spreadsheet format |
| Demo Script | `submissions/demo-script-sprint5-6.md` | Sprint 5–6 demonstration script |
| Handoff Notes | `submissions/HANDOFF.md` | Internal handoff documentation |

---

## Key Corrections Applied (This Branch)

1. **Migration count** — Confirmed 25 migration.sql files (not 24)
2. **Database CHECK constraints** — Added `VisitTreatment.quantity BETWEEN 1 AND 30` and `DoctorApplication.documentSize BETWEEN 1 AND 5242880` from migration `20261205090000_manager_onboarding`
3. **`/api/internal/jobs` integrity claim** — Removed; handler only invokes the three timer jobs, no integrity checks run
4. **Pricing specificity formula** — Corrected to `(nonempty type ? 100 : 0) + (doctor?30:category?20:office?10:0) + typePartCount`; scope priority outranks extra type part
5. **Nginx configuration** — Documented as local Docker Compose only (`/api/` → `http://backend:4000/api/`, `try_files $uri $uri/ /index.html`)
6. **Mermaid ER diagram** — Removed enum pseudo-entities; enums documented in Markdown tables; `IntegrityRun` declared normally; one edge per actual relation
7. **Booking flow sequence** — Restored all 5 Notes near their operations; restored `rect` transaction block; fixed semicolon parser bug (replaced `;` with `,` in Notes)

---

## Rendering Notes

- All Mermaid diagrams rendered with `@mermaid-js/mermaid-cli` v11.4.0 (Node.js 24.21.0)
- Booking flow sequence diagram had a parser bug: semicolons in `Note` text followed by arrows from noted participants caused failures. Fixed by replacing semicolons with commas.
- **GitHub's built-in Mermaid renderer was not tested**; local rendering pipeline validated only
- PDF/DOCX generated via one-off local Python exporter (not in repository); last refreshed 2026-12-07
- Since the final-report.md sequence diagram was corrected in this branch, PDF/DOCX would need regeneration for exact match (exporter not available in repo)

---

## Private / Excluded from Publication

- `submissions/sprint6/private/` — Added to `.gitignore`; contains credential-bearing PDF for instructor only
- `.DS_Store` files — Removed from working tree
- `node_modules/`, `dist/`, `.env*`, `coverage/`, `backend/prisma/dev.db`, `*.tsbuildinfo` — Standard ignores

---

## Verification Commands

```bash
# Verify branch and commit
git branch --show-current
git log --oneline -1

# Verify ignored private submissions
git check-ignore submissions/sprint6/private/

# Check modified files for this task
git status --short

# Validate Mermaid sources locally (requires mermaid-cli)
npx @mermaid-js/mermaid-cli -i docs/final-exam/architecture/03-booking-flow.mmd -o /tmp/test.svg
npx @mermaid-js/mermaid-cli -i docs/final-exam/architecture/04-data-model.mmd -o /tmp/test2.svg
```

---

*Generated as part of `chore/final-exam-cleanup` branch preparation.*