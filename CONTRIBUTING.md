# Contributing (Vertex Labs)

## Workflow
1. `git checkout main && git pull`
2. Create a branch: `git checkout -b feature/short-name`
3. Make small commits with clear messages.
4. Before pushing, run: `npm run lint && npm run typecheck && npm test`
5. Push and open a **pull request** into `main`. The team lead reviews and merges.
6. CI must be green before merging.

Never commit `.env.local` or any key. If you accidentally do, tell the team lead right away so the key can be rotated.

## Starter tasks (one per teammate, each ends in a PR)
- **Abdul:** proofread UI wording, fill in the README placeholders (live URL, test account), record the demo video.
- **Dan:** review `supabase/schema.sql` and add an index or constraint you think is missing; extend `scripts/seed-demo.mjs`.
- **Jeffrey:** add more unit tests in `src/__tests__` (edge cases for `reorderPositions` and filters).
- **Morris:** manual QA on phone and desktop (every requirement in the brief), log bugs as GitHub Issues, fix one.
