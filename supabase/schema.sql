-- ============================================================
--  EstoquePro — Schema Postgres (Supabase)
--  Como usar: Supabase > SQL Editor > New query > cole tudo > Run
-- ============================================================

create extension if not exists "pgcrypto";

-- ------------------------------------------------------------
-- Tabelas
-- ------------------------------------------------------------

create table if not exists fornecedores (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  nome         text not null,
  site         text,
  created_at   timestamptz not null default now()
);

create table if not exists produtos (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  nome            text not null,
  foto_url        text,
  custo           numeric(12,2) not null default 0,
  preco_venda     numeric(12,2) not null default 0,
  estoque         integer not null default 0,
  estoque_minimo  integer not null default 3,
  fornecedor_id   uuid references fornecedores(id) on delete set null,
  created_at      timestamptz not null default now()
);

create table if not exists estoque_movimentos (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  produto_id   uuid not null references produtos(id) on delete cascade,
  tipo         text not null check (tipo in ('entrada','saida')),
  quantidade   integer not null check (quantidade > 0),
  motivo       text,
  observacao   text,
  data         date not null default current_date,
  created_at   timestamptz not null default now()
);

create table if not exists clientes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  nome       text not null,
  contato    text,
  endereco   text,
  created_at timestamptz not null default now()
);

create table if not exists anuncios (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  produto_id  uuid references produtos(id) on delete cascade,
  plataforma  text not null,
  status      text not null default 'ativo' check (status in ('ativo','vendido','pausado')),
  link        text,
  preco       numeric(12,2),
  created_at  timestamptz not null default now()
);

create table if not exists vendas (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  produto_id      uuid references produtos(id) on delete set null,
  cliente_id      uuid references clientes(id) on delete set null,
  data            date not null default current_date,
  plataforma      text,
  comprador       text,
  quantidade      integer not null default 1 check (quantidade > 0),
  valor_unitario  numeric(12,2) not null default 0,
  custo_unitario  numeric(12,2) not null default 0,  -- snapshot do custo na data da venda
  taxa_plataforma numeric(12,2) not null default 0,
  frete           numeric(12,2) not null default 0,  -- frete/gasolina pago pelo vendedor
  status_envio    text not null default 'pendente'
                  check (status_envio in ('pendente','enviado','entregue','devolvido','trocado')),
  codigo_rastreio text,
  observacao      text,
  created_at      timestamptz not null default now()
);

-- baixa de estoque gerada por uma venda (preenchido pelo app)
alter table estoque_movimentos
  add column if not exists venda_id uuid references vendas(id) on delete set null;

create table if not exists despesas (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  descricao  text not null,
  categoria  text,
  tipo       text not null default 'fixa' check (tipo in ('fixa','variavel')),
  valor      numeric(12,2) not null default 0,
  data       date not null default current_date,
  created_at timestamptz not null default now()
);

create table if not exists lembretes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  titulo     text not null,
  conteudo   text,
  cor        text default 'roxo',
  fixado     boolean not null default false,
  concluido  boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists metas (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  mes         text not null,                    -- formato 'YYYY-MM'
  meta_lucro  numeric(12,2) not null default 0,
  meta_vendas numeric(12,2) not null default 0,
  created_at  timestamptz not null default now(),
  unique (user_id, mes)
);


-- ------------------------------------------------------------
-- Índices
-- ------------------------------------------------------------
create index if not exists idx_produtos_user       on produtos(user_id);
create index if not exists idx_mov_produto         on estoque_movimentos(produto_id);
create index if not exists idx_mov_user            on estoque_movimentos(user_id);
create index if not exists idx_vendas_user_data    on vendas(user_id, data desc);
create index if not exists idx_despesas_user_data  on despesas(user_id, data desc);
create index if not exists idx_anuncios_user       on anuncios(user_id);

-- ------------------------------------------------------------
-- Trigger: movimento de estoque atualiza o saldo do produto
-- ------------------------------------------------------------
create or replace function aplicar_movimento_estoque()
returns trigger language plpgsql security definer set search_path = public as $fn$
declare
  delta_old integer := 0;
  delta_new integer := 0;
begin
  if (TG_OP = 'UPDATE' or TG_OP = 'DELETE') then
    delta_old := case when OLD.tipo = 'entrada' then OLD.quantidade else -OLD.quantidade end;
    update produtos set estoque = estoque - delta_old where id = OLD.produto_id;
  end if;
  if (TG_OP = 'UPDATE' or TG_OP = 'INSERT') then
    delta_new := case when NEW.tipo = 'entrada' then NEW.quantidade else -NEW.quantidade end;
    update produtos set estoque = estoque + delta_new where id = NEW.produto_id;
  end if;
  return coalesce(NEW, OLD);
end $fn$;

drop trigger if exists trg_movimento_estoque on estoque_movimentos;
create trigger trg_movimento_estoque
after insert or update or delete on estoque_movimentos
for each row execute function aplicar_movimento_estoque();

-- ------------------------------------------------------------
-- RLS: cada usuário enxerga apenas os próprios dados
-- ------------------------------------------------------------
do $rls$
declare t text;
begin
  foreach t in array array[
    'fornecedores','produtos','estoque_movimentos','clientes','anuncios',
    'vendas','despesas','lembretes','metas'
  ] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "own_select" on %I', t);
    execute format('drop policy if exists "own_insert" on %I', t);
    execute format('drop policy if exists "own_update" on %I', t);
    execute format('drop policy if exists "own_delete" on %I', t);
    execute format('create policy "own_select" on %I for select using (auth.uid() = user_id)', t);
    execute format('create policy "own_insert" on %I for insert with check (auth.uid() = user_id)', t);
    execute format('create policy "own_update" on %I for update using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
    execute format('create policy "own_delete" on %I for delete using (auth.uid() = user_id)', t);
  end loop;
end $rls$;

-- ------------------------------------------------------------
-- Storage: bucket público para fotos de produtos
-- ------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('produtos', 'produtos', true)
on conflict (id) do nothing;

drop policy if exists "produtos_read" on storage.objects;
create policy "produtos_read" on storage.objects
  for select using (bucket_id = 'produtos');

drop policy if exists "produtos_write" on storage.objects;
create policy "produtos_write" on storage.objects
  for insert to authenticated with check (bucket_id = 'produtos');

drop policy if exists "produtos_delete" on storage.objects;
create policy "produtos_delete" on storage.objects
  for delete to authenticated using (bucket_id = 'produtos');
