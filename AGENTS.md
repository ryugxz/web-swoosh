# Swoosh FC

Ryu owns design, phase acceptance, and release decisions. Codex coordinates the seven roles in project/plan.json. Ryu permits delegation as needed. Give each agent distinct files, review changes together and record actual contributors, evidence, blockers and next steps.

- Read docs/project-status.md, docs/development-rules.md and project/plan.json before work. Update the plan and timestamp when work changes.
- Work on development. Preserve user edits. No commit, push, deploy, or Production changes until Ryu explicitly authorizes the action. Start commit subjects with `update `.
- Show a design or prototype first. Wait for design feedback before feature implementation, then get a separate end-of-phase review. Do not infer approval from an elapsed deadline.
- Use the isolated dev DB and synthetic fixtures. Never replay hosted cron or Vault setup locally. No production credentials or private records in code, fixtures, screenshots or logs.
- Follow docs/design-system.md, docs/football-data-rules.md and docs/testing-checklist.md. Keep registration and Heritage disabled, admin-only access and kit enquiries via the Fanpage.
- Keep documentation and user progress updates in Thai. Do not claim continuous monitoring or completed tests without evidence.
