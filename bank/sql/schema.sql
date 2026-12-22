-- =========================================================
-- Bank database schema (bank_db)
-- =========================================================

-- Every participant in the ecosystem has an account here:
-- users, the e-commerce organisation and the supplier.
CREATE TABLE accounts (
  account_no   VARCHAR(20)    NOT NULL PRIMARY KEY,
  holder_name  VARCHAR(100)   NOT NULL,
  secret       VARCHAR(100)   NOT NULL,           -- acts like a PIN
  balance      DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  type         ENUM('USER', 'ECOMMERCE', 'SUPPLIER') NOT NULL DEFAULT 'USER',
  created_at   TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_balance_non_negative CHECK (balance >= 0)
);

-- TRANSFER    : instant money movement (user -> e-commerce)
-- COLLECTABLE : a record created by the payer that the receiver
--               collects later (e-commerce -> supplier). Single use.
CREATE TABLE transactions (
  id            INT            NOT NULL AUTO_INCREMENT PRIMARY KEY,
  from_account  VARCHAR(20)    NOT NULL,
  to_account    VARCHAR(20)    NOT NULL,
  amount        DECIMAL(12, 2) NOT NULL,
  kind          ENUM('TRANSFER', 'COLLECTABLE') NOT NULL,
  status        ENUM('PENDING', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
  note          VARCHAR(255)   NULL,
  idempotency_key VARCHAR(100) NULL,             -- same key = same transaction, never charged twice
  created_at    TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at  TIMESTAMP      NULL,
  CONSTRAINT fk_txn_from FOREIGN KEY (from_account) REFERENCES accounts(account_no),
  CONSTRAINT fk_txn_to   FOREIGN KEY (to_account)   REFERENCES accounts(account_no),
  CONSTRAINT chk_amount_positive CHECK (amount > 0)
);

CREATE INDEX idx_txn_from ON transactions(from_account);
CREATE INDEX idx_txn_to   ON transactions(to_account);
CREATE INDEX idx_txn_status ON transactions(status, id);
CREATE UNIQUE INDEX uq_txn_idempotency ON transactions(idempotency_key);
