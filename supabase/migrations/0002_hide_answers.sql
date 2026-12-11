-- Cheat-proofing: answers, teaching points, and unrevealed clues are no longer readable
-- through the API. Clients get a room's case through room_case(), which returns only the
-- clues revealed so far, and the answer only after the host reveals it.

create or replace function public.room_case(p_code text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', c.id,
    'title', c.title,
    'opener', c.opener,
    'options', to_jsonb(c.options),
    'clues', to_jsonb(c.clues[1:r.step]),
    'answer', case when r.revealed then c.answer end,
    'teaching', case when r.revealed then c.teaching end
  )
  from public.rooms r
  join public.cases c on c.id = r.case_id
  where r.code = p_code;
$$;

revoke all on function public.room_case(text) from public;
grant execute on function public.room_case(text) to anon, authenticated;

-- Only the case list (id and title) stays directly readable.
revoke select on public.cases from anon, authenticated;
grant select (id, title) on public.cases to anon, authenticated;
