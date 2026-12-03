-- مشتریان، مدیریت اشتراک مشتریان، فروش/خرید و فاکتور

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text,
  national_id text,
  address text,
  created_at timestamptz not null default now()
);

create type public.subscription_status as enum ('ACTIVE', 'EXPIRED', 'CANCELLED');

create table public.customer_subscriptions (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  plan_name text not null,
  status public.subscription_status not null default 'ACTIVE',
  starts_at date not null default current_date,
  ends_at date,
  price_rial bigint not null default 0 check (price_rial >= 0),
  created_at timestamptz not null default now()
);

create type public.invoice_type as enum ('SALE', 'SALE_RETURN', 'PURCHASE');
create type public.invoice_status as enum ('DRAFT', 'CONFIRMED', 'CANCELLED');

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number bigint generated always as identity,
  type public.invoice_type not null,
  status public.invoice_status not null default 'DRAFT',
  customer_id uuid references public.customers(id),
  issued_at date not null default current_date,
  journal_entry_id uuid references public.journal_entries(id),
  total_rial bigint not null default 0 check (total_rial >= 0),
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  client_generated_id uuid,
  synced_at timestamptz
);

create unique index invoices_client_id_idx
  on public.invoices(client_generated_id) where client_generated_id is not null;

create table public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  description text not null,
  quantity numeric not null default 1 check (quantity > 0),
  unit_price_rial bigint not null check (unit_price_rial >= 0),
  line_total_rial bigint generated always as (round(quantity * unit_price_rial)) stored
);

create index invoices_customer_id_idx on public.invoices(customer_id);
create index invoice_items_invoice_id_idx on public.invoice_items(invoice_id);

alter table public.customers enable row level security;
alter table public.customer_subscriptions enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;

create policy "customers_all_authenticated_read" on public.customers
  for select using (auth.role() = 'authenticated');
create policy "customers_write_staff" on public.customers
  for all using (public.current_user_role() in ('accountant', 'admin', 'super_admin'))
  with check (public.current_user_role() in ('accountant', 'admin', 'super_admin'));

create policy "subscriptions_read" on public.customer_subscriptions
  for select using (auth.role() = 'authenticated');
create policy "subscriptions_write_staff" on public.customer_subscriptions
  for all using (public.current_user_role() in ('accountant', 'admin', 'super_admin'))
  with check (public.current_user_role() in ('accountant', 'admin', 'super_admin'));

create policy "invoices_read" on public.invoices
  for select using (auth.role() = 'authenticated');
create policy "invoices_write_staff" on public.invoices
  for all using (public.current_user_role() in ('accountant', 'admin', 'super_admin'))
  with check (public.current_user_role() in ('accountant', 'admin', 'super_admin'));

create policy "invoice_items_read" on public.invoice_items
  for select using (auth.role() = 'authenticated');
create policy "invoice_items_write_staff" on public.invoice_items
  for all using (public.current_user_role() in ('accountant', 'admin', 'super_admin'))
  with check (public.current_user_role() in ('accountant', 'admin', 'super_admin'));
