-- =========================================================
-- E-commerce seed data
-- (Admin user is inserted by scripts/init-db.js so the
--  password can be hashed with bcrypt.)
-- =========================================================
INSERT INTO products (sku, name, description, image_url, price, supplier_cost) VALUES
  ('SKU-PHONE', 'Smartphone X Pro',
   '6.7" AMOLED display, 256GB storage, 50MP triple camera and all-day battery.',
   '/images/phone.png', 25000.00, 20000.00),
  ('SKU-BUDS',  'Wireless Earbuds Air',
   'Active noise cancellation, 30-hour battery life with the charging case.',
   '/images/earbuds.png', 3500.00, 2500.00),
  ('SKU-WATCH', 'Smartwatch Fit 2',
   'Heart-rate and SpO2 tracking, GPS, 100+ sport modes, 10-day battery.',
   '/images/watch.png', 6000.00, 4500.00);
