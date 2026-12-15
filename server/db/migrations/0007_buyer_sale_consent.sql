-- Configurable negotiated-track buyer sale consent (Sule agenda #11).
ALTER TABLE programmes
  ADD COLUMN IF NOT EXISTS require_buyer_sale_consent boolean NOT NULL DEFAULT true;
