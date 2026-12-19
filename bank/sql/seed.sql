-- =========================================================
-- Bank seed data
-- =========================================================

-- Organisation accounts
INSERT INTO accounts (account_no, holder_name, secret, balance, type) VALUES
  ('1001', 'Daraz E-commerce Ltd.', 'ecom123', 100000.00, 'ECOMMERCE'),
  ('2001', 'Prime Supplier Co.',    'sup123',       0.00, 'SUPPLIER');

-- Demo user accounts (users link one of these on first login)
INSERT INTO accounts (account_no, holder_name, secret, balance, type) VALUES
  ('3001', 'Rahim Uddin',  '1111', 100000.00, 'USER'),
  ('3002', 'Karim Hasan',  '2222',  50000.00, 'USER'),
  ('3003', 'Fatima Akter', '3333',   2000.00, 'USER');  -- low balance, for testing failures
