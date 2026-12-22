-- Development product seed data.
-- Products use ON CONFLICT (slug) for repeatable runs.

insert into public.products (
  name,
  slug,
  description,
  price,
  category,
  stock,
  active,
  image_url
) values
  ('Home Jersey 2026', 'swoosh-home-jersey-2026', 'Official home jersey for the 2026 season.', 890.00, 'jersey', 30, true, null),
  ('Long Sleeve Shirt', 'swoosh-long-sleeve-shirt', 'Premium long sleeve training shirt.', 490.00, 'equipment', 18, true, null),
  ('Away Jersey 2026', 'swoosh-away-jersey-2026', 'Official away strip for away fixtures.', 890.00, 'jersey', 20, true, null),
  ('Training Shirt', 'swoosh-training-shirt', 'Lightweight training shirt.', 320.00, 'equipment', 45, true, null),
  ('Hoodie', 'swoosh-hoodie', 'Club hoodie for matchday and travel.', 650.00, 'accessory', 12, true, null),
  ('Cap', 'swoosh-cap', 'Team cap with embroidered crest.', 280.00, 'accessory', 25, true, null),
  ('Legacy Kit', 'swoosh-legacy-kit', 'Legacy edition merchandise for collectors.', 1200.00, 'jersey', 5, false, null)
on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description,
  price = excluded.price,
  category = excluded.category,
  stock = excluded.stock,
  active = excluded.active,
  image_url = excluded.image_url;
