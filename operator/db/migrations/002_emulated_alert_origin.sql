ALTER TABLE acoustic_events
  DROP CONSTRAINT IF EXISTS acoustic_events_origin_check;

ALTER TABLE acoustic_events
  ADD CONSTRAINT acoustic_events_origin_check
  CHECK (origin IN (
    'LAB_DIAGNOSTIC',
    'CONTROLLED_OR_UNASSESSED',
    'ACCEPTED_OPERATIONAL',
    'EMULATED_ACCEPTED'
  ));
