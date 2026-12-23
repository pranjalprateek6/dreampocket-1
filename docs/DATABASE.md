# Database

DreamPocket uses PostgreSQL. The SQL in `supabase/` is standard, so it runs on any of these without changes.

| Option | Set up |
| --- | --- |
| Embedded (default) | Nothing. Leave `DATABASE_URL` empty. Data is in `.data/pglite` |
| Your own PostgreSQL, 15 or newer | Below |
| Supabase | [SUPABASE.md](SUPABASE.md) |
| Neon | [DEPLOYMENT.md](DEPLOYMENT.md#neon-instead-of-supabase) |

## Use your own PostgreSQL

1. Install PostgreSQL from https://www.postgresql.org/download/ (free).
2. Create a database, in pgAdmin or with `createdb -U postgres dreampocket`.
3. Copy `.env.example` to `.env` and set:

   ```
   DATABASE_URL=postgres://postgres:YOUR_PASSWORD@localhost:5432/dreampocket
   ```

4. Run `npm run dev`. The server applies any new migrations, then adds the sample data.

The database user must own the database and be allowed to create roles. An ordinary owner is enough. It does not need to be a superuser.

`npm run db:migrate` and `npm run db:seed` do the two steps on their own. `npm run db:reset` works on the embedded database only, so it can never erase a shared one.

## Files

| File | Contents |
| --- | --- |
| `migrations/0001_schema.sql` | Tables, foreign keys, constraints, indexes |
| `migrations/0002_ledger_guard.sql` | The rule that wallets always add up |
| `migrations/0003_row_level_security.sql` | The restricted role and its policies |
| `migrations/0004_demo_data.sql` | The function that restores the demo customer |
| `migrations/0005_pocket_fields.sql` | Gives pockets the ten colours of the new design |
| `migrations/0006_close_data_api.sql` | Shuts the tables to Supabase’s public web API. Does nothing elsewhere |
| `seed.sql` | Merchants, offers, vouchers, challenges, plans, milestones |

To change the schema, add a new numbered file. Each file runs once, inside a transaction.

## Tables

| Area | Tables |
| --- | --- |
| People | `users`, `profiles`, `sessions`, `notifications` |
| Money | `wallets`, `savings_goals`, `savings_allocations`, `transactions`, `auto_save_rules`, `idempotency_keys` |
| Rewards | `dreamcoins_ledger`, `rewards`, `reward_redemptions`, `reward_milestones`, `milestone_claims`, `saving_challenges`, `user_challenges` |
| Deals | `merchants`, `merchant_offers`, `offer_activations`, `cashback_records` |
| Membership and admin | `plans`, `subscriptions`, `app_settings`, `admin_audit_log` |

Amounts are `bigint` paise. `savings_allocations` and `dreamcoins_ledger` store the balance after each entry.

## Security

The API opens each request in a transaction, switches to the role `dreampocket_app`, and tells PostgreSQL who is asking. That role cannot log in, cannot read password hashes or sessions, and sees only that customer’s rows.

## Test against your own server

```sh
TEST_DATABASE_URL=postgres://postgres:YOUR_PASSWORD@localhost:5432/postgres npm test
```

In PowerShell, set it first: `$env:TEST_DATABASE_URL = 'postgres://…'`. Each test file creates a database named `dreampocket_test_…` and leaves it there, so you can inspect it. Drop them when you are done.
