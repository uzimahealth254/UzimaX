-- Servicer remittance + richer payment-update fields (AfyaX recommendations R5–R7)

ALTER TABLE payment_updates
  ADD COLUMN IF NOT EXISTS payment_date date,
  ADD COLUMN IF NOT EXISTS payer_reference text,
  ADD COLUMN IF NOT EXISTS collected_by text,
  ADD COLUMN IF NOT EXISTS external_payment_id text,
  ADD COLUMN IF NOT EXISTS remittance_status text DEFAULT 'n_a',
  ADD COLUMN IF NOT EXISTS remitted_at timestamptz,
  ADD COLUMN IF NOT EXISTS remittance_id uuid,
  ADD COLUMN IF NOT EXISTS reversed_at timestamptz,
  ADD COLUMN IF NOT EXISTS reversal_of uuid,
  ADD COLUMN IF NOT EXISTS metadata jsonb DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS payment_updates_remittance_status_idx
  ON payment_updates (remittance_status)
  WHERE remittance_status IN ('unremitted', 'partial');

CREATE TABLE IF NOT EXISTS remittances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_org_id uuid NOT NULL REFERENCES organisations(id),
  remitted_at date NOT NULL,
  amount numeric(15,2) NOT NULL,
  reference text NOT NULL,
  idempotency_key text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'recorded',
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS remittance_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  remittance_id uuid NOT NULL REFERENCES remittances(id) ON DELETE CASCADE,
  invoice_id uuid NOT NULL REFERENCES invoices(id),
  iou_registry_id text,
  payment_update_id uuid REFERENCES payment_updates(id),
  amount numeric(15,2) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS remittance_items_remittance_idx ON remittance_items (remittance_id);
CREATE INDEX IF NOT EXISTS remittance_items_invoice_idx ON remittance_items (invoice_id);

-- Point remittance_id FK after table exists
DO $$ BEGIN
  ALTER TABLE payment_updates
    ADD CONSTRAINT payment_updates_remittance_id_fkey
    FOREIGN KEY (remittance_id) REFERENCES remittances(id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
