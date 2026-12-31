# Sanaa Works (placeholder name)

## Run it
Needs Node 20+ and PostgreSQL.

    npm install
    cp .env.example .env      # set DATABASE_URL and ENCRYPTION_KEY
    npm run db:migrate
    npm run db:seed           # categories only
    npm run dev               # http://localhost:3000

Without RESEND_API_KEY, development prints verification and reset links in the terminal.

## Status
Phase 1: English/Arabic with RTL, light/dark, accounts, email verification, password reset, 2FA, sessions, role switching, settings, draft legal pages.

Phase 2: profile and cover pictures, portfolio, public freelancer and client profiles, project posting with attachments, project and freelancer search, proposals (send, edit, withdraw, shortlist, decline).

Not done: hiring, contracts, messaging, invitations, invite-only projects, payments, notifications, reporting and moderation, admin, Google/Apple sign-in, phone OTP, suspicious-login detection, account deletion.

## Upgrading from Phase 1
    npm install
    npm run db:migrate        # adds two indexes

## Uploads
- JPEG, PNG and WebP are re-encoded to WebP, which removes metadata such as location. PDFs are stored as uploaded.
- Production refuses PDFs unless CLAMD_HOST points to a ClamAV daemon.
- Files go to UPLOAD_DIR, or to S3-compatible storage when S3_BUCKET is set (see .env.example). Keep the bucket private.
- Downloads pass through /api/files, which checks permissions on every request.
- The limit is 5 MB per file. Some serverless hosts cap request bodies lower (Vercel: 4.5 MB), so lower the limit or host on a long-running server.

## Configure before going public
- RESEND_API_KEY and a verified EMAIL_FROM domain (real delivery is untested)
- Production DATABASE_URL, a new ENCRYPTION_KEY (losing it breaks 2FA), APP_URL with https
- TRUST_PROXY=1 only behind a proxy that overwrites X-Forwarded-For. Without it, rate limits are not per IP, so someone could temporarily lock another person's login
- Lawyer review of the terms and privacy pages
- A way to report and remove public content
- A ClamAV daemon, and real tests of your S3 provider (only a local imitation has been tried)
- Backups (database and uploads) and error monitoring
- Never expose `npm run dev` publicly: its pages carry debugging data

## Tests
Use a throwaway database: tests create accounts. Both need Python Playwright.

    npm run dev > /tmp/dev.log
    python3 tests/e2e.py        # accounts and security
    python3 tests/phase2.py     # marketplace and permissions; also needs psql, Pillow, DATABASE_URL

To run phase2.py against `npm run build && npm start`, first start `python3 tests/fake_clamd.py` and set CLAMD_HOST=127.0.0.1:3310 for the app.

## Phase 3 (partial)
Done: hire from a proposal, contract workspace with milestones, tasks and messages.
Not done: invitations, real-time chat, message attachments and blocking, notifications, browser tests for Phase 3.

Added since: invitations, in-app notifications, cancellation by either party, message blocking, user reports (stored; no admin screen yet).

## Admin
Register and verify a normal account, then grant it admin once in the database:

    psql "$DATABASE_URL" -c "insert into user_roles (user_id, role) select id, 'super_admin' from users where email = 'you@example.com'"

Turn on 2FA for that account, then open /en/admin. Done: counts, open reports, user suspension, audit log. Not done: moderation of projects and reviews, disputes, payments, settings, finer admin roles.
