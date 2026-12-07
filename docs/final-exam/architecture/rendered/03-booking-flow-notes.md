# Booking Flow Diagram — Rendered Source and Note Syntax Fix

## Rendered Source File
`docs/final-exam/architecture/rendered/03-booking-flow-rendered.mmd`

This is the exact Mermaid source that successfully renders to SVG/PNG. It matches the standalone diagram at `docs/final-exam/architecture/03-booking-flow.mmd` and the embedded version in `docs/final-exam/architecture/03-system-architecture.md`.

## Root Cause of Original Rendering Failure

**Observed parser error (mermaid-cli 11.4.0 / 12.2.0):**
When a `Note` statement contains a semicolon (`;`) in its text and is followed by an arrow originating from a participant mentioned in that Note, the parser fails with:
```
Expecting '...', got 'NEWLINE'
```
at the arrow line.

**Example of failing syntax:**
```mermaid
Note over N, E: Delivery may interleave with response; persisted state supports retry.
N->>DB: Record notifications and delivery payload
```

**Working syntax (semicolon replaced with comma):**
```mermaid
Note over N, E: Delivery may interleave with response, persisted state supports retry.
N->>DB: Record notifications and delivery payload
```

## Fix Applied

All semicolons (`;`) in Note text were replaced with commas (`,`) in three Notes:

| Location | Original Text | Fixed Text |
|----------|---------------|------------|
| Line 32 (booking notification) | `Delivery may interleave with response; persisted state supports retry.` | `Delivery may interleave with response, persisted state supports retry.` |
| Line 40 (check-in authorization) | `Patient, Front Desk or Manager; patients limited to their own booking.` | `Patient, Front Desk or Manager, patients limited to their own booking.` |
| Line 43 (check-in time window) | `Opens 30 minutes before start; closes at start plus 10 minutes.` | `Opens 30 minutes before start, closes at start plus 10 minutes.` |

## Synchronization Status

All three diagram sources are now identical and render successfully:
- ✅ `docs/final-exam/architecture/03-booking-flow.mmd` (standalone)
- ✅ Embedded in `docs/final-exam/architecture/03-system-architecture.md` (lines 77-143)
- ✅ `docs/final-exam/architecture/rendered/03-booking-flow-rendered.mmd` (rendered source)

## Rendered Assets Regenerated

- `docs/final-exam/architecture/rendered/03-booking-flow.svg`
- `docs/final-exam/architecture/rendered/03-booking-flow.png`
- `docs/final-exam/architecture/rendered/03-booking-flow-print.png` (2000px width)

## Validation

All diagrams validated with `@mermaid-js/mermaid-cli` v11.4.0 (Node.js 24.21.0):
- Booking flow sequence diagram: ✅ Renders without errors
- System architecture container diagram: ✅ Renders without errors
- Application components flowchart: ✅ Renders without errors
- Data model ER diagrams: ✅ Render without errors

## Remaining Limitations

- This fix is specific to mermaid-cli 11.4.0/12.2.0 parser behavior. Future versions may handle semicolons in Notes correctly.
- No authoritative bug report was filed; the issue was diagnosed empirically.
- GitHub's built-in Mermaid renderer was not tested; this fix addresses the local rendering pipeline used for publication assets.