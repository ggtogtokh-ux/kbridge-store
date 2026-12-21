-- QPay invoices хүснэгт
create table if not exists qpay_invoices (
  id          uuid primary key default gen_random_uuid(),
  sender_no   text unique not null,
  invoice_id  text not null,
  order_id    uuid references orders(id) on delete cascade,
  user_id     uuid references auth.users(id),
  amount      numeric not null,
  status      text not null default 'pending', -- pending | paid | expired
  created_at  timestamptz default now(),
  paid_at     timestamptz
);

alter table qpay_invoices enable row level security;

-- Зөвхөн эзэмшигч нь харж болно
create policy "owner read" on qpay_invoices for select using (user_id = auth.uid());
-- Service role (callback) бичих боломжтой
create policy "service insert" on qpay_invoices for insert with check (true);
create policy "service update" on qpay_invoices for update using (true);

-- orders хүснэгтэд paid_at багана нэмэх
alter table orders add column if not exists paid_at timestamptz;
