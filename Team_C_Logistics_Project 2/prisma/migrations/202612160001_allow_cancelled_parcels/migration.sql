-- Existing databases have CHECK constraints from the initial schema that reject
-- the Cancelled state. Replace only status-related checks, preserving all other
-- constraints and parcel history.
DO $$
DECLARE
  constraint_row RECORD;
BEGIN
  FOR constraint_row IN
    SELECT conname, conrelid::regclass AS table_name
    FROM pg_constraint
    WHERE contype = 'c'
      AND conrelid IN ('parcels'::regclass, 'delivery_events'::regclass)
      AND pg_get_constraintdef(oid) ILIKE '%status%'
  LOOP
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', constraint_row.table_name, constraint_row.conname);
  END LOOP;
END $$;

ALTER TABLE parcels
  ADD CONSTRAINT parcels_status_check
  CHECK (status IN ('Pending', 'In Transit', 'Delivered', 'Failed', 'Cancelled'));

ALTER TABLE delivery_events
  ADD CONSTRAINT delivery_events_status_check
  CHECK (status IN ('Pending', 'In Transit', 'Delivered', 'Failed', 'Cancelled'));
