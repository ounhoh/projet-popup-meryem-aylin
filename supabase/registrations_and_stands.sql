grant usage on schema public to anon, authenticated;
grant select, insert on public.event_registrations to anon, authenticated;
grant select, insert on public.stand_reservations to anon, authenticated;

create or replace function public.cancel_event_registration(p_event_id text)
returns boolean
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  deleted_count integer;
begin
  if auth.uid() is null then
    raise exception 'Connecte-toi pour annuler ton inscription.';
  end if;

  delete from public.event_registrations registration
  where registration.event_id = p_event_id
    and (
      registration.user_id = auth.uid()
      or (
        registration.user_id is null
        and lower(registration.participant_email) = lower(auth.jwt() ->> 'email')
      )
    );

  get diagnostics deleted_count = row_count;
  return deleted_count > 0;
end;
$$;

revoke all on function public.cancel_event_registration(text) from public, anon;
grant execute on function public.cancel_event_registration(text) to authenticated;

notify pgrst, 'reload schema';