-- =========================================================
-- E-commerce database schema (ecommerce_db)
-- =========================================================

-- Website users. bank_account / bank_secret stay NULL until the
-- user completes the first-time bank setup.
CREATE TABLE users (
  id             INT          NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name           VARCHAR(100) NOT NULL,
  email          VARCHAR(150) NOT NULL UNIQUE,
  password_hash  VARCHAR(255) NOT NULL,
  role           ENUM('USER', 'ADMIN', 'SELLER', 'DELIVERY') NOT NULL DEFAULT 'USER',
  bank_account   VARCHAR(20)  NULL,
  bank_secret    VARCHAR(100) NULL,
  created_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Exactly three products are sold.
-- price         = what the user pays
-- supplier_cost = what the e-commerce org pays the supplier
CREATE TABLE products (
  id                INT            NOT NULL AUTO_INCREMENT PRIMARY KEY,
  sku               VARCHAR(30)    NOT NULL UNIQUE,   -- shared id with the supplier
  name              VARCHAR(100)   NOT NULL,
  description       TEXT           NULL,
  image_url         VARCHAR(255)   NULL,
  price             DECIMAL(12, 2) NOT NULL,
  supplier_cost     DECIMAL(12, 2) NOT NULL,
  discount_percent  DECIMAL(5, 2)  NOT NULL DEFAULT 0.00
);

-- Order lifecycle:
-- PENDING_PAYMENT -> PAID -> PROCESSING (sent to supplier) -> SUPPLIED
-- FAILED if something breaks after payment.
CREATE TABLE orders (
  id               INT            NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id          INT            NOT NULL,
  total_amount     DECIMAL(12, 2) NOT NULL,   -- charged to the user
  supplier_amount  DECIMAL(12, 2) NOT NULL,   -- paid to the supplier
  status           ENUM('PENDING_PAYMENT', 'PAID', 'PROCESSING', 'SUPPLIED', 'FAILED') NOT NULL DEFAULT 'PENDING_PAYMENT',
  payment_method   VARCHAR(20)    NULL,
  idempotency_key  VARCHAR(100)   NULL,       -- client checkout key: double-click / retry = same order
  payment_txn_id   INT            NULL,       -- bank txn: user -> e-commerce
  supply_txn_id    INT            NULL,       -- bank txn: e-commerce -> supplier
  delivery_man_id  INT            NULL,       -- assigned DELIVERY user (set by Seller)
  failure_reason   VARCHAR(255)   NULL,
  created_at       TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  supplied_at      TIMESTAMP      NULL,
  CONSTRAINT fk_order_user     FOREIGN KEY (user_id)         REFERENCES users(id),
  CONSTRAINT fk_order_delivery FOREIGN KEY (delivery_man_id) REFERENCES users(id)
);

CREATE INDEX idx_orders_user     ON orders(user_id, id);
CREATE INDEX idx_orders_status   ON orders(status, id);
CREATE INDEX idx_orders_delivery ON orders(delivery_man_id, id);
CREATE UNIQUE INDEX uq_orders_idempotency ON orders(user_id, idempotency_key);

CREATE TABLE order_items (
  id                  INT            NOT NULL AUTO_INCREMENT PRIMARY KEY,
  order_id            INT            NOT NULL,
  product_id          INT            NOT NULL,
  quantity            INT            NOT NULL,
  unit_price          DECIMAL(12, 2) NOT NULL,  -- snapshot at purchase time
  unit_supplier_cost  DECIMAL(12, 2) NOT NULL,
  CONSTRAINT fk_item_order   FOREIGN KEY (order_id)   REFERENCES orders(id) ON DELETE CASCADE,
  CONSTRAINT fk_item_product FOREIGN KEY (product_id) REFERENCES products(id),
  CONSTRAINT chk_qty_positive CHECK (quantity > 0)
);
