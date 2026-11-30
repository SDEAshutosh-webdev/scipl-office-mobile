# Install SCIPL project continuity add-on

This is an additive documentation update, prepared from the November 28, 2026 V2 review package and subsequent technical lead review. No mobile application source or dependency changes are included.

## Install

1. Extract the ZIP into a temporary directory. Copy `.agents/rules/project-continuity.md` and `docs/agent-workflow/TECHNICAL-LEAD-HANDOVER.md` into the matching paths in the mobile repository root. If either already exists, compare and merge; never replace newer decisions or progress blindly. Keep existing rules and trackers.
2. In the existing root `AGENTS.md`, under `## How to work`, append the following bullet once (do not replace the file):

   - Read `docs/agent-workflow/TECHNICAL-LEAD-HANDOVER.md` and follow `.agents/rules/project-continuity.md` at task start, after each bounded task and before handover. The handover records explicit technical lead decisions; STATUS records implementation evidence. Never self-approve a phase or advance without authorization.

3. Confirm the workspace recognizes `project-continuity.md` as an Always On rule. Its frontmatter follows the supplied existing workspace convention (`trigger: always_on`). If the IDE does not recognize it, select Always On through its workspace rule settings and retain the AGENTS.md instruction as a fallback.
4. Reconcile `STATUS.md` and `REMEDIATION-QUEUE.md`: Phase 4A is conditionally accepted with V2 final targeted corrections pending, not approved complete. Preserve prior evidence and keep the Phase 6 design / 6A contracts / 6B integration sequence. Do not mark new tests passed.
5. Add the two files and AGENTS.md change to normal repository version control when authorized. Include current handover and trackers in every future review pack. Do not commit or push automatically.

## Start any new agent session

Read AGENTS.md, workspace rules, TECHNICAL-LEAD-HANDOVER.md, STATUS.md and REMEDIATION-QUEUE.md. Report the current authorized task, open blockers, and next approval gate. Inspect the current source before work. Continue only the explicitly authorized task, update handover with evidence and stop at the review gate.

## Current next action

Installation is documentation-only. The next engineering action is Phase 4A final targeted corrections, not Phase 4B. Use the technical lead's final patch prompt and return PHASE-04A-FINAL-PATCH.zip with real evidence and updated handover. Do not redo completed phases.

For a new ChatGPT review conversation, upload the current handover plus relevant review ZIP (including source/test evidence) and ask for technical lead review. A local IDE rule does not automatically transfer files into ChatGPT.
