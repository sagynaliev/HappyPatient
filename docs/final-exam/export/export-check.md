# HappyPatient export verification

**Revision:** 9 December 2026, Asia/Almaty  
**Course and group:** SOE 202, 02-P  
**Source:** [final-report.md](../final-report.md), current documentation working tree  
**Source SHA256:** `5a1f4fb96e00320ca371674041589b03478cdd436961cc5ce86c7749490d29ca`

## Deliverables

| File | Size in bytes | Structure |
|---|---:|---|
| [Submission PDF](Project%201%20documentation%20-%2002-P.pdf) | 4,110,861 | 69 pages; below 20 MB |
| [Editable submission DOCX](Project%201%20documentation%20-%2002-P.docx) | 3,536,997 | 945 paragraphs, 15 tables, 31 images |

The stable `HappyPatient-final-exam-draft.pdf` and `.docx` copies are byte-identical to their respective submission-named copies. DOCX pagination was rendered with bundled LibreOffice and contains 68 pages. PDF and DOCX use different pagination engines; their page counts need not be identical.

## Retained export workflow

[export-final-exam.py](export-final-exam.py) rebuilds both formats directly from the current Markdown. Run it with Python containing python-docx, ReportLab, Pillow and pypdf:

```sh
python3 docs/final-exam/export/export-final-exam.py
```

This task used the already-installed Codex bundled Python libraries, bundled LibreOffice for DOCX rendering and Poppler for raster previews. No application services, dependency installation, migration or new application-test run was needed. [generate-core-er.py](generate-core-er.py) retains the source for the selected core ER publication view. Exact generated file metrics are also recorded in [export-manifest.json](export-manifest.json).

## Content and structural checks

- All eight main sections and Appendix A are present; each main section starts on a new page.
- All 4 ordinary code blocks are retained: two TypeScript examples and two shell command blocks. Both shell blocks pass `zsh -n` syntax checking. Simplified TypeScript examples remain explicitly labeled as excerpts.
- Substantive body, table, code and caption text uses Times New Roman 12 pt with single line spacing. Headings are larger; page footers use 10 pt. Wide narrative tables become labelled records rather than tiny text.
- The PDF has 186 HTTP(S) link annotations across 128 destinations and nine section bookmarks. No machine-specific `file://` destinations are embedded. The DOCX also retains clickable hyperlinks.
- The two supplied YouTube links and Supabase project URL are embedded in both formats. The report distinguishes the Supabase HTTPS service endpoint from a PostgreSQL connection string or administration page. These are team-supplied references; the export checks validate embedded destinations, not video playback, video contents or live database connectivity.
- All 291 checked relative references in the principal report, index, readiness, defense guide and story test map resolve. All 22 screenshot source references resolve.
- The canonical, rendered and two embedded booking sequences remain identical, including all five Notes and the check-in transaction block.
- The story QA matrix contains US01 through US30 and 60 actual named test-case references from the dated source baseline. Expected QA scenarios are distinguished from recorded automated execution and human observations.
- Literal PDF font markup, malformed title rules and an extra DOCX blank page were corrected. DOCX table rows are kept together and headers repeat on continuation pages.

## PDF navigation

| Section | PDF start page |
|---|---:|
| 1. Requirements Specification | 2 |
| 2. Main Features | 8 |
| 3. System Architecture | 15 |
| 4. Data Modeling | 19 |
| 5. UI Design | 26 |
| 6. Development | 49 |
| 7. Testing | 56 |
| 8. Maintenance | 67 |
| Appendix A Evidence and remaining limitations | 69 |

## Visual review

The final PDF and DOCX were rendered to page PNGs. Page-layout review covered the complete report, with closer inspection of the cover and new links, booking sequence, core ER view, screenshots and task captions, P1 usability findings, code/setup commands, test mappings and maintenance section. The last DOCX link-formatting correction changed only page 26; that page was reopened and the other 67 page images were pixel-identical to the reviewed render. The DOCX render contains no empty content page. No clipped or overlapping report text was found.

The export includes nine diagram figures and 22 implementation screenshots. The core ER view is a selected eight-model relationship view generated with ReportLab, not a new Mermaid render or a substitute for all 31 declared relations. Five domain panels and the complete ER source retain the detail. Architecture/domain Mermaid assets retain the rendering evidence recorded in [validation.md](../architecture/rendered/validation.md); GitHub's Mermaid renderer was not tested. Dense diagram labels remain available at higher zoom and in their standalone source assets.

## Evidence scope

P1 is one participant performing tasks across four roles. The three assisted situations, independent completion of remaining performed tasks and approximate 5–20-second range are preserved. Individual timings, demographics, quotes and an exact completed per-story human log are not invented.

The fully migrated PostgreSQL test baseline remains 151 frontend and 268 backend passes at commit 1027739 on 7 December, including 20 database cases. Later working-tree results and ongoing six-bug verification are identified separately. Document regeneration does not certify current application tests, deployment, scheduler execution, inbox delivery or resolution of every historical UI finding. No application code was changed by this documentation task. The publication history is retained in Git.


## Presentation link refresh 9 December

The project presentation reference was replaced with the new team-supplied video: [HappyPatient final presentation](https://youtu.be/5mubVBDwuus). The [usability recording](https://youtu.be/oUaJFfbs3Ao) is unchanged. Both PDF presentation annotations and the DOCX hyperlink point to the new destination, with the superseded destination absent from both exports. The report revision date is now 9 December. This refresh changes documentation links and exports only; it is not a new application test run or a review of video contents.

Pixel comparison against the fully reviewed prior export found only cover page 1 changed in each format; the other 68 PDF and 67 DOCX page images are identical. The refreshed cover pages were visually reviewed. PDF pagination remains 69 pages and DOCX pagination remains 68 pages.
