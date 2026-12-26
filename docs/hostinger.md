# Hostinger Ubuntu • CloudPanel staging runbook

Target one Node 24 process on 127.0.0.1:3100. CloudPanel manages Nginx and TLS. A shared SQLite file survives releases. No Prisma or database daemon is needed. These steps have not been run against a VPS.

## 1. Prepare a restricted site

Point a staging hostname at the VPS. In CloudPanel create a Node.js site with port 3100, a dedicated non-root site user and Node 24. Set up a trusted certificate and restrict staging access by IP or HTTP authentication. Keep port 3100 private. Install Git, curl and sqlite3 from Ubuntu packages with admin access if missing. Use the site user's SSH session for the rest. Check that the active shell uses the same Node 24 installation as the site.

```sh
node -v
npm -v
npm install -g pm2
umask 077
mkdir -p "$HOME/eyocode/releases" "$HOME/eyocode/shared/data" "$HOME/eyocode/backups"
chmod 700 "$HOME/eyocode/shared/data" "$HOME/eyocode/backups"
```

## 2. Build an immutable release

Replace the account, approved commit SHA and HTTPS origin below. For a private repository use a read-only SSH deploy key and the corresponding SSH clone URL. Do not place tokens in command lines. Run in Bash.

```bash
set -euo pipefail
export EYOCODE_ORIGIN=https://studio.example.org
export NEXT_TELEMETRY_DISABLED=1
repo=https://github.com/YOUR_ACCOUNT/eyocode-studio.git
rev=FULL_APPROVED_COMMIT_SHA
release="$HOME/eyocode/releases/$rev"
git clone "$repo" "$release"
cd "$release"
git checkout --detach "$rev"
test "$(git rev-parse HEAD)" = "$rev"
npm ci
npm run check
npm run geometry
npm run build
npm test
npm audit --audit-level=high
```

## 3. Activate and check

On a first install run the following inside the release directory. PM2 uses the absolute release path and the shared data directory. The environment variable must be the exact public origin without a trailing slash.

```bash
pm2 start deploy/ecosystem.config.cjs
pm2 status
curl --retry 6 --retry-connrefused -fsS http://127.0.0.1:3100/api/health
curl -fsS "$EYOCODE_ORIGIN/api/health"
pm2 save
pm2 startup
```

Run the privileged startup command printed by PM2 for this user. If access protection blocks the public curl request, verify the health response in an authorized browser instead. Check the app after a maintenance reboot. Configure PM2 log rotation and alerts for restarts, disk space and health failures.

## 4. Verify Nginx and abuse controls

Use CloudPanel's existing Node proxy. Check it preserves the public Host, scheme and client IP. Bypass shared caching for /api/ and /r/. Keep the panel's TLS and ACME rules. Restrict unknown hostnames. Do not expose source directories or the database.

Before anonymous use, define a rate zone once at Nginx http scope, for example:

```nginx
limit_req_zone $binary_remote_addr zone=eyocode_create:10m rate=10r/m;
```

Add a dedicated location inside the HTTPS app server, retaining the site's existing staging access controls. Adapt the upstream if the CloudPanel template uses a second proxy layer.

```nginx
location = /api/create {
    client_max_body_size 16k;
    limit_req zone=eyocode_create burst=5 nodelay;
    limit_req_status 429;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_pass http://127.0.0.1:3100;
}
```

Validate with sudo nginx -t before applying changes. Check client IP attribution if using a CDN. Verify creation, duplicate reuse, every geometry, both SVG backgrounds, kit links, TLS and 302 destinations. Test a restart. Set up abuse reporting and operator takedowns. To disable a confirmed abusive link, back up first and use sqlite3 interactively on the shared database with a verified ID:

```sql
UPDATE links SET disabled=1 WHERE id='REPLACE_WITH_VERIFIED_ID';
SELECT changes();
```

Expect one change and a 404 on the resolver.

## 5. Back up and roll back

Run deploy/backup.sh as the site user after initial creation, before every deployment and on a daily schedule. Copy backups off-host with encryption and restricted access. Test restores on a separate staging directory. A Git push does not include any mappings.

For subsequent releases build first, record the previous release path and run its backup script. Schedule a brief maintenance window. Use pm2 delete eyocode to unregister only this process, then start the new release with the activation commands. If it fails, unregister it and repeat activation in the previous directory with the same origin. Preserve both releases. If a schema changes, verify backward compatibility first. For a restore, stop the process, preserve the entire data directory including WAL files, and restore the verified backup into a fresh private directory as studio.sqlite. Reconcile newer writes before switching.

References: [CloudPanel site options](https://www.cloudpanel.io/docs/v2/frontend-area/add-site/) · [PM2 reboot setup](https://pm2.keymetrics.io/docs/usage/startup/).
