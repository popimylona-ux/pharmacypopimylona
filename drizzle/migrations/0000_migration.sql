create type public.app_role as enum ('admin','user');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text, phone text, address text, city text, postal_code text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role app_role not null, unique(user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.user_roles where user_id=_user_id and role=_role) $$;

create policy "own roles" on public.user_roles for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));
create policy "own profile read" on public.profiles for select to authenticated using (id = auth.uid() or public.has_role(auth.uid(),'admin'));
create policy "own profile insert" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "own profile update" on public.profiles for update to authenticated using (id = auth.uid());

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, full_name) values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'));
  insert into public.user_roles(user_id, role) values (new.id, 'user');
  if not exists (select 1 from public.user_roles where role='admin') then
    insert into public.user_roles(user_id, role) values (new.id, 'admin');
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null, name_el text not null, category text not null default 'Medication',
  price numeric(10,2) not null default 0, description text not null default '', description_el text not null default '',
  image text, requires_prescription boolean not null default false, stock integer not null default 0,
  created_at timestamptz not null default now()
);
grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
grant all on public.products to service_role;
alter table public.products enable row level security;
create policy "public read products" on public.products for select to anon, authenticated using (true);
create policy "admin write products" on public.products for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null, status text not null default 'pending',
  total numeric(10,2) not null default 0, full_name text not null, phone text not null,
  address text not null, city text, postal_code text, notes text,
  payment_method text not null default 'cash_on_delivery',
  created_at timestamptz not null default now()
);
grant select, insert, update on public.orders to authenticated;
grant all on public.orders to service_role;
alter table public.orders enable row level security;
create policy "own orders read" on public.orders for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));
create policy "own orders insert" on public.orders for insert to authenticated with check (user_id = auth.uid() and status='pending');
create policy "admin update orders" on public.orders for update to authenticated using (public.has_role(auth.uid(),'admin'));

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  name text not null, price numeric(10,2) not null, quantity integer not null
);
grant select, insert on public.order_items to authenticated;
grant all on public.order_items to service_role;
alter table public.order_items enable row level security;
create policy "items read" on public.order_items for select to authenticated using (exists (select 1 from public.orders o where o.id=order_id and (o.user_id=auth.uid() or public.has_role(auth.uid(),'admin'))));
create policy "items insert" on public.order_items for insert to authenticated with check (exists (select 1 from public.orders o where o.id=order_id and o.user_id=auth.uid()));

create table public.chat_threads (
  id uuid primary key default gen_random_uuid(), user_id uuid not null,
  title text not null default 'Νέα συνομιλία', created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.chat_threads to authenticated;
grant all on public.chat_threads to service_role;
alter table public.chat_threads enable row level security;
create policy "own threads" on public.chat_threads for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());

create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.chat_threads(id) on delete cascade,
  user_id uuid not null, message_id text, role text not null, parts jsonb not null,
  created_at timestamptz not null default now()
);
grant select, insert, delete on public.chat_messages to authenticated;
grant all on public.chat_messages to service_role;
alter table public.chat_messages enable row level security;
create policy "own messages" on public.chat_messages for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());

insert into public.products(name,name_el,category,price,description,description_el,image,requires_prescription,stock) values
('Paracetamol 500mg','Παρακεταμόλη 500mg','Medication',2.50,'Pain and fever relief.','Για πόνο και πυρετό.','https://picsum.photos/seed/med1/400/400',false,50),
('Vitamin C 1000mg','Βιταμίνη C 1000mg','Vitamins',7.90,'Immune support, 30 tablets.','Ενίσχυση ανοσοποιητικού, 30 δισκία.','https://picsum.photos/seed/vitc/400/400',false,80),
('Sunscreen SPF50','Αντηλιακό SPF50','Skincare',14.50,'High protection face sunscreen.','Αντηλιακό προσώπου υψηλής προστασίας.','https://picsum.photos/seed/sun/400/400',false,40),
('Amoxicillin 500mg','Αμοξικιλλίνη 500mg','Medication',6.20,'Antibiotic. Prescription required.','Αντιβιοτικό. Απαιτείται συνταγή.','https://picsum.photos/seed/amox/400/400',true,30),
('Baby Moisturizer','Ενυδατική για Μωρά','Baby',9.80,'Gentle cream for sensitive skin.','Απαλή κρέμα για ευαίσθητο δέρμα.','https://picsum.photos/seed/baby/400/400',false,25),
('Omega-3 Fish Oil','Ωμέγα-3 Ιχθυέλαιο','Vitamins',12.00,'Heart and brain health, 60 caps.','Για καρδιά και εγκέφαλο, 60 κάψουλες.','https://picsum.photos/seed/omega/400/400',false,60);