# Set up the database on Supabase

[Supabase](https://supabase.com) hosts PostgreSQL for free. DreamPocket uses it **as a database only**: it has its own login, so you do not need Supabase Auth or any Supabase API key.

Do this first, then put the site online with [RENDER.md](RENDER.md).

You will finish with three things:

| | Example |
| --- | --- |
| Connection string | `postgresql://postgres.abcdefgh:PASSWORD@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres` |
| Certificate | A small file ending in `.crt` |
| Database password | Kept in your password manager |

## 1. Create the project

1. Sign in at https://supabase.com/dashboard and create a new project on the **Free** plan.
2. Name it `dreampocket`.
3. Choose a long database password made of **letters and numbers only**. Symbols such as `@` or `/` have to be encoded in a connection string and are easy to get wrong. Save it now: [Supabase does not show it again](https://supabase.com/docs/guides/database/connecting-to-postgres).
4. For the region, choose **Southeast Asia (Singapore)** if you will use Render, so the database is beside the server. Mumbai is nearer to India, but Render has no server there. The region [cannot be changed later](https://supabase.com/docs/guides/platform/regions).

## 2. Copy the connection string

1. Open the project and choose **Connect** at the top.
2. Choose **Session pooler** and copy the string.
3. Replace the password placeholder with your database password.

Check two things: the host contains `pooler.supabase.com`, and the port is `5432`.

**Do not use the direct connection.** On the Free plan it [works over IPv6 only](https://supabase.com/docs/guides/database/connecting-to-postgres), which many networks do not have, and Render does not say that it does.

## 3. Download the certificate

Supabase signs its own certificates, so DreamPocket needs a copy to be sure it is really talking to Supabase.

In **Database settings**, find **SSL Configuration** and download the certificate. Save it as `.data/supabase-ca.crt` in the project folder. Git ignores that folder.

## 4. Try it from your computer

This is optional, but it finds mistakes before Render is involved.

Copy `.env.example` to `.env`, then set:

```
DATABASE_URL=postgresql://postgres.abcdefgh:PASSWORD@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres
DATABASE_SSL=true
DATABASE_SSL_CA=./.data/supabase-ca.crt
```

Create the tables:

```sh
npm run db:migrate
```

It lists the files it applied, `0001_schema.sql` to `0006_close_data_api.sql`. The tables now appear in Supabase’s **Table Editor**.

To run the app itself on Supabase, first set your own `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`, then use `npm run dev`. The administrator is created **once**, with the password in place at that moment. If you create it here, Render will use the same one.

To go back to the built-in database, empty `DATABASE_URL`.

## 5. Turn off the Data API

Supabase can publish your tables through its own web API. DreamPocket does not use it. The last migration already removes its access to every table, and row-level security hides every row. Turning it off is one more lock:

Open the [Data API page](https://supabase.com/dashboard/project/_/integrations/data_api/overview) and turn **Enable Data API** off.

## Good to know

These are the limits [Supabase’s pricing page](https://supabase.com/pricing) stated on 23 December 2026. Check them again before you rely on them.

- **Free allows** two active projects, 500 MB of database for each, and 5 GB of traffic a month. Its pages do not say whether sign-up asks for a card.
- **A free project pauses after a week without activity.** The site shows errors until you resume it from the dashboard. Open the site every few days, and always the day before a presentation.
- **Do not paste the migration files into the SQL Editor.** The server applies each one once and keeps a record. Files run by hand are not in that record, so the server would try them again and fail.
- **To start again**, delete the project and create a new one. `npm run db:reset` refuses to touch a hosted database.

## Problems

DreamPocket explains the usual faults in its log.

| Message | What to do |
| --- | --- |
| “This is Supabase’s direct address” | Copy the **Session pooler** string instead |
| “The database signs its own certificate” | `DATABASE_SSL_CA` is missing or is not the file from step 3 |
| “DATABASE_URL is not a valid address” | The password contains symbols. Reset it to letters and numbers in **Database settings** |
| “The database refused the password” | Use the database password, not your Supabase login |
| “Supabase does not know this user name” | Copy the string again. The user must be `postgres.` and your project’s reference |
| “The database could not be reached” | The project may be paused. Resume it in the dashboard |

## What has been tested

DreamPocket was run in production mode against a local PostgreSQL arranged like Supabase: a user that is not a superuser, a privately signed certificate, and the same public API roles. The tables were created, the app and login worked, and those roles could not read anything. Supabase’s real pooler was also checked to confirm that it signs its own certificate. **It has not been run on a real Supabase project**, because that needs your account.
