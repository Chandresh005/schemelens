-- SchemeLens Production-Ready Relational Schema with Row-Level Security (RLS)
create extension if not exists pgcrypto;

create table public.schemes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  ministry text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.scheme_versions (
  id uuid primary key default gen_random_uuid(),
  scheme_id uuid not null references public.schemes(id),
  version integer not null check (version > 0),
  status text not null check (status in ('draft','review','approved','published','retired')),
  effective_from date not null,
  effective_to date,
  source_url text not null,
  source_title text,
  source_clause text,
  last_verified date,
  verification_status text not null default 'unverified'
    check (verification_status in ('verified','self_reviewed_demo','unverified')),
  title jsonb not null,
  summary jsonb not null,
  rules jsonb not null default '[]'::jsonb,
  benefit_tiers jsonb not null default '[]'::jsonb,
  finance jsonb not null default '{}'::jsonb,
  documents jsonb not null default '[]'::jsonb,
  created_by uuid references auth.users(id),
  approved_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique (scheme_id, version),
  check (effective_to is null or effective_to >= effective_from)
);

create table public.partners (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null check (type in ('SCA','BANK','NBFC')),
  state text not null,
  district text not null,
  address text,
  phone text,
  lat double precision,
  lng double precision,
  scheme_slugs text[] not null default '{}',
  source_url text,
  last_verified date,
  verified boolean not null default false,
  check (lat is null or lat between -90 and 90),
  check (lng is null or lng between -180 and 180)
);

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  owner_uid uuid not null references auth.users(id),
  purpose text not null check (purpose in ('profile_storage','partner_referral')),
  policy_version text not null,
  language text not null default 'en',
  granted_at timestamptz not null default now(),
  revoked_at timestamptz
);

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  owner_uid uuid not null references auth.users(id),
  consent_id uuid not null references public.consents(id),
  profile jsonb not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days'
);

create table public.referrals (
  id uuid primary key default gen_random_uuid(),
  owner_uid uuid not null references auth.users(id),
  profile_id uuid not null references public.profiles(id),
  scheme_version_id uuid not null references public.scheme_versions(id),
  partner_id uuid references public.partners(id),
  platform_status text not null default 'draft'
    check (platform_status in ('draft','prepared','referral_sent','partner_received','closed')),
  external_status text,
  status_source text not null default 'platform',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.referral_events (
  id bigserial primary key,
  referral_id uuid not null references public.referrals(id),
  actor_uid uuid references auth.users(id),
  old_status text,
  new_status text not null,
  source text not null,
  reason text,
  created_at timestamptz not null default now()
);

create index scheme_versions_public_idx on public.scheme_versions(status, effective_from, effective_to);
create index partners_region_idx on public.partners(state, district);
create index profiles_owner_idx on public.profiles(owner_uid, expires_at);
create index referrals_owner_idx on public.referrals(owner_uid, created_at desc);

alter table public.schemes enable row level security;
alter table public.scheme_versions enable row level security;
alter table public.partners enable row level security;
alter table public.consents enable row level security;
alter table public.profiles enable row level security;
alter table public.referrals enable row level security;
alter table public.referral_events enable row level security;

create policy "public reads published verified scheme versions"
on public.scheme_versions for select to anon, authenticated
using (status = 'published' and verification_status = 'verified'
  and effective_from <= current_date
  and (effective_to is null or effective_to >= current_date));

create policy "public reads verified partners"
on public.partners for select to anon, authenticated using (verified = true);

create policy "owner reads own consents"
on public.consents for select to authenticated using (owner_uid = (select auth.uid()));

create policy "owner creates own consent"
on public.consents for insert to authenticated
with check (owner_uid = (select auth.uid()));

create policy "owner reads own profiles"
on public.profiles for select to authenticated using (owner_uid = (select auth.uid()));

create policy "owner inserts own profiles"
on public.profiles for insert to authenticated
with check (owner_uid = (select auth.uid())
  and exists (select 1 from public.consents c
    where c.id = consent_id and c.owner_uid = (select auth.uid())
      and c.purpose = 'profile_storage' and c.revoked_at is null));

create policy "owner updates own profiles"
on public.profiles for update to authenticated
using (owner_uid = (select auth.uid()))
with check (owner_uid = (select auth.uid()));

create policy "owner deletes own profiles"
on public.profiles for delete to authenticated
using (owner_uid = (select auth.uid()));

create policy "owner reads own referrals"
on public.referrals for select to authenticated using (owner_uid = (select auth.uid()));

create policy "owner creates own referrals"
on public.referrals for insert to authenticated
with check (owner_uid = (select auth.uid())
  and exists (select 1 from public.profiles p
    where p.id = profile_id and p.owner_uid = (select auth.uid())));

create policy "owner reads own referral events"
on public.referral_events for select to authenticated
using (exists (select 1 from public.referrals r
  where r.id = referral_id and r.owner_uid = (select auth.uid())));
