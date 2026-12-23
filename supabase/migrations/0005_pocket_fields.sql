-- Pockets move to ten new colours, each chosen to suit the object that stands on it.
ALTER TABLE savings_goals ALTER COLUMN tone SET DEFAULT 'lilac';

UPDATE savings_goals SET tone = CASE icon
  WHEN 'gamepad' THEN 'ultramarine'  WHEN 'palmtree' THEN 'sea'         WHEN 'footprints' THEN 'blush'
  WHEN 'laptop' THEN 'sky'           WHEN 'smartphone' THEN 'marigold'  WHEN 'headphones' THEN 'lilac'
  WHEN 'camera' THEN 'coral'         WHEN 'plane' THEN 'marigold'       WHEN 'mountain' THEN 'blush'
  WHEN 'shopping-bag' THEN 'pista'   WHEN 'shirt' THEN 'pista'          WHEN 'graduation' THEN 'coral'
  WHEN 'book' THEN 'coral'           WHEN 'shield' THEN 'sky'           WHEN 'heart' THEN 'sky'
  WHEN 'car' THEN 'marigold'         WHEN 'bike' THEN 'pista'           WHEN 'home' THEN 'plum'
  WHEN 'gift' THEN 'forest'          ELSE 'lilac'
END;

-- The function that restores the sample account names three of the old colours. Rewrite only those.
DO $$
DECLARE
  v_old text := pg_get_functiondef('app.load_demo_data(uuid)'::regprocedure);
  v_new text := replace(replace(replace(v_old,
    '''gamepad'', ''indigo''', '''gamepad'', ''ultramarine'''),
    '''palmtree'', ''teal''', '''palmtree'', ''sea'''),
    '''footprints'', ''clay''', '''footprints'', ''blush''');
BEGIN
  IF v_new NOT LIKE '%ultramarine%' OR v_new NOT LIKE '%''sea''%' OR v_new NOT LIKE '%''blush''%' THEN
    RAISE EXCEPTION 'load_demo_data did not name the expected colours';
  END IF;
  EXECUTE v_new;
END $$;
