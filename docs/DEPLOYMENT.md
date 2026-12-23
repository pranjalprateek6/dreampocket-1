# Choosing where to host DreamPocket

DreamPocket builds to one Node.js server that serves both the app and its API, and it needs a PostgreSQL database. Nothing in it depends on one provider.

| You want | Read |
| --- | --- |
| To run it on your computer | [LOCAL_SETUP.md](LOCAL_SETUP.md) |
| A free public site | [SUPABASE.md](SUPABASE.md), then [RENDER.md](RENDER.md) |
| Another host | This page |

## Settings for any public site

Build with `npm ci --include=dev && npm run build`, start with `npm start`, and check health at `/api/health`. The site must use HTTPS.

| Variable | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `PORT` | Most hosts set it for you |
| `DATABASE_URL` | Your PostgreSQL connection string |
| `DATABASE_SSL` | `true` for a hosted database |
| `DATABASE_SSL_CA` | Only if the host signs its own certificate, as Supabase does: the file’s name or its text |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Your own. Without a password, no administrator is created |
| `TRUST_PROXY` | How many proxies stand in front of the server. The default is `1`. Use `all` only if the host puts the visitor’s own address first, as Render does |

The administrator is created on the first start. Later changes to these two values do not alter an existing account.

## Neon instead of Supabase

[Neon](https://neon.com/pricing) is another free PostgreSQL. Its page stated 1 GB for each project and 100 compute-hours a month, with no card, on 23 December 2026. Copy the **direct** connection string, not the pooled one, and set `DATABASE_SSL=true`. No certificate file is needed.

On a host that never sleeps, DreamPocket looks for due Auto Saves every minute. That keeps Neon awake and could use up its monthly hours.

Render also has a free PostgreSQL, but it [expires after 30 days](https://render.com/docs/free).

## Your own server

Any Linux machine works. Run PostgreSQL and `npm start` under systemd, with [Caddy](https://caddyserver.com) in front for free HTTPS. Both are open source.

## Why not GitHub Pages, Vercel or Netlify?

GitHub Pages and Cloudflare Pages serve files only, and DreamPocket needs its API and database. GitHub also [says](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) that Pages is not for running an online business or for sending passwords. Vercel and Netlify run code as short-lived functions. DreamPocket expects a server that stays running, and has not been adapted to or tested on them.
