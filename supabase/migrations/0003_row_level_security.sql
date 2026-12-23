-- The API opens each request in a transaction, switches to this role and sets
-- app.user_id / app.role. Row-level security then isolates every customer's rows even
-- if a query forgets its WHERE clause. The role cannot log in by itself.

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dreampocket_app') THEN
    CREATE ROLE dreampocket_app NOLOGIN;
  END IF;
END $$;
GRANT dreampocket_app TO CURRENT_USER;

GRANT USAGE ON SCHEMA public, app TO dreampocket_app;

CREATE FUNCTION app.uid() RETURNS uuid LANGUAGE sql STABLE AS
  $$ SELECT NULLIF(current_setting('app.user_id', true), '')::uuid $$;
CREATE FUNCTION app.is_admin() RETURNS boolean LANGUAGE sql STABLE AS
  $$ SELECT COALESCE(current_setting('app.role', true), '') = 'admin' $$;

-- Customer data: owners see their own rows, administrators see all.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'profiles', 'wallets', 'savings_goals', 'transactions', 'savings_allocations', 'auto_save_rules',
    'idempotency_keys', 'subscriptions', 'dreamcoins_ledger', 'reward_redemptions', 'milestone_claims',
    'offer_activations', 'cashback_records', 'user_challenges', 'notifications'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON %I TO dreampocket_app', t);
    EXECUTE format('CREATE POLICY owner_or_admin ON %I TO dreampocket_app
      USING (user_id = (SELECT app.uid()) OR (SELECT app.is_admin()))
      WITH CHECK (user_id = (SELECT app.uid()) OR (SELECT app.is_admin()))', t);
  END LOOP;
END $$;

-- Ledgers are append-only for the application.
REVOKE UPDATE, DELETE ON savings_allocations, dreamcoins_ledger FROM dreampocket_app;
REVOKE DELETE ON transactions, wallets FROM dreampocket_app;

-- Catalogue: everyone reads, only administrators write.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'plans', 'app_settings', 'rewards', 'reward_milestones', 'merchants', 'merchant_offers', 'saving_challenges'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON %I TO dreampocket_app', t);
    EXECUTE format('CREATE POLICY everyone_reads ON %I FOR SELECT TO dreampocket_app USING (true)', t);
    EXECUTE format('CREATE POLICY admin_inserts ON %I FOR INSERT TO dreampocket_app WITH CHECK ((SELECT app.is_admin()))', t);
    EXECUTE format('CREATE POLICY admin_updates ON %I FOR UPDATE TO dreampocket_app USING ((SELECT app.is_admin())) WITH CHECK ((SELECT app.is_admin()))', t);
    EXECUTE format('CREATE POLICY admin_deletes ON %I FOR DELETE TO dreampocket_app USING ((SELECT app.is_admin()))', t);
  END LOOP;
END $$;

-- Accounts: the password hash is never readable by the application role, and sessions
-- are reachable only by the sign-in code, which runs as the database owner.
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
GRANT SELECT (id, email, role, is_demo, created_at, last_login_at) ON users TO dreampocket_app;
CREATE POLICY self_or_admin ON users FOR SELECT TO dreampocket_app
  USING (id = (SELECT app.uid()) OR (SELECT app.is_admin()));
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;

ALTER TABLE admin_audit_log ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON admin_audit_log TO dreampocket_app;
CREATE POLICY admin_only ON admin_audit_log TO dreampocket_app
  USING ((SELECT app.is_admin())) WITH CHECK ((SELECT app.is_admin()));

-- Customers cannot edit the catalogue, so taking one voucher from stock goes through here.
CREATE FUNCTION app.take_reward_stock(p_reward text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  UPDATE rewards SET stock = stock - 1 WHERE id = p_reward AND active AND stock > 0;
  IF FOUND THEN RETURN true; END IF;
  RETURN EXISTS (SELECT 1 FROM rewards WHERE id = p_reward AND active AND stock IS NULL);
END $$;
REVOKE ALL ON FUNCTION app.take_reward_stock(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.take_reward_stock(text) TO dreampocket_app;
