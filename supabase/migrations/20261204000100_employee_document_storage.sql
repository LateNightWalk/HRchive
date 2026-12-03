insert into storage.buckets (id, name, public)
values ('employee-documents', 'employee-documents', false)
on conflict (id) do update set public = false;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'Authenticated users can read employee documents'
  ) then
    create policy "Authenticated users can read employee documents"
      on storage.objects for select to authenticated
      using (bucket_id = 'employee-documents');
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'Authenticated users can upload employee documents'
  ) then
    create policy "Authenticated users can upload employee documents"
      on storage.objects for insert to authenticated
      with check (bucket_id = 'employee-documents');
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'Authenticated users can update employee documents'
  ) then
    create policy "Authenticated users can update employee documents"
      on storage.objects for update to authenticated
      using (bucket_id = 'employee-documents')
      with check (bucket_id = 'employee-documents');
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'Authenticated users can delete employee documents'
  ) then
    create policy "Authenticated users can delete employee documents"
      on storage.objects for delete to authenticated
      using (bucket_id = 'employee-documents');
  end if;
end $$;
