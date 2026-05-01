-- Supabase SQL — noteboard/supabase_schema.sql
-- Bunu Supabase Dashboard > SQL Editor'a yapıştırın

create table if not exists notes (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  content     text not null,
  category    text not null default 'Genel',
  color       text not null default '#5aa8e0',
  author      text not null,
  links       text[] default '{}',
  pinned      boolean default false,
  created_at  timestamptz default now(),
  updated_at  timestamptz default now()
);

-- Realtime etkinleştir
alter publication supabase_realtime add table notes;

-- Herkese okuma/yazma izni (demo için — production'da RLS ekleyin)
alter table notes enable row level security;
create policy "public read"  on notes for select using (true);
create policy "public insert" on notes for insert with check (true);
create policy "public update" on notes for update using (true);
create policy "public delete" on notes for delete using (true);

-- Örnek veriler
insert into notes (title, content, category, color, author, links, pinned) values
  ('Q3 Roadmap Fikirleri',
   'Kullanıcı onboarding akışını yeniden tasarlayalım. Mobil deneyimi iyileştirmek öncelik olmalı.',
   'Proje', '#5aa8e0', 'Selin',
   array['https://figma.com'], true),
  ('Sprint Retrospektifi Notları',
   'Bu sprint iyi gitti. Deployment süresini %40 azalttık. Bir sonraki sprintte test coverage artırılmalı.',
   'Proje', '#5dbf8e', 'Ahmet',
   array[]::text[], false),
  ('Gerçek Zamanlı Bildirimler',
   'WebSocket entegrasyonu eklenebilir. Firebase ya da Supabase realtime iyi alternatifler.',
   'Fikir', '#f5c842', 'Burak',
   array['https://supabase.com', 'https://firebase.google.com'], false);
