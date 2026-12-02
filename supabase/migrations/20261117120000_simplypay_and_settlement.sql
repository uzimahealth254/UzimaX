-- SimplyPay / shared PSP wallet linkage + settlement automation flags support
ALTER TABLE wallets
  ADD COLUMN IF NOT EXISTS psp_provider text,
  ADD COLUMN IF NOT EXISTS psp_wallet_id text,
  ADD COLUMN IF NOT EXISTS psp_account_key text,
  ADD COLUMN IF NOT EXISTS psp_api_key_id text,
  ADD COLUMN IF NOT EXISTS psp_api_key_secret_enc text,
  ADD COLUMN IF NOT EXISTS psp_webhook_secret_enc text,
  ADD COLUMN IF NOT EXISTS psp_status text DEFAULT 'unlinked',
  ADD COLUMN IF NOT EXISTS psp_linked_at timestamptz;

CREATE INDEX IF NOT EXISTS wallets_psp_wallet_id_idx ON wallets (psp_wallet_id);

-- Optional early / manual repayment confirmations before or after SPV purchase
CREATE TABLE IF NOT EXISTS payment_intents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES invoices(id),
  kind text NOT NULL DEFAULT 'repayment', -- repayment | disbursement | early_remittance
  channel text NOT NULL DEFAULT 'manual_bank', -- manual_bank | wallet | simplypay | partner_webhook
  amount numeric(15,2) NOT NULL,
  currency text NOT NULL DEFAULT 'KES',
  status text NOT NULL DEFAULT 'pending_confirmation', -- pending_confirmation | confirmed | rejected | failed | cancelled
  bank_reference text,
  psp_reference text,
  submitted_by uuid REFERENCES users(id),
  confirmed_by uuid REFERENCES users(id),
  notes text,
  metadata jsonb DEFAULT '{}'::jsonb,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  confirmed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS payment_intents_invoice_idx ON payment_intents (invoice_id);
CREATE INDEX IF NOT EXISTS payment_intents_status_idx ON payment_intents (status);

-- Default settlement automation flags (kill switch off; auto-disburse on)
INSERT INTO platform_settings (key, value, updated_at)
VALUES (
  'settlement_automation',
  '{"autoDisburse":true,"autoCollect":false,"killSwitch":false}'::jsonb,
  now()
)
ON CONFLICT (key) DO NOTHING;
