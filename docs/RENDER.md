# Put DreamPocket online with Render

[Render](https://render.com) runs the site for free from your GitHub repository. The file [render.yaml](../render.yaml) already holds the settings, so there is little to type.

**First finish [SUPABASE.md](SUPABASE.md), steps 1 to 3.** Render erases files on every restart, so the built-in database cannot be used there.

## 1. Create the site

1. Sign in at https://dashboard.render.com with GitHub.
2. Choose **New**, then **Blueprint**.
3. Choose **Connect** beside `dreampocket-1`. If it is not listed, give Render access to that repository when it offers to.
4. Give the Blueprint a name and keep the branch `main`.
5. Fill in the three values it asks for:

   | Setting | Value |
   | --- | --- |
   | `DATABASE_URL` | The Session pooler string from Supabase, with your password in it |
   | `DATABASE_SSL_CA` | Open the `.crt` file in Notepad and paste all of it, including the BEGIN and END lines |
   | `ADMIN_EMAIL` | The email address you want to log in with as administrator |

6. Choose **Deploy Blueprint**.

## 2. Check it

Open the service’s log. When the site is ready, the log says:

```
DreamPocket API on http://localhost:10000 using PostgreSQL
```

Your address is at the top of the page and ends in `onrender.com`. Then check:

- `https://YOUR-SITE.onrender.com/api/health` shows `{"ok":true,"database":"postgres"}`.
- **Explore Demo** opens with ₹10,000.

## 3. Log in as administrator

Render invented a strong password for you. Open the service’s **Environment** page and reveal `ADMIN_PASSWORD`. Log in with it and your `ADMIN_EMAIL`.

The account is created on the first start. Changing these two settings later does not change it. If you already ran the app on this Supabase project from your computer, the administrator is the one you made then.

## Update the site

Push to `main`. GitHub runs the tests, and Render publishes the new version only if they pass.

## What the free plan gives you

These are the limits [Render’s free plan page](https://render.com/docs/free) stated on 23 December 2026. Check them again before you rely on them.

| | |
| --- | --- |
| Running time | 750 hours a month, enough for one site all month |
| Sleep | After 15 minutes without visitors. The next visit takes about a minute to wake it |
| Traffic | [5 GB a month](https://render.com/docs/outbound-bandwidth) |
| Builds | [500 minutes a month](https://render.com/docs/build-pipeline) |
| Speed | A tenth of a processor, so logging in with a password can take a few seconds. Explore Demo is quicker |
| Card | Render’s [first tutorial](https://render.com/docs/your-first-deploy) says no payment is required. Without a card, the site is suspended for the rest of the month if you pass a limit, and you are not charged |

**Before a presentation**, open the site a few minutes early so it is awake.

While the site sleeps, Auto Save and pending cashback wait. They catch up when it wakes.

## What render.yaml sets

You do not need to change these. To set up the service by hand instead, choose **New**, **Web Service**, and enter them yourself.

| Setting | Value | Why |
| --- | --- | --- |
| Region | `singapore` | The nearest to India. Match your database |
| Build command | `npm ci --include=dev && npm run build` | The build tools are development packages |
| Start command | `npm start` | |
| Health check path | `/api/health` | Checks the database too |
| `NODE_VERSION` | `24` | |
| `NODE_ENV` | `production` | Secure cookies, and no published passwords |
| `DATABASE_SSL` | `true` | Encrypts the connection, and checks the certificate |
| `TRUST_PROXY` | `all` | Render [puts the visitor’s address first](https://feedback.render.com/features/p/send-the-correct-xforwardedfor). Without this, ten wrong passwords from one person could block everyone |
| `ADMIN_PASSWORD` | Invented by Render | |

## Problems

The log explains database faults in plain words. [SUPABASE.md](SUPABASE.md#problems) lists them.

| What you see | What to do |
| --- | --- |
| “No administrator was created” | Set `ADMIN_PASSWORD` on the Environment page, then deploy again |
| The site worked, then shows errors after a quiet week | Supabase paused the project. Resume it there |
| A push did not go online | A test failed. Look at the **Actions** tab on GitHub |
| The build cannot find `vite` or `tsc` | The build command is missing `--include=dev` |

## What has been tested

`render.yaml` was checked against [Render’s published rules](https://render.com/schema/render.yaml.json). The same build and start commands, settings and port were run on a local computer with a Supabase-like database. **It has not been deployed to Render**, because that needs your account.
