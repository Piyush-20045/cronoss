# Deploy Cronoss with Coolify on Oracle Always Free

This guide deploys Cronoss as an always-on Next.js application with PostgreSQL on one Oracle Cloud VM managed through Coolify.

## Final architecture

```text
Internet
  |
Coolify proxy (HTTPS)
  |
Cronoss container (Next.js + scheduler)
  |
Private PostgreSQL container
```

The scheduler runs inside the Cronoss container even when no dashboard is open. PostgreSQL remains private and is not exposed to the internet.

## 1. Prepare the repository

Coolify deploys from GitHub, so commit and push the version you want to deploy.

```sh
git status
npm run lint
npm test
npm run build
git push origin main
```

Do not commit `.env`, database URLs, Clerk secret keys, encryption keys, or SSH private keys.

## 2. Create an Oracle Always Free VM

In Oracle Cloud, open **Compute → Instances → Create instance**.

Use these settings when they are available and marked **Always Free eligible**:

- Name: `coolify-server`
- Image: Ubuntu 24.04 LTS
- Shape: `VM.Standard.A1.Flex` (Ampere ARM64)
- OCPUs: `2`
- RAM: `12 GB`
- Boot volume: `100 GB`
- Public IPv4 address: enabled

Generate an SSH key pair and download the private key. Oracle does not show the private key again. Never commit or share it.

Always confirm eligibility and current limits in your Oracle account before creating resources. If Oracle reports insufficient capacity, try another availability domain or retry later.

## 3. Configure Oracle networking

Open **Networking → Virtual Cloud Networks → your VCN → Subnets → your subnet → Security Lists**.

Create these ingress rules:

| Source | Protocol | Destination port | Purpose |
| --- | --- | ---: | --- |
| Your public IP with `/32` | TCP | 22 | SSH |
| `0.0.0.0/0` | TCP | 80 | HTTP and certificates |
| `0.0.0.0/0` | TCP | 443 | HTTPS |
| Your public IP with `/32` | TCP | 8000 | Initial Coolify dashboard |
| Your public IP with `/32` | TCP | 6001 | Coolify live updates |
| Your public IP with `/32` | TCP | 6002 | Coolify web terminal |

Search “what is my IP” to find your current public IP. Keep SSH access open while editing firewall rules. Do not expose PostgreSQL port `5432`.

## 4. Connect to the VM

On your computer:

```sh
chmod 600 /path/to/oracle-key.key
ssh -i /path/to/oracle-key.key ubuntu@YOUR_ORACLE_PUBLIC_IP
```

Replace the key path and public IP with your values.

## 5. Install Coolify

Enter a root shell:

```sh
sudo -i
```

Run Coolify’s official automated installer:

```sh
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

After installation, open:

```text
http://YOUR_ORACLE_PUBLIC_IP:8000
```

Create the first administrator account immediately. The first registered account controls the server.

Coolify stores important installation secrets in:

```text
/data/coolify/source/.env
```

Back up this file securely outside the VM. It is required to restore encrypted Coolify configuration.

## 6. Point domains to Oracle

Create DNS `A` records at your DNS provider:

| Name | Value |
| --- | --- |
| `coolify` | Oracle public IP |
| `cronoss` | Oracle public IP |

This produces domains such as:

```text
coolify.example.com
cronoss.example.com
```

If the domain uses Cloudflare DNS, use **DNS only** while setting up certificates.

In Coolify’s instance settings, set the dashboard URL to:

```text
https://coolify.example.com
```

Save the setting and restart the proxy if Coolify requests it. Confirm the dashboard, live updates, and web terminal work through HTTPS. Then remove public Oracle ingress rules for ports `8000`, `6001`, and `6002`. Keep ports `22`, `80`, and `443`.

## 7. Create the Coolify project

In Coolify:

1. Open **Projects**.
2. Select **Add**.
3. Name the project `Cronoss`.
4. Create or select the `production` environment.

The environment will contain two resources:

```text
Cronoss / production
  ├── PostgreSQL
  └── Cronoss application
```

## 8. Create PostgreSQL

Inside the Cronoss production environment:

1. Select **New Resource → PostgreSQL**.
2. Select standard PostgreSQL 17.
3. Set the initial database name to `cronoss`.
4. Keep the generated username and password.
5. Keep public access disabled.
6. Start the database and wait until it is healthy.
7. Copy the **Postgres URL (internal)** from its configuration.

The URL resembles:

```text
postgresql://postgres:PASSWORD@DATABASE_CONTAINER:5432/cronoss
```

Use the internal URL because the application and database share Coolify’s private Docker network.

For the simplest first production launch, use this fresh database and recreate development jobs. Migrating existing Neon history is optional and can be done later with `pg_dump` and `pg_restore`.

## 9. Add the Cronoss application

Inside the same project and production environment:

1. Select **New Resource → Application**.
2. Choose **GitHub** and connect the Coolify GitHub App.
3. Select `Piyush-20045/cronoss`.
4. Select the `main` branch.
5. Choose **Nixpacks** as the build pack.
6. Set the application port to `3000`.
7. Set replicas to `1`.
8. Set the domain to `https://cronoss.example.com`.
9. Set the health-check path to `/api/health`.

One replica is enough for the initial deployment. Cronoss has database execution leases, but one scheduler uses fewer resources and is easier to operate.

## 10. Configure commands

Use these application commands:

**Install command**

```sh
npm ci
```

**Build command**

```sh
npx prisma generate && npm run build
```

If Coolify provides a **Pre-deployment command**, set it to:

```sh
npx prisma migrate deploy
```

Then use this **Start command**:

```sh
npm start
```

If the Coolify version does not provide a pre-deployment command, use this start command instead:

```sh
npx prisma migrate deploy && npm start
```

Prisma migrations are idempotent: only unapplied migrations run.

## 11. Add application environment variables

Add these variables to the Cronoss application:

```env
DATABASE_URL=PASTE_COOLIFY_POSTGRES_INTERNAL_URL
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_live_...
CLERK_SECRET_KEY=sk_live_...
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
CRONOSS_ENCRYPTION_KEY=YOUR_64_CHARACTER_KEY
CRONOSS_SCHEDULER=on
NODE_ENV=production
PORT=3000
HOSTNAME=0.0.0.0
```

Important rules:

- Use Clerk production keys, not `pk_test_…` or `sk_test_…`.
- Mark `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` as available at build time and runtime.
- Keep secret values runtime-only where Coolify allows it.
- Preserve `CRONOSS_ENCRYPTION_KEY` permanently. Losing or changing it makes existing encrypted job headers unreadable.
- Do not add `CRONOSS_ALLOWED_TARGETS`; users now provide their own public HTTPS endpoints.

For a fresh database, generate the encryption key locally:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Store the result in a password manager or another secure backup.

## 12. Configure Clerk production

In Clerk:

1. Create or switch to the production instance.
2. Add `cronoss.example.com` as the application domain.
3. Copy the production publishable and secret keys to Coolify.
4. Enable the desired email authentication methods.
5. Enable Google as a production social connection.
6. Create a Google OAuth web client when Clerk requests custom credentials.
7. Add the redirect URI provided by Clerk to Google Cloud Console.
8. Add `https://cronoss.example.com` as an authorized JavaScript origin.

Clerk development instances provide shared Google credentials. Production Google login requires credentials configured for your production domain.

## 13. Deploy Cronoss

In Coolify:

1. Save the application configuration and environment variables.
2. Select **Deploy**.
3. Follow the deployment logs.
4. Wait for the application health status to become healthy.

If Prisma cannot reach the database, confirm that `DATABASE_URL` is the PostgreSQL **internal URL** and that both resources use the same Coolify destination/network.

## 14. Verify the deployment

Open:

```text
https://cronoss.example.com/api/health
```

A healthy response resembles:

```json
{
  "ok": true,
  "service": "cronoss"
}
```

Then test the complete scheduler flow:

1. Sign in using email.
2. Sign out and test Google login.
3. Create a one-minute job for an endpoint you control.
4. Close the browser.
5. Wait until the job is due.
6. Reopen the job.
7. Confirm its history includes a successful `scheduled` execution.
8. Confirm the execution occurred without selecting **Run now**.

The `/api/health` endpoint checks web-to-database connectivity. The scheduled history row confirms the background scheduler is running.

## 15. Enable GitHub deployments

Enable automatic deployment for the `main` branch in Coolify. Future deployments become:

```sh
npm run lint
npm test
npm run build
git add <intended-files>
git commit -m "feat: describe the change"
git push origin main
```

Coolify receives the GitHub webhook and deploys the new revision.

## 16. Configure backups

Configure scheduled PostgreSQL backups in Coolify. Store backups outside the Oracle VM using an S3-compatible destination such as Cloudflare R2, Backblaze B2, or Oracle Object Storage.

A useful initial policy is:

```text
Frequency: daily
Retention: 7 backups
```

Also keep an external copy of:

```text
/data/coolify/source/.env
```

A backup stored only on the same VM does not protect against VM or disk loss. Oracle can reclaim idle Always Free instances, so external backups are essential.

## 17. Deploy Team Ledger later

Create a separate Coolify project:

```text
Team Ledger / production
  ├── Team Ledger PostgreSQL
  └── Team Ledger application
```

Use a separate domain, database, database credentials, and environment variables, for example:

```text
teamledger.example.com
```

Do not share Cronoss’s database, database credentials, or encryption key. Schedule application builds at different times if the VM becomes slow during builds.

## 18. Useful troubleshooting commands

Connect to the VM and inspect Coolify containers:

```sh
docker ps
docker stats
df -h
free -h
```

Check Coolify itself:

```sh
docker logs coolify --tail 100
```

Use the application’s **Logs** and **Terminal** tabs inside Coolify for Cronoss-specific problems.

Common issues:

- **Domain does not load:** verify DNS points to Oracle and ports 80/443 are open.
- **Certificate is pending:** set Cloudflare to DNS only and confirm DNS propagation.
- **Database is unreachable:** use the internal PostgreSQL URL and the same Coolify destination.
- **Build cannot find Prisma Client:** confirm the build command runs `npx prisma generate`.
- **Manual runs work but scheduled runs do not:** confirm `CRONOSS_SCHEDULER=on`, replicas are `1`, the container remains running, and history shows a `scheduled` trigger.
- **Google login fails:** confirm Clerk production keys, Google credentials, authorized origins, and Clerk’s redirect URI.

## Free-tier limitations

This setup is appropriate for a free beta, portfolio project, and learning environment. It is not an uptime guarantee.

- Oracle Always Free capacity can be unavailable during provisioning.
- Oracle may reclaim idle free instances.
- One VM is a single point of failure.
- Docker images and build caches consume disk space.
- Coolify simplifies deployment but you still own server updates, monitoring, security, and backups.

Monitor the server through Coolify and periodically check `docker stats`, `free -h`, and `df -h`.
