-- Restores one account to the original DreamPocket sample data:
--   wallet ₹10,000 = PS5 ₹5,000 + Goa Trip ₹3,000 + Nike Shoes ₹1,500 + unallocated ₹500
--   750 DreamCoins, Free membership.
-- The balances are not typed in: they are the result of replaying the history below.

CREATE FUNCTION app.load_demo_data(p_user uuid) RETURNS void
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  -- Midnight today in India; each event is placed relative to it.
  v_today   timestamptz := date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata';
  v_goals   jsonb := jsonb_build_object('ps5', gen_random_uuid(), 'goa', gen_random_uuid(), 'nike', gen_random_uuid());
  v_saved   jsonb := '{"ps5": 0, "goa": 0, "nike": 0}';
  v_wallet  bigint := 0;
  v_free    bigint := 0;
  v_tx      uuid;
  v_payment uuid;
  v_goal    uuid;
  v_from    uuid;
  v_after   bigint;
  v_at      timestamptz;
  v_voucher uuid;
  v_coins   integer := 0;
  e         record;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_user) THEN
    RAISE EXCEPTION 'Unknown user %', p_user;
  END IF;

  DELETE FROM notifications WHERE user_id = p_user;
  DELETE FROM user_challenges WHERE user_id = p_user;
  DELETE FROM cashback_records WHERE user_id = p_user;
  DELETE FROM offer_activations WHERE user_id = p_user;
  DELETE FROM milestone_claims WHERE user_id = p_user;
  DELETE FROM reward_redemptions WHERE user_id = p_user;
  DELETE FROM dreamcoins_ledger WHERE user_id = p_user;
  DELETE FROM auto_save_rules WHERE user_id = p_user;
  DELETE FROM savings_allocations WHERE user_id = p_user;
  DELETE FROM transactions WHERE user_id = p_user;
  DELETE FROM savings_goals WHERE user_id = p_user;
  DELETE FROM subscriptions WHERE user_id = p_user;
  DELETE FROM idempotency_keys WHERE user_id = p_user;

  INSERT INTO profiles (user_id, full_name) VALUES (p_user, 'Aarav Sharma')
  ON CONFLICT (user_id) DO UPDATE SET full_name = 'Aarav Sharma', avatar_url = NULL, theme = 'dark',
    notify_savings = true, notify_rewards = true, notify_payments = true, updated_at = now();
  INSERT INTO wallets (user_id) VALUES (p_user)
  ON CONFLICT (user_id) DO UPDATE SET balance_paise = 0, unallocated_paise = 0, updated_at = now();

  INSERT INTO savings_goals (id, user_id, name, description, category, icon, tone, target_paise, target_date, created_at) VALUES
    ((v_goals->>'ps5')::uuid,  p_user, 'PS5',        'Console, second controller and one good game.', 'gaming',   'gamepad', 'indigo', 5000000, (now() + interval '10 months')::date, v_today - interval '59 days' + interval '9 hours'),
    ((v_goals->>'goa')::uuid,  p_user, 'Goa Trip',   'Four days by the sea with the college group.',  'travel',   'palmtree', 'teal',  1200000, (now() + interval '4 months')::date,  v_today - interval '57 days' + interval '9 hours'),
    ((v_goals->>'nike')::uuid, p_user, 'Nike Shoes', 'Running shoes for the half marathon.',          'shopping', 'footprints', 'clay', 1500000, (now() + interval '6 months')::date, v_today - interval '52 days' + interval '9 hours');

  FOR e IN
    SELECT * FROM (VALUES
      -- seq, days ago, hour, type, status, amount, pocket, from pocket, merchant, description
      ( 1, 60, 10, 'deposit',      'success',  500000, NULL,   NULL,  NULL,           'Added money'),
      ( 2, 59, 10, 'allocation',   'success',  200000, 'ps5',  NULL,  NULL,           'Saved to PS5'),
      ( 3, 57, 19, 'allocation',   'success',  200000, 'goa',  NULL,  NULL,           'Saved to Goa Trip'),
      ( 4, 52, 21, 'allocation',   'success',  100000, 'nike', NULL,  NULL,           'Saved to Nike Shoes'),
      ( 5, 38,  9, 'deposit',      'success',  350000, NULL,   NULL,  NULL,           'Added money'),
      ( 6, 37, 11, 'allocation',   'success',  150000, 'ps5',  NULL,  NULL,           'Saved to PS5'),
      ( 7, 33, 20, 'allocation',   'success',  100000, 'goa',  NULL,  NULL,           'Saved to Goa Trip'),
      ( 8, 28, 18, 'payment',      'refunded',  80000, 'ps5',  NULL,  'gaming-store', 'Paid Gaming Store'),
      ( 9, 26, 12, 'refund',       'success',   80000, 'ps5',  NULL,  'gaming-store', 'Refund from Gaming Store'),
      (10, 20, 17, 'reallocation', 'success',   50000, 'nike', 'ps5', NULL,           'Moved from PS5 to Nike Shoes'),
      (11, 14,  9, 'deposit',      'success',  200000, NULL,   NULL,  NULL,           'Added money'),
      (12, 12, 20, 'payment',      'success',   60000, 'goa',  NULL,  'zomato',       'Paid Zomato'),
      (13, 10, 10, 'cashback',     'success',   10000, NULL,   NULL,  'zomato',       'Demo cashback from Zomato'),
      (14,  9, 21, 'allocation',   'success',   60000, 'goa',  NULL,  NULL,           'Saved to Goa Trip'),
      (15,  7, 16, 'payment',      'failed',   149900, 'nike', NULL,  'amazon',       'Payment to Amazon failed'),
      (16,  4, 20, 'allocation',   'success',   50000, 'ps5',  NULL,  NULL,           'Saved to PS5'),
      (17,  3, 21, 'allocation',   'success',   50000, 'ps5',  NULL,  NULL,           'Saved to PS5'),
      (18,  2, 20, 'allocation',   'success',   50000, 'ps5',  NULL,  NULL,           'Saved to PS5'),
      (19,  1, 20, 'allocation',   'success',   50000, 'ps5',  NULL,  NULL,           'Saved to PS5')
    ) AS h(seq, days, hour, type, status, amount, pocket, from_pocket, merchant, description)
    ORDER BY seq
  LOOP
    v_at := v_today - make_interval(days => e.days) + make_interval(hours => e.hour);
    v_goal := (v_goals->>e.pocket)::uuid;
    v_from := (v_goals->>e.from_pocket)::uuid;
    v_tx := gen_random_uuid();

    INSERT INTO transactions (id, user_id, type, status, description, amount_paise, wallet_delta_paise, goal_id, from_goal_id, merchant_id, parent_transaction_id, metadata, created_at, updated_at)
    VALUES (
      v_tx, p_user, e.type, e.status, e.description, e.amount,
      CASE WHEN e.status = 'failed' THEN 0
           WHEN e.type IN ('deposit', 'refund', 'cashback') THEN e.amount
           WHEN e.type = 'payment' THEN -e.amount ELSE 0 END,
      v_goal, v_from, (SELECT id FROM merchants WHERE id = e.merchant),
      CASE WHEN e.type IN ('refund', 'cashback') THEN v_payment END,
      CASE WHEN e.type IN ('payment', 'refund', 'cashback')
           THEN jsonb_build_object('merchantName', (SELECT name FROM merchants WHERE id = e.merchant),
                                   'failureReason', CASE WHEN e.status = 'failed' THEN 'The demo bank declined this payment.' END)
           ELSE '{}'::jsonb END,
      v_at, v_at);

    IF e.type = 'payment' THEN v_payment := v_tx; END IF;
    CONTINUE WHEN e.status = 'failed';

    IF e.type IN ('deposit', 'cashback') THEN
      v_wallet := v_wallet + e.amount;
      v_free := v_free + e.amount;
    ELSE
      IF e.type = 'allocation' THEN v_free := v_free - e.amount; END IF;
      IF e.type = 'payment' THEN v_wallet := v_wallet - e.amount; END IF;
      IF e.type = 'refund' THEN v_wallet := v_wallet + e.amount; END IF;
      IF e.type = 'reallocation' THEN
        v_after := (v_saved->>e.from_pocket)::bigint - e.amount;
        v_saved := jsonb_set(v_saved, ARRAY[e.from_pocket], to_jsonb(v_after));
        INSERT INTO savings_allocations (user_id, goal_id, transaction_id, kind, delta_paise, balance_after_paise, created_at)
        VALUES (p_user, v_from, v_tx, 'reallocation', -e.amount, v_after, v_at);
      END IF;
      v_after := (v_saved->>e.pocket)::bigint + CASE WHEN e.type = 'payment' THEN -e.amount ELSE e.amount END;
      v_saved := jsonb_set(v_saved, ARRAY[e.pocket], to_jsonb(v_after));
      INSERT INTO savings_allocations (user_id, goal_id, transaction_id, kind, delta_paise, balance_after_paise, created_at)
      VALUES (p_user, v_goal, v_tx, e.type, CASE WHEN e.type = 'payment' THEN -e.amount ELSE e.amount END, v_after, v_at);
    END IF;

    IF e.seq = 12 THEN
      INSERT INTO cashback_records (user_id, transaction_id, merchant_name, amount_paise, status, confirm_after, created_at, resolved_at)
      VALUES (p_user, v_tx, 'Zomato', 10000, 'confirmed', v_at, v_at, v_at + interval '38 hours');
    ELSIF e.seq = 8 THEN
      INSERT INTO cashback_records (user_id, transaction_id, merchant_name, amount_paise, status, reason, confirm_after, created_at, resolved_at)
      VALUES (p_user, v_tx, 'Gaming Store', 4000, 'rejected', 'The payment was refunded.', v_at, v_at, v_at + interval '42 hours');
    END IF;
  END LOOP;

  UPDATE savings_goals g SET saved_paise = (v_saved->>k.key)::bigint
  FROM jsonb_each_text(v_goals) k WHERE g.id = k.value::uuid;
  UPDATE wallets SET balance_paise = v_wallet, unallocated_paise = v_free, updated_at = now() WHERE user_id = p_user;

  -- DreamCoins: 950 earned, 200 redeemed, 750 left.
  FOR e IN
    SELECT * FROM (VALUES
      (60, 10, 'promotion',  'welcome',                      100, 'Welcome bonus'),
      (57, 19, 'milestone',  (v_goals->>'goa') || ':10',      50, 'Goa Trip reached 10%'),
      (52, 21, 'challenge',  'first-5000',                   300, 'Challenge complete: Save your first ₹5,000'),
      (33, 20, 'milestone',  (v_goals->>'goa') || ':25',     100, 'Goa Trip reached 25%'),
      (28, 18, 'purchase',   'demo-gaming-store',             80, 'Purchase at Gaming Store'),
      (26, 12, 'reversal',   'demo-gaming-store',            -80, 'Purchase refunded: Gaming Store'),
      (20, 17, 'milestone',  (v_goals->>'nike') || ':10',     50, 'Nike Shoes reached 10%'),
      (16, 12, 'promotion',  'festive-week',                 240, 'Festive week bonus'),
      (15, 13, 'redemption', 'demo-dining',                 -200, 'Redeemed ₹100 off dinner'),
      (12, 20, 'purchase',   'demo-zomato',                   60, 'Purchase at Zomato'),
      ( 1, 20, 'milestone',  (v_goals->>'ps5') || ':10',      50, 'PS5 reached 10%')
    ) AS c(days, hour, kind, ref, delta, description) ORDER BY days DESC, hour
  LOOP
    v_coins := v_coins + e.delta;
    INSERT INTO dreamcoins_ledger (user_id, delta, balance_after, kind, ref, description, created_at)
    VALUES (p_user, e.delta, v_coins, e.kind, e.ref, e.description,
            v_today - make_interval(days => e.days) + make_interval(hours => e.hour));
  END LOOP;

  INSERT INTO milestone_claims (user_id, goal_id, percent, coins, claimed_at) VALUES
    (p_user, (v_goals->>'goa')::uuid,  10,  50, v_today - interval '57 days' + interval '19 hours'),
    (p_user, (v_goals->>'goa')::uuid,  25, 100, v_today - interval '33 days' + interval '20 hours'),
    (p_user, (v_goals->>'nike')::uuid, 10,  50, v_today - interval '20 days' + interval '17 hours'),
    (p_user, (v_goals->>'ps5')::uuid,  10,  50, v_today - interval '1 day' + interval '20 hours');

  -- The voucher bought with those 200 coins.
  v_at := v_today - interval '15 days' + interval '13 hours';
  INSERT INTO transactions (user_id, type, description, amount_paise, coins, created_at, updated_at)
  VALUES (p_user, 'redemption', 'Redeemed ₹100 off dinner', 0, -200, v_at, v_at) RETURNING id INTO v_tx;
  INSERT INTO reward_redemptions (user_id, reward_id, source, transaction_id, coins_spent, code, issued_at, expires_at)
  SELECT p_user, 'dining-100', 'coins', v_tx, 200, 'DEMO-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)), v_at, v_at + interval '45 days'
  WHERE EXISTS (SELECT 1 FROM rewards WHERE id = 'dining-100') RETURNING id INTO v_voucher;

  INSERT INTO user_challenges (user_id, challenge_id, status, progress, joined_at, deadline, completed_at)
  SELECT p_user, c.id, d.status, d.progress, v_today - make_interval(days => d.joined), v_today + make_interval(days => c.duration_days - d.joined), CASE WHEN d.status = 'completed' THEN v_today - interval '52 days' + interval '21 hours' END
  FROM (VALUES ('first-5000', 'completed', 500000, 60), ('weekly-500', 'active', 2, 9), ('streak-7', 'active', 4, 4), ('halfway', 'active', 25, 20)) AS d(id, status, progress, joined)
  JOIN saving_challenges c ON c.id = d.id;

  -- A finished Plus membership explains why a Free account holds three pockets:
  -- existing goals are always kept when Plus ends.
  INSERT INTO subscriptions (user_id, plan_id, status, price_paise, started_at, current_period_end, cancelled_at)
  VALUES (p_user, 'plus', 'expired', 19900, v_today - interval '60 days', v_today - interval '2 days', v_today - interval '20 days');

  INSERT INTO notifications (user_id, kind, title, body, link, created_at, read_at) VALUES
    (p_user, 'savings',  'PS5 reached 10%',            'You earned 50 DreamCoins for this milestone.',                           '/pockets/' || (v_goals->>'ps5'), v_today - interval '1 day' + interval '20 hours', NULL),
    (p_user, 'account',  'Your Plus membership ended', 'All three pockets are still yours. You can keep saving into each one.',    '/profile/membership', v_today - interval '2 days', NULL),
    (p_user, 'payments', 'Payment failed',             '₹1,499 to Amazon did not go through. No money left your pocket.',         '/history', v_today - interval '7 days' + interval '16 hours', v_today - interval '6 days'),
    (p_user, 'rewards',  'Cashback confirmed',         '₹100 from Zomato was added to your unallocated balance.',                 '/deals/cashback', v_today - interval '10 days' + interval '10 hours', v_today - interval '9 days');
END $$;
REVOKE ALL ON FUNCTION app.load_demo_data(uuid) FROM PUBLIC;
