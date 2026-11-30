---
trigger: always_on
description: SCIPL durable project context, review gates and evidence handover
---
# Project continuity and review gates

- At the start of each new task or resumed session, read `AGENTS.md`, `docs/agent-workflow/TECHNICAL-LEAD-HANDOVER.md`, `docs/agent-workflow/STATUS.md`, `docs/agent-workflow/REMEDIATION-QUEUE.md` and relevant workspace rules. Inspect actual code, Git state and task evidence before edits. Do not rely on chat memory or assume an old finding still exists.
- Treat the handover as the decision ledger, STATUS as execution/evidence state and the queue as roadmap. The latest explicit technical lead/product owner decision controls phase approval. If files disagree, flag the discrepancy; never self-approve, silently broaden scope, or remove unresolved findings. Existing security and architecture rules remain binding.
- Execute only the explicitly authorized bounded task or combined development cycle. For an explicitly authorized combined development cycle, automatically continue between internal checkpoints after their mandatory acceptance criteria pass; external technical lead approval is required only at the designated review gate. Reports or documentation alone do not grant permission to start a new phase. If current instructions request analysis or packaging only, do not edit application code.
- Create recoverable Git checkpoints for significant implementation tasks, while preserving unrelated developer changes.
- After each bounded task update STATUS and append a concise handover progress entry: date, task/finding IDs, changed paths, revision/dirty state, commands and exit codes, PASS/FAIL/BLOCKED/NOT TESTED, actual evidence paths, outstanding risks and next proposed action. Keep decision history and stable IDs; preserve technical lead approval status until explicit approval arrives. Do not copy full logs into the handover.
- Do not conflate mocked tests, builds, physical native runs or real server integration. Mark missing evidence honestly. Use synthetic test credentials; never include secrets, tokens or employee-sensitive data. Do not claim a successful runtime check from compilation alone.
- For each requested phase review ZIP, include current handover, STATUS, queue, relevant changed code/tests and actual evidence. Use portable repository-relative paths. Preserve unrelated work; do not commit, push, deploy or overwrite existing rules without authorization.
- On context reset, compaction or agent change, reread the above files, reconcile the current task against source, then resume only the authorized task. Before ending a bounded task ensure the next agent can identify exactly what remains and what must not be started.
- Current project sequencing is maintained in the handover: design and user flows before final joint API contracts, then real integration and production validation. Do not treat deferred contracts as approved or use them to weaken release security.
