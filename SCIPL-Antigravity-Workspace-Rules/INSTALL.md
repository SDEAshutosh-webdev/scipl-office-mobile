# Safe Synchronization & Installation (`SCIPL-Antigravity-Workspace-Rules` v2.0.0)

This package distributes the Antigravity IDE workspace rules and workflow starters synchronized from the canonical `proapp` repository root.

## Safe Synchronization Rules

1. **Detect the actual project root:** Target the repository root containing `package.json`, `android/`, `ios/`, `DirectorDashboard-BackEnd/`, and `DirectorDashboard-Database/`. Never create a nested project directory.
2. **Preserve hidden `.agents/` directory:** Copy `.agents/rules/*.md` into `<root>/.agents/rules/`. Do not create duplicate rule sets under alternate paths.
3. **Prevent blind overwrite & detect conflicts:**
   - Before copying `AGENTS.md`, `.agents/rules/*.md`, `STATUS.md`, or `REMEDIATION-QUEUE.md`, compare against the target repository's existing files.
   - If the target repository has newer local progress, newer verification evidence, or newer milestone updates, **merge** rather than overwriting.
   - Never downgrade `STATUS.md` or `REMEDIATION-QUEUE.md` to an older milestone.
4. **Verify Antigravity Always On recognition:**
   - Open `<root>` in Antigravity IDE.
   - Confirm `.agents/rules/{architecture,coding-standards,design-system,security,project-continuity}.md` each retain `trigger: always_on` YAML frontmatter and appear active in **Customizations > Rules**.
   - Keep root `AGENTS.md` as the explicit startup instruction source.
5. **Start a fresh session:** Follow the 10-step startup workflow in `AGENTS.md` and `docs/agent-workflow/START-PROMPT.md`.
