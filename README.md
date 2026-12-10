# AMF THE GYM

A small Express and MySQL backend for the single-page AMF THE GYM website. The public website is in `public/`; the admin dashboard is at `/admin`.

## Requirements

- Node.js 18 or newer and npm
- MySQL 8 or a compatible hosted MySQL database

## Run locally

1. Install dependencies from the project folder:

   ```bash
   npm install
   ```

2. Create the database in MySQL:

   ```sql
   CREATE DATABASE amf_the_gym CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

3. Run the schema against that database. For example, with the MySQL command-line client:

   ```bash
   mysql -u root -p amf_the_gym < schema.sql
   ```

   Or open `schema.sql` in MySQL Workbench and execute it with `amf_the_gym` selected. The schema creates the enquiries, members, plans, settings, and admins tables, and seeds the three plans and default gym timings.

4. Copy `.env.example` to `.env` and enter the local database credentials. Set `SESSION_SECRET` to a long, random value. Set a unique admin password of at least 12 characters.

   ```bash
   # macOS / Linux
   cp .env.example .env

   # Windows PowerShell
   Copy-Item .env.example .env
   ```

5. Create the first admin account. The script hashes the password with bcrypt before saving it:

   ```bash
   npm run seed-admin
   ```

6. Start the site:

   ```bash
   npm start
   ```

   Open <http://localhost:3000> for the public website and <http://localhost:3000/admin> to sign in. The MySQL session store creates its own `sessions` table automatically on startup.

## Admin use

- **Overview** shows new enquiry, active member, and upcoming expiry counts.
- **Enquiries** supports name/phone/goal search, status filtering, status updates, and WhatsApp links.
- **Members** lets you add, edit, and delete memberships. End dates are calculated from the selected plan; expired and soon-to-expire members are highlighted.
- **Settings** updates the three plan prices, timings, phone, WhatsApp, and Instagram values. Public plan/timing/contact values load from the API when the website opens or refreshes.
- Log out from the top-right button. Admin API routes require the session cookie.

The seed script can be run again with the same username to change that admin's password. Keep `.env` private and do not commit it.

## Deploying

You can deploy the Node app to Render or Railway and use a hosted MySQL database from a provider that allows network access from the app. Add the variables from `.env.example` in the host's environment settings; do not upload `.env`. Run `schema.sql` once against the hosted database, then run `npm run seed-admin` once with the production admin credentials. Set `NODE_ENV=production` and use the provider's HTTPS URL so the session cookie is secure. Set `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME` to the hosted MySQL values.

`PORT` is read from the hosting environment. The login and enquiry rate limits are intentionally small, process-local limits; if you scale to multiple app instances, move those counters to a shared store such as Redis.

## API summary

Public endpoints:

- `GET /api/health` (checks the MySQL connection)
- `GET /api/plans`
- `GET /api/settings`
- `POST /api/enquiry` with `name`, `phone`, `fitness_goal`, and optional `plan_interested`

Admin endpoints are under `/api/admin`. Sign in with `POST /api/admin/login`; all dashboard, enquiry, member, and settings management routes require that login session.
