# Testing Strategy and Current CI

## Current GitHub Actions workflow
The inspected .github/workflows/ci.yml runs:
1. Node.js 22 setup and npm ci.
2. Prisma Client generation.
3. npm audit report capture and artifact upload.
4. Prisma migrations against a disposable pgvector PostgreSQL service.
5. Prisma schema/migration diff validation.
6. Node test suite via npm test.
7. TypeScript check via npx tsc --noEmit.
8. Production build via npm run build.

## Additional coverage needed
- Playwright journeys for login, navigation, note/project/task creation, opportunity review, search and import/export.
- Visual regression for 1920, 1440, 1366, 768, 390 and 360 pixel viewports.
- API authorization and rate-limit integration tests.
- Database backup/restore rehearsal.

## Current branch
feat/dashboard-summary-performance adds tests/dashboard-summary.test.cjs. GitHub Actions run #501 completed successfully: 120 tests passed, 0 failed; Prisma generation and disposable PostgreSQL migration checks passed; TypeScript and production build passed.
