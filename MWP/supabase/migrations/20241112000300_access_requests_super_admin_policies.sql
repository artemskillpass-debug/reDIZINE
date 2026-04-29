do $$
begin
  if to_regclass('public.access_requests') is not null then
    alter table public.access_requests enable row level security;

    drop policy if exists "super_admin_select_access_requests" on public.access_requests;
    create policy "super_admin_select_access_requests"
      on public.access_requests
      for select
      to authenticated
      using (
        exists (
          select 1
          from public.profiles p
          where p.id = auth.uid()
            and p.role = 'super_admin'
        )
      );

    drop policy if exists "super_admin_update_access_requests" on public.access_requests;
    create policy "super_admin_update_access_requests"
      on public.access_requests
      for update
      to authenticated
      using (
        exists (
          select 1
          from public.profiles p
          where p.id = auth.uid()
            and p.role = 'super_admin'
        )
      )
      with check (
        exists (
          select 1
          from public.profiles p
          where p.id = auth.uid()
            and p.role = 'super_admin'
        )
      );

    drop policy if exists "super_admin_delete_access_requests" on public.access_requests;
    create policy "super_admin_delete_access_requests"
      on public.access_requests
      for delete
      to authenticated
      using (
        exists (
          select 1
          from public.profiles p
          where p.id = auth.uid()
            and p.role = 'super_admin'
        )
      );

    drop policy if exists "super_admin_insert_access_requests" on public.access_requests;
    create policy "super_admin_insert_access_requests"
      on public.access_requests
      for insert
      to authenticated
      with check (
        exists (
          select 1
          from public.profiles p
          where p.id = auth.uid()
            and p.role = 'super_admin'
        )
      );
  end if;
end
$$;


