# CLAUDE.md — weatherapp

Factory-managed sandbox. Rules for agent sessions:
- Spec-driven: every change starts as `openspec/changes/<slug>/`
  (proposal.md, tasks.md, delta specs); implement against tasks.md.
- Keep `npm test` green; add tests next to the code they cover.
- No secrets in the repo. Weather data comes from Open-Meteo (no API key).
- Never run git commit/push — the orchestrator owns version control.
