-- Migration: 20261201103000_add_external_notification_recipients.sql
-- Description: Allow adding external email recipients (people without an app user profile)
-- to receive system notifications (R-MANT-02, R-MANT-05, Low Stock, Work Order Closure).

CREATE TABLE IF NOT EXISTS public.notification_external_recipients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  email text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  notification_preferences jsonb NOT NULL DEFAULT '{"alerts_rmant02": false, "alerts_rmant05": false, "low_stock": false, "pending_approvals": false}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Prevent duplicate emails (case-insensitive, trimmed)
CREATE UNIQUE INDEX IF NOT EXISTS idx_notification_external_recipients_email_unique
  ON public.notification_external_recipients (LOWER(TRIM(email)));

-- Enable Row Level Security
ALTER TABLE public.notification_external_recipients ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users across the organization to manage external recipients
DROP POLICY IF EXISTS "Allow authenticated access notification_external_recipients" ON public.notification_external_recipients;
CREATE POLICY "Allow authenticated access notification_external_recipients"
  ON public.notification_external_recipients
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Grant permissions
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notification_external_recipients TO authenticated, service_role;

-- Bulk update RPC for external recipients' notification preferences
CREATE OR REPLACE FUNCTION public.update_external_notification_preferences_bulk(
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  item jsonb;
  v_recipient_id uuid;
  v_preferences jsonb;
  v_processed_count int := 0;
BEGIN
  FOR item IN SELECT * FROM jsonb_array_elements(p_payload)
  LOOP
    v_recipient_id := (item->>'recipientId')::uuid;
    v_preferences := item->'preferences';

    UPDATE public.notification_external_recipients
    SET
      notification_preferences = v_preferences,
      updated_at = now()
    WHERE id = v_recipient_id;

    v_processed_count := v_processed_count + 1;
  END LOOP;

  RETURN json_build_object(
    'success', true,
    'processed', v_processed_count
  )::jsonb;
END;
$$;

GRANT EXECUTE ON FUNCTION public.update_external_notification_preferences_bulk(jsonb) TO authenticated, service_role;
