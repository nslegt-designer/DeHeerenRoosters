-- Wijzigingsmeldingen voor gepubliceerde roosters.
--
-- notified_snapshot: de shifts zoals medewerkers ze voor het laatst te zien/
-- te horen kregen (bij publiceren of bij "Medewerkers informeren"). Het verschil
-- met de huidige rooster_shifts = de nog niet gemelde wijzigingen.
-- Formaat: [{ "employee_id": uuid, "date": "YYYY-MM-DD",
--             "start_time": "HH:MM" | null, "end_time": "HH:MM" | null }]
-- Alleen werkdiensten (is_day_off = false) staan erin.

ALTER TABLE rooster_schedules
  ADD COLUMN IF NOT EXISTS notified_snapshot JSONB;

-- Bestaande gepubliceerde roosters: huidige stand geldt als gemeld.
UPDATE rooster_schedules s
SET notified_snapshot = COALESCE(
  (
    SELECT jsonb_agg(jsonb_build_object(
      'employee_id', sh.employee_id,
      'date',        sh.date,
      'start_time',  to_char(sh.start_time, 'HH24:MI'),
      'end_time',    to_char(sh.end_time, 'HH24:MI')
    ))
    FROM rooster_shifts sh
    WHERE sh.schedule_id = s.id
      AND sh.is_day_off = false
  ),
  '[]'::jsonb
)
WHERE s.status = 'published'
  AND s.notified_snapshot IS NULL;

-- Log van gemelde wijzigingen, zodat medewerkers in de app kunnen zien wat er
-- veranderd is. old_* / new_* NULL + was_working/is_working false = geen dienst.
CREATE TABLE IF NOT EXISTS rooster_shift_changes (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  schedule_id UUID NOT NULL REFERENCES rooster_schedules(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES rooster_employees(id) ON DELETE CASCADE,
  date        DATE NOT NULL,
  was_working BOOLEAN NOT NULL,
  old_start   TEXT,
  old_end     TEXT,
  is_working  BOOLEAN NOT NULL,
  new_start   TEXT,
  new_end     TEXT,
  notified_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rooster_shift_changes_employee
  ON rooster_shift_changes(employee_id, notified_at DESC);

ALTER TABLE rooster_shift_changes ENABLE ROW LEVEL SECURITY;
