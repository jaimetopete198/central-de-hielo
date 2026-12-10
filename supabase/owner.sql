-- El dueño queda ligado en automático cuando confirma su correo (y solo entonces).
create or replace function public.bind_owner() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if lower(new.email) = 'jaimetopete198@gmail.com' and new.email_confirmed_at is not null then
    update public.employees set uid = new.id where k = 'DUENO' and uid is null;
  end if;
  return new;
end $$;
revoke execute on function public.bind_owner() from public, anon, authenticated;
drop trigger if exists bind_owner on auth.users;
create trigger bind_owner after insert or update of email_confirmed_at on auth.users for each row execute function public.bind_owner();
