# weatherapp

Sandbox target repository for the [project-factory](https://github.com/VagonCarlos/project-factory)
autonomous dev loop. The app is built from scratch by factory tasks:
every change arrives as a pull request with its OpenSpec change folder
(`openspec/changes/<slug>/`) in the diff, and is merged by a human.

## Status
Seed state — no application code yet. The first factory task scaffolds the app.

## Checks
- `npm test` — node:test suite (Layer 1 gate for the factory)
