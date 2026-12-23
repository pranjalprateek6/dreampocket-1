# DreamPocket

**Save for what matters. Spend with purpose.**

[![Checks](https://github.com/pranjalprateek6/dreampocket-1/actions/workflows/checks.yml/badge.svg)](https://github.com/pranjalprateek6/dreampocket-1/actions/workflows/checks.yml)

DreamPocket is a goal-based savings and rewards app for India. Each thing you want gets its own pocket. You earn rewards as you save, and when you pay, you choose which pocket the money comes from.

<a href="docs/screenshots/cover.webp"><img src="docs/screenshots/cover.webp" alt="DreamPocket’s welcome page: Save for your dreams, with a palm tree coloured in as far as the savings"></a>

> **This is a simulation.** Balances, payments, refunds, cashback, vouchers and subscriptions are demonstrations. DreamPocket holds no funds, connects to no bank, and asks for no KYC, Aadhaar or PAN.

It uses free and open-source software only. It needs no API key, no cloud account and no payment card.

**On this page:** [Run it](#run-it) · [Log in](#log-in) · [Features](#features) · [Screenshots](#screenshots) · [Put it online](#put-it-online) · [How it was made](#how-it-was-made) · [How it works](#how-it-works) · [Tests](#tests) · [Known limits](#known-limits)

| Guide | For |
| --- | --- |
| [Run it on your computer](docs/LOCAL_SETUP.md) | Testing it yourself, step by step |
| [Set up Supabase](docs/SUPABASE.md) | The hosted database |
| [Set up Render](docs/RENDER.md) | The public website |
| [Database](docs/DATABASE.md) | Tables, migrations and security |
| [Other hosts](docs/DEPLOYMENT.md) | Neon, or your own server |
| [Design system](DESIGN.md) | Colours, type and the 3D objects |
| [Dependencies and licences](docs/DEPENDENCIES.md) | Every package and its licence |

## Run it

You need [Node.js](https://nodejs.org) 22.22 or newer. **On Windows, use 24.16 or newer** (see [Known limits](#known-limits)).

```sh
git clone https://github.com/pranjalprateek6/dreampocket-1.git
cd dreampocket-1
npm install
npm run dev
```

Open http://localhost:5173 and choose **Explore Demo**. The first start creates the database and the sample data. There is no database to install.

The [local guide](docs/LOCAL_SETUP.md) has a short tour to try, and help if something goes wrong.

## Log in

| Who | On your computer | On a public site |
| --- | --- | --- |
| Demo customer | **Explore Demo**, no password | The same |
| New customer | **Get Started**, with any email address | The same |
| Administrator | **Login**, with `ADMIN_EMAIL` and `ADMIN_PASSWORD` from [.env.example](.env.example) | Your own email address and password. The published one is refused |

Administrators go straight to the admin dashboard. Customers never see that it exists.

The demo customer starts with ₹10,000: ₹5,000 for a PS5, ₹3,000 for a Goa trip, ₹1,500 for Nike shoes and ₹500 unallocated, plus 750 DreamCoins. **Profile, Reset demo data** restores this at any time.

## Features

**Accounts**
- Sign up, log in and log out with email and password, or explore a demo account in one click.
- Name, picture, password, notification choices, and light, dark or automatic theme.

**Wallet and pockets**
- Add demo money, then share it between pockets, move it from one to another, or leave it unallocated.
- Create, edit, pause, archive and complete goals. Each has a target, category, date, note, colour and object.
- **The object is the progress bar.** It starts as white plaster and is painted as far as you have saved.
- Auto Save moves an amount every day, week or month.

**Payments**
- Choose a merchant, an amount and a pocket, review it, then pay.
- Payments can succeed, fail or stay pending. Money leaves the pocket only when a payment succeeds.
- A refund returns the money to the pocket that paid.

**Rewards**
- DreamCoins and vouchers at 10, 25, 50, 75 and 100% of a goal, each given once.
- Saving streaks and challenges, such as ₹50 a day for 30 days.
- Vouchers to redeem with DreamCoins, and a full points history.

**DreamDeals**
- Search and filter offers, activate one, buy with it, and follow the cashback from pending to confirmed or rejected.

**Membership**
- Free has one active goal. DreamPocket Plus, ₹199 a month, has no limit and earns DreamCoins faster.
- Upgrades and cancellations are simulated. Goals are kept when Plus ends.

**History and notifications**
- Every movement of money, with search, filters and details.

**Admin dashboard**
- Totals and charts, users, goals, transactions and subscriptions.
- Edit milestones, DreamCoins rules, vouchers, offers, cashback rates, challenges and plan prices.
- Confirm or reject pending cashback. Every change is recorded.

## Screenshots

Full pages in a desktop browser. Select any picture to see it at full size.

### Start

<table>
<tr><td width="50%" valign="top"><b>Welcome</b><br><a href="docs/screenshots/welcome.webp"><img src="docs/screenshots/welcome.webp" alt="The welcome page: a palm tree half coloured in, then a car, coins, a shoe and every other object"></a></td><td width="50%" valign="top"><b>Home</b><br><a href="docs/screenshots/home.webp"><img src="docs/screenshots/home.webp" alt="Home: a balance of ten thousand rupees above coloured pockets for a PS5, a Goa trip and Nike shoes"></a></td></tr>
<tr><td width="50%" valign="top"><b>Login</b><br><a href="docs/screenshots/login.webp"><img src="docs/screenshots/login.webp" alt="The login page beside a plaster suitcase"></a></td><td width="50%" valign="top"><b>Create an account</b><br><a href="docs/screenshots/signup.webp"><img src="docs/screenshots/signup.webp" alt="The sign-up page beside a plaster game controller"></a></td></tr>
</table>

### Pockets

<table>
<tr><td width="50%" valign="top"><b>All pockets</b><br><a href="docs/screenshots/pockets.webp"><img src="docs/screenshots/pockets.webp" alt="Three pockets and the unallocated balance, each on its own colour"></a></td><td width="50%" valign="top"><b>One pocket</b><br><a href="docs/screenshots/pocket.webp"><img src="docs/screenshots/pocket.webp" alt="The PS5 pocket: ten percent painted, with milestones, details and activity"></a></td></tr>
<tr><td width="50%" valign="top"><b>New pocket</b><br><a href="docs/screenshots/new-pocket.webp"><img src="docs/screenshots/new-pocket.webp" alt="Creating a pocket: name, target, object and colour, with a live preview"></a></td><td width="50%" valign="top"><b>Auto Save</b><br><a href="docs/screenshots/auto-save.webp"><img src="docs/screenshots/auto-save.webp" alt="An Auto Save of five hundred rupees every week"></a></td></tr>
</table>

### Pay

<table>
<tr><td width="50%" valign="top"><b>1. Choose the merchant</b><br><a href="docs/screenshots/pay-1-shop.webp"><img src="docs/screenshots/pay-1-shop.webp" alt="A list of demo merchants with their cashback rates"></a></td><td width="50%" valign="top"><b>2. Enter the amount</b><br><a href="docs/screenshots/pay-2-amount.webp"><img src="docs/screenshots/pay-2-amount.webp" alt="Two thousand rupees to Gaming Store"></a></td></tr>
<tr><td width="50%" valign="top"><b>3. Review</b><br><a href="docs/screenshots/pay-3-review.webp"><img src="docs/screenshots/pay-3-review.webp" alt="The review: five thousand available, three thousand remaining, one hundred cashback"></a></td><td width="50%" valign="top"><b>4. Result</b><br><a href="docs/screenshots/pay-4-paid.webp"><img src="docs/screenshots/pay-4-paid.webp" alt="Payment successful, and the PS5 pocket now holds three thousand rupees"></a></td></tr>
</table>

### Rewards, deals and history

<table>
<tr><td width="50%" valign="top"><b>Rewards</b><br><a href="docs/screenshots/rewards.webp"><img src="docs/screenshots/rewards.webp" alt="DreamCoins, vouchers to redeem and what each milestone earns"></a></td><td width="50%" valign="top"><b>History</b><br><a href="docs/screenshots/history.webp"><img src="docs/screenshots/history.webp" alt="Every deposit, saving, payment, refund and cashback, by day"></a></td></tr>
<tr><td width="50%" valign="top"><b>DreamDeals</b><br><a href="docs/screenshots/deals.webp"><img src="docs/screenshots/deals.webp" alt="Deals by category, each on its own colour"></a></td><td width="50%" valign="top"><b>One deal</b><br><a href="docs/screenshots/deal.webp"><img src="docs/screenshots/deal.webp" alt="Five percent demo cashback at Amazon, with its conditions"></a></td></tr>
<tr><td width="50%" valign="top"><b>Saving challenges</b><br><a href="docs/screenshots/challenges.webp"><img src="docs/screenshots/challenges.webp" alt="Challenges in progress, ready to join and complete"></a></td><td width="50%" valign="top"><b>DreamCoins history</b><br><a href="docs/screenshots/coins.webp"><img src="docs/screenshots/coins.webp" alt="Every DreamCoin earned and spent"></a></td></tr>
<tr><td width="50%" valign="top"><b>Cashback</b><br><a href="docs/screenshots/cashback.webp"><img src="docs/screenshots/cashback.webp" alt="Pending, confirmed and rejected cashback"></a></td><td width="50%" valign="top"><b>Notifications</b><br><a href="docs/screenshots/notifications.webp"><img src="docs/screenshots/notifications.webp" alt="A list of recent notifications"></a></td></tr>
</table>

### Profile and membership

<table>
<tr><td width="50%" valign="top"><b>Membership</b><br><a href="docs/screenshots/membership.webp"><img src="docs/screenshots/membership.webp" alt="Free and DreamPocket Plus compared"></a></td><td width="50%" valign="top"><b>About</b><br><a href="docs/screenshots/about.webp"><img src="docs/screenshots/about.webp" alt="What DreamPocket is, what it is not and how it is built"></a></td></tr>
<tr><td width="50%" valign="top"><b>Profile</b><br><a href="docs/screenshots/profile.webp"><img src="docs/screenshots/profile.webp" alt="The demo customer’s profile"></a></td><td width="50%" valign="top"><b>Help</b><br><a href="docs/screenshots/help.webp"><img src="docs/screenshots/help.webp" alt="Common questions"></a></td></tr>
</table>

### Dark theme

<table>
<tr><td width="50%" valign="top"><b>Home</b><br><a href="docs/screenshots/home-dark.webp"><img src="docs/screenshots/home-dark.webp" alt="Home in the dark theme"></a></td><td width="50%" valign="top"><b>One pocket</b><br><a href="docs/screenshots/pocket-dark.webp"><img src="docs/screenshots/pocket-dark.webp" alt="The PS5 pocket in the dark theme"></a></td></tr>
<tr><td width="50%" valign="top"><b>Rewards</b><br><a href="docs/screenshots/rewards-dark.webp"><img src="docs/screenshots/rewards-dark.webp" alt="Rewards in the dark theme"></a></td><td width="50%" valign="top"><b>DreamDeals</b><br><a href="docs/screenshots/deals-dark.webp"><img src="docs/screenshots/deals-dark.webp" alt="Deals in the dark theme"></a></td></tr>
<tr><td width="50%" valign="top"><b>All pockets</b><br><a href="docs/screenshots/pockets-dark.webp"><img src="docs/screenshots/pockets-dark.webp" alt="Pockets in the dark theme"></a></td><td width="50%" valign="top"><b>Settings</b><br><a href="docs/screenshots/settings-dark.webp"><img src="docs/screenshots/settings-dark.webp" alt="Settings in the dark theme"></a></td></tr>
</table>

### On a phone

<table>
<tr><td width="25%" valign="top"><b>Welcome</b><br><a href="docs/screenshots/welcome-phone.webp"><img src="docs/screenshots/welcome-phone.webp" alt="Welcome on a phone"></a></td><td width="25%" valign="top"><b>Home</b><br><a href="docs/screenshots/home-phone.webp"><img src="docs/screenshots/home-phone.webp" alt="Home on a phone"></a></td><td width="25%" valign="top"><b>One pocket</b><br><a href="docs/screenshots/pocket-phone.webp"><img src="docs/screenshots/pocket-phone.webp" alt="The Goa Trip pocket on a phone"></a></td><td width="25%" valign="top"><b>Rewards</b><br><a href="docs/screenshots/rewards-phone.webp"><img src="docs/screenshots/rewards-phone.webp" alt="Rewards on a phone"></a></td></tr>
</table>

### Admin dashboard

<table>
<tr><td width="50%" valign="top"><b>Overview</b><br><a href="docs/screenshots/admin-overview.webp"><img src="docs/screenshots/admin-overview.webp" alt="Totals, charts and savings by category"></a></td><td width="50%" valign="top"><b>Milestones, DreamCoins and vouchers</b><br><a href="docs/screenshots/admin-rewards.webp"><img src="docs/screenshots/admin-rewards.webp" alt="Editing what milestones earn, the DreamCoins rules and the vouchers"></a></td></tr>
<tr><td width="50%" valign="top"><b>Users</b><br><a href="docs/screenshots/admin-users.webp"><img src="docs/screenshots/admin-users.webp" alt="Every user with plan, wallet and DreamCoins"></a></td><td width="50%" valign="top"><b>Savings goals</b><br><a href="docs/screenshots/admin-goals.webp"><img src="docs/screenshots/admin-goals.webp" alt="Every goal with pause and archive"></a></td></tr>
<tr><td width="50%" valign="top"><b>Transactions</b><br><a href="docs/screenshots/admin-transactions.webp"><img src="docs/screenshots/admin-transactions.webp" alt="Every simulated transaction"></a></td><td width="50%" valign="top"><b>Cashback decisions</b><br><a href="docs/screenshots/admin-cashback.webp"><img src="docs/screenshots/admin-cashback.webp" alt="Pending cashback to confirm or reject"></a></td></tr>
<tr><td width="50%" valign="top"><b>Offers</b><br><a href="docs/screenshots/admin-offers.webp"><img src="docs/screenshots/admin-offers.webp" alt="Every offer, with editing"></a></td><td width="50%" valign="top"><b>Challenges</b><br><a href="docs/screenshots/admin-challenges.webp"><img src="docs/screenshots/admin-challenges.webp" alt="Every challenge, with editing"></a></td></tr>
<tr><td width="50%" valign="top"><b>Plans and subscriptions</b><br><a href="docs/screenshots/admin-membership.webp"><img src="docs/screenshots/admin-membership.webp" alt="Plan prices and limits, and every subscription"></a></td><td width="50%"></td></tr>
</table>

`npm run build`, then `npm run screenshots`, takes all of these again.

## Put it online

A free public site takes two accounts, which you create yourself:

1. **[Supabase](docs/SUPABASE.md)** for the database.
2. **[Render](docs/RENDER.md)** for the website. [render.yaml](render.yaml) holds its settings, so you enter only three values.

After that, every push to `main` goes online once the tests pass.

## How it was made

DreamPocket was built from a written product brief.

- **The money rules** live on the server and in the database, not in the screens, so no button can break them.
- **The features** followed the brief: pockets, payments, rewards, deals, membership and the admin dashboard, with tests.
- **The design** was done twice. After studying 14 finance products, the app was redesigned around one idea: a dream starts as blank plaster and colours in as you save. No branding or artwork was copied.
- **The 19 objects** are original. Each is described as a mathematical solid in [scripts/objects](scripts/objects), and rendered twice: once as plaster, once painted.
- **Every page** was checked for contrast, symmetry, small screens and errors.

| Part | Built with |
| --- | --- |
| App | React, TypeScript, Vite, Tailwind CSS, React Router, Motion, React Hook Form, Zod, Recharts, Lucide, Sonner |
| API | Node.js, Express, bcrypt, secure cookie sessions |
| Database | PostgreSQL. Built in for local use ([PGlite](https://pglite.dev)), or hosted, for example on Supabase |
| Tests | Vitest, React Testing Library, Playwright, ESLint |
| Typeface | Anek Latin by Ek Type, Mumbai |

## How it works

```mermaid
flowchart LR
  A["React app<br>src/"] -- "JSON and a session cookie" --> B["Express API<br>server/routes"]
  B --> C["Business rules<br>server/services"]
  C -- "one transaction for each action" --> D[("PostgreSQL<br>supabase/migrations")]
```

```
shared/      Rules, validation and types used by both sides
server/      Express API: routes call services, services hold the business logic
src/         React app: pages, components, hooks, context, services
supabase/    SQL migrations and catalogue seed (plain PostgreSQL)
scripts/     Licence check, screenshots and the 3D objects
tests/       server (rules and API), ui (components), e2e (browser)
docs/        Guides and screenshots
```

- **Money is whole paise.** No rupee amount is ever a floating-point number.
- **The wallet always adds up.** Wallet = pockets + unallocated. PostgreSQL checks this when each transaction commits, so code that breaks the rule cannot save.
- **Each action is one database transaction.** If any part fails, nothing changes.
- **Nothing happens twice.** Each money request carries a key. A double click or a retry after a lost connection returns the first result.
- **Customers see only their own rows.** The API checks this, and PostgreSQL row-level security enforces it again.
- **Admin is invisible to customers.** Admin addresses answer “not found”, and the admin screens are a separate download.
- **Passwords** are hashed with bcrypt. Sessions use HttpOnly cookies, and the database stores only a hash of each one.

### Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | API and web app, reloading as you edit |
| `npm run build`, then `npm start` | One production server for both |
| `npm run db:migrate`, `npm run db:seed` | Create the tables, and add the sample data. `npm run dev` does both for you |
| `npm run db:reset` | Clears the built-in database and creates it again |
| `npm run licences` | Rewrites the licence list, and fails if a package is not open source |
| `npm run screenshots` | Takes the pictures on this page again |

### Choices worth knowing

- **The demo customer is on Free but has three active goals.** The brief asks for both. The demo customer is therefore a former Plus member, whose goals are kept but who cannot add more.
- **Amazon, Myntra and Zomato** appear as examples because the brief names them. Every screen that shows them says there is no partnership. Their names belong to their owners. Take legal advice before using them in public marketing.
- **Cashback** waits two minutes before it confirms, so you can see it happen in a demo. An administrator can change the wait or decide each one.

## Tests

| Command | What it checks |
| --- | --- |
| `npm test` | Money rules, permissions, the API and components, on a real PostgreSQL |
| `npm run test:e2e` | Whole journeys in a browser, on the production build. Run `npx playwright install chromium` once first |
| `npm run lint`, `npm run typecheck` | The code |

They cover wallet sums, allocations, moves, payments, refunds, milestones, DreamCoins, vouchers, plan limits, admin permissions, saved data and login. A test also fails if a colour change makes text too faint (below 4.5:1, the WCAG 2.2 AA limit).

GitHub runs everything on each push, and runs the API tests again on a separate PostgreSQL 17 server.

## Known limits

- **Node 24.15 on Windows can crash** when a program opens many network connections quickly. This is a fault in that Node release, not in DreamPocket. Node 24.16 fixes a matching Windows network fault. The tests and the development server reuse connections to avoid it.
- **There is no “forgot password”.** It needs an email service. An open-source mail server such as Postal could provide one for free, on a machine you run.
- **Pending cashback and Auto Save run while the server is running.** If it was asleep, they catch up when it wakes.
- **It is a prototype.** Handling real money in India needs licences, KYC and security reviews that this project does not attempt.

## Licence

No licence has been chosen for DreamPocket’s own code, so all rights are reserved. The packages it uses keep their own open-source licences, listed in [docs/DEPENDENCIES.md](docs/DEPENDENCIES.md).
