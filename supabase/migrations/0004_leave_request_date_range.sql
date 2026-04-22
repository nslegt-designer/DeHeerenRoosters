-- Verlofaanvragen krijgen een begin- en einddatum + notes-veld.
-- Bestaande rijen: start_date = end_date = date; notes = reason.

ALTER TABLE rooster_leave_requests
  ADD COLUMN IF NOT EXISTS start_date DATE,
  ADD COLUMN IF NOT EXISTS end_date   DATE,
  ADD COLUMN IF NOT EXISTS notes      TEXT;

UPDATE rooster_leave_requests
SET start_date = COALESCE(start_date, date),
    end_date   = COALESCE(end_date, date),
    notes      = COALESCE(notes, reason)
WHERE start_date IS NULL
   OR end_date IS NULL;

ALTER TABLE rooster_leave_requests
  ALTER COLUMN start_date SET NOT NULL,
  ALTER COLUMN end_date   SET NOT NULL;

ALTER TABLE rooster_leave_requests
  DROP CONSTRAINT IF EXISTS rooster_leave_requests_date_range_check;
ALTER TABLE rooster_leave_requests
  ADD CONSTRAINT rooster_leave_requests_date_range_check
  CHECK (end_date >= start_date);

ALTER TABLE rooster_leave_requests
  DROP COLUMN IF EXISTS date,
  DROP COLUMN IF EXISTS reason;

CREATE INDEX IF NOT EXISTS idx_rooster_leave_start_date
  ON rooster_leave_requests(start_date);
