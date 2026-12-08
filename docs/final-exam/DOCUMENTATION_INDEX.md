# HappyPatient documentation index

**Course:** SOE 202 | **Project:** 1 | **Practice group:** 02-P  
**Documentation revision:** 8 December 2026  
**Source/test baseline:** 1027739; later implementation updates d086815 and ef77c13 are identified separately.

## Start here

- [Submission PDF](export/Project%201%20documentation%20-%2002-P.pdf)
- [Editable submission DOCX](export/Project%201%20documentation%20-%2002-P.docx)
- [Final report source](final-report.md)
- [Submission readiness](submission-readiness.md)
- [Latest integrated automated checks](testing/11-publication-validation.md)
- [Export verification](export/export-check.md) and [generated inventory](export/export-manifest.json)
- [Defense guide](../../DEFENSE_GUIDE.md)

## Project videos and hosted data service

- [Project presentation](https://youtu.be/XwNhVQFMreU)
- [Recorded usability session](https://youtu.be/oUaJFfbs3Ao)
- [Supabase project service endpoint](https://ybgdrmbtkabymbhczqhc.supabase.co)

## Eight report sections

| Section | Supporting source |
|---|---|
| Requirements | [Canonical requirements](requirements/01-requirements.md) |
| Main features | [Annotated task list](requirements/02-main-features.md) |
| Architecture | [Architecture explanation](architecture/03-system-architecture.md), [booking sequence](architecture/03-booking-flow.mmd) |
| Data modeling | [Detailed data model](architecture/04-data-model.md), [full ER source](architecture/04-data-model.mmd) |
| UI design | [Figma design note](ui-evidence/05-figma-design.md), [screen/task map](ui-evidence/05-figma-task-map.csv) |
| Development | [Stack and setup](development-maintenance/06-development.md), [Manager time controls](../manager-time-control.md) |
| Testing | [Dated validation](testing/07-current-validation.md), [P1 usability results](testing/08-usability-study.md), [named tests and QA scenarios](testing/10-story-test-and-qa-map.md), [CSV matrix](testing/10-story-test-and-qa-map.csv) |
| Maintenance | [Three planned activities](development-maintenance/08-maintenance.md) |

## Reproduction and evidence

The retained [exporter](export/export-final-exam.py) builds PDF and DOCX from final-report.md. It preserves ordinary code blocks, uses 12 pt substantive text, expands wide tables into readable records and converts published evidence references into commit-pinned GitHub links. [Core ER generation](export/generate-core-er.py) retains the source for the simplified publication view. Full ER and domain assets remain under architecture/rendered/.

Examples of actual ER assets are `04-core-er-readable.png`, `04-data-model-essential.png`, `04-data-model.svg` and `04-er-user-domain.png`. File metrics are generated in export-manifest.json instead of copying stale page counts into this index.

Local application/browser evidence, PostgreSQL evidence, provider mocks and the human study are distinct. No new application test run is implied by document regeneration.

## Private materials

Instructor-only credential submissions remain in the gitignored `submissions/sprint6/private/` directory. Credentials and consent records are not included in the public report; the team-supplied usability video is linked as study evidence. The old 34-ID TSV/XLSX is historical; it is not the canonical final backlog.
