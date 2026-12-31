# Deploy a test copy on Render (free)

1. Create a private GitHub repository and upload the contents of this folder, so that
   `package.json` and `render.yaml` are at the top level. Do not upload `.env`.
2. Create a Resend account (resend.com) and an API key.
3. In Render (render.com): New > Blueprint > pick the repository.
4. When asked for values:
   - ENCRYPTION_KEY: 64 hex characters (`openssl rand -hex 32`). Keep a copy: losing it breaks 2FA.
   - RESEND_API_KEY: your key.
5. Wait for the deploy, then open the service's `.onrender.com` address.
6. Register using the same email as your Resend account.

## Limits of this setup (test only, not a launch)
- Email reaches only your own Resend address until you verify a domain and change EMAIL_FROM.
- Uploaded files are erased on each restart or redeploy. Set the S3_* variables (.env.example) to keep them.
- The free database is deleted after 30 days plus a 14-day grace period unless upgraded. No backups.
- The site sleeps after 15 idle minutes; the next visit takes about a minute.
- PDF uploads are refused (no ClamAV scanner).

## Admin account
Run the SQL in README.md ("Admin") against the database's external connection string.
