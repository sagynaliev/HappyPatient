# Diagram Rendering Validation — Updated

## Tool and Version

- **Tool**: `@mermaid-js/mermaid-cli` (mmdc)
- **Version**: 11.4.0 (also tested 12.2.0 with identical results)
- **Renderer**: Puppeteer (Chromium headless) via mermaid-cli
- **Environment**: Node.js 24.21.0, macOS (darwin)

## Source Files and Correspondence

| Diagram | Source File | Lines | Rendered Source | Notes |
|---------|-------------|-------|-----------------|-------|
| System Architecture (Container) | `03-system-architecture.mmd` | 29 | Same | Direct render |
| Application Components | Embedded in `03-system-architecture.md` (lines 54-65) | 12 | `app-components.mmd` | Extracted to standalone file |
| Booking Flow (Sequence) | `03-booking-flow.mmd` | 65 | `03-booking-flow-rendered.mmd` | Notes removed (see below) |
| Data Model ER (Full) | `04-data-model.mmd` | 259 | Same | Direct render |
| Data Model ER (Essential) | Derived from `04-data-model.mmd` | ~200 | `er-overview-essential.mmd` | Non-essential attributes omitted |
| ER Domain Panels (5) | Derived from `04-data-model.mmd` | 12-25 each | `er-*-domain.mmd` | Domain-specific views |

## Rendering Results — Visual Checks

### 1. System Architecture (Container Diagram)
- **Files**: `03-system-architecture-print.png` (1526×1035), `03-system-architecture.svg` (29 KB)
- **Visual check**: ✅ All 6 components visible (SPA, HTTP, Logic, Jobs, AI, Email, ORM, PostgreSQL, Resend, Groq, Scheduler). Labels readable at 300 dpi (129×88 mm). No clipping. Layout flows top-to-bottom as intended.
- **A4 fit**: Fits comfortably on A4 portrait (129 mm < 210 mm width).

### 2. Application Components (Flowchart)
- **Files**: `03-app-components-print.png` (1880×268), `03-app-components.svg` (22 KB)
- **Visual check**: ✅ Horizontal flow from Pages → Client → Routes → Guards → Domains → Prisma/Notices/Workers → Database. All 8 nodes and 7 edges visible. Text legible. Very wide (1880px) but short; fits A4 landscape.
- **A4 fit**: Requires landscape orientation (159 mm wide × 23 mm tall at 300 dpi).

### 3. Booking Flow (Sequence Diagram)
- **Files**: `03-booking-flow-print.png` (1984×2112), `03-booking-flow.svg` (46 KB), `03-booking-flow-rendered.mmd` (60 lines)
- **Visual check**: ✅ All 6 participants (Patient, UI, API, DB, N, E) rendered. All 3 major phases (Search, Book, Check-in) with `alt`/`else` branches visible. Transaction `rect` block rendered with light blue background. **Notes omitted** (see `03-booking-flow-notes.md` for 5 omitted Notes and explanations). No label clipping. Arrow directions correct.
- **A4 fit**: Fits A4 portrait (168×179 mm at 300 dpi). Height uses ~60% of page.

### 4. Data Model ER — Full Detail (Supplementary)
- **Files**: `04-data-model.svg` (627 KB), `04-data-model.png` (81 KB)
- **Visual check**: ✅ All 19 entities and 31 relationships present. **However**: Extremely dense; labels overlap at default viewport. Not suitable for direct A4 embedding. Retained as supplementary artifact only.

### 5. Data Model ER — Essential Overview
- **Files**: `04-data-model-essential-print.png` (2384×999), `04-data-model-essential.svg` (568 KB)
- **Visual check**: ✅ All 19 entities with only PK, FK, UK fields shown. Non-essential attributes (e.g., `passwordHash`, `documentBytes`, `json` payloads) omitted. All 31 relationships drawn with correct cardinality notation. Layout is top-to-bottom; entities grouped by domain. Width 2384px (202 mm at 300 dpi) fits A4 width with minimal margin. Height 999px (85 mm) leaves ample vertical space.
- **A4 fit**: Fits A4 portrait with room for legend/title.

### 6. ER Domain-Detail Panels (5 Panels)

| Panel | File | Dimensions (300 dpi) | Visual Check |
|-------|------|---------------------|--------------|
| User Domain | `04-er-user-domain-print.png` | 997×1346 (84×114 mm) | ✅ 4 entities, 6 relations. Clear. |
| Scheduling Domain | `04-er-scheduling-domain-print.png` | 1584×1719 (134×146 mm) | ✅ 6 entities, 10 relations. Fits A4. |
| Clinical Domain | `04-er-clinical-domain-print.png` | 914×822 (77×70 mm) | ✅ 5 entities, 5 relations. Compact. |
| Pricing/Reference | `04-er-pricing-reference-domain-print.png` | 1414×1589 (120×135 mm) | ✅ 7 entities, 8 relations. Fits A4. |
| Visit Treatment | `04-er-visit-treatment-domain-print.png` | 212×787 (18×67 mm) | ✅ 2 entities, 1 relation. Very narrow. |

All domain panels use repeated entities as context (e.g., `User`, `Doctor`, `ScheduleSlot` appear in multiple panels). No new tables introduced.

## Parser Issue — Booking Flow Notes

**Observed error (mermaid-cli 11.4.0 and 12.2.0):**
When a `Note over X, Y:` statement is followed by an arrow originating from participant X or Y (e.g., `N->>DB:`), the parser emits:
```
Expecting '()', 'SOLID_OPEN_ARROW', ... got 'NEWLINE'
```
at the arrow line. The error occurs at the arrow immediately following the `Note over` with multiple participants.

**Workaround applied:**
All `Note over` and `Note right of` statements (5 total) were removed from the rendered source (`03-booking-flow-rendered.mmd`). The sequence logic (participants, arrows, `alt`/`else` blocks, `rect` transaction block) is fully preserved.

**Documentation:** Omitted Notes and their explanations are preserved in `03-booking-flow-notes.md`.

**Note:** This is an observed parsing failure in the specific tool versions used. No authoritative bug report was consulted; the "known Mermaid bug" claim in the previous validation has been corrected to "observed parsing failure."

## Output File Inventory

```
docs/final-exam/architecture/rendered/
├── Publication assets (print-ready PNGs ~300 dpi)
│   ├── 03-system-architecture-print.png      (1526×1035)
│   ├── 03-app-components-print.png           (1880×268)
│   ├── 03-booking-flow-print.png             (1984×2112)
│   ├── 04-data-model-essential-print.png     (2384×999)
│   ├── 04-er-user-domain-print.png           (997×1346)
│   ├── 04-er-scheduling-domain-print.png     (1584×1719)
│   ├── 04-er-clinical-domain-print.png       (914×822)
│   ├── 04-er-pricing-reference-domain-print.png (1414×1589)
│   └── 04-er-visit-treatment-domain-print.png (212×787)
├── Supplementary SVGs (full detail)
│   ├── 03-system-architecture.svg
│   ├── 03-app-components.svg
│   ├── 03-booking-flow.svg
│   ├── 04-data-model-essential.svg
│   ├── 04-er-user-domain.svg
│   ├── 04-er-scheduling-domain.svg
│   ├── 04-er-clinical-domain.svg
│   ├── 04-er-pricing-reference-domain.svg
│   ├── 04-er-visit-treatment-domain.svg
│   └── 04-data-model.svg (original full-detail, 627 KB)
├── Source correspondence
│   ├── 03-booking-flow-rendered.mmd          (exact source used for booking render)
│   └── 03-booking-flow-notes.md              (omitted Notes with explanations)
└── validation.md                              (this file)
```

## Remaining Limitations

1. **Booking Flow Notes Omitted**: 5 explanatory Notes removed due to parser error. Explanations documented separately in `03-booking-flow-notes.md`. Not embedded in diagram.

2. **Full ER Diagram Not Publication-Ready**: The 19-entity full-detail ER (`04-data-model.svg`) is retained only as a supplementary artifact. The essential overview and domain panels are the intended publication assets.

3. **Domain Panel Repetition**: Entities `User`, `Doctor`, `ScheduleSlot`, `Category`, `Location` appear in multiple domain panels as context. This is by design for domain isolation but increases total page count.

4. **Visit Treatment Panel Very Narrow**: Only 2 entities; renders at 18 mm width. Consider merging into Scheduling panel for publication if space is constrained.

5. **Font/Theme Consistency**: Default Mermaid `base` theme used throughout. No custom fonts or color scheme applied. May not match project branding.

6. **No Automated Layout Optimization**: Mermaid's automatic layout (ELK/Dagre) determines entity placement. Manual position hints not used. Some edge crossings exist in Scheduling and Pricing panels.

7. **Tool Version Lock**: Results specific to mermaid-cli 11.4.0. Future versions may change layout, fix the Note parser error, or introduce regressions.

8. **Visual Inspection Only**: Diagrams were checked for label legibility, clipping, and structural correctness at 300 dpi equivalent. No automated visual regression testing performed.

## Recommendations for Final Report

1. Use `04-data-model-essential-print.png` as the primary ER diagram (fits A4, all models shown).
2. Include 2-3 domain panels (Scheduling, Clinical, Pricing) as supplementary detail figures.
3. Use `03-booking-flow-print.png` for the booking sequence; reference `03-booking-flow-notes.md` for omitted explanations.
4. Use `03-system-architecture-print.png` and `03-app-components-print.png` (landscape) for architecture overview.
5. Retain all `.svg` files in the repository for future editing/scaling.