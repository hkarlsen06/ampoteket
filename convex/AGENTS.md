# convex/

- Clients reach Convex only through the generated typed `api`; no raw HTTP to the deployment.
- Staff functions start with `requireStaff`; guest checkout functions check `CHECKOUT_SERVER_KEY`; maintenance, import, seed and fixture functions are internal.
- Master-data writes go through `lib/audit.ts`. Ledger rows (events, movements, counts, allocations, stock levels) are written only by `lib/inventory.ts` and the command that owns them.
- Quantities, prices and totals are exact decimal strings from `lib/decimal.ts`.
- Test-only functions (`fixtures.ts`, `seed:demo`, the migration reset) run only where `ALLOW_TEST_FIXTURES=true`.
- After a change here, add or update the case in `tests/convex/` (overlapping commands: `concurrency.test.ts`), run `./scripts/test-convex.sh`, and update `VALIDATION.md`.
