-- Account data is never placed in the publicly writable legacy device_progress table.
create table public.user_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  snapshot jsonb not null default '{}'::jsonb check (jsonb_typeof(snapshot) = 'object'),
  updated_at timestamptz not null default now()
);
alter table public.user_progress enable row level security;
revoke all on public.user_progress from anon;
grant select, insert, update, delete on public.user_progress to authenticated;
create policy "users read own progress" on public.user_progress for select to authenticated using ((select auth.uid()) = user_id);
create policy "users insert own progress" on public.user_progress for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "users update own progress" on public.user_progress for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "users delete own progress" on public.user_progress for delete to authenticated using ((select auth.uid()) = user_id);
create trigger user_progress_touch_updated_at before update on public.user_progress
  for each row execute function public.set_device_progress_updated_at();
