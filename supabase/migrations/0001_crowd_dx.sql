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

create table public.rooms (
  code text primary key default upper(substr(md5(gen_random_uuid()::text), 1, 5)),
  host_id uuid not null default auth.uid(),
  case_id int not null default 1 references public.cases(id),
  step int not null default 1 check (step between 1 and 4),
  revealed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.guesses (
  id bigint generated always as identity primary key,
  room_code text not null references public.rooms(code) on delete cascade,
  case_id int not null references public.cases(id),
  step int not null check (step between 1 and 4),
  choice int not null check (choice between 0 and 9),
  user_id uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  unique (room_code, case_id, step, user_id)
);
create index guesses_room_round on public.guesses (room_code, case_id, step);

alter table public.cases enable row level security;
alter table public.rooms enable row level security;
alter table public.guesses enable row level security;

-- Cases and rooms are readable by anyone with the link. Rooms hold no personal data.
create policy "cases are public" on public.cases for select using (true);
create policy "rooms are public" on public.rooms for select using (true);

-- Any signed-in user (anonymous sign-ins included) can host a room; only the host controls it.
create policy "host creates own room" on public.rooms for insert to authenticated
  with check (host_id = (select auth.uid()));
create policy "host controls own room" on public.rooms for update to authenticated
  using (host_id = (select auth.uid())) with check (host_id = (select auth.uid()));

-- Guess counts are public; a player may vote once per clue, only on the room's live clue,
-- and only before the answer is revealed. The host may clear their room's votes.
create policy "guesses are public" on public.guesses for select using (true);
create policy "player votes on live clue" on public.guesses for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.rooms r
                where r.code = room_code and r.case_id = guesses.case_id
                  and r.step = guesses.step and not r.revealed)
  );
create policy "player changes vote on live clue" on public.guesses for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.rooms r
                where r.code = room_code and r.case_id = guesses.case_id
                  and r.step = guesses.step and not r.revealed)
  );
create policy "host clears room votes" on public.guesses for delete to authenticated
  using (exists (select 1 from public.rooms r
                 where r.code = room_code and r.host_id = (select auth.uid())));

alter publication supabase_realtime add table public.rooms, public.guesses;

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

