-- ============================================================================
-- Jawahar Navodaya Vidyalaya (JNV) Full-Stack Database Schema for Supabase
-- Run this script inside your Supabase SQL Editor (Project -> SQL Editor)
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. Profiles (extends Supabase auth.users for Admin and Student roles)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  full_name text not null,
  role text not null check (role in ('admin', 'staff', 'student')),
  roll_number text unique,
  class_grade text,
  section text,
  house text check (house in ('Aravali', 'Nilgiri', 'Shivalik', 'Udayagiri') or house is null),
  department text,
  designation text,
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_role on public.profiles(role);
create index if not exists idx_profiles_roll on public.profiles(roll_number);

-- ----------------------------------------------------------------------------
-- 2. Notices & Announcements
-- ----------------------------------------------------------------------------
create table if not exists public.notices (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  content text not null,
  category text not null default 'General' check (category in ('Academic', 'Admissions', 'Exam', 'Events', 'General')),
  audience text not null default 'all' check (audience in ('public', 'students', 'all')),
  attachment_url text,
  is_pinned boolean not null default false,
  is_published boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_notices_pub_aud on public.notices(is_published, audience, is_pinned, created_at desc);

-- ----------------------------------------------------------------------------
-- 3. Contact Messages (Public Get In Touch Form)
-- ----------------------------------------------------------------------------
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  subject text,
  message text not null,
  status text not null default 'new' check (status in ('new', 'in_progress', 'resolved')),
  admin_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_contact_status on public.contact_messages(status, created_at desc);

-- ----------------------------------------------------------------------------
-- 4. Admission Applications (JNVST / Lateral Entry Applications)
-- ----------------------------------------------------------------------------
create table if not exists public.admission_applications (
  id uuid primary key default gen_random_uuid(),
  reference_id text unique not null,
  student_name text not null,
  guardian_name text not null,
  dob date not null,
  gender text not null check (gender in ('Male', 'Female', 'Other')),
  category text not null check (category in ('General', 'OBC', 'SC', 'ST')),
  area_type text not null check (area_type in ('Rural', 'Urban')),
  applying_class text not null check (applying_class in ('Class VI', 'Class IX', 'Class XI')),
  previous_school text not null,
  district text not null,
  state text not null,
  phone text not null,
  email text not null,
  status text not null default 'submitted' check (status in ('submitted', 'under_review', 'shortlisted', 'approved', 'rejected')),
  remarks text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_admissions_ref on public.admission_applications(reference_id);
create index if not exists idx_admissions_status on public.admission_applications(status, created_at desc);

-- ----------------------------------------------------------------------------
-- 5. Student Academic Results
-- ----------------------------------------------------------------------------
create table if not exists public.student_results (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  academic_year text not null,
  exam_name text not null,
  subject text not null,
  marks_obtained numeric(5,2) not null check (marks_obtained >= 0),
  max_marks numeric(5,2) not null check (max_marks > 0),
  grade text not null,
  remarks text,
  report_pdf_url text,
  created_at timestamptz not null default now()
);

create index if not exists idx_results_student on public.student_results(student_id, academic_year, exam_name);

-- ----------------------------------------------------------------------------
-- 6. Student Attendance Records
-- ----------------------------------------------------------------------------
create table if not exists public.student_attendance (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  month_label text not null,
  total_days integer not null check (total_days > 0),
  present_days integer not null check (present_days >= 0 and present_days <= total_days),
  created_at timestamptz not null default now(),
  unique (student_id, month_label)
);

create index if not exists idx_attendance_student on public.student_attendance(student_id);

-- ----------------------------------------------------------------------------
-- 7. Site Settings (Dynamic Campus Numbers & Hero Badge)
-- ----------------------------------------------------------------------------
create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 8. Campus & Event Gallery Photos
-- ----------------------------------------------------------------------------
create table if not exists public.gallery_photos (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null default 'Campus' check (category in ('Campus', 'Events', 'Labs', 'Sports', 'Academics')),
  caption text,
  image_url text not null,
  is_published boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_gallery_pub on public.gallery_photos(is_published, created_at desc);

-- ----------------------------------------------------------------------------
-- 9. Academic Resources (Timetables, Syllabus, Study Materials, Calendars)
-- ----------------------------------------------------------------------------
create table if not exists public.academic_resources (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  class_grade text not null default 'All Classes',
  resource_type text not null check (resource_type in ('Timetable', 'Syllabus', 'Study Material', 'Academic Calendar')),
  subject text,
  file_url text not null,
  is_published boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_resources_pub on public.academic_resources(is_published, class_grade, created_at desc);

-- ----------------------------------------------------------------------------
-- 10. Testimonials (Alumni & Parent Quotes)
-- ----------------------------------------------------------------------------
create table if not exists public.testimonials (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  role_label text not null,
  quote text not null,
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- Updated_at trigger helper
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated on public.profiles;
create trigger trg_profiles_updated before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists trg_notices_updated on public.notices;
create trigger trg_notices_updated before update on public.notices
for each row execute function public.set_updated_at();

drop trigger if exists trg_contact_updated on public.contact_messages;
create trigger trg_contact_updated before update on public.contact_messages
for each row execute function public.set_updated_at();

drop trigger if exists trg_admissions_updated on public.admission_applications;
create trigger trg_admissions_updated before update on public.admission_applications
for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Row Level Security (RLS) Policies
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.notices enable row level security;
alter table public.contact_messages enable row level security;
alter table public.admission_applications enable row level security;
alter table public.student_results enable row level security;
alter table public.student_attendance enable row level security;
alter table public.site_settings enable row level security;
alter table public.gallery_photos enable row level security;
alter table public.academic_resources enable row level security;
alter table public.testimonials enable row level security;

-- Helper function to check admin or staff role safely
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and is_active = true
  );
$$;

create or replace function public.is_staff_or_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin', 'staff') and is_active = true
  );
$$;

-- Profiles policies
drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile" on public.profiles
for select using (auth.uid() = id or public.is_admin());

drop policy if exists "Users update own phone" on public.profiles;
create policy "Users update own phone" on public.profiles
for update using (auth.uid() = id)
with check (auth.uid() = id);

drop policy if exists "Admins manage profiles" on public.profiles;
create policy "Admins manage profiles" on public.profiles
for all using (public.is_admin());

-- Notices policies
drop policy if exists "Public reads published notices" on public.notices;
create policy "Public reads published notices" on public.notices
for select using (
  is_published = true and audience in ('public', 'all')
);

drop policy if exists "Students read student notices" on public.notices;
create policy "Students read student notices" on public.notices
for select using (
  is_published = true
  and audience in ('students', 'all')
  and auth.uid() is not null
);

drop policy if exists "Admins manage notices" on public.notices;
create policy "Admins manage notices" on public.notices
for all using (public.is_admin());

-- Contact messages policies (inserts handled via backend or anon, reads by admin only)
drop policy if exists "Anyone submits contact message" on public.contact_messages;
create policy "Anyone submits contact message" on public.contact_messages
for insert with check (true);

drop policy if exists "Admins manage contact messages" on public.contact_messages;
create policy "Admins manage contact messages" on public.contact_messages
for all using (public.is_admin());

-- Admission applications policies
drop policy if exists "Anyone submits admission application" on public.admission_applications;
create policy "Anyone submits admission application" on public.admission_applications
for insert with check (true);

drop policy if exists "Admins manage admissions" on public.admission_applications;
create policy "Admins manage admissions" on public.admission_applications
for all using (public.is_admin());

-- Student results policies
drop policy if exists "Students view own results" on public.student_results;
create policy "Students view own results" on public.student_results
for select using (student_id = auth.uid() or public.is_staff_or_admin());

drop policy if exists "Admins manage results" on public.student_results;
create policy "Admins manage results" on public.student_results
for all using (public.is_staff_or_admin());

-- Student attendance policies
drop policy if exists "Students view own attendance" on public.student_attendance;
create policy "Students view own attendance" on public.student_attendance
for select using (student_id = auth.uid() or public.is_staff_or_admin());

drop policy if exists "Admins manage attendance" on public.student_attendance;
create policy "Admins manage attendance" on public.student_attendance
for all using (public.is_staff_or_admin());

-- Site settings & Gallery policies
drop policy if exists "Public reads site settings" on public.site_settings;
create policy "Public reads site settings" on public.site_settings
for select using (true);

drop policy if exists "Admins manage site settings" on public.site_settings;
create policy "Admins manage site settings" on public.site_settings
for all using (public.is_admin());

drop policy if exists "Public reads published gallery" on public.gallery_photos;
create policy "Public reads published gallery" on public.gallery_photos
for select using (is_published = true or public.is_staff_or_admin());

drop policy if exists "Admins manage gallery" on public.gallery_photos;
create policy "Admins manage gallery" on public.gallery_photos
for all using (public.is_admin());

drop policy if exists "Public reads published resources" on public.academic_resources;
create policy "Public reads published resources" on public.academic_resources
for select using (is_published = true or public.is_staff_or_admin());

drop policy if exists "Staff and Admin manage resources" on public.academic_resources;
create policy "Staff and Admin manage resources" on public.academic_resources
for all using (public.is_staff_or_admin());

drop policy if exists "Public reads published testimonials" on public.testimonials;
create policy "Public reads published testimonials" on public.testimonials
for select using (is_published = true or public.is_admin());

drop policy if exists "Admins manage testimonials" on public.testimonials;
create policy "Admins manage testimonials" on public.testimonials
for all using (public.is_admin());

-- ----------------------------------------------------------------------------
-- Schema & Table Privileges (required when automatic Data API grants are off)
-- ----------------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;

grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant all privileges on all routines in schema public to service_role;

grant select on public.notices to anon, authenticated;
grant select on public.site_settings to anon, authenticated;
grant select on public.gallery_photos to anon, authenticated;
grant select on public.academic_resources to anon, authenticated;
grant select on public.testimonials to anon, authenticated;
grant insert on public.contact_messages to anon, authenticated;
grant insert on public.admission_applications to anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.student_results to authenticated;
grant select on public.student_attendance to authenticated;

insert into public.site_settings (key, value)
values (
  'campus_stats',
  '{"studentsCount": 650, "teachersCount": 40, "passRate": 100, "campusAcres": 30, "legacyYears": 30, "heroBadge": "Admissions Open for JNVST 2026"}'::jsonb
)
on conflict (key) do nothing;

insert into public.site_settings (key, value)
values (
  'site_content',
  '{"schoolName": "Jawahar Navodaya Vidyalaya", "schoolSub": "Ministry of Education · Govt. of India", "heroTitle": "Where Talent Meets", "heroHighlight": "Opportunity", "heroSubtitle": "Free, world-class residential education for gifted children — from Class VI to XII.", "heroBgUrl": "/assets/images/hero/jnv-peddapuram-entrance.jpg?v=2", "aboutHeading": "Shaping Bright Minds Since 1986", "aboutLead1": "Jawahar Navodaya Vidyalayas are a system of residential schools in India providing free education to gifted children from all backgrounds. Established under the National Policy on Education, JNVs represent one of the largest and most successful educational initiatives in the world.", "aboutLead2": "With over 650 schools across the country, we identify talent through a fair entrance examination — giving every child, regardless of economic background, access to world-class education.", "aboutHistory": "Jawahar Navodaya Vidyalayas (JNVs) were established in 1986 by the Government of India as a system of residential schools under the National Policy on Education. Named after Jawaharlal Nehru, these schools aim to provide quality education to gifted children, primarily from rural areas, through the JNVST entrance exam. Today, there are over 650 JNVs across India, each a beacon of educational excellence and social inclusivity.", "aboutVision": "To provide equal opportunities to talented children from all parts of India, especially rural areas, to access quality residential education that nurtures their academic, physical, and moral development, enabling them to become leaders and responsible citizens of tomorrow.", "footerDesc": "Providing quality residential education to gifted children from all sections of society since 1986.", "footerCredit": "Maintained by NVS IT Cell"}'::jsonb
)
on conflict (key) do nothing;

insert into public.site_settings (key, value)
values (
  'contact_info',
  '{"address": "Jawahar Navodaya Vidyalaya, Peddapuram, East Godavari District, Andhra Pradesh", "phone": "+91-XXXX-XXXXXX", "email": "contact@jnv.edu.in", "officeHours": "Mon - Sat: 8:00 AM - 4:00 PM", "facebookUrl": "", "twitterUrl": "", "instagramUrl": "", "youtubeUrl": ""}'::jsonb
)
on conflict (key) do nothing;

insert into public.testimonials (name, role_label, quote, is_published)
select * from (values
  ('Rahul Kumar', 'Alumnus · IIT Bombay', 'JNV gave me the foundation to crack IIT-JEE. The free residential education, dedicated teachers, and excellent facilities transformed my life completely.', true),
  ('Mrs. Sunita Devi', 'Parent', 'The holistic environment at JNV helped my daughter excel in both academics and sports. The teachers genuinely care about each student''s growth. Best decision we ever made.', true),
  ('Priya Sharma', 'Alumna · AIIMS Delhi', 'Studying at JNV was a privilege that shaped my entire career. The exposure, discipline, and quality of education are world-class. I''m proud to be a Navodayan.', true),
  ('Arun Verma', 'Alumnus · IIT Delhi', 'The teachers at JNV don''t just teach — they mentor. The focus on holistic development alongside academics is what makes this institution truly special.', true),
  ('Mrs. Neha Gupta', 'Parent', 'JNV gave my son a disciplined yet nurturing environment. The residential program built his character and independence. Forever grateful to this institution.', true),
  ('Vikram Singh', 'Alumnus · NIT Trichy', 'Being a Navodayan shaped who I am today. The exposure, the competitions, the sports — everything contributed to my growth. Proud to be part of this legacy.', true)
) as seed(name, role_label, quote, is_published)
where not exists (select 1 from public.testimonials limit 1);

insert into public.gallery_photos (title, category, caption, image_url, is_published)
select * from (values
  ('JNV Peddapuram Main Entrance', 'Campus', 'Main academic block entrance at Jawahar Navodaya Vidyalaya, Peddapuram - East Godavari.', '/assets/images/hero/jnv-peddapuram-entrance.jpg', true),
  ('Campus Quadrangle & Green Lawns', 'Campus', 'Serene residential campus blocks, shaded verandas, and landscaped gardens.', '/assets/images/gallery/campus-courtyard.jpg', true),
  ('Annual Day & Cultural Stage', 'Events', 'Auditorium decorated for Annual Day, cultural performances, and student awards.', '/assets/images/gallery/events-annual-day.jpg', true),
  ('Science & Computer Laboratories', 'Labs', 'Dedicated Physics, Chemistry, Biology, and Computer Science practical labs.', '/assets/images/gallery/labs-science-computer.jpg', true),
  ('Sports Complex & Athletics Track', 'Sports', '400m athletics track, football/cricket field, and outdoor basketball court.', '/assets/images/gallery/sports-complex.jpg', true),
  ('Central Library & Smart Classroom', 'Academics', '10,000+ books, reference journals, and digital smart-board learning environment.', '/assets/images/gallery/academics-library.jpg', true)
) as seed(title, category, caption, image_url, is_published)
where not exists (select 1 from public.gallery_photos limit 1);

insert into public.academic_resources (title, class_grade, resource_type, subject, file_url, is_published)
select * from (values
  ('Vidyalaya Academic Calendar 2026 - 2027', 'All Classes', 'Academic Calendar', 'All Subjects', '/assets/documents/jnv-peddapuram-academic-calendar-2026.pdf', true),
  ('Mid-Term & Pre-Board Examination Timetable 2026', 'Class X', 'Timetable', 'CBSE Board Prep', '/assets/documents/jnv-peddapuram-exam-timetable-2026.pdf', true),
  ('CBSE Curriculum & Syllabus Overview (Classes VI - XII)', 'All Classes', 'Syllabus', 'All Streams', '/assets/documents/jnv-peddapuram-cbse-syllabus-vi-xii.pdf', true),
  ('Science & Computer Labs Practical Handbook', 'Class XII
  ', 'Study Material', 'Physics, Chemistry, Biology & CS', '/assets/documents/jnv-peddapuram-labs-practical-handbook.pdf', true),
  ('Annual Sports, NCC & Cultural Events Handbook', 'All Classes', 'Study Material', 'Sports & Co-Curricular', '/assets/documents/jnv-peddapuram-sports-events-calendar.pdf', true)
) as seed(title, class_grade, resource_type, subject, file_url, is_published)
where not exists (select 1 from public.academic_resources limit 1);

-- ----------------------------------------------------------------------------
-- Seed Initial Public Notices (Safe to run once)
-- ----------------------------------------------------------------------------
insert into public.notices (title, content, category, audience, is_pinned, is_published)
select * from (values
  ('JNVST 2026 Class VI Admission Notification Released', 'Online applications for Jawahar Navodaya Vidyalaya Selection Test (JNVST 2026) are now open. Candidates can apply via the Admissions portal and track status with their Reference ID.', 'Admissions', 'all', true, true),
  ('CBSE Annual Practical Examination Schedule', 'Class XII Physics, Chemistry, Biology, and Computer Science practical examinations will be conducted in the campus laboratories from 15th January onwards.', 'Exam', 'all', false, true),
  ('Winter Academic Enrichment & Science Exhibition', 'All houses (Aravali, Nilgiri, Shivalik, Udayagiri) are invited to submit working science and robotics models by the 25th of this month.', 'Events', 'students', false, true)
) as seed(title, content, category, audience, is_pinned, is_published)
where not exists (select 1 from public.notices limit 1);
