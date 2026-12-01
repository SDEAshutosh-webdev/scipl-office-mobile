# Director Performance App · design description

Nov 26, 2026 · @JD

## Overview

The Director Performance App is a phone app (402 × 874 pt) that lets the state-level Director see how four divisions and the Site department are performing, and assign and track tasks down the hierarchy. It is one interactive screen design with bottom-sheet details, in English, with sample data.

| Item | As designed |
| --- | --- |
| Primary user | Director (state level) |
| Organisation shown | Konkan, Amravati & CSN, Nashik, Pune, plus Site department |
| Divisional managers | Ram Thakre, Ranvir Gawande, Sagar Pusdekar, Mangesh Khadakkar; Site department: Manish Dhawale |
| Main areas | Home, Compare, Trends, Alerts (with AI insights), Tasks |
| Detail pattern | Bottom sheets that slide up over the current screen; sheets can stack |
| Period views | Today, 7 days, Month (fiscal months Apr–Sep 2026; today = Tue 13 Oct 2026) |
| Data | Sample figures built on the real division, director and site names |

## Visual language

White cards on a light grey screen, navy text, one indigo accent, and colour reserved for status and division identity.

| Element | As designed |
| --- | --- |
| Fonts | Plus Jakarta Sans for UI and numbers; Playfair Display for screen and sheet titles |
| Text | Navy #0F1B33; secondary grey #5B6270; no text smaller than 10 px |
| Accent | Indigo #5B5BD6 (deep #3730A3, tint #EEF0FF) for links and selected states |
| Status | On track green #22A55B, Watch amber #E8833A, Off track red #D92D20, always with a word |
| Division colours | Pune soft lilac, Nashik soft periwinkle, Konkan soft mint-teal, Amravati & CSN soft sand |
| Cards | 18 px corners, 1 px light border, soft shadow; sheets have 24 px top corners |
| Badges | Green open-task counts, red alert and overdue counts |
| Priority | Urgent (1 day), High (2–3 days), Normal (4+ days), set from days, never by hand |

## Home screen

Home opens with task assignment, then the overview figures, then the division cards, so all three sit on the first screen; deeper analysis follows on scroll.

1. **Assign a task:** a compact card with a search field (mic and camera) to pick people by name, plus a "My tasks" button that flips the card to show the tasks the Director assigned (pending, today, overdue, on hold, done) and "View all tasks".
2. **Overview:** a header line ("Overview" and the period date), a full-width Today / 7 days / Month switch, and five figures as a number with one word:
   - Month: Staff 488, Efficiency 89%, Pending 91, Alerts 4, Salary ₹1.93 Cr
   - Today: Present 90%, Work 72%, Visits 21, Tasks 13, Absent 50
3. **Performer tiles:** three tappable tiles, 12 Top, 12 Low, 33 Excess, each opening its list.
4. **Divisions:** header with Compare all and a month/department filter, then "21 tasks pending · monthly score · Sep 2026". Four cards in a 2-column grid, ranked best first, each showing:
   - a two-letter badge in the division colour (PU, NA, KO, AC), name and Divisional Manager
   - score out of 10 and the trend versus last month
   - a score bar and a status pill
   - a soft tinted background with the division's landmark illustration faded in the corner
5. **Site department:** a single full-width line, "Site department · 26 sites".
6. **Maharashtra score:** a card with the state score ring (9.6), trend (▲ 1.0 vs last month) and "Parameters: 12 good · 2 watch · 0 off"; tap for all parameters.
7. **Daily pulse** (Today and 7 days only, folded by default): one-line summary, four mini bars, and per-division Present % and Work done % when opened.
8. **Needs your attention:** the top two issues with the total count and View all.
9. **Team highlights** (folded): best and weakest teams.

| Division (Sep 2026) | Score | Trend | Status | Divisional Manager |
| --- | --- | --- | --- | --- |
| Pune | 9.7 | ▲ 0.3 | On track | Mangesh Khadakkar |
| Nashik | 9.6 | ▲ 1.0 | On track | Sagar Pusdekar |
| Konkan | 9.1 | ▲ 0.8 | On track | Ram Thakre |
| Amravati & CSN | 8.1 | ▲ 1.0 | Watch | Ranvir Gawande |

## Division, team, project and employee screens

Tapping a division card opens its page; every team, project and person opens as a bottom sheet from there.

| Screen | What it shows |
| --- | --- |
| Division page | Back, division name and director; "Today in \[division\]" card (present / staff and work done %; expands to present, absent, site visits, tasks done, a 7-day bar chart against target, and each team's figures today); "Why this score?" button to all 14 parameters; Team-wise / Project-wise switch; team and project cards in the division's colour with a status strip; a navy leadership summary card |
| Team sheet | Salary strip and members with scores |
| Project sheet | Progress against plan and members grouped by role (project managers, coordinators, staff) |
| Employee sheet | Name, role, team, division and score; Monthly / Daily tabs. Monthly: 14 parameters in four groups with value, target and status. Daily: days present, average output, late days, a month calendar coloured by output (on target, below, well below, leave, holiday) and the selected day's check-in, check-out, output against target, visits and tasks updated; footer to assign a task |
| Leadership sheet | The Divisional Manager's comparison with others |

The 14 parameters, in four groups:

- **People:** Attendance, Leave days, Resignations, Recruitment
- **Finance:** Recovery, Budget used, Staff cost share
- **Pendency and quality:** Letter pendency, Mistakes, AMC grievance, AMC spot, Cheque/MIS
- **Projects:** Project visits, Project rating

## Tasks tab

The Tasks tab tracks every task in two scopes, the Director's own and all divisions', and opens a full summary for any single task.

**Tasks screen, top to bottom**

1. Header: "Tasks", totals line (e.g. "14 assigned by you · 9 pending · 2 overdue") and + New task.
2. Scope switch: Assigned by me (14) | All divisions (33).
3. Overview card: completion ring, Pending / Overdue / Due today / On hold tiles, and a strip with Completed, Average progress (open) and Recurring.
4. All divisions only: Division progress cards (ring %, director, open / overdue / done, and On track, Some delays or Needs attention); tapping one opens the Division task report.
5. Status tabs with counts: Pending, Due today, Overdue, On hold, Completed, All.
6. Breakdown (folded): stacked bars by division, and avatar cards for people with the most pending work.
7. Search, plus a folded "Sort & group" line (group by Due date, Division or Person; sort by Urgency, Priority or Progress).
8. Task sections (Overdue, Due today, This week, Later, On hold, Completed). Each task card has a priority-coloured edge, title, status pill, assignee, division, who assigned it, task ID, progress bar, priority, repeat and file chips, and a due line such as "2 days late · Sun, 11 Oct".

**Task summary sheet**

- Status pill, task ID and title; an "Assigned to" card with Call.
- Six fact tiles: Due date, Priority, Assigned on and by, Days given, Division, Repeat.
- Progress bar and a four-step tracker: Assigned, Accepted, In progress, Completed.
- Task details, paused banner, repeat box with Stop, attachments with View, and an activity timeline.
- Fixed footer: Remind, +2 days, Pause / Resume (pause asks a reason), Mark done.

**Division task report sheet**

- Completion ring with six counts (Total, Open, Overdue, Due today, On hold, Completed) and a coloured one-line insight.
- By person table (role, Open, Late, Done, Average progress) and By site bars.
- By hierarchy view: four numbered levels (Divisional Director, Divisional Coordinators, Project Managers, Field staff), each with counts, done %, and its tasks; a By status view as the alternative.
- Footer: Show in task list, Remind overdue.

## Assigning tasks

Tasks are assigned from the bar at the top of Home or from an employee's sheet, in numbered steps, with priority set automatically from the days given.

1. **Pick people:** typing a name lists matches with role, division and workload (e.g. "7 tasks · Overloaded · 2 overdue"). Each match has two buttons:
   - **Tasks** opens the person's task sheet: Open, Overdue, Due today and Done counts, a workload message (Light, Moderate, Busy), and their current tasks; tapping a task opens its full details (facts, progress tracker, details, activity) with Remind, +2 days and Mark done, and Back.
   - **Assign** adds the person as a chip.
2. **Task:** text with a mic for voice input.
3. **Deadline card:** left column "Days required" with − / + and a typed number; right column "Due on" date and a priority badge. Note under it: 1 day Urgent, 2–3 days High, 4 days or more Normal.
4. **Repeat & attachments** (folded, with a one-line summary such as "↻ Weekly · Tue · 1 attachment"):
   - Repeat: Once, Daily, Weekly (weekday circles) or Monthly (day of month); ends never, after N times, or on a date; a box shows the rule and the next three dates.
   - Attachments: Upload file, Take photo, Add link; each item listed with its type, name, View and remove. View opens a full-screen viewer for images, PDFs, links and other files.
5. **Summary and button:** e.g. "To Ram T. · due Fri, 16 Oct · High priority", then Assign task (or Assign to N people). A success overlay confirms.

## Other tabs and the bottom menu

A floating bottom menu holds five items; the active one becomes a navy pill with its label.

| Menu item | What it shows |
| --- | --- |
| Home | As described above |
| Compare | All divisions side by side across the 14 parameters for the selected month |
| Trends | Six-month lines per metric (Apr–Sep 2026) |
| Alerts | Alert list by severity, each with Assign task (opens the assign bar with the responsible person and "Fix: …" filled in) and Mark seen; AI insights appear below the alerts |
| Tasks | As described above; badge shows the overdue count |

## Rules visible in the design

These are the rules the design applies; thresholds marked configurable are defaults still to be confirmed.

| Rule | As designed |
| --- | --- |
| Score | 0–10, weighted from the 14 parameters |
| Division status (configurable) | On track 8.5 and above, Watch 7.0–8.4, Off track below 7.0 |
| Work done colour | Green 85% and above, amber 70–84%, red below 70%; a division is "behind" below 75% |
| Task priority | From days given: 1 day Urgent, 2–3 days High, 4+ days Normal |
| Task buckets | Overdue (past due), Due today, This week (1–6 days), Later (7+ days), On hold, Completed; Pending includes Due today and Overdue |
| Workload | Open tasks 0–2 Light, 3–4 Moderate, 5–6 Busy, 7+ Overloaded |
| Late check-in | After 09:45 |
| Recurring tasks | Daily means Monday to Saturday; Monthly days 1–28; Stop repeating keeps the current task open |
| Pause reasons | Awaiting approval, Awaiting funds, Waiting for another team, Site not accessible |

Open questions carried by the design: Nagpur division, Amravati and CSN as one division, final score thresholds, parameter weights and daily targets per role.
