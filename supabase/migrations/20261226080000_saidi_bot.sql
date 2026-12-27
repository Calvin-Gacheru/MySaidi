-- Everything lives in a private schema that the public Data API does not expose.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net;
create schema if not exists saidi;
revoke all on schema saidi from public, anon, authenticated;

create table saidi.settings (key text primary key, value text not null);
create table saidi.updates (id bigint primary key, at timestamptz not null default now());
create table saidi.messages (id integer generated always as identity primary key, role text not null check (role in ('user','assistant')), text text not null, at timestamptz not null default now());
create table saidi.memory (id integer generated always as identity primary key, kind text not null default 'about' check (kind in ('rule','about','learned')), text text not null, at timestamptz not null default now());
create table saidi.tasks (id integer generated always as identity primary key, title text not null, start_at timestamptz, due_at timestamptz, all_day boolean not null default false, repeat text not null default 'none' check (repeat in ('none','daily','weekdays','weekly','monthly')), note text not null default '', done_at timestamptz, created_at timestamptz not null default now());
create table saidi.reminders (id integer generated always as identity primary key, task_id integer not null references saidi.tasks(id) on delete cascade, at timestamptz not null, kind text not null check (kind in ('early','soon','now','nudge')), sent_at timestamptz, tries integer not null default 0);
create index reminders_waiting on saidi.reminders (at) where sent_at is null;
create index reminders_task on saidi.reminders (task_id);
create table saidi.followups (id integer generated always as identity primary key, title text not null, state text not null default '', next text not null default '', waiting_on text not null default 'them' check (waiting_on in ('you','them')), nudge_on date, closed_at timestamptz);
create table saidi.briefs (day date not null, kind text not null check (kind in ('morning','evening')), text text not null default '', at timestamptz not null default now(), primary key (day, kind));
create table saidi.spend (month date primary key, usd numeric not null default 0);

alter table saidi.settings enable row level security;
alter table saidi.updates enable row level security;
alter table saidi.messages enable row level security;
alter table saidi.memory enable row level security;
alter table saidi.tasks enable row level security;
alter table saidi.reminders enable row level security;
alter table saidi.followups enable row level security;
alter table saidi.briefs enable row level security;
alter table saidi.spend enable row level security;

-- random keys made here and kept in Vault: nobody types or sees them
select vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'), 'saidi_cron_key');
select vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'), 'saidi_webhook_key');
insert into saidi.settings values ('pair_code', encode(extensions.gen_random_bytes(8),'hex')), ('pair_tries','0'), ('month_cap_usd','15');
