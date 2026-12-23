-- The fundamental rule, enforced by PostgreSQL at COMMIT:
--   wallet balance = sum of pocket balances + unallocated balance
-- Deferred, so one database transaction may update several rows before the check runs.

CREATE FUNCTION app.assert_wallet_balanced() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_user   uuid := CASE WHEN TG_OP = 'DELETE' THEN OLD.user_id ELSE NEW.user_id END;
  v_wallet wallets%ROWTYPE;
  v_saved  bigint;
BEGIN
  SELECT * INTO v_wallet FROM wallets WHERE user_id = v_user;
  IF NOT FOUND THEN
    RETURN NULL;  -- the account itself is being removed
  END IF;
  SELECT COALESCE(SUM(saved_paise), 0)::bigint INTO v_saved FROM savings_goals WHERE user_id = v_user;
  IF v_wallet.balance_paise <> v_saved + v_wallet.unallocated_paise THEN
    RAISE EXCEPTION 'Ledger out of balance for %: wallet % <> pockets % + unallocated %',
      v_user, v_wallet.balance_paise, v_saved, v_wallet.unallocated_paise
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END $$;

CREATE CONSTRAINT TRIGGER wallets_balanced
  AFTER INSERT OR UPDATE ON wallets
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION app.assert_wallet_balanced();

CREATE CONSTRAINT TRIGGER goals_balanced
  AFTER INSERT OR DELETE OR UPDATE OF saved_paise ON savings_goals
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION app.assert_wallet_balanced();
