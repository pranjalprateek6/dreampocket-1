-- Catalogue seed. Safe to run more than once: existing rows, including administrator
-- edits, are left alone. All offers and vouchers are fictional demonstrations.

INSERT INTO plans (id, name, price_paise, max_active_goals) VALUES
  ('free', 'Free', 0, 1),
  ('plus', 'DreamPocket Plus', 19900, NULL)
ON CONFLICT DO NOTHING;

INSERT INTO app_settings (key, value, label, description, sort) VALUES
  ('welcome_bonus_coins',         100, 'Welcome bonus',            'DreamCoins given to each new account.', 1),
  ('coins_per_100_rupees',         10, 'Purchase coins',           'DreamCoins earned for every ₹100 of simulated spending.', 2),
  ('streak_every_days',             7, 'Streak length',            'Days in a row needed to earn a streak bonus.', 3),
  ('streak_bonus_coins',          100, 'Streak bonus',             'DreamCoins paid each time a streak reaches that length.', 4),
  ('goal_complete_coins',         150, 'Goal completion bonus',    'Extra DreamCoins when a goal is marked complete.', 5),
  ('plus_multiplier_percent',     150, 'Plus earning rate',        'Percentage of normal DreamCoins that Plus members earn. 150 means one and a half times.', 6),
  ('min_rewarded_target_rupees', 1000, 'Smallest rewarded goal',   'Goals with a target below this many rupees do not earn milestone rewards.', 7),
  ('cashback_confirm_minutes',      2, 'Cashback waiting time',    'Minutes before pending demo cashback is confirmed.', 8)
ON CONFLICT DO NOTHING;

INSERT INTO rewards (id, title, brand, category, description, coin_cost, stock, valid_days, plus_only) VALUES
  ('dining-100',      '₹100 off dinner',            'Tiffin Lane',      'food',        'Takes ₹100 off a demo food order.', 200, NULL, 45, false),
  ('coffee-pair',     'Two coffees',                'Filter & Foam',    'food',        'Two filter coffees at a fictional café.', 250, NULL, 30, false),
  ('gaming-250',      '₹250 game credit',           'Respawn Store',    'gaming',      'Credit towards any demo game title.', 450, 200, 60, false),
  ('fashion-300',     '₹300 off sneakers',          'Lace & Sole',      'fashion',     'Works on demo footwear above ₹1,500.', 550, 150, 60, false),
  ('travel-500',      '₹500 off a stay',            'Backwater Stays',  'travel',      'Valid on a demo two-night booking.', 900, 100, 90, false),
  ('electronics-750', '₹750 off audio gear',        'Voltline',         'electronics', 'Headphones and speakers in the demo store.', 1200, 60, 60, false),
  ('shopping-200',    '₹200 home essentials',       'Metro Mart',       'shopping',    'For everyday items in the demo mart.', 350, NULL, 60, false),
  ('lounge-pass',     'Airport lounge visit',       'Skyline Lounge',   'travel',      'One visit for one guest. Plus members only.', 1500, 40, 120, true),
  ('dream-day',       'Goal day voucher, ₹500',     'DreamPocket',      'shopping',    'Given when a goal reaches 100%.', 1000, NULL, 180, false)
ON CONFLICT DO NOTHING;

INSERT INTO reward_milestones (percent, coins, reward_id) VALUES
  (10, 50, NULL), (25, 100, NULL), (50, 200, 'dining-100'), (75, 300, NULL), (100, 500, 'dream-day')
ON CONFLICT DO NOTHING;

INSERT INTO merchants (id, name, category, cashback_bps, cashback_cap_paise, sort) VALUES
  ('gaming-store', 'Gaming Store',  'gaming',      500, 50000, 1),
  ('amazon',       'Amazon',        'shopping',    200, 30000, 2),
  ('myntra',       'Myntra',        'fashion',     200, 30000, 3),
  ('zomato',       'Zomato',        'food',        100, 10000, 4),
  ('voltline',     'Voltline',      'electronics', 200, 50000, 5),
  ('skytrips',     'SkyTrips',      'travel',      200, 80000, 6),
  ('metro-mart',   'Metro Mart',    'shopping',    100, 10000, 7)
ON CONFLICT DO NOTHING;

INSERT INTO merchant_offers (id, merchant_id, title, description, terms, category, kind, rate_bps, flat_paise, max_benefit_paise, min_spend_paise, reward_id, plus_only) VALUES
  ('amazon-5',      'amazon',       'Up to 5% demo cashback',  'Cashback on anything you buy in the demo store.',                 'Spend ₹500 or more. Cashback is capped at ₹500 per purchase.',     'electronics', 'cashback_percent', 500, 0, 50000, 50000, NULL, false),
  ('myntra-10',     'myntra',       'Up to 10% demo discount', 'Taken off the price before you pay.',                             'Spend ₹999 or more. Discount is capped at ₹400 per purchase.',     'fashion',     'discount_percent', 1000, 0, 40000, 99900, NULL, false),
  ('zomato-100',    'zomato',       '₹100 demo cashback',      'Flat cashback on your next demo food order.',                     'Spend ₹399 or more.',                                               'food',        'cashback_flat', 0, 10000, 10000, 39900, NULL, false),
  ('gaming-voucher','gaming-store', 'Special gaming voucher',  'Buy once and receive ₹250 of game credit, on top of the usual 5% cashback.', 'Spend ₹1,500 or more. One voucher per purchase.',        'gaming',      'voucher', 0, 0, 0, 150000, 'gaming-250', false),
  ('skytrips-8',    'skytrips',     'Up to 8% demo cashback',  'For flights and stays in the demo travel store.',                 'Spend ₹4,000 or more. Cashback is capped at ₹1,500 per purchase.', 'travel',      'cashback_percent', 800, 0, 150000, 400000, NULL, false),
  ('metro-3',       'metro-mart',   'Up to 3% demo cashback',  'Everyday shopping, a little lighter.',                            'Spend ₹300 or more. Cashback is capped at ₹200 per purchase.',     'shopping',    'cashback_percent', 300, 0, 20000, 30000, NULL, false),
  ('voltline-10',   'voltline',     'Up to 10% demo cashback', 'A Plus member rate on demo electronics.',                         'Spend ₹2,000 or more. Cashback is capped at ₹2,000 per purchase.', 'electronics', 'cashback_percent', 1000, 0, 200000, 200000, NULL, true)
ON CONFLICT DO NOTHING;

INSERT INTO saving_challenges (id, title, description, kind, amount_paise, target, duration_days, reward_coins, plus_only, sort) VALUES
  ('daily-50',     'Save ₹50 daily for 30 days',     'Put at least ₹50 into any pocket on 30 different days. You have five spare days.', 'daily_amount', 5000, 30, 35, 400, false, 1),
  ('weekly-500',   'Save ₹500 weekly',               'Save ₹500 or more in each of four weeks.',                                          'weekly_amount', 50000, 4, 28, 250, false, 2),
  ('streak-7',     'Complete a 7-day saving streak', 'Save any amount seven days in a row.',                                               'streak', 0, 7, 14, 150, false, 3),
  ('halfway',      'Reach 50% of a goal',            'Get any one pocket to the halfway mark.',                                            'goal_percent', 0, 50, 180, 200, false, 4),
  ('first-goal',   'Complete your first goal',       'Fill a pocket to 100% and mark it complete.',                                        'goal_complete', 0, 1, 365, 500, false, 5),
  ('first-5000',   'Save your first ₹5,000',         'Move a total of ₹5,000 into your pockets.',                                          'total_saved', 0, 500000, 90, 300, false, 6),
  ('weekly-2000',  'Save ₹2,000 weekly for 8 weeks', 'A bigger challenge for Plus members.',                                               'weekly_amount', 200000, 8, 56, 900, true, 7)
ON CONFLICT DO NOTHING;
