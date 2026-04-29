-- Обновление политик RLS для training_event_attendees, чтобы исключить рекурсию

create or replace function public.is_org_admin_for_event(event_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  result boolean;
begin
  if to_regclass('public.training_events') is null then
    return false;
  end if;

  execute
    $sql$
      select exists(
        select 1
        from public.profiles p
        join public.training_events e on e.organization_id = p.organization_id
        where p.id = auth.uid()
          and e.id = $1
          and p.role in ('org_admin', 'super_admin')
      )
    $sql$
    into result
    using event_id;

  return coalesce(result, false);
end;
$$;

revoke all on function public.is_org_admin_for_event(uuid) from public;
grant execute on function public.is_org_admin_for_event(uuid) to authenticated;

drop policy if exists "org_admin_manage_event_attendees" on public.training_event_attendees;
create policy "org_admin_manage_event_attendees"
on public.training_event_attendees
for all
using (public.is_org_admin_for_event(training_event_attendees.event_id))
with check (public.is_org_admin_for_event(training_event_attendees.event_id));


