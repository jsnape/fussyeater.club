---
applyTo: "**/*.ts,**/*.tsx"
---

## TypeScript Conventions

- TypeScript strict mode is enabled — no implicit `any`
- Use `#lib/*` subpath imports for shared modules in `src/lib/`
- Don't use `any` without explicit justification
- Use descriptive variable names; keep functions small and focused
- Handle errors explicitly — don't swallow them
- Never use raw SQL transaction statements on Cloudflare D1; chunk multi-row Drizzle inserts to stay under D1's 100 bound-variable limit

## Testing

- **Framework**: Vitest (Node runtime) with V8 coverage (`npm run test:coverage`)
- **Coverage**: Must meet or exceed 80% across lines, statements, functions, and branches
- **D1 Tests**: Use the in-memory SQLite D1 harness (`src/lib/server/db/test-d1.ts`) which applies real `drizzle/*.sql` migrations
- Test files co-located with source: `*.test.ts` next to the module under test
- Use `vi.fn()`, `vi.spyOn()`, and `vi.hoisted()` for mocking
- Arrange-Act-Assert pattern for test structure
- Run `npm run test:coverage` and `npm run check` before completing changes
