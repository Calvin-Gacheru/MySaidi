create table saidi.mails (
  id integer generated always as identity primary key, gmail_id text unique, thread_id text, kind text not null default 'reply' check (kind in ('reply','forward','new')),
  from_name text not null default '', to_email text not null default '', subject text not null default '', body text not null default '', files text not null default '', received_at timestamptz not null default now(),
  about text not null default '', draft text not null default '', rev integer not null default 1, tries integer not null default 0, source_id text,
  status text not null default 'new' check (status in ('new','reading','held','open','know','quiet','queued','taken','sent','unsure','dismissed')), at timestamptz not null default now());
create index mails_status on saidi.mails (status);
create table saidi.mail_reads (gmail_id text primary key, at timestamptz not null default now());
alter table saidi.mails enable row level security;
alter table saidi.mail_reads enable row level security;
select vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'), 'saidi_mail_key');
alter table saidi.messages add column private boolean not null default false; -- email chats, kept away from an AI not allowed to read mail
