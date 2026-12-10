-- Crowd Dx schema. Fictional cases for an educational game, not medical advice.

create table public.cases (
  id int primary key,
  title text not null,
  opener text not null,
  clues text[] not null,
  options text[] not null,
  answer int not null,
  teaching text not null
);

create table public.rounds (
  id int primary key default 1 check (id = 1),
  case_id int not null references public.cases(id),
  step int not null default 1,
  revealed boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.guesses (
  id bigint generated always as identity primary key,
  case_id int not null references public.cases(id),
  step int not null,
  choice int not null,
  user_id uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  unique (case_id, step, user_id)
);

alter table public.cases enable row level security;
alter table public.rounds enable row level security;
alter table public.guesses enable row level security;

create policy "cases are public" on public.cases for select using (true);
create policy "round is public" on public.rounds for select using (true);
create policy "guesses are public" on public.guesses for select using (true);
create policy "players add own guess" on public.guesses for insert to authenticated
  with check (user_id = auth.uid());
create policy "players change own guess" on public.guesses for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Presenter PIN lives in a schema the API does not expose. Set it separately, never in git.
create schema if not exists private;
create table private.presenter (pin text not null);

create or replace function public.set_round(p_pin text, p_case_id int, p_step int, p_revealed boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from private.presenter where pin = p_pin) then
    raise exception 'wrong presenter PIN';
  end if;
  update public.rounds
     set case_id = p_case_id, step = p_step, revealed = p_revealed, updated_at = now()
   where id = 1;
end;
$$;

create or replace function public.reset_case(p_pin text, p_case_id int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from private.presenter where pin = p_pin) then
    raise exception 'wrong presenter PIN';
  end if;
  delete from public.guesses where case_id = p_case_id;
  update public.rounds set case_id = p_case_id, step = 1, revealed = false, updated_at = now() where id = 1;
end;
$$;

revoke all on function public.set_round(text, int, int, boolean) from public;
revoke all on function public.reset_case(text, int) from public;
grant execute on function public.set_round(text, int, int, boolean) to anon, authenticated;
grant execute on function public.reset_case(text, int) to anon, authenticated;

alter publication supabase_realtime add table public.guesses, public.rounds;

insert into public.cases (id, title, opener, clues, options, answer, teaching) values
(1, 'The Breathless Barista',
 'A 34-year-old barista suddenly can''t catch her breath during the morning rush.',
 array[
   'Her heart rate is 118 and her oxygen level is 91% on room air.',
   'She flew home from Tokyo two days ago. She takes birth control pills.',
   'Her left calf is swollen, warm, and tender.',
   'Her chest X-ray is normal.'
 ],
 array['Panic attack','Asthma attack','Pneumonia','Pulmonary embolism','Heart attack'],
 3,
 'A long flight plus estrogen raises clot risk. A swollen calf suggests a leg clot that traveled to the lungs. A normal X-ray with low oxygen is a classic clue. Next step: CT scan of the lung arteries.'),
(2, 'The Marathon Mystery',
 'A 28-year-old runner finishes the NYC Marathon, then becomes confused and vomits.',
 array[
   'No fever. Blood sugar is normal.',
   'He drank water at every single station, about 6 liters.',
   'He has gained weight since the start of the race.',
   'His blood sodium is 121 (normal is 135 to 145).'
 ],
 array['Heat stroke','Dehydration','Hyponatremia','Low blood sugar','Heart rhythm problem'],
 2,
 'Too much plain water dilutes the blood''s sodium. Weight gain during a race is the giveaway: he is overloaded, not dry. Giving more water would make it worse.'),
(3, 'The Sweet Smell',
 'A 19-year-old college student has belly pain, vomiting, and deep, fast breathing.',
 array[
   'Her breath smells fruity.',
   'She has been very thirsty, urinating a lot, and lost weight this month.',
   'Her blood sugar is 480.',
   'Her urine is full of ketones.'
 ],
 array['Food poisoning','Appendicitis','Diabetic ketoacidosis','Pregnancy','Anxiety'],
 2,
 'Thirst, frequent urination, and weight loss point to new type 1 diabetes. Without insulin the body burns fat, making acidic ketones: the fruity breath and the deep breathing.');

insert into public.rounds (id, case_id, step, revealed) values (1, 1, 1, false);
