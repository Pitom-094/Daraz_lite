-- =========================================================
-- Supplier database schema (supplier_db)
-- =========================================================

-- Products the supplier can supply, with the supplier's own price.
-- `sku` is the shared identifier used by the e-commerce organisation.
CREATE TABLE products (
  id         INT            NOT NULL AUTO_INCREMENT PRIMARY KEY,
  sku        VARCHAR(30)    NOT NULL UNIQUE,
  name       VARCHAR(100)   NOT NULL,
  unit_cost  DECIMAL(12, 2) NOT NULL,
  stock      INT            NOT NULL DEFAULT 1000
);

-- Supply requests received from the e-commerce organisation.
-- RECEIVED -> PAID (bank transaction collected) -> SUPPLIED
-- REJECTED if the bank transaction is invalid / amount mismatch.
CREATE TABLE supplies (
  id             INT            NOT NULL AUTO_INCREMENT PRIMARY KEY,
  ecom_order_id  INT            NOT NULL,
  txn_id         INT            NOT NULL UNIQUE,   -- bank transaction record id
  items          JSON           NOT NULL,          -- [{ sku, quantity }]
  amount         DECIMAL(12, 2) NOT NULL,
  status         ENUM('RECEIVED', 'PAID', 'SUPPLIED', 'REJECTED') NOT NULL DEFAULT 'RECEIVED',
  note           VARCHAR(255)   NULL,
  created_at     TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE INDEX idx_supplies_order  ON supplies(ecom_order_id);
CREATE INDEX idx_supplies_status ON supplies(status, id);
