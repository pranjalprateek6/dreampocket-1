# Run DreamPocket on your computer

This takes about five minutes. You need no account, no database and no payment card.

## 1. Install Node.js

Install [Node.js](https://nodejs.org) 22.22 or newer. **On Windows, use 24.16 or newer**, because 24.15 can crash (see [Problems](#problems)). To see what you have:

```sh
node --version
```

You also need [Git](https://git-scm.com) to download the code.

## 2. Download and start it

```sh
git clone https://github.com/pranjalprateek6/dreampocket-1.git
cd dreampocket-1
npm install
npm run dev
```

If the repository is private, Git asks you to sign in to a GitHub account that can see it.

Open **http://localhost:5173** and choose **Explore Demo**. If that port is busy, the terminal shows the one it used instead.

The first start creates the database and the sample data. It uses [PGlite](https://pglite.dev), which is PostgreSQL built into the project, and keeps everything in the `.data` folder. To stop, press `Ctrl+C`.

## 3. Log in

| Who | How |
| --- | --- |
| Demo customer | **Explore Demo**. No password needed |
| Demo customer, with a password | `DEMO_EMAIL` and `DEMO_PASSWORD` in [.env.example](../.env.example) |
| New customer | **Get Started**. Any email address works, because nothing is sent to it |
| Administrator | **Login**, with `ADMIN_EMAIL` and `ADMIN_PASSWORD` in [.env.example](../.env.example) |

These passwords are public and only for your own computer. A hosted site never creates an administrator with the published password.

## 4. Try everything

1. **Pay from a pocket.** Pay, Gaming Store, ₹2,000, PS5. The review shows ₹5,000 available, ₹3,000 remaining and ₹100 demo cashback.
2. **Make a payment fail.** On the review step, choose Decline or Keep pending. No money leaves the pocket.
3. **Refund it.** Open the payment in History. The money returns to PS5 and its cashback is rejected.
4. **Reach a milestone.** Add ₹3,000, then save it into Goa Trip. It reaches 50%, and you earn DreamCoins and a voucher.
5. **Redeem and use a voucher** in Rewards.
6. **Meet the Free limit.** Choose New pocket. Upgrade, add a pocket, then use “Demo: end Plus now” in Membership. Your pockets stay.
7. **Run the business.** Log in as the administrator, change the price of Plus or an offer, and see it as a customer.

**Profile, Reset demo data** puts the demo customer back to the start. To erase everything, including accounts you made, stop the server and run `npm run db:reset`.

## 5. Try the finished build

`npm run dev` is for editing. This runs what a host would run, on one address.

Windows PowerShell:

```powershell
npm run build
$env:NODE_ENV = 'production'; $env:COOKIE_SECURE = 'false'; npm start
```

macOS or Linux:

```sh
npm run build
NODE_ENV=production COOKIE_SECURE=false npm start
```

Open http://localhost:4310. It shares the data from `npm run dev`, so stop that first.

To see it on a phone on the same Wi-Fi, open `http://YOUR-COMPUTER-IP:4310` there.

`COOKIE_SECURE=false` is needed only because this address is not HTTPS. **Never set it on a public site.** When you finish in PowerShell, close that window so the settings do not stay on.

## 6. Run the tests

| Command | What it checks |
| --- | --- |
| `npm test` | Money rules, API and components |
| `npm run test:e2e` | The whole app in a real browser. Run `npx playwright install chromium` once first |
| `npm run lint` and `npm run typecheck` | The code |

## Change a setting

Copy `.env.example` to `.env` and edit the copy. Every setting is explained there. Git ignores `.env`, so your passwords stay on your computer.

To use your own PostgreSQL, see [DATABASE.md](DATABASE.md). To use Supabase, see [SUPABASE.md](SUPABASE.md).

## Problems

| What you see | What to do |
| --- | --- |
| Node closes by itself on Windows | Node 24.15 can crash when many connections open quickly. Install 24.16 or newer |
| PowerShell says running scripts is disabled | Type `npm.cmd` instead of `npm` |
| “Port 4310 is not available” | DreamPocket is already running. Close the other window, or set `API_PORT` in `.env` |
| “Too many attempts” when logging in | Wait 15 minutes, or restart the server |
| The administrator cannot log in | The account keeps the password it was created with. `npm run db:reset` creates it again, and erases everything else |
