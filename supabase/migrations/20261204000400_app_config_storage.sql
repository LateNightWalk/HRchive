insert into storage.buckets (id, name, public)
values ('app-config', 'app-config', false)
on conflict (id) do update set public = false;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'Authenticated users can read app config'
  ) then
    create policy "Authenticated users can read app config"
      on storage.objects for select to authenticated
      using (bucket_id = 'app-config');
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'Authenticated users can create app config'
  ) then
    create policy "Authenticated users can create app config"
      on storage.objects for insert to authenticated
      with check (bucket_id = 'app-config');
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'Authenticated users can update app config'
  ) then
    create policy "Authenticated users can update app config"
      on storage.objects for update to authenticated
      using (bucket_id = 'app-config')
      with check (bucket_id = 'app-config');
  end if;
end $$;
