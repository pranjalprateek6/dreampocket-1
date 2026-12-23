-- DreamPocket schema. All money is stored as whole paise in BIGINT columns.
-- Nothing here represents real funds: every balance is a simulation.

CREATE SCHEMA IF NOT EXISTS app;

-- ---------------------------------------------------------------- identity
CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         text NOT NULL,
  password_hash text NOT NULL,
  role          text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  is_demo       boolean NOT NULL DEFAULT false,
  created_at    timestamptz NOT NULL DEFAULT now(),
  last_login_at timestamptz
);
CREATE UNIQUE INDEX users_email_key ON users (lower(email));

CREATE TABLE sessions (
  token_hash text PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE INDEX sessions_user_idx ON sessions (user_id);
CREATE INDEX sessions_expiry_idx ON sessions (expires_at);

CREATE TABLE profiles (
  user_id           uuid PRIMARY KEY REFERENCES users ON DELETE CASCADE,
  full_name         text NOT NULL CHECK (char_length(full_name) BETWEEN 1 AND 80),
  avatar_url        text CHECK (avatar_url IS NULL OR char_length(avatar_url) <= 200000),
  theme             text NOT NULL DEFAULT 'dark' CHECK (theme IN ('dark', 'light', 'system')),
  notify_savings    boolean NOT NULL DEFAULT true,
  notify_rewards    boolean NOT NULL DEFAULT true,
  notify_payments   boolean NOT NULL DEFAULT true,
  updated_at        timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------- catalogue (admin managed)
CREATE TABLE plans (
  id               text PRIMARY KEY CHECK (id IN ('free', 'plus')),
  name             text NOT NULL,
  price_paise      bigint NOT NULL CHECK (price_paise >= 0),
  max_active_goals integer CHECK (max_active_goals > 0),  -- NULL means unlimited
  updated_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE app_settings (
  key         text PRIMARY KEY,
  value       integer NOT NULL CHECK (value >= 0),
  label       text NOT NULL,
  description text NOT NULL,
  sort        integer NOT NULL DEFAULT 0
);

CREATE TABLE rewards (
  id          text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  title       text NOT NULL,
  brand       text NOT NULL,
  category    text NOT NULL CHECK (category IN ('shopping', 'fashion', 'food', 'gaming', 'electronics', 'travel')),
  description text NOT NULL DEFAULT '',
  coin_cost   integer NOT NULL CHECK (coin_cost > 0),
  stock       integer CHECK (stock >= 0),  -- NULL means unlimited
  valid_days  integer NOT NULL DEFAULT 60 CHECK (valid_days BETWEEN 1 AND 730),
  plus_only   boolean NOT NULL DEFAULT false,
  active      boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX rewards_category_idx ON rewards (category) WHERE active;

CREATE TABLE reward_milestones (
  percent   integer PRIMARY KEY CHECK (percent IN (10, 25, 50, 75, 100)),
  coins     integer NOT NULL CHECK (coins >= 0),
  reward_id text REFERENCES rewards ON DELETE SET NULL,
  active    boolean NOT NULL DEFAULT true
);

CREATE TABLE merchants (
  id                 text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name               text NOT NULL,
  category           text NOT NULL CHECK (category IN ('shopping', 'fashion', 'food', 'gaming', 'electronics', 'travel')),
  cashback_bps       integer NOT NULL DEFAULT 0 CHECK (cashback_bps BETWEEN 0 AND 5000),
  cashback_cap_paise bigint NOT NULL DEFAULT 50000 CHECK (cashback_cap_paise >= 0),
  active             boolean NOT NULL DEFAULT true,
  sort               integer NOT NULL DEFAULT 0
);

CREATE TABLE merchant_offers (
  id                text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  merchant_id       text NOT NULL REFERENCES merchants ON DELETE CASCADE,
  title             text NOT NULL,
  description       text NOT NULL DEFAULT '',
  terms             text NOT NULL DEFAULT '',
  category          text NOT NULL CHECK (category IN ('shopping', 'fashion', 'food', 'gaming', 'electronics', 'travel')),
  kind              text NOT NULL CHECK (kind IN ('cashback_percent', 'cashback_flat', 'discount_percent', 'voucher')),
  rate_bps          integer NOT NULL DEFAULT 0 CHECK (rate_bps BETWEEN 0 AND 5000),
  flat_paise        bigint NOT NULL DEFAULT 0 CHECK (flat_paise >= 0),
  max_benefit_paise bigint NOT NULL DEFAULT 0 CHECK (max_benefit_paise >= 0),
  min_spend_paise   bigint NOT NULL DEFAULT 0 CHECK (min_spend_paise >= 0),
  reward_id         text REFERENCES rewards ON DELETE SET NULL,
  uses_per_user     integer NOT NULL DEFAULT 3 CHECK (uses_per_user > 0),
  plus_only         boolean NOT NULL DEFAULT false,
  active            boolean NOT NULL DEFAULT true,
  ends_at           timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now(),
  CHECK (kind NOT IN ('cashback_percent', 'discount_percent') OR rate_bps > 0),
  CHECK (kind <> 'cashback_flat' OR (flat_paise > 0 AND min_spend_paise >= flat_paise))
);
CREATE INDEX merchant_offers_merchant_idx ON merchant_offers (merchant_id);
CREATE INDEX merchant_offers_category_idx ON merchant_offers (category) WHERE active;

CREATE TABLE saving_challenges (
  id            text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  title         text NOT NULL,
  description   text NOT NULL DEFAULT '',
  kind          text NOT NULL CHECK (kind IN ('daily_amount', 'weekly_amount', 'streak', 'goal_percent', 'goal_complete', 'total_saved')),
  amount_paise  bigint NOT NULL DEFAULT 0 CHECK (amount_paise >= 0),
  target        bigint NOT NULL CHECK (target > 0),
  duration_days integer NOT NULL CHECK (duration_days BETWEEN 1 AND 730),
  reward_coins  integer NOT NULL CHECK (reward_coins >= 0),
  plus_only     boolean NOT NULL DEFAULT false,
  active        boolean NOT NULL DEFAULT true,
  sort          integer NOT NULL DEFAULT 0
);

-- ---------------------------------------------------------------- money
CREATE TABLE wallets (
  user_id           uuid PRIMARY KEY REFERENCES users ON DELETE CASCADE,
  balance_paise     bigint NOT NULL DEFAULT 0 CHECK (balance_paise >= 0),
  unallocated_paise bigint NOT NULL DEFAULT 0 CHECK (unallocated_paise >= 0),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  CHECK (unallocated_paise <= balance_paise)
);

CREATE TABLE savings_goals (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  name         text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  description  text NOT NULL DEFAULT '' CHECK (char_length(description) <= 300),
  category     text NOT NULL CHECK (category IN ('technology', 'gaming', 'travel', 'shopping', 'education', 'emergency', 'vehicle', 'other')),
  icon         text NOT NULL DEFAULT 'target',
  tone         text NOT NULL DEFAULT 'slate',
  target_paise bigint NOT NULL CHECK (target_paise > 0),
  saved_paise  bigint NOT NULL DEFAULT 0 CHECK (saved_paise >= 0),
  target_date  date,
  status       text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'completed', 'archived')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, user_id)
);
CREATE INDEX savings_goals_user_idx ON savings_goals (user_id, status);

CREATE TABLE transactions (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  type                  text NOT NULL CHECK (type IN ('deposit', 'allocation', 'reallocation', 'payment', 'refund', 'cashback', 'redemption')),
  status                text NOT NULL DEFAULT 'success' CHECK (status IN ('success', 'pending', 'failed', 'refunded')),
  description           text NOT NULL,
  amount_paise          bigint NOT NULL CHECK (amount_paise >= 0),
  wallet_delta_paise    bigint NOT NULL DEFAULT 0,  -- signed effect on the wallet balance
  coins                 integer NOT NULL DEFAULT 0,
  goal_id               uuid,
  from_goal_id          uuid,
  merchant_id           text REFERENCES merchants ON DELETE SET NULL,
  offer_id              text REFERENCES merchant_offers ON DELETE SET NULL,
  parent_transaction_id uuid REFERENCES transactions ON DELETE CASCADE,
  metadata              jsonb NOT NULL DEFAULT '{}',
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (goal_id, user_id) REFERENCES savings_goals (id, user_id) ON DELETE CASCADE,
  FOREIGN KEY (from_goal_id, user_id) REFERENCES savings_goals (id, user_id) ON DELETE CASCADE,
  CHECK (type = 'redemption' OR amount_paise > 0),
  CHECK (status IN ('success', 'refunded') OR wallet_delta_paise = 0)  -- failed and pending never move money
);
CREATE INDEX transactions_user_time_idx ON transactions (user_id, created_at DESC, id);
CREATE INDEX transactions_goal_idx ON transactions (goal_id);
CREATE INDEX transactions_from_goal_idx ON transactions (from_goal_id);
CREATE INDEX transactions_time_idx ON transactions (created_at DESC);
-- One refund per payment, enforced by the database as well as the service.
CREATE UNIQUE INDEX transactions_one_refund_idx ON transactions (parent_transaction_id) WHERE type = 'refund';

-- Every change to a pocket balance, in order.
CREATE TABLE savings_allocations (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id             uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  goal_id             uuid NOT NULL,
  transaction_id      uuid NOT NULL REFERENCES transactions ON DELETE CASCADE,
  kind                text NOT NULL CHECK (kind IN ('allocation', 'reallocation', 'payment', 'refund', 'reversal')),
  delta_paise         bigint NOT NULL CHECK (delta_paise <> 0),
  balance_after_paise bigint NOT NULL CHECK (balance_after_paise >= 0),
  created_at          timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (goal_id, user_id) REFERENCES savings_goals (id, user_id) ON DELETE CASCADE
);
CREATE INDEX savings_allocations_goal_idx ON savings_allocations (goal_id, created_at DESC);
CREATE INDEX savings_allocations_user_idx ON savings_allocations (user_id, created_at DESC);
CREATE INDEX savings_allocations_tx_idx ON savings_allocations (transaction_id);

CREATE TABLE auto_save_rules (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  goal_id      uuid NOT NULL,
  amount_paise bigint NOT NULL CHECK (amount_paise > 0),
  frequency    text NOT NULL CHECK (frequency IN ('daily', 'weekly', 'monthly')),
  source       text NOT NULL DEFAULT 'unallocated' CHECK (source IN ('unallocated', 'topup')),
  active       boolean NOT NULL DEFAULT true,
  next_run_at  timestamptz NOT NULL,
  last_run_at  timestamptz,
  last_result  text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (goal_id, user_id) REFERENCES savings_goals (id, user_id) ON DELETE CASCADE
);
CREATE INDEX auto_save_due_idx ON auto_save_rules (next_run_at) WHERE active;
CREATE INDEX auto_save_user_idx ON auto_save_rules (user_id);

-- Replays of the same request return the first result instead of moving money twice.
CREATE TABLE idempotency_keys (
  user_id      uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  key          text NOT NULL CHECK (char_length(key) BETWEEN 8 AND 100),
  request_hash text NOT NULL,
  response     jsonb,
  created_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, key)
);

-- ---------------------------------------------------------------- membership
CREATE TABLE subscriptions (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  plan_id            text NOT NULL REFERENCES plans,
  status             text NOT NULL CHECK (status IN ('active', 'cancelled', 'expired')),
  price_paise        bigint NOT NULL CHECK (price_paise >= 0),
  started_at         timestamptz NOT NULL DEFAULT now(),
  current_period_end timestamptz NOT NULL,
  cancelled_at       timestamptz
);
CREATE INDEX subscriptions_user_idx ON subscriptions (user_id, started_at DESC);
CREATE UNIQUE INDEX subscriptions_one_live_idx ON subscriptions (user_id) WHERE status IN ('active', 'cancelled');

-- ---------------------------------------------------------------- rewards
CREATE TABLE dreamcoins_ledger (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id     uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  delta       integer NOT NULL CHECK (delta <> 0),
  balance_after integer NOT NULL CHECK (balance_after >= 0),
  kind        text NOT NULL CHECK (kind IN ('milestone', 'challenge', 'streak', 'goal', 'promotion', 'purchase', 'redemption', 'reversal')),
  ref         text NOT NULL,
  description text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, kind, ref)  -- the same event can never pay out twice
);
CREATE INDEX dreamcoins_user_idx ON dreamcoins_ledger (user_id, id DESC);

CREATE TABLE reward_redemptions (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  reward_id      text NOT NULL REFERENCES rewards,
  source         text NOT NULL CHECK (source IN ('coins', 'milestone', 'offer')),
  transaction_id uuid REFERENCES transactions ON DELETE SET NULL,
  coins_spent    integer NOT NULL DEFAULT 0 CHECK (coins_spent >= 0),
  code           text NOT NULL UNIQUE,
  status         text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'used', 'expired', 'void')),
  issued_at      timestamptz NOT NULL DEFAULT now(),
  expires_at     timestamptz NOT NULL,
  used_at        timestamptz
);
CREATE INDEX reward_redemptions_user_idx ON reward_redemptions (user_id, issued_at DESC);
CREATE INDEX reward_redemptions_reward_idx ON reward_redemptions (reward_id);

CREATE TABLE milestone_claims (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  goal_id       uuid NOT NULL,
  percent       integer NOT NULL CHECK (percent IN (10, 25, 50, 75, 100)),
  coins         integer NOT NULL DEFAULT 0,
  redemption_id uuid REFERENCES reward_redemptions ON DELETE SET NULL,
  claimed_at    timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (goal_id, user_id) REFERENCES savings_goals (id, user_id) ON DELETE CASCADE,
  UNIQUE (goal_id, percent)
);
CREATE INDEX milestone_claims_user_idx ON milestone_claims (user_id, claimed_at DESC);

-- ---------------------------------------------------------------- deals
CREATE TABLE offer_activations (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  offer_id       text NOT NULL REFERENCES merchant_offers ON DELETE CASCADE,
  status         text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'used')),
  transaction_id uuid REFERENCES transactions ON DELETE SET NULL,
  activated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX offer_activations_live_idx ON offer_activations (user_id, offer_id) WHERE status = 'active';
CREATE INDEX offer_activations_offer_idx ON offer_activations (offer_id);

CREATE TABLE cashback_records (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  transaction_id uuid NOT NULL UNIQUE REFERENCES transactions ON DELETE CASCADE,
  merchant_name  text NOT NULL,
  amount_paise   bigint NOT NULL CHECK (amount_paise > 0),
  status         text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'rejected')),
  reason         text,
  confirm_after  timestamptz NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  resolved_at    timestamptz
);
CREATE INDEX cashback_user_idx ON cashback_records (user_id, created_at DESC);
CREATE INDEX cashback_due_idx ON cashback_records (confirm_after) WHERE status = 'pending';

-- ---------------------------------------------------------------- challenges and messages
CREATE TABLE user_challenges (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  challenge_id text NOT NULL REFERENCES saving_challenges ON DELETE CASCADE,
  status       text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'expired')),
  progress     bigint NOT NULL DEFAULT 0,
  joined_at    timestamptz NOT NULL DEFAULT now(),
  deadline     timestamptz NOT NULL,
  completed_at timestamptz
);
CREATE INDEX user_challenges_user_idx ON user_challenges (user_id, status);
CREATE INDEX user_challenges_challenge_idx ON user_challenges (challenge_id);
-- A finished challenge cannot be repeated for more coins; an expired one can be retried.
CREATE UNIQUE INDEX user_challenges_once_idx ON user_challenges (user_id, challenge_id) WHERE status IN ('active', 'completed');

CREATE TABLE notifications (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  kind       text NOT NULL CHECK (kind IN ('savings', 'rewards', 'payments', 'account')),
  title      text NOT NULL,
  body       text NOT NULL,
  link       text,
  read_at    timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notifications_user_idx ON notifications (user_id, created_at DESC);

CREATE TABLE admin_audit_log (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  admin_id   uuid REFERENCES users ON DELETE SET NULL,
  action     text NOT NULL,
  entity     text NOT NULL,
  entity_id  text,
  details    jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX admin_audit_time_idx ON admin_audit_log (created_at DESC);
