do $$
begin
  if to_regclass('public.access_requests') is not null then
    alter table public.access_requests enable row level security;

    drop policy if exists "public_create_access_request" on public.access_requests;
    create policy "public_create_access_request"
      on public.access_requests
      for insert
      to public
      with check (true);

  end if;
end
$$;


