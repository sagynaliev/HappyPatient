# Human Usability Study Results

**Study date:** Recorded 2026-12-08 (Asia/Almaty).  
**Evidence source:** Project-owner-confirmed study observations.  
**Study status:** Conducted and recorded.  
**Session video:** [P1 moderated usability test](https://youtu.be/oUaJFfbs3Ao).

## Purpose and method

One participant, anonymized as **P1**, completed tasks in all four operational roles: Patient, Doctor, Manager and Front Desk. The session was moderated and video-recorded. The project owner confirmed that P1 completed the other tasks independently, with moderator assistance in the three situations listed below. These are observations from one participant using several roles, not four separate participant samples. Prior experience, age and recruitment background were not recorded.

The team reported a task-completion time range of approximately 5 to 20 seconds. This is a range across the recorded task observations, not a measured time for every task and not an average or percentage.

## Outcomes

| Task | Recorded outcome | Classification | Evidence limit |
|---|---|---|---|
| Manager changes a doctor's practice location | Completed with moderator assistance | **Assisted completion** | P1 needed help in the Manager assignment workflow. Exact navigation steps were not logged. This is separate from the Doctor's own-address task. |
| Find/view the visit price | Participant initially confused; moderator provided assistance | **Assisted completion** | The participant role was not specified. The report does not establish whether the task concerned consultation pricing, a receipt, or itemized consultation/treatment costs. |
| Find the Manager pricing section | Completed with moderator assistance | **Assisted completion** | The report does not provide individual navigation steps or independent success evidence. |

The team reported that P1 completed the remaining performed tasks independently. No failed or blocked task was reported. There is no task-by-task denominator, so no success percentage or average completion time is calculated.

## Findings

### 1. Manager reference-data navigation for doctor locations

**Observed issue:** A participant completing the Manager task of changing a doctor's practice location needed moderator assistance. The finding concerns the Manager assignment/location workflow and must be separated from changing the Doctor's own saved practice address.

**Impact:** Navigation or action discovery may be less clear for the Manager-specific reference-data workflow. The assisted result indicates that task completion depended on help rather than independent discovery.

**Potential improvement:** Make the Manager's doctor-location assignment entry point more discoverable, use consistent “practice location” and “assign location” labels, and provide brief contextual guidance about city → clinic → floor → office selection.

### 2. Visit-price discovery/comprehension

**Observed issue:** The participant was initially confused while trying to find or view a visit price and received assistance. The role and exact price context were not recorded.

**Impact:** The price label or surrounding route may not communicate the correct location or meaning clearly enough for independent discovery. It is not possible to determine whether this finding belongs to consultation pricing, receipt data, or itemized visit/treatment totals.

**Potential improvement:** Use an explicit, consistent “Visit price” or “Itemized visit cost” label; show a short context line distinguishing consultation charge, treatment amounts and total; and keep the relevant action close to the appointment or visit detail view. These are proposals until implemented and retested.

### 3. Manager pricing-section discovery

**Observed issue:** A participant needed assistance to find the Manager pricing section.

**Impact:** The pricing entry point may not be sufficiently visible or clearly named in Manager navigation.

**Potential improvement:** Improve the Manager navigation label or grouping, add a direct in-context link from relevant operations, and retain a consistent “Pricing” label across the sidebar and section heading.

## Study limitations

- One participant completed all four role workflows; demographic and prior-experience profiles were not recorded. The sample is too small to generalize to all users.
- No exact participant/task pairing, individual times, ratings or percentages were supplied.
- No exact assistance wording or participant quotations were supplied.
- Remaining performed tasks were completed independently according to the team; individual task identifiers and a complete execution log were not supplied.
- The reported 5–20-second range is not attributable to named tasks.
- The session recording is linked above. Private consent records and a timestamped task-by-task measurement log are not included in this report.
- The visit-price finding's role and price context remain unknown.
- The three findings do not establish complete US01–US30 usability coverage.
- The new sessions are not documented reruns of the historical BA-05 or BA-08 browser scenarios.
- The proposed improvements have not been implemented or retested as part of the study.

## Canonical story relevance

The available observations support usability findings for these task areas:

- **US29 — Manage specialties/practice locations:** the Manager changing a doctor's practice-location assignment was assisted.
- **US21 — Set consultation prices** and **US22 — Manage treatment catalog/prices/availability:** the Manager needed assistance finding the pricing section. This navigation finding supports only these task areas, not independent completion or accuracy of the full story flows.
- **Visit-price finding:** no story is assigned as confirmed coverage because the role and price context are unspecified. It may be relevant to US21, US23 or US24, but no assumption is made.
- **Doctor own practice-address editor (US07):** this is a separate workflow. The Manager-location finding does not establish that the Doctor address editor was tested or independent.

## Evidence references

- Final report §5.4 usability study
- [Submission readiness](../submission-readiness.md)
- [Canonical screen/task map](../ui-evidence/05-figma-task-map.csv)
- [Browser acceptance evidence](../ui-evidence/07-browser-acceptance.md)
