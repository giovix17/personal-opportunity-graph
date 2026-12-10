# Security and Data Protection

## Observed controls
- src/proxy.ts verifies the pog_auth cookie using APP_SECRET and gates all matched paths except login and /api/auth.
- next.config.js sets nosniff, DENY framing, strict-origin referrer policy, a restrictive permissions policy and HSTS.
- API route errors should expose generic messages; detailed errors must not include secrets or personal content.

## Required follow-up
- Review every sensitive API route for authorization independent of UI visibility.
- Verify cookie flags, token lifetime, rotation and brute-force/rate-limit controls in the auth implementation.
- Assess CSRF protections for state-changing endpoints.
- Assess CSP and deployment headers in the actual Netlify runtime.
- Establish and test a database backup/restore procedure.

## Data safety
Never print secrets or environment values. Never run production migrations, destructive SQL, resets or seed scripts without a separately scoped explicit approval and a verified recovery plan.
