# Install in the existing mobile repository

Extract this archive, then copy its contents into the actual React Native repository root (the directory containing package.json, android/ and ios/). Preserve the hidden `.agents` directory. Do not create a nested mobile project. If AGENTS.md, rule files or STATUS.md already exist, compare and merge; do not blindly overwrite established rules or current progress.

Open the repository root in Antigravity IDE. In the agent side panel choose ... > Customizations > Rules. Confirm all four workspace rules are discovered and always on; AGENTS.md is a plain Markdown root instruction file. Start a fresh agent conversation and paste the short prompt in docs/agent-workflow/START-PROMPT.md. Keep the original architecture package and audit reports available locally. They are not duplicated here.

The rules are intentionally short and persist across conversations. The phase queue is a separate on-demand document so the agent does not need to execute the entire audit in every turn. Rules do not replace CI enforcement. This package does not modify source code or prove that a build is fixed. Actual Antigravity loading and execution must be checked in your workspace.

Official reference: https://antigravity.google/docs/rules/

## Phase 2 update
If the earlier rules pack is already installed, merge only the changed workflow files (STATUS.md, START-PROMPT.md, REMEDIATION-QUEUE.md). Keep your actual completion evidence and local modifications. Do not replace a populated STATUS.md with the template; update active phase and retain history.
