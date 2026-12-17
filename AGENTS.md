# Ampoteket

ampoteket.no: SvelteKit 3 / Svelte 5 shop and self-service parts shelf for a student workshop, on Cloudflare Workers and Convex. Bun. Start at `docs/prosjektoversikt.md`, which routes to the document for each area. `convex/schema.ts` and the functions win over any doc. What is live and what is still open: `VALIDATION.md`.

**Every push to `main` deploys production.** Push a topic branch and open a PR unless the owner says to ship. Deploy only through `bun run deploy:production`, never a bare `wrangler deploy` or `wrangler versions upload`. Convex has no rollback and deploys before the Worker: a schema change must accept every existing document, and a function change must work with the previous Worker.

Production Convex holds real workshop data. Scripts and tests start their own disposable backend; never point anything at the hosted deployment. Read-only checks are fine; writes only at the owner's explicit request.

Several sessions share this worktree. Stage only the paths you changed (`git add <path>`), never `-A` or `-a`. Never run `git checkout -- <file>` or `git restore <file>` on a file you did not fully write. One dev server per machine (ports 5174, 54329): do not kill one you did not start. Run one `./scripts/test-web.sh` at a time.

Load `ampoteket-ui` before any page, component or copy change. Backend rules are in `convex/AGENTS.md`.
