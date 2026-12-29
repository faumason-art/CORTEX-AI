-- CORTEX AI — user-isolated persistent workspace
-- Every table is protected by row-level security and only authenticated users
-- may read or mutate their own rows.

create table if not exists public.cortex_conversations (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  mode text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null,
  updated_at timestamptz not null
);

create index if not exists cortex_conversations_user_updated_idx
  on public.cortex_conversations (user_id, updated_at desc);

create table if not exists public.cortex_messages (
  id text primary key,
  conversation_id text not null references public.cortex_conversations(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  role text not null check (role in ('system', 'user', 'assistant', 'tool')),
  content text not null,
  tool_call_id text,
  metadata jsonb not null default '{}'::jsonb,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists cortex_messages_user_conversation_idx
  on public.cortex_messages (user_id, conversation_id, position);

create table if not exists public.cortex_memories (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  content text not null,
  category text not null check (category in ('USER_PREFERENCE', 'PROJECT', 'PROPERTY', 'BUSINESS', 'GENERAL')),
  importance integer not null default 1 check (importance between 1 and 5),
  tags text[] not null default '{}',
  source text,
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'SUPERSEDED')),
  superseded_by text,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  primary key (user_id, id)
);

create index if not exists cortex_memories_user_updated_idx
  on public.cortex_memories (user_id, status, updated_at desc);

create table if not exists public.cortex_knowledge_sources (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  name text not null,
  base_url text,
  authority text not null,
  categories text[] not null default '{}',
  jurisdiction text not null default 'NZ',
  approved boolean not null default false,
  access_method text not null default 'MANUAL',
  update_frequency_days integer not null default 30,
  last_checked timestamptz,
  notes text,
  primary key (user_id, id)
);

create table if not exists public.cortex_knowledge_documents (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  source_id text not null,
  title text not null,
  url text,
  category text not null,
  jurisdiction text not null default 'NZ',
  content text not null,
  content_hash text not null,
  published_at timestamptz,
  retrieved_at timestamptz not null,
  review_after timestamptz,
  status text not null,
  version text,
  metadata jsonb not null default '{}'::jsonb,
  primary key (user_id, id)
);

create index if not exists cortex_knowledge_documents_user_source_idx
  on public.cortex_knowledge_documents (user_id, source_id, status);

create table if not exists public.cortex_knowledge_rules (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  document_id text not null,
  title text not null,
  rule_text text not null,
  category text not null,
  jurisdiction text not null default 'NZ',
  status text not null,
  effective_from timestamptz,
  effective_to timestamptz,
  source_url text,
  reviewed_at timestamptz,
  conditions text[] not null default '{}',
  exceptions text[] not null default '{}',
  related_rules text[] not null default '{}',
  primary key (user_id, id)
);

create index if not exists cortex_knowledge_rules_user_category_idx
  on public.cortex_knowledge_rules (user_id, category, jurisdiction, status);

create table if not exists public.cortex_knowledge_feedback (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  subject_id text not null,
  type text not null check (type in ('CORRECTION', 'CONFIRMATION', 'MISSING_INFORMATION', 'OUTDATED_INFORMATION', 'USEFUL_RESULT')),
  explanation text not null,
  created_at timestamptz not null,
  reviewed boolean not null default false,
  primary key (user_id, id)
);

create index if not exists cortex_knowledge_feedback_user_type_idx
  on public.cortex_knowledge_feedback (user_id, type, reviewed);

alter table public.cortex_conversations enable row level security;
alter table public.cortex_messages enable row level security;
alter table public.cortex_memories enable row level security;
alter table public.cortex_knowledge_sources enable row level security;
alter table public.cortex_knowledge_documents enable row level security;
alter table public.cortex_knowledge_rules enable row level security;
alter table public.cortex_knowledge_feedback enable row level security;

do $$
declare
  table_name text;
  table_names text[] := array[
    'cortex_conversations',
    'cortex_messages',
    'cortex_memories',
    'cortex_knowledge_sources',
    'cortex_knowledge_documents',
    'cortex_knowledge_rules',
    'cortex_knowledge_feedback'
  ];
begin
  foreach table_name in array table_names loop
    execute format('drop policy if exists "cortex_owner_select_%1$s" on public.%1$I', table_name);
    execute format('drop policy if exists "cortex_owner_insert_%1$s" on public.%1$I', table_name);
    execute format('drop policy if exists "cortex_owner_update_%1$s" on public.%1$I', table_name);
    execute format('drop policy if exists "cortex_owner_delete_%1$s" on public.%1$I', table_name);
    execute format('revoke all on public.%1$I from anon', table_name);
    execute format('grant select, insert, update, delete on public.%1$I to authenticated', table_name);

    execute format(
      'create policy "cortex_owner_select_%1$s" on public.%1$I for select to authenticated using ((select auth.uid()) = user_id)',
      table_name
    );
    execute format(
      'create policy "cortex_owner_insert_%1$s" on public.%1$I for insert to authenticated with check ((select auth.uid()) = user_id)',
      table_name
    );
    execute format(
      'create policy "cortex_owner_update_%1$s" on public.%1$I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',
      table_name
    );
    execute format(
      'create policy "cortex_owner_delete_%1$s" on public.%1$I for delete to authenticated using ((select auth.uid()) = user_id)',
      table_name
    );
  end loop;
end $$;

-- Defence in depth: message ownership must match its conversation owner.
create or replace function public.cortex_message_owner_matches()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.cortex_conversations c
    where c.id = new.conversation_id and c.user_id = new.user_id
  ) then
    raise exception 'conversation owner mismatch';
  end if;
  return new;
end;
$$;

drop trigger if exists cortex_messages_owner_matches on public.cortex_messages;
create trigger cortex_messages_owner_matches
  before insert or update of conversation_id, user_id
  on public.cortex_messages
  for each row execute function public.cortex_message_owner_matches();

-- Documents may only reference knowledge sources owned by the same user.
create or replace function public.cortex_document_owner_matches()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.cortex_knowledge_sources s
    where s.id = new.source_id and s.user_id = new.user_id
  ) then
    raise exception 'knowledge source owner mismatch';
  end if;
  return new;
end;
$$;

drop trigger if exists cortex_documents_owner_matches on public.cortex_knowledge_documents;
create trigger cortex_documents_owner_matches
  before insert or update of source_id, user_id
  on public.cortex_knowledge_documents
  for each row execute function public.cortex_document_owner_matches();
