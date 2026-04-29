-- Создание таблиц для календаря обучений

create table if not exists public.training_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  course_id uuid references public.courses(id) on delete set null,
  title text not null,
  description text,
  location text,
  start_at timestamptz not null,
  end_at timestamptz not null,
  created_by uuid not null references public.profiles(id) on delete set null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists idx_training_events_org on public.training_events(organization_id);
create index if not exists idx_training_events_start on public.training_events(start_at);

create or replace function public.training_events_set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_training_events_set_updated on public.training_events;
create trigger trg_training_events_set_updated
before update on public.training_events
for each row
execute procedure public.training_events_set_updated_at();

create table if not exists public.training_event_attendees (
  event_id uuid not null references public.training_events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  status text default 'scheduled' check (status in ('scheduled','completed','missed')),
  reminder_offset_minutes integer default 60 check (reminder_offset_minutes >= 0),
  created_at timestamptz default now(),
  primary key (event_id, user_id)
);

create index if not exists idx_training_event_attendees_user on public.training_event_attendees(user_id);

alter table public.training_events enable row level security;
alter table public.training_event_attendees enable row level security;

-- Политики для training_events
drop policy if exists "org_admin_manage_training_events" on public.training_events;
create policy "org_admin_manage_training_events"
on public.training_events
for all
using (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.organization_id = training_events.organization_id
      and (p.role = 'org_admin' or p.role = 'super_admin')
  )
)
with check (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.organization_id = training_events.organization_id
      and (p.role = 'org_admin' or p.role = 'super_admin')
  )
);

drop policy if exists "employees_view_training_events" on public.training_events;
create policy "employees_view_training_events"
on public.training_events
for select
using (
  exists (
    select 1
    from public.training_event_attendees tea
    where tea.event_id = training_events.id
      and tea.user_id = auth.uid()
  )
);

-- Политики для training_event_attendees
drop policy if exists "org_admin_manage_event_attendees" on public.training_event_attendees;
create policy "org_admin_manage_event_attendees"
on public.training_event_attendees
for all
using (
  exists (
    select 1
    from public.profiles p
    join public.training_events e on e.organization_id = p.organization_id
    where p.id = auth.uid()
      and (p.role = 'org_admin' or p.role = 'super_admin')
      and e.id = training_event_attendees.event_id
  )
)
with check (
  exists (
    select 1
    from public.profiles p
    join public.training_events e on e.organization_id = p.organization_id
    where p.id = auth.uid()
      and (p.role = 'org_admin' or p.role = 'super_admin')
      and e.id = training_event_attendees.event_id
  )
);

drop policy if exists "employees_view_own_event_attendance" on public.training_event_attendees;
create policy "employees_view_own_event_attendance"
on public.training_event_attendees
for select
using (training_event_attendees.user_id = auth.uid());

drop policy if exists "employees_update_attendance_status" on public.training_event_attendees;
create policy "employees_update_attendance_status"
on public.training_event_attendees
for update
using (training_event_attendees.user_id = auth.uid())
with check (training_event_attendees.user_id = auth.uid());

