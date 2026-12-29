// Run this once in the Supabase SQL editor for the project in SUPABASE_URL.
// It creates the tables and turns on row-level security, so the public anon key
// cannot read them. The server uses the service-role key, which bypasses it.
export const SUPABASE_SCHEMA_SQL = `
create table if not exists users (
  id bigint generated always as identity primary key,
  name text not null,
  email text not null unique,
  password_hash text not null,
  role text not null check (role in ('super_admin', 'room_admin', 'member')),
  status text not null check (status in ('pending', 'active', 'deactivated')),
  created_at timestamptz not null default now()
);

create table if not exists sessions (
  token_hash text primary key,
  user_id bigint not null references users(id) on delete cascade,
  expires_at timestamptz not null
);

create table if not exists rooms (
  id bigint generated always as identity primary key,
  name text not null,
  description text not null default '',
  admin_id bigint references users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists memberships (
  room_id bigint not null references rooms(id) on delete cascade,
  user_id bigint not null references users(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table if not exists files (
  id bigint generated always as identity primary key,
  room_id bigint not null references rooms(id) on delete cascade,
  name text not null,
  size bigint not null,
  mime_type text not null default 'application/octet-stream',
  sha256 text not null,
  integrity_status text not null default 'unchecked' check (integrity_status in ('unchecked', 'verified', 'failed')),
  storage_path text not null unique,
  uploader_id bigint references users(id) on delete set null,
  uploaded_at timestamptz not null default now()
);

create table if not exists activity (
  id bigint generated always as identity primary key,
  actor_id bigint references users(id) on delete set null,
  room_id bigint references rooms(id) on delete cascade,
  file_id bigint,
  action text not null,
  detail text not null default '',
  created_at timestamptz not null default now()
);

alter table users enable row level security;
alter table sessions enable row level security;
alter table rooms enable row level security;
alter table memberships enable row level security;
alter table files enable row level security;
alter table activity enable row level security;
`;
