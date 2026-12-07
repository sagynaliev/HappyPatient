# HappyPatient Final Exam — Export Check Report

**Generated:** 2026-12-07 19:10:16 (Asia/Almaty)
**Status:** REVIEW DRAFT — Not for submission

---

## Tool versions

| Tool | Version |
|---|---|
| python-docx | 1.2.0 |
| reportlab | 5.1.3 |
| Pillow | 13.0.0 |
| Python | 3.15.2 |

---

## Files generated

| File | Size | Notes |
|---|---|---|
| `HappyPatient-final-exam-draft.pdf` | 2,743,083 bytes (2.62 MB) | WITHIN 20 MB limit |
| `HappyPatient-final-exam-draft.docx` | 2,408,004 bytes (2.30 MB) | — |
| `export-check.md` | (this file) | — |

---

## PDF page count

44 pages

---

## Font used

Times New Roman (embedded via TTFont):
- Regular: /System/Library/Fonts/Supplemental/Times New Roman.ttf
- Bold: /System/Library/Fonts/Supplemental/Times New Roman Bold.ttf
- Italic: /System/Library/Fonts/Supplemental/Times New Roman Italic.ttf
- Bold Italic: /System/Library/Fonts/Supplemental/Times New Roman Bold Italic.ttf

Monospace (code blocks): Courier (built-in ReportLab)

---

## Architecture diagrams included

| File | Source dimensions | Used as |
|---|---|---|
| `03-system-architecture-print.png` | 1526x1035 | Figure 3.1 — system container diagram (included) |
| `03-app-components-print.png` | 1880x268 | Figure 3.2 — application component layers (included) |
| `03-booking-flow-print.png` | 1984x2112 | Figure 3.3 — booking and check-in sequence (included) |
| `04-data-model-essential.png` | 2384x999 | Figure 4.1 — essential ER diagram (19 models) (included) |
| `04-er-user-domain.png` | 997x1346 | Figure 4.2 — user domain ER panel (included) |
| `04-er-scheduling-domain.png` | 1584x1719 | Figure 4.3 — scheduling domain ER panel (included) |
| `04-er-clinical-domain.png` | 914x822 | Figure 4.4 — clinical domain ER panel (included) |
| `04-er-pricing-reference-domain.png` | 1414x1589 | Figure 4.5 — pricing/reference domain ER panel (included) |
| `04-er-visit-treatment-domain.png` | 212x787 | Figure 4.6 — visit treatment domain ER panel (included) |

---

## Screenshots included

| File | Used as |
|---|---|
| `search-patient-results-1366x768.png` | Figure 5.1 — patient doctor search, desktop (included) |
| `search-patient-results-390x844.png` | Figure 5.2 — patient doctor search, mobile (included) |
| `search-patient-filtered-1366x768.png` | Figure 5.3 — search filtered by specialty (included) |
| `booking-confirmation-1366x768.png` | Figure 5.4 — booking confirmation (UI-DEF-03 visible) (included) |
| `doctor-profile-practice-view-1366x768.png` | Figure 5.5 — practice address view (included) |
| `doctor-profile-practice-error-390x844.png` | Figure 5.6 — practice address failed save (UI-DEF-01) (included) |
| `doctor-profile-verification-rejected-1366x768.png` | Figure 5.7 — verification rejected state (included) |
| `manager-appointments-1366x768.png` | Figure 5.8 — manager appointments (UI-DEF-02 visible) (included) |
| `front-desk-specialty-1366x768.png` | Figure 5.9 — front desk specialty filter (included) |

---

## Content sections

| Section | Included |
|---|---|
| Cover page | Yes — title, subtitle, branch, commit, date, draft label, evidence classification |
| 1 — Requirements Specification | Yes — backlog status note, US01-US30 table (30 rows), FR groups, NFR, transition requirements, open decisions |
| 2 — Main Features | Yes — Patient (13 stories), Doctor (7), Manager (8), Front Desk (4), AI Assistant note, Parking conflict |
| 3 — System Architecture | Yes — container diagram (Fig 3.1), boundary table, component layers (Fig 3.2), identity/auth text, booking flow (Fig 3.3), 5 omitted Notes as note box, background workers, deployment config |
| 4 — Data Modeling | Yes — schema baseline, essential ER (Fig 4.1), enum inventory (7 enums), 5 domain panels (Figs 4.2-4.6), key design patterns |
| 5 — UI Design | Yes — design approach, screen inventory (16 rows), 9 screenshots (Figs 5.1-5.9) with synthetic-data captions, proposed usability protocol, browser acceptance (9 scenarios/15 rows/13 passed/2 failed), UI defects (5 entries) |
| 6 — Development | Yes — inspection metadata, frontend stack, backend stack, 5 key patterns with code snippets, local setup (8 steps), env var tables (Required/Server defaults/Optional/Scheduler/Testing) |
| 7 — Testing | Yes — test inventory, validated baseline (151 frontend/268 backend/20 PostgreSQL acceptance), database environment, limitations, historical counts, practice-address persistence, browser acceptance summary, remaining gaps |
| 8 — Maintenance | Yes — M1 (external scheduler, High), M2 (Parking scope, Medium), M3 (profile persistence, Low) |
| Appendix A | Yes — 16 open questions/gaps; items 13 and 14 show RESOLVED status |

---

## Images that could not be embedded

None — all 18 image files confirmed present before generation.

---

## Content truncated or skipped

None. All 30 US rows included. All 6 FR groups included. All 7 enums included.
All 16 screens in inventory. All 9 browser acceptance scenarios. All 5 UI defects.
All 16 open questions in Appendix A.

---

## Diagram rendering note

Architecture and ER diagrams were pre-rendered to PNG using `@mermaid-js/mermaid-cli` v11.4.0
(see `architecture/rendered/validation.md` for full rendering validation report).

The booking flow diagram (Fig 3.3) source had 5 `Note` statements removed before rendering
due to a parser error in mermaid-cli 11.4.0 and 12.2.0 (observed: `Expecting '()', 'SOLID_OPEN_ARROW'
... got 'NEWLINE'` after `Note over X, Y:` followed by an arrow from participant X or Y).
The 5 omitted Notes and their explanations are documented in:
- `architecture/rendered/03-booking-flow-notes.md`
- Included in this document as a note box after Figure 3.3 (Section 3.4)

---

## Limitations

1. **REVIEW DRAFT only.** Not a final formatted submission document.
2. **Times New Roman embedded** — PDF embeds TNR via TTFont from macOS system fonts.
3. **Mermaid source not rendered in-document** — Mermaid code blocks in final-report.md are not
   rendered here; pre-rendered PNGs are used instead.
4. **No running headers.** Footer shows draft label and page number only.
5. **DOCX landscape sections not inserted** — the app-components diagram (very wide) is included
   in portrait section at reduced width in the DOCX; a true landscape section break would require
   manual DOCX editing.
6. **Human usability and prototype not demonstrated** — this is a known open requirement gap,
   not a document generation limitation.
7. **PostgreSQL 18.6 tested** (not Docker Compose target PostgreSQL 16).

---

## Critical accuracy assertions

- Frontend test count: **151 passed**, 0 failed, 0 skipped (VALIDATED at HEAD 1027739) ✓
- Backend test count: **268 passed** (including 20 PostgreSQL acceptance cases), 0 failed, 0 skipped (VALIDATED) ✓
- PostgreSQL version used in validation: **18.6** (not 16) ✓
- Two browser acceptance failures: **BA-05** (practice address error visibility) and **BA-08** (Manager appointments overflow) ✓
- Human usability: **NOT conducted** ✓
- Prototype: **NOT found** ✓
- Backlog approval: **NOT done** (US01-US30 are DRAFT) ✓
- Profile save-and-reload (profile endpoint): **NOT established** ✓

---

*Status: {DRAFT_LABEL}*
