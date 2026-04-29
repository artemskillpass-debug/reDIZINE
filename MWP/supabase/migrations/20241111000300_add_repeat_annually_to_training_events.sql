alter table public.training_events
  add column if not exists repeat_annually boolean default false;

    