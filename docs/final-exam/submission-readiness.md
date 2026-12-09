# HappyPatient submission readiness

**Revision:** 9 December 2026, Asia/Almaty  
**Course and group:** SOE 202, 02-P  
**Documentation working branch:** chore/final-exam-cleanup

## Deliverable status

| Item | Status |
|---|---|
| Requirements and Main features | US01–US30 from the designated Sheet; annotated task, problem and behavior for every core story |
| Architecture and data model | Source diagrams, full ER and readable core/domain publication figures; 19 models, 7 enums, 25 migrations |
| UI design | Owner-reviewed Figma design complete, created after implementation; screen/task map and implementation screenshots retained |
| Development | Stack, actual source examples, environment, setup and test commands included in Markdown and exports |
| Human usability | Conducted and recorded with P1 in all four roles; three assisted findings and other performed tasks independently completed; approximate 5–20-second range |
| Automated testing | Dated PostgreSQL baseline recorded, with actual named cases and Given/When/Then scenarios for all 30 stories |
| Maintenance | Three activities with purpose, effort and completion criteria |
| PDF and DOCX | Rebuilt through the retained exporter; exact metrics and validation are in export/export-check.md |

## Evidence limits retained

1. **One-participant study.** P1 used four roles; this is not a four-person sample. Prior experience and individual task timings were not recorded. The performed role workflows are confirmed, but there is no completed per-story execution log or success-rate denominator. Do not invent one.
2. **Dated test results.** The fully migrated PostgreSQL baseline belongs to commit 1027739 on 7 December: 151 frontend and 268 backend passes, including 20 database cases. A later working-tree result of 162 frontend and 259 backend passes skipped 20 database cases and included an uncommitted directory test. Neither count certifies every later change.
3. **QA mapping.** The story matrix lists actual named automated cases, expected scenarios and the coverage limit of each mapping. It is not a fabricated manual pass of all 30 complete scenarios. US05 has database integration evidence rather than a focused isolated review unit test; US26 lacks a dedicated dashboard component test in the baseline.
4. **Hosted operation.** All 300 doctors are owner-confirmed visible. A deployed commit, external scheduler execution and actual email inbox delivery are not established by local mocked/provider tests.
5. **Address readback.** Search read-after-save and booked-place snapshots passed with PostgreSQL. A direct profile endpoint read-after-save case remains a narrow test gap.
6. **Ongoing UI fixes.** The six reported application fixes are being verified separately. Do not mark all six fixed from the aggregate suite count alone.

## Scope decisions

The designated Google Sheet is the final US01–US30 source for this report. The old TSV/XLSX has 34 numeric story IDs and remains historical. Parking is excluded from US22/US24; cleanup of its legacy code is optional maintenance. Manager uses the established MANAGER-to-ADMIN database mapping; that mapping is not an open role defect. EX01 remains optional and Patient-only in current implementation.

## Submission files

Use `export/Project 1 documentation - 02-P.pdf` for the documentation submission and retain the corresponding DOCX for editing. The PDF must stay below 20 MB. The internal HappyPatient-final-exam-draft names remain stable to preserve existing navigation links. The final project video is a separate deliverable; the presentation brief requires the actual usability process to appear in it.


## Submitted service and video links

- [Project presentation video](https://youtu.be/5mubVBDwuus)
- [P1 usability test recording](https://youtu.be/oUaJFfbs3Ao)
- [Supabase project service endpoint](https://ybgdrmbtkabymbhczqhc.supabase.co) (not a database connection string or administration page)

These links were supplied by the project team and are included in the report and exports. Their inclusion does not replace the recorded scope and evidence limits above.
