const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createApp } = require('../server/app');

function createQueryBuilder(table, db, state) {
  const ctx = {
    table,
    op: 'select',
    payload: null,
    filters: [],
    inFilters: [],
    selectOpts: null,
    singleMode: null
  };

  const builder = {
    select(_cols, opts) {
      if (ctx.op === 'select') {
        ctx.selectOpts = opts || null;
      }
      return builder;
    },
    insert(payload) {
      ctx.op = 'insert';
      ctx.payload = payload;
      return builder;
    },
    update(payload) {
      ctx.op = 'update';
      ctx.payload = payload;
      return builder;
    },
    upsert(payload) {
      ctx.op = 'upsert';
      ctx.payload = payload;
      return builder;
    },
    delete() {
      ctx.op = 'delete';
      return builder;
    },
    eq(col, val) {
      ctx.filters.push([col, val]);
      return builder;
    },
    in(col, vals) {
      ctx.inFilters.push([col, vals]);
      return builder;
    },
    order() {
      return builder;
    },
    limit() {
      return builder;
    },
    single() {
      ctx.singleMode = 'single';
      return builder;
    },
    maybeSingle() {
      ctx.singleMode = 'maybeSingle';
      return builder;
    },
    then(resolve, reject) {
      return Promise.resolve(execute()).then(resolve, reject);
    }
  };

  function matchRow(row) {
    for (const [col, val] of ctx.filters) {
      if (row[col] !== val) return false;
    }
    for (const [col, vals] of ctx.inFilters) {
      if (!vals.includes(row[col])) return false;
    }
    return true;
  }

  function execute() {
    const rows = db[ctx.table] || [];
    if (ctx.op === 'select') {
      const matched = rows.filter(matchRow);
      if (ctx.selectOpts && ctx.selectOpts.head) {
        return { data: null, count: matched.length, error: null };
      }
      if (ctx.singleMode === 'single') {
        if (!matched[0]) return { data: null, error: { message: 'Not found' } };
        return { data: matched[0], error: null };
      }
      if (ctx.singleMode === 'maybeSingle') {
        return { data: matched[0] || null, error: null };
      }
      return { data: matched, error: null };
    }

    if (ctx.op === 'insert') {
      const row = {
        id: ctx.payload.id || `id-${++state.seq}`,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        is_active: true,
        status: ctx.table === 'contact_messages' ? 'new' : ctx.table === 'admission_applications' ? 'submitted' : undefined,
        ...ctx.payload
      };
      rows.push(row);
      return { data: ctx.singleMode ? row : [row], error: null };
    }

    if (ctx.op === 'update') {
      const matched = rows.filter(matchRow);
      if (!matched[0]) return { data: null, error: { message: 'Not found' } };
      Object.assign(matched[0], ctx.payload, { updated_at: new Date().toISOString() });
      return { data: ctx.singleMode ? matched[0] : matched, error: null };
    }

    if (ctx.op === 'upsert') {
      const row = { id: `id-${++state.seq}`, created_at: new Date().toISOString(), ...ctx.payload };
      rows.push(row);
      return { data: ctx.singleMode ? row : [row], error: null };
    }

    if (ctx.op === 'delete') {
      db[ctx.table] = rows.filter((r) => !matchRow(r));
      return { data: null, error: null };
    }

    return { data: null, error: null };
  }

  return builder;
}

function createMockSupabase() {
  const state = { seq: 10 };
  const users = new Map([
    ['student-token', { id: 'stu-1', email: 'student@jnv.edu.in' }],
    ['staff-token', { id: 'stf-1', email: 'staff@jnv.edu.in' }],
    ['admin-token', { id: 'adm-1', email: 'admin@jnv.edu.in' }]
  ]);

  const db = {
    profiles: [
      {
        id: 'stu-1',
        email: 'student@jnv.edu.in',
        full_name: 'Aarav Student',
        role: 'student',
        roll_number: 'JNV-10-01',
        class_grade: 'Class X',
        section: 'A',
        house: 'Aravali',
        phone: '9999999999',
        is_active: true
      },
      {
        id: 'stf-1',
        email: 'staff@jnv.edu.in',
        full_name: 'Dr. Meera Teacher',
        role: 'staff',
        department: 'Mathematics',
        designation: 'PGT Mathematics',
        phone: '7777777777',
        is_active: true
      },
      {
        id: 'adm-1',
        email: 'admin@jnv.edu.in',
        full_name: 'Principal Admin',
        role: 'admin',
        roll_number: null,
        class_grade: null,
        section: null,
        house: null,
        phone: '8888888888',
        is_active: true
      }
    ],
    notices: [
      {
        id: 'not-1',
        title: 'Public JNVST Notice',
        content: 'Admissions open for Class VI.',
        category: 'Admissions',
        audience: 'all',
        is_pinned: true,
        is_published: true,
        created_at: new Date().toISOString()
      }
    ],
    contact_messages: [],
    admission_applications: [],
    student_results: [
      {
        id: 'res-1',
        student_id: 'stu-1',
        academic_year: '2026-27',
        exam_name: 'Mid-Term',
        subject: 'Mathematics',
        marks_obtained: 90,
        max_marks: 100,
        grade: 'A1',
        remarks: 'Excellent'
      }
    ],
    student_attendance: [
      {
        id: 'att-1',
        student_id: 'stu-1',
        month_label: 'November 2026',
        total_days: 20,
        present_days: 18
      }
    ],
    site_settings: [
      {
        key: 'campus_stats',
        value: {
          studentsCount: 650,
          teachersCount: 40,
          passRate: 100,
          campusAcres: 30,
          legacyYears: 30,
          heroBadge: 'Admissions Open for JNVST 2026'
        }
      }
    ],
    gallery_photos: [],
    academic_resources: [],
    testimonials: []
  };

  const client = {
    from(table) {
      return createQueryBuilder(table, db, state);
    },
    auth: {
      async signInWithPassword({ email, password }) {
        if (email === 'student@jnv.edu.in' && password === 'secret123') {
          return {
            data: {
              user: { id: 'stu-1', email },
              session: { access_token: 'student-token', refresh_token: 'stu-ref', expires_at: 9999999999 }
            },
            error: null
          };
        }
        if (email === 'admin@jnv.edu.in' && password === 'admin1234') {
          return {
            data: {
              user: { id: 'adm-1', email },
              session: { access_token: 'admin-token', refresh_token: 'adm-ref', expires_at: 9999999999 }
            },
            error: null
          };
        }
        return { data: null, error: { message: 'Invalid login credentials' } };
      },
      async getUser(token) {
        const user = users.get(token);
        if (!user) return { data: { user: null }, error: { message: 'Invalid token' } };
        return { data: { user }, error: null };
      }
    }
  };

  return { client, db };
}

async function startServer(app) {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

test('Unconfigured Supabase returns clean 503 JSON and healthy /api/health', async () => {
  const app = createApp({ isConfigured: () => false });
  const { server, baseUrl } = await startServer(app);
  try {
    const health = await fetch(`${baseUrl}/api/health`).then((r) => r.json());
    assert.equal(health.ok, true);
    assert.equal(health.supabaseConfigured, false);

    const noticesRes = await fetch(`${baseUrl}/api/public/notices`);
    assert.equal(noticesRes.status, 503);
    const noticesBody = await noticesRes.json();
    assert.match(noticesBody.error, /not configured/i);
  } finally {
    server.close();
  }
});

test('Public endpoints, static security, and Student/Admin role isolation', async () => {
  const { client } = createMockSupabase();
  const app = createApp({
    isConfigured: () => true,
    getPublicClient: () => client,
    getAdminClient: () => client
  });
  const { server, baseUrl } = await startServer(app);

  try {
    // 1. Static files served, sensitive files blocked
    const pagesToCheck = [
      '/',
      '/pages/about',
      '/pages/academics',
      '/pages/admissions',
      '/pages/results',
      '/pages/student-login',
      '/pages/student-portal',
      '/pages/staff-login',
      '/pages/staff-portal',
      '/pages/admin-login',
      '/pages/admin-portal'
    ];
    for (const pagePath of pagesToCheck) {
      const pageRes = await fetch(`${baseUrl}${pagePath}`);
      assert.equal(pageRes.status, 200, `Expected 200 for ${pagePath}`);
    }
    const blockedPkg = await fetch(`${baseUrl}/package.json`);
    assert.equal(blockedPkg.status, 404);
    const blockedServer = await fetch(`${baseUrl}/server/app.js`);
    assert.equal(blockedServer.status, 404);
    const blockedSchema = await fetch(`${baseUrl}/supabase/schema.sql`);
    assert.equal(blockedSchema.status, 404);

    // 2. Public notices & site-data
    const notices = await fetch(`${baseUrl}/api/public/notices`).then((r) => r.json());
    assert.equal(notices.notices.length, 1);
    const siteData = await fetch(`${baseUrl}/api/public/site-data`).then((r) => r.json());
    assert.equal(siteData.campusStats.studentsCount, 650);
    assert.equal(siteData.gallery.length, 0);

    // 3. Contact form validation + submission
    const badContact = await fetch(`${baseUrl}/api/public/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'A', email: 'bad', message: 'short' })
    });
    assert.equal(badContact.status, 400);

    const okContact = await fetch(`${baseUrl}/api/public/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Kiran Kumar',
        email: 'kiran@example.com',
        subject: 'Admission query',
        message: 'When does JNVST registration open this year?'
      })
    });
    assert.equal(okContact.status, 201);

    // 4. Admission submission + status lookup
    const admRes = await fetch(`${baseUrl}/api/public/admissions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentName: 'Riya Patel',
        guardianName: 'Suresh Patel',
        dob: '2015-05-12',
        gender: 'Female',
        category: 'OBC',
        areaType: 'Rural',
        applyingClass: 'Class VI',
        previousSchool: 'Govt Primary School',
        district: 'Nalgonda',
        state: 'Telangana',
        phone: '9876543210',
        email: 'riya@example.com'
      })
    });
    assert.equal(admRes.status, 201);
    const admData = await admRes.json();
    assert.match(admData.application.reference_id, /^JNV-\d{4}-\d{6}$/);

    const trackOk = await fetch(
      `${baseUrl}/api/public/admissions/status?referenceId=${admData.application.reference_id}&dob=2015-05-12`
    );
    assert.equal(trackOk.status, 200);
    const trackBadDob = await fetch(
      `${baseUrl}/api/public/admissions/status?referenceId=${admData.application.reference_id}&dob=2014-01-01`
    );
    assert.equal(trackBadDob.status, 404);

    // 5. Auth protection & role isolation (Student / Staff / Admin)
    const selfReg = await fetch(`${baseUrl}/api/auth/register-student`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'new@example.com' })
    });
    assert.equal(selfReg.status, 403);

    const unauthStudent = await fetch(`${baseUrl}/api/student/dashboard`);
    assert.equal(unauthStudent.status, 401);

    const wrongPortal = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'student@jnv.edu.in', password: 'secret123', portalRole: 'admin' })
    });
    assert.equal(wrongPortal.status, 403);

    const stuDash = await fetch(`${baseUrl}/api/student/dashboard`, {
      headers: { Authorization: 'Bearer student-token' }
    }).then((r) => r.json());
    assert.equal(stuDash.profile.role, 'student');
    assert.equal(stuDash.summary.attendancePercentage, 90);
    assert.equal(stuDash.summary.averagePercentage, 90);

    // Student cannot access Admin or Staff endpoints
    const stuToAdmin = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { Authorization: 'Bearer student-token' }
    });
    assert.equal(stuToAdmin.status, 403);

    const stuToStaff = await fetch(`${baseUrl}/api/staff/overview`, {
      headers: { Authorization: 'Bearer student-token' }
    });
    assert.equal(stuToStaff.status, 403);

    // Staff can access Staff portal, but NOT Admin or Student endpoints
    const staffOver = await fetch(`${baseUrl}/api/staff/overview`, {
      headers: { Authorization: 'Bearer staff-token' }
    }).then((r) => r.json());
    assert.equal(staffOver.profile.role, 'staff');
    assert.equal(staffOver.stats.activeStudents, 1);

    const staffToAdmin = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { Authorization: 'Bearer staff-token' }
    });
    assert.equal(staffToAdmin.status, 403);

    const staffToStudent = await fetch(`${baseUrl}/api/student/dashboard`, {
      headers: { Authorization: 'Bearer staff-token' }
    });
    assert.equal(staffToStudent.status, 403);

    // Admin cannot access Student or Staff endpoints
    const admToStu = await fetch(`${baseUrl}/api/student/dashboard`, {
      headers: { Authorization: 'Bearer admin-token' }
    });
    assert.equal(admToStu.status, 403);

    const admToStaff = await fetch(`${baseUrl}/api/staff/overview`, {
      headers: { Authorization: 'Bearer admin-token' }
    });
    assert.equal(admToStaff.status, 403);

    // Admin overview & notice creation
    const overview = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { Authorization: 'Bearer admin-token' }
    }).then((r) => r.json());
    assert.equal(overview.stats.totalStudents, 1);
    assert.equal(overview.stats.newContacts, 1);
    assert.equal(overview.stats.pendingAdmissions, 1);

    const badResult = await fetch(`${baseUrl}/api/admin/results`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer admin-token',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        studentId: '11111111-1111-4111-8111-111111111111',
        academicYear: '2026-27',
        examName: 'Finals',
        subject: 'Science',
        marksObtained: 120,
        maxMarks: 100,
        grade: 'A1'
      })
    });
    assert.equal(badResult.status, 400);

    // Admin creates notice and updates admission status
    const createNoticeRes = await fetch(`${baseUrl}/api/admin/notices`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer admin-token',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        title: 'Annual Sports Meet',
        content: 'Inter-house athletics meet starts Monday.',
        category: 'Events',
        audience: 'all',
        isPinned: false,
        isPublished: true
      })
    });
    assert.equal(createNoticeRes.status, 201);

    const adminAdmissions = await fetch(`${baseUrl}/api/admin/admissions`, {
      headers: { Authorization: 'Bearer admin-token' }
    }).then((r) => r.json());
    assert.equal(adminAdmissions.admissions.length, 1);

    const updateAdmRes = await fetch(`${baseUrl}/api/admin/admissions/${adminAdmissions.admissions[0].id}`, {
      method: 'PATCH',
      headers: {
        Authorization: 'Bearer admin-token',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ status: 'shortlisted', remarks: 'Documents verified' })
    });
    assert.equal(updateAdmRes.status, 200);
    const updatedAdm = await updateAdmRes.json();
    assert.equal(updatedAdm.admission.status, 'shortlisted');

    // Admin updates site stats; Staff cannot update site stats or upload to gallery
    const statsRes = await fetch(`${baseUrl}/api/admin/site-stats`, {
      method: 'PUT',
      headers: {
        Authorization: 'Bearer admin-token',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        studentsCount: 720,
        teachersCount: 45,
        passRate: 100,
        campusAcres: 35,
        legacyYears: 39,
        heroBadge: 'JNVST 2027 Open'
      })
    });
    assert.equal(statsRes.status, 200);
    const statsBody = await statsRes.json();
    assert.equal(statsBody.stats.studentsCount, 720);

    const staffStatsDenied = await fetch(`${baseUrl}/api/admin/site-stats`, {
      method: 'PUT',
      headers: {
        Authorization: 'Bearer staff-token',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        studentsCount: 720,
        teachersCount: 45,
        passRate: 100,
        campusAcres: 35,
        legacyYears: 39,
        heroBadge: 'Blocked'
      })
    });
    assert.equal(staffStatsDenied.status, 403);

    const staffGalUpload = new FormData();
    staffGalUpload.append('folder', 'gallery');
    const staffGalDenied = await fetch(`${baseUrl}/api/staff/upload`, {
      method: 'POST',
      headers: { Authorization: 'Bearer staff-token' },
      body: staffGalUpload
    });
    assert.equal(staffGalDenied.status, 403);

    // Public faculty directory exposes only safe public fields
    const facultyBody = await fetch(`${baseUrl}/api/public/faculty`).then((r) => r.json());
    assert.equal(facultyBody.faculty.length, 1);
    assert.equal(facultyBody.faculty[0].full_name, 'Dr. Meera Teacher');
    assert.equal(facultyBody.faculty[0].email, undefined);

    // Public exam result lookup by Roll Number
    const pubResult = await fetch(`${baseUrl}/api/public/results?rollNumber=JNV-10-01`).then((r) => r.json());
    assert.equal(pubResult.student.fullName, 'Aarav Student');
    assert.equal(pubResult.summary.percentage, 90);

    // Staff publishes an academic resource and public reads it
    const createRes = await fetch(`${baseUrl}/api/staff/resources`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer staff-token',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        title: 'Class X Pre-Board Timetable',
        classGrade: 'Class X',
        resourceType: 'Timetable',
        subject: 'All',
        fileUrl: 'https://example.com/timetable.pdf'
      })
    });
    assert.equal(createRes.status, 201);

    const pubResources = await fetch(`${baseUrl}/api/public/resources?classGrade=Class%20X`).then((r) => r.json());
    assert.equal(pubResources.resources.length, 1);
    assert.equal(pubResources.resources[0].title, 'Class X Pre-Board Timetable');

    // Admin updates site content, contact info, and testimonials -> synced in /api/public/site-data
    const putContent = await fetch(`${baseUrl}/api/admin/site-content`, {
      method: 'PUT',
      headers: {
        Authorization: 'Bearer admin-token',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        schoolName: 'JNV Peddapuram',
        schoolSub: 'East Godavari · Andhra Pradesh',
        heroTitle: 'Excellence at',
        heroHighlight: 'Peddapuram',
        heroSubtitle: 'Free CBSE residential campus.',
        heroBgUrl: '/assets/images/hero/jnv-peddapuram-entrance.jpg',
        aboutHeading: 'Our Legacy',
        aboutLead1: 'Serving rural talent with quality residential education since 1986.',
        aboutLead2: 'Comprehensive academic and holistic development across Classes VI to XII.',
        aboutHistory: 'Established under the National Policy on Education for gifted students.',
        aboutVision: 'Empowering bright young minds across East Godavari district.',
        footerDesc: 'Residential education since 1986.',
        footerCredit: 'JNV Peddapuram IT Cell'
      })
    });
    assert.equal(putContent.status, 200);

    const putContact = await fetch(`${baseUrl}/api/admin/contact-info`, {
      method: 'PUT',
      headers: {
        Authorization: 'Bearer admin-token',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        address: 'Peddapuram, East Godavari, AP',
        phone: '+91-8852-123456',
        email: 'principal@jnvpeddapuram.edu.in',
        officeHours: 'Mon - Sat: 8:30 AM - 4:30 PM'
      })
    });
    assert.equal(putContact.status, 200);

    const postTesti = await fetch(`${baseUrl}/api/admin/testimonials`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer admin-token',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        name: 'Kiran Sai',
        roleLabel: 'Alumnus · NIT Warangal',
        quote: 'JNV Peddapuram shaped my confidence and academic discipline.'
      })
    });
    assert.equal(postTesti.status, 201);

    const synced = await fetch(`${baseUrl}/api/public/site-data`).then((r) => r.json());
    assert.equal(synced.siteContent.schoolName, 'JNV Peddapuram');
    assert.equal(synced.contactInfo.email, 'principal@jnvpeddapuram.edu.in');
    assert.equal(synced.testimonials.length, 1);
  } finally {
    server.close();
  }
});
