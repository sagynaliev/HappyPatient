# HappyPatient Final Exam — Export Check

**Refreshed:** 2026-12-08 (Asia/Almaty)  
**Source:** `docs/final-exam/final-report.md` (commit f908298)  
**Status:** Refreshed review draft; final human usability evidence remains pending.

## Export workflow

The DOCX and PDF were regenerated from the current Markdown report using a one-off local Python exporter with the already-installed `python-docx`, ReportLab, Pillow and pypdf libraries. No dependencies or application services were installed or run. The exporter was kept outside the repository and removed after validation; no reusable export workflow is present in the repository.

The export incorporates the current owner-reviewed Figma design link and team-confirmed chronology (Figma followed implementation), the canonical screen/task map, the corrected §3.4 booking/check-in sequence and its Notes, existing test/browser evidence, and unresolved findings. The supplied Figma design is owner-confirmed complete and correct; the retained browser screenshots are implementation evidence, not Figma exports. Human usability testing remains pending.

## Outputs and structural checks

| File | Size | Result |
|---|---:|---|
| `HappyPatient-final-exam-draft.docx` | 3,630,135 bytes (3.46 MiB) | Opens; 248 paragraphs, 30 tables, 31 embedded images |
| `HappyPatient-final-exam-draft.pdf` | 4,136,149 bytes (3.94 MiB) | Opens; 40 pages; below 20 MB |

Verified:

- DOCX opens with `python-docx`. Normal style is Times New Roman 12 pt with single line spacing. Table text is 9 pt; captions and footer are smaller.
- PDF opens with `pypdf`; all 40 pages contain extractable text. Body text uses embedded Times New Roman 12 pt with 12 pt leading (single spacing); dense table text is 8.5 pt and captions/footer are smaller.
- Times New Roman regular, bold and italic fonts are embedded in the PDF.
- Each main section and Appendix A starts on a new page: sections 1–8 begin on pages 2, 7, 10, 14, 21, 32, 36 and 38; Appendix A begins on page 40.
- The PDF contains 31 embedded image objects: nine local Mermaid-rendered architecture/data-model figures and 22 existing browser screenshots.
- The PDF contains nine link annotations across eight unique destinations: the designated Google Sheet and Figma links, plus six local evidence references. The DOCX contains eight hyperlink relationships to these sources.
- PDF text and link annotations were checked for the Figma link, corrected sequence source wording, the updated Mermaid-rendering limitation and the pending human-usability statement. Obsolete Figma sign-in/access limitations are absent.
- All 40 PDF pages were rendered to PNG previews with macOS Quick Look. Visual inspection covered the cover and requirements, corrected sequence and its explanatory text (pages 1–2, 6, 12–14, 19), UI section/screenshots and usability/browser results (pages 21–31), and the open-questions/readiness appendix (page 40). No blank pages, clipped tables or broken section starts were observed in the inspected pages.

## Diagram evidence

1. System container diagram
2. Application component layers
3. Booking/check-in sequence, including all five explanatory Notes
4. Essential entity-relationship overview
5. User domain
6. Scheduling domain
7. Clinical domain
8. Pricing/reference domain
9. Visit-treatment domain

The corrected diagram assets were rendered locally with Mermaid CLI 11.4.0, as recorded in [`../architecture/rendered/validation.md`](../architecture/rendered/validation.md). The export embeds those rendered assets. **GitHub’s built-in Mermaid renderer was not tested**, and no claim is made about its rendering.

## Evidence and retained limitations

- The report retains existing synthetic-data screenshots for Patient search/booking, Doctor Profile/address/verification, Manager appointments and Front Desk filtering. They are labeled as implemented-interface/browser evidence, not Figma exports.
- The historical browser findings BA-05 (practice-address error visibility) and BA-08 (Manager appointments desktop overflow) remain recorded as failures. Existing test counts and database evidence remain attributed to the validation baseline, not to this export task.
- The project owner confirms the completed Figma design, including the interface and components; the project team confirms it was created after the working application. The Figma link is included. No unsupported frame names, counts or prototype interactions were added.
- Participant-based human usability testing has not been conducted. Synthetic Playwright evidence is not human-subject evidence.
- The PDF was not rendered by GitHub or by the exam portal. Only the listed pages received visual inspection; all pages were rendered, structurally checked and confirmed to contain extractable text.
- Dense tables use smaller text than the 12 pt body to fit page width. Raster diagrams are scaled to the page and may require zoom for close reading.
