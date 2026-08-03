-- סכמת Postgres למעבר מאחסון הקבצים המקומי ל-Supabase.
--
-- שמות הטבלאות והעמודות זהים לטיפוסים שב-src/lib/types.ts, ולכן המעבר
-- דורש מימוש מחדש של src/lib/db.ts ו-src/lib/storage.ts בלבד; שאר הקוד
-- אינו משתנה.

create extension if not exists "pgcrypto";

create type document_role as enum (
  'pleading',
  'affidavit',
  'power_of_attorney',
  'other_main_document'
);

create type stamp_position as enum ('left-top', 'right-top', 'left-bottom', 'right-bottom');
create type package_status as enum ('draft', 'generating', 'ready', 'failed');
create type job_status as enum ('queued', 'running', 'done', 'failed');
create type label_style as enum ('number', 'hebrew', 'latin');

create table pleading_packages (
  id                      uuid primary key default gen_random_uuid(),
  case_id                 uuid,
  title                   text not null default 'הליך חדש',
  court_name              text not null default '',
  case_number             text not null default '',
  document_type           text not null default '',
  parties                 text not null default '',
  language                text not null default 'he',
  font_family             text not null default 'DavidLibre',
  status                  package_status not null default 'draft',
  final_pdf_url           text,

  -- הרכב הכרך
  toc_enabled             boolean not null default true,
  separator_enabled       boolean not null default true,
  stamp_enabled           boolean not null default true,
  toc_target              text not null default 'annex_first_page',
  toc_title               text not null default 'תוכן עניינים',
  annex_label_style       label_style not null default 'number',

  -- מספור עמודים
  numbering_enabled       boolean not null default true,
  numbering_start         integer not null default 1,
  numbering_first_number  integer not null default 1,
  page_label_style        text not null default 'plain',
  numbering_font_size     integer not null default 10,
  numbering_position      text not null default 'bottom-center',
  numbering_cover_existing boolean not null default false,

  -- הגדרות התווית, במבנה זהה ל-StampSettings
  stamp                   jsonb not null default '{}'::jsonb,

  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  created_by              uuid
);

create table package_documents (
  id                   uuid primary key default gen_random_uuid(),
  package_id           uuid not null references pleading_packages(id) on delete cascade,
  document_role        document_role not null default 'pleading',
  title                text not null default '',
  file_name            text not null,
  file_url             text not null,
  sort_order           integer not null default 1,
  page_count           integer not null default 0,
  size_bytes           bigint not null default 0,
  include_in_numbering boolean not null default true,
  start_new_page       boolean not null default true,
  created_at           timestamptz not null default now()
);

create table annexes (
  id                uuid primary key default gen_random_uuid(),
  package_id        uuid not null references pleading_packages(id) on delete cascade,
  annex_number      integer not null default 1,
  annex_label       text not null default '',
  -- דריסה ידנית של הסימון; ריק = נגזר מ-sort_order ומשיטת הסימון
  label_override    text,
  title             text not null default '',
  description       text not null default '',
  doc_date          date,
  sort_order        integer not null default 1,
  separator_enabled boolean not null default true,
  stamp_enabled     boolean not null default true,
  stamp_position    stamp_position,
  stamp_scope       text,
  include_in_toc    boolean not null default true,
  -- מחושבים ע"י המנוע בעת ההפקה
  start_page        integer,
  end_page          integer,
  created_at        timestamptz not null default now()
);

create table annex_files (
  id         uuid primary key default gen_random_uuid(),
  annex_id   uuid not null references annexes(id) on delete cascade,
  file_name  text not null,
  file_url   text not null,
  sort_order integer not null default 1,
  page_count integer not null default 0,
  size_bytes bigint not null default 0,
  created_at timestamptz not null default now()
);

create table generation_jobs (
  id            uuid primary key default gen_random_uuid(),
  package_id    uuid not null references pleading_packages(id) on delete cascade,
  status        job_status not null default 'queued',
  progress      integer not null default 0,
  note          text,
  error_message text,
  output_url    text,
  started_at    timestamptz not null default now(),
  completed_at  timestamptz
);

create index on package_documents (package_id, sort_order);
create index on annexes (package_id, sort_order);
create index on annex_files (annex_id, sort_order);
create index on generation_jobs (package_id, started_at desc);

-- סדר ייחודי בתוך כל חבילה, כדי שגרירה מקבילה לא תיצור שני נספחים באותו מיקום
create unique index annexes_package_order on annexes (package_id, sort_order);
create unique index documents_package_order on package_documents (package_id, sort_order);
