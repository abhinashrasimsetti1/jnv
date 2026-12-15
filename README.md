# Jawahar Navodaya Vidyalaya, Peddapuram — Full-Stack Website

I studied at Jawahar Navodaya Vidyalaya, and those years shaped who I am today. JNV provides free residential education to talented children—especially from rural backgrounds—giving every student equal access to quality academics, sports, arts, and lifelong friendships regardless of their family's financial situation.

I built this full-stack web application for **Jawahar Navodaya Vidyalaya, Peddapuram (East Godavari District, Andhra Pradesh)** so students, parents, teachers, and school administrators have one clean, reliable platform for everything the Vidyalaya needs online.

---

## What This Website Includes

This project combines a clean, responsive public website with three role-based portals (**Student**, **Staff**, and **Admin**), backed by a **Node.js + Express** API and **Supabase** (PostgreSQL, Authentication, File Storage, and Row Level Security).

### 1. Public Website
- **Homepage (`index.html`)**: Features the JNV Peddapuram main entrance hero banner, live campus statistics, a scrolling **Latest Updates** news ticker, categorized **Notices & Circulars** with downloadable PDFs, a **Campus & Events Photo Gallery** with lightbox preview, alumni/parent **Testimonials**, and a working **Get In Touch** inquiry form.
- **About & Faculty Directory (`pages/about.html`)**: Shares JNV's history, vision, and mission, along with a live **Teaching Staff Directory** that updates automatically whenever Admin adds or updates faculty members.
- **Academics & Downloads (`pages/academics.html`)**: Details the CBSE Secondary (Classes VI–X) and Senior Secondary (Classes XI–XII) curriculum, plus a filterable **Downloads** hub for class-wise **Timetables, Syllabus, Academic Calendars, and Study Materials**.
- **Examination Cell & Results (`pages/results.html`)**: Allows students and parents to check published exam marks, percentages, grades, and downloadable Marks PDFs by entering a **Roll Number**, along with exam circulars and timetables.
- **Admissions & Status Tracker (`pages/admissions.html`)**: Explains the JNVST admission steps, provides an **Online Admission Application Form** that generates a unique Reference ID (for example, `JNV-2026-482193`), and includes a **Track Application Status** lookup verified by Reference ID and Date of Birth.

### 2. Student Portal (`pages/student-login.html` & `pages/student-portal.html`)
- Students sign in using credentials created by the school administrator (public self-registration is disabled for security).
- Inside the portal, students can view their class/house summary, overall score percentage, subject-wise **Exam Results** with downloadable Marks PDFs, **Monthly Attendance** records, **Student Circulars**, and update their contact phone number.

### 3. Staff / Faculty Portal (`pages/staff-login.html` & `pages/staff-portal.html`)
- Separate login and workspace for teachers and faculty members created by the Admin.
- Staff can publish **Exam Marks** (with optional Marks Sheet PDF uploads), record **Monthly Attendance**, post academic notices, upload **Study Materials / Syllabi / Timetables**, and view the active student roster.

### 4. Admin Portal (`pages/admin-login.html` & `pages/admin-portal.html`)
- Full management console for the Principal or IT Administrator, including a **First-Time Setup** tab protected by `ADMIN_SETUP_SECRET`.
- **Full Website Control**: Update school branding, hero headline, hero background photo, About history/vision, campus statistics (`Students`, `Teachers`, `Pass Rate`, `Campus Acres`, `Legacy Years`), contact details, and social media links—and sync those changes across every public page automatically.
- **Content & Records Management**: Create, edit, pin, hide, or delete notices (with PDF/image uploads); upload and manage gallery photos; add or hide testimonials; publish academic downloads; review and update admission applications; respond to contact inquiries; and create, edit, or deactivate **Staff** and **Student** accounts.

---

## Technologies Used

- **Frontend**: Plain HTML5, CSS3 (with CSS custom properties and responsive layouts), and Vanilla JavaScript (zero frontend framework overhead).
- **Backend API**: Node.js and Express (`helmet` security headers, `cors`, `express-rate-limit`, `zod` request validation, and `multer` for file uploads).
- **Database, Auth & File Storage**: Supabase (PostgreSQL with Row Level Security policies, JWT authentication, and `jnv-media` Storage bucket for PDFs and photos).
- **Testing & Hosting**: Built-in `node:test` integration test suite and ready for deployment on **Vercel** (`vercel.json` + `api/index.js`) or any Node.js host (`server/index.js`).

---

## Project File Structure

```text
navodaya-main/
├── api/
│   └── index.js                  # Vercel serverless entry point
├── assets/
│   ├── documents/                # Official downloadable PDFs (calendar, syllabus, timetables, handbooks)
│   └── images/
│       ├── gallery/              # Campus, Events, Labs, Sports, and Academics photos
│       └── hero/                 # School logo SVG & JNV Peddapuram main entrance photo
├── css/
│   ├── style.css                 # Core theme, layout, and homepage styling
│   ├── responsive.css            # Tablet and mobile responsive styles
│   └── portals.css               # Auth screens, portal dashboards, gallery, ticker & forms
├── js/
│   ├── api.js                    # Shared fetch client, sessionStorage auth, and XSS-safe helpers
│   ├── main.js                   # Homepage stats, ticker, notices, gallery, testimonials & contact form
│   ├── about.js                  # Live faculty directory loader
│   ├── academics.js              # Filterable academic downloads loader
│   ├── admissions.js             # Admission application submission & status tracker
│   ├── results.js                # Public roll-number result lookup & exam schedules
│   ├── auth-pages.js             # Login and first-time admin setup handlers
│   ├── resources-manager.js      # Shared study material / timetable uploader for Admin & Staff
│   ├── student-portal.js         # Student dashboard logic
│   ├── staff-portal.js           # Staff dashboard logic
│   └── admin-portal.js           # Admin full-control console logic
├── pages/
│   ├── about.html                # About JNV & Faculty Directory
│   ├── academics.html            # Academic Programs & Downloads Hub
│   ├── admissions.html           # JNVST Process, Application Form & Status Tracker
│   ├── results.html              # Examination Results Lookup & Schedules
│   ├── student-login.html        # Student Sign In
│   ├── student-portal.html       # Student Dashboard
│   ├── staff-login.html          # Staff Sign In
│   ├── staff-portal.html         # Staff Dashboard
│   ├── admin-login.html          # Admin Sign In & First-Time Setup
│   └── admin-portal.html         # Admin Management Console
├── server/
│   ├── config/
│   │   ├── supabase.js           # Supabase public, admin & user-scoped clients
│   │   └── siteDefaults.js       # Default branding, campus stats & contact info
│   ├── middleware/
│   │   ├── auth.js               # JWT verification & role guards (admin / staff / student)
│   │   └── validate.js           # Zod body validation & DB readiness check
│   ├── routes/
│   │   ├── health.js             # GET /api/health
│   │   ├── auth.js               # Login, token refresh, profile & admin bootstrap
│   │   ├── public.js             # Public notices, site-data, results, resources, faculty, contact & admissions
│   │   ├── student.js            # Student dashboard, results, attendance & notices
│   │   ├── staff.js              # Staff marks, attendance, notices, resources & uploads
│   │   ├── admin.js              # Full Admin CMS, user management & academic endpoints
│   │   └── resourcesHelper.js    # Shared academic resources CRUD router
│   ├── services/
│   │   └── storage.js            # Multer + Supabase Storage upload handler (jnv-media bucket)
│   ├── validation/
│   │   └── academicSchemas.js    # Shared Zod schemas for notices, marks, attendance, CMS & gallery
│   ├── app.js                    # Express app setup, security middleware & static serving
│   └── index.js                  # Local Node.js server entry point
├── supabase/
│   └── schema.sql                # Complete PostgreSQL tables, RLS policies, grants & seed data
├── tests/
│   └── api.test.js               # Automated API & role-isolation integration tests
├── .env.example                  # Environment variables template
├── .gitignore                    # Excludes .env and node_modules from Git
├── package.json                  # Dependencies and npm scripts
└── vercel.json                   # Vercel routing rules for static files + /api/*
```

---

## How to Run Locally

### 1. Set Up Supabase
1. Create a free project on [Supabase](https://supabase.com).
2. Open **SQL Editor → New query**, paste the contents of `supabase/schema.sql`, and click **Run** to create all tables, Row Level Security policies, privileges, and starter data.
3. Go to **Project Settings → API Keys** and copy your **Project URL**, **Publishable/anon key**, and **Secret/service_role key**.

### 2. Configure Environment Variables
Copy `.env.example` to `.env` in the project root and fill in your credentials:

```env
PORT=3000
NODE_ENV=development
ALLOWED_ORIGIN=http://localhost:3000

SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
ADMIN_SETUP_SECRET=choose-a-strong-setup-secret
```

### 3. Install & Start
```bash
npm install
npm start
```

Open `http://localhost:3000` in your browser.

- **Admin Setup**: Visit `http://localhost:3000/pages/admin-login.html` and use the **First-Time Setup** tab with your `ADMIN_SETUP_SECRET` to create your first Admin account.
- **Run Tests**: Execute `npm test` to run the integration test suite (`tests/api.test.js`).

---

## How to Deploy on Vercel

1. Push this repository to **GitHub** (keep `.env` untracked locally).
2. Import the repository at [vercel.com/new](https://vercel.com/new) with **Framework Preset** set to **Other**.
3. Add your production **Environment Variables** (`NODE_ENV=production`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_SETUP_SECRET`, and `ALLOWED_ORIGIN`).
4. Click **Deploy**. Vercel automatically serves the static frontend and routes `/api/*` requests to `api/index.js`.
5. Once live, verify `https://your-site.vercel.app/api/health` returns `"supabaseConfigured": true` and update your **Site URL** inside Supabase Authentication settings.
