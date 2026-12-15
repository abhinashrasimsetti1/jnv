const express = require('express');
const { z } = require('zod');
const { validateBody } = require('../middleware/validate');
const { createUploadHandler } = require('../services/storage');
const { createResourcesRouter } = require('./resourcesHelper');
const {
  DEFAULT_CAMPUS_STATS,
  DEFAULT_SITE_CONTENT,
  DEFAULT_CONTACT_INFO
} = require('../config/siteDefaults');
const {
  noticeCreateSchema,
  resultCreateSchema,
  attendanceUpsertSchema,
  siteStatsSchema,
  siteContentSchema,
  contactInfoSchema,
  galleryCreateSchema,
  testimonialSchema
} = require('../validation/academicSchemas');

const noticeUpdateSchema = noticeCreateSchema.partial();

const createStaffByAdminSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  password: z.string().min(8).max(128),
  department: z.string().trim().min(2).max(80),
  designation: z.string().trim().min(2).max(80),
  phone: z.string().trim().max(20).optional()
});

const updateStaffSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(20).optional(),
  department: z.string().trim().min(2).max(80).optional(),
  designation: z.string().trim().min(2).max(80).optional(),
  isActive: z.boolean().optional()
});

const contactUpdateSchema = z.object({
  status: z.enum(['new', 'in_progress', 'resolved']),
  adminNotes: z.string().trim().max(1000).optional()
});

const admissionUpdateSchema = z.object({
  status: z.enum(['submitted', 'under_review', 'shortlisted', 'approved', 'rejected']),
  remarks: z.string().trim().max(1000).optional()
});

const createStudentByAdminSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  password: z.string().min(8).max(128),
  rollNumber: z.string().trim().min(2).max(40),
  classGrade: z.enum(['Class VI', 'Class VII', 'Class VIII', 'Class IX', 'Class X', 'Class XI', 'Class XII']),
  section: z.string().trim().max(10).optional().default('A'),
  house: z.enum(['Aravali', 'Nilgiri', 'Shivalik', 'Udayagiri']).optional(),
  phone: z.string().trim().max(20).optional()
});

const updateStudentSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  rollNumber: z.string().trim().min(2).max(40).optional(),
  phone: z.string().trim().max(20).optional(),
  classGrade: z.enum(['Class VI', 'Class VII', 'Class VIII', 'Class IX', 'Class X', 'Class XI', 'Class XII']).optional(),
  section: z.string().trim().max(10).optional(),
  house: z.enum(['Aravali', 'Nilgiri', 'Shivalik', 'Udayagiri']).nullable().optional(),
  isActive: z.boolean().optional()
});

function createAdminRouter({ getAdminClient, requireAuth, requireRole }) {
  const router = express.Router();
  router.use(requireAuth, requireRole('admin'));

  // ---- Media Upload (PDFs & Photos) ----
  router.post('/upload', ...createUploadHandler({ getAdminClient, allowedFolders: ['notices', 'gallery', 'marks', 'resources', 'hero'] }));
  router.use('/resources', createResourcesRouter({ getAdminClient }));

  // ---- Site Stats, Site Content & Contact Info ----
  router.get('/site-stats', async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const { data, error } = await adminClient
        .from('site_settings')
        .select('value, updated_at')
        .eq('key', 'campus_stats')
        .maybeSingle();

      if (error) return res.status(500).json({ error: error.message });
      return res.json({ stats: Object.assign({}, DEFAULT_CAMPUS_STATS, data?.value || {}) });
    } catch (err) {
      return next(err);
    }
  });

  router.put('/site-stats', validateBody(siteStatsSchema), async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const { data, error } = await adminClient
        .from('site_settings')
        .upsert({ key: 'campus_stats', value: req.validated }, { onConflict: 'key' })
        .select('value, updated_at')
        .single();

      if (error) return res.status(400).json({ error: error.message });
      return res.json({ stats: data.value, message: 'Campus statistics updated and synced.' });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/site-content', async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const { data, error } = await adminClient
        .from('site_settings')
        .select('value')
        .eq('key', 'site_content')
        .maybeSingle();

      if (error) return res.status(500).json({ error: error.message });
      return res.json({ content: Object.assign({}, DEFAULT_SITE_CONTENT, data?.value || {}) });
    } catch (err) {
      return next(err);
    }
  });

  router.put('/site-content', validateBody(siteContentSchema), async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const { data, error } = await adminClient
        .from('site_settings')
        .upsert({ key: 'site_content', value: req.validated }, { onConflict: 'key' })
        .select('value')
        .single();

      if (error) return res.status(400).json({ error: error.message });
      return res.json({ content: data.value, message: 'Website content & branding updated across all pages.' });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/contact-info', async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const { data, error } = await adminClient
        .from('site_settings')
        .select('value')
        .eq('key', 'contact_info')
        .maybeSingle();

      if (error) return res.status(500).json({ error: error.message });
      return res.json({ contactInfo: Object.assign({}, DEFAULT_CONTACT_INFO, data?.value || {}) });
    } catch (err) {
      return next(err);
    }
  });

  router.put('/contact-info', validateBody(contactInfoSchema), async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const { data, error } = await adminClient
        .from('site_settings')
        .upsert({ key: 'contact_info', value: req.validated }, { onConflict: 'key' })
        .select('value')
        .single();

      if (error) return res.status(400).json({ error: error.message });
      return res.json({ contactInfo: data.value, message: 'Contact details & social links updated.' });
    } catch (err) {
      return next(err);
    }
  });

  // ---- Testimonials CRUD ----
  router.get('/testimonials', async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const { data, error } = await adminClient
        .from('testimonials')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) return res.status(500).json({ error: error.message });
      return res.json({ testimonials: data || [] });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/testimonials', validateBody(testimonialSchema), async (req, res, next) => {
    try {
      const v = req.validated;
      const adminClient = getAdminClient();
      const { data, error } = await adminClient
        .from('testimonials')
        .insert({
          name: v.name,
          role_label: v.roleLabel,
          quote: v.quote,
          is_published: v.isPublished
        })
        .select('*')
        .single();

      if (error) return res.status(400).json({ error: error.message });
      return res.status(201).json({ testimonial: data });
    } catch (err) {
      return next(err);
    }
  });

  router.patch('/testimonials/:id', validateBody(testimonialSchema.partial()), async (req, res, next) => {
    try {
      const v = req.validated;
      const updates = {};
      if (v.name !== undefined) updates.name = v.name;
      if (v.roleLabel !== undefined) updates.role_label = v.roleLabel;
      if (v.quote !== undefined) updates.quote = v.quote;
      if (v.isPublished !== undefined) updates.is_published = v.isPublished;

      const adminClient = getAdminClient();
      const { data, error } = await adminClient
        .from('testimonials')
        .update(updates)
        .eq('id', req.params.id)
        .select('*')
        .single();

      if (error) return res.status(400).json({ error: error.message });
      return res.json({ testimonial: data });
    } catch (err) {
      return next(err);
    }
  });

  router.delete('/testimonials/:id', async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const { error } = await adminClient.from('testimonials').delete().eq('id', req.params.id);
      if (error) return res.status(400).json({ error: error.message });
      return res.json({ message: 'Testimonial deleted.' });
    } catch (err) {
      return next(err);
    }
  });

  // ---- Campus Gallery ----
  router.get('/gallery', async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const { data, error } = await adminClient
        .from('gallery_photos')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) return res.status(500).json({ error: error.message });
      return res.json({ photos: data || [] });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/gallery', validateBody(galleryCreateSchema), async (req, res, next) => {
    try {
      const v = req.validated;
      const adminClient = getAdminClient();
      const { data, error } = await adminClient
        .from('gallery_photos')
        .insert({
          title: v.title,
          category: v.category,
          caption: v.caption || null,
          image_url: v.imageUrl,
          is_published: true,
          created_by: req.profile.id
        })
        .select('*')
        .single();

      if (error) return res.status(400).json({ error: error.message });
      return res.status(201).json({ photo: data });
    } catch (err) {
      return next(err);
    }
  });

  router.patch('/gallery/:id', validateBody(z.object({
    title: z.string().trim().min(2).max(140).optional(),
    category: z.enum(['Campus', 'Events', 'Labs', 'Sports', 'Academics']).optional(),
    caption: z.string().trim().max(400).optional(),
    isPublished: z.boolean().optional()
  })), async (req, res, next) => {
    try {
      const v = req.validated;
      const updates = {};
      if (v.title !== undefined) updates.title = v.title;
      if (v.category !== undefined) updates.category = v.category;
      if (v.caption !== undefined) updates.caption = v.caption;
      if (v.isPublished !== undefined) updates.is_published = v.isPublished;

      const adminClient = getAdminClient();
      const { data, error } = await adminClient
        .from('gallery_photos')
        .update(updates)
        .eq('id', req.params.id)
        .select('*')
        .single();

      if (error) return res.status(400).json({ error: error.message });
      return res.json({ photo: data });
    } catch (err) {
      return next(err);
    }
  });

  router.delete('/gallery/:id', async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const { error } = await adminClient.from('gallery_photos').delete().eq('id', req.params.id);
      if (error) return res.status(400).json({ error: error.message });
      return res.json({ message: 'Photo removed from gallery.' });
    } catch (err) {
      return next(err);
    }
  });

  // ---- Overview ----
  router.get('/overview', async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const [studentsRes, staffRes, noticesRes, contactsRes, admissionsRes] = await Promise.all([
        adminClient.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'student'),
        adminClient.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'staff'),
        adminClient.from('notices').select('id', { count: 'exact', head: true }).eq('is_published', true),
        adminClient.from('contact_messages').select('id, status'),
        adminClient.from('admission_applications').select('id, status')
      ]);

      const contacts = contactsRes.data || [];
      const admissions = admissionsRes.data || [];

      return res.json({
        stats: {
          totalStudents: studentsRes.count || 0,
          totalStaff: staffRes.count || 0,
          publishedNotices: noticesRes.count || 0,
          totalContacts: contacts.length,
          newContacts: contacts.filter((c) => c.status === 'new').length,
          totalAdmissions: admissions.length,
          pendingAdmissions: admissions.filter((a) => ['submitted', 'under_review'].includes(a.status)).length
        }
      });
    } catch (err) {
      return next(err);
    }
  });

  // ---- Notices CRUD ----
  router.get('/notices', async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const { data, error } = await adminClient
        .from('notices')
        .select('*')
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) return res.status(500).json({ error: error.message });
      return res.json({ notices: data || [] });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/notices', validateBody(noticeCreateSchema), async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const v = req.validated;
      const { data, error } = await adminClient
        .from('notices')
        .insert({
          title: v.title,
          content: v.content,
          category: v.category,
          audience: v.audience,
          attachment_url: v.attachmentUrl || null,
          is_pinned: v.isPinned,
          is_published: v.isPublished,
          created_by: req.profile.id
        })
        .select('*')
        .single();

      if (error) return res.status(400).json({ error: error.message });
      return res.status(201).json({ notice: data });
    } catch (err) {
      return next(err);
    }
  });

  router.patch('/notices/:id', validateBody(noticeUpdateSchema), async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const v = req.validated;
      const updates = {};
      if (v.title !== undefined) updates.title = v.title;
      if (v.content !== undefined) updates.content = v.content;
      if (v.category !== undefined) updates.category = v.category;
      if (v.audience !== undefined) updates.audience = v.audience;
      if (v.attachmentUrl !== undefined) updates.attachment_url = v.attachmentUrl || null;
      if (v.isPinned !== undefined) updates.is_pinned = v.isPinned;
      if (v.isPublished !== undefined) updates.is_published = v.isPublished;

      const { data, error } = await adminClient
        .from('notices')
        .update(updates)
        .eq('id', req.params.id)
        .select('*')
        .single();

      if (error) return res.status(400).json({ error: error.message });
      return res.json({ notice: data });
    } catch (err) {
      return next(err);
    }
  });

  router.delete('/notices/:id', async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const { error } = await adminClient.from('notices').delete().eq('id', req.params.id);
      if (error) return res.status(400).json({ error: error.message });
      return res.json({ message: 'Notice deleted.' });
    } catch (err) {
      return next(err);
    }
  });

  // ---- Contact Messages ----
  router.get('/contacts', async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const { data, error } = await adminClient
        .from('contact_messages')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) return res.status(500).json({ error: error.message });
      return res.json({ contacts: data || [] });
    } catch (err) {
      return next(err);
    }
  });

  router.patch('/contacts/:id', validateBody(contactUpdateSchema), async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const updates = { status: req.validated.status };
      if (req.validated.adminNotes !== undefined) updates.admin_notes = req.validated.adminNotes;

      const { data, error } = await adminClient
        .from('contact_messages')
        .update(updates)
        .eq('id', req.params.id)
        .select('*')
        .single();

      if (error) return res.status(400).json({ error: error.message });
      return res.json({ contact: data });
    } catch (err) {
      return next(err);
    }
  });

  router.delete('/contacts/:id', async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const { error } = await adminClient.from('contact_messages').delete().eq('id', req.params.id);
      if (error) return res.status(400).json({ error: error.message });
      return res.json({ message: 'Contact message deleted.' });
    } catch (err) {
      return next(err);
    }
  });

  // ---- Admission Applications ----
  router.get('/admissions', async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      let query = adminClient
        .from('admission_applications')
        .select('*')
        .order('created_at', { ascending: false });

      if (typeof req.query.status === 'string' && req.query.status) {
        query = query.eq('status', req.query.status);
      }

      const { data, error } = await query;
      if (error) return res.status(500).json({ error: error.message });
      return res.json({ admissions: data || [] });
    } catch (err) {
      return next(err);
    }
  });

  router.patch('/admissions/:id', validateBody(admissionUpdateSchema), async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const updates = { status: req.validated.status };
      if (req.validated.remarks !== undefined) updates.remarks = req.validated.remarks;

      const { data, error } = await adminClient
        .from('admission_applications')
        .update(updates)
        .eq('id', req.params.id)
        .select('*')
        .single();

      if (error) return res.status(400).json({ error: error.message });
      return res.json({ admission: data });
    } catch (err) {
      return next(err);
    }
  });

  // ---- Staff Management ----
  router.get('/staff', async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const { data, error } = await adminClient
        .from('profiles')
        .select('id, email, full_name, role, department, designation, phone, is_active, created_at')
        .eq('role', 'staff')
        .order('full_name', { ascending: true });

      if (error) return res.status(500).json({ error: error.message });
      return res.json({ staff: data || [] });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/staff', validateBody(createStaffByAdminSchema), async (req, res, next) => {
    try {
      const v = req.validated;
      const adminClient = getAdminClient();

      const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
        email: v.email,
        password: v.password,
        email_confirm: true,
        user_metadata: { full_name: v.fullName, role: 'staff' }
      });

      if (createErr || !created?.user) {
        return res.status(400).json({ error: createErr?.message || 'Unable to create staff auth user.' });
      }

      const { data: profile, error: profErr } = await adminClient
        .from('profiles')
        .insert({
          id: created.user.id,
          email: v.email,
          full_name: v.fullName,
          role: 'staff',
          department: v.department,
          designation: v.designation,
          phone: v.phone || null
        })
        .select('id, email, full_name, role, department, designation, phone, is_active, created_at')
        .single();

      if (profErr) {
        await adminClient.auth.admin.deleteUser(created.user.id);
        return res.status(400).json({ error: profErr.message });
      }

      return res.status(201).json({ staff: profile });
    } catch (err) {
      return next(err);
    }
  });

  router.patch('/staff/:id', validateBody(updateStaffSchema), async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const v = req.validated;
      const updates = {};
      if (v.fullName !== undefined) updates.full_name = v.fullName;
      if (v.phone !== undefined) updates.phone = v.phone || null;
      if (v.department !== undefined) updates.department = v.department;
      if (v.designation !== undefined) updates.designation = v.designation;
      if (v.isActive !== undefined) updates.is_active = v.isActive;

      const { data, error } = await adminClient
        .from('profiles')
        .update(updates)
        .eq('id', req.params.id)
        .eq('role', 'staff')
        .select('id, email, full_name, role, department, designation, phone, is_active, created_at')
        .single();

      if (error) return res.status(400).json({ error: error.message });
      return res.json({ staff: data });
    } catch (err) {
      return next(err);
    }
  });

  // ---- Students & Academic Records ----
  router.get('/students', async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const { data, error } = await adminClient
        .from('profiles')
        .select('id, email, full_name, role, roll_number, class_grade, section, house, phone, is_active, created_at')
        .eq('role', 'student')
        .order('class_grade', { ascending: true })
        .order('roll_number', { ascending: true });

      if (error) return res.status(500).json({ error: error.message });
      return res.json({ students: data || [] });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/students', validateBody(createStudentByAdminSchema), async (req, res, next) => {
    try {
      const v = req.validated;
      const adminClient = getAdminClient();

      const { data: existingRoll } = await adminClient
        .from('profiles')
        .select('id')
        .eq('roll_number', v.rollNumber)
        .maybeSingle();

      if (existingRoll) {
        return res.status(409).json({ error: 'A student with this roll number already exists.' });
      }

      const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
        email: v.email,
        password: v.password,
        email_confirm: true,
        user_metadata: { full_name: v.fullName, role: 'student' }
      });

      if (createErr || !created?.user) {
        return res.status(400).json({ error: createErr?.message || 'Unable to create student auth user.' });
      }

      const { data: profile, error: profErr } = await adminClient
        .from('profiles')
        .insert({
          id: created.user.id,
          email: v.email,
          full_name: v.fullName,
          role: 'student',
          roll_number: v.rollNumber,
          class_grade: v.classGrade,
          section: v.section || 'A',
          house: v.house || null,
          phone: v.phone || null
        })
        .select('id, email, full_name, role, roll_number, class_grade, section, house, phone, is_active, created_at')
        .single();

      if (profErr) {
        await adminClient.auth.admin.deleteUser(created.user.id);
        return res.status(400).json({ error: profErr.message });
      }

      return res.status(201).json({ student: profile });
    } catch (err) {
      return next(err);
    }
  });

  router.patch('/students/:id', validateBody(updateStudentSchema), async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const v = req.validated;
      const updates = {};
      if (v.fullName !== undefined) updates.full_name = v.fullName;
      if (v.rollNumber !== undefined) updates.roll_number = v.rollNumber;
      if (v.phone !== undefined) updates.phone = v.phone || null;
      if (v.classGrade !== undefined) updates.class_grade = v.classGrade;
      if (v.section !== undefined) updates.section = v.section;
      if (v.house !== undefined) updates.house = v.house;
      if (v.isActive !== undefined) updates.is_active = v.isActive;

      const { data, error } = await adminClient
        .from('profiles')
        .update(updates)
        .eq('id', req.params.id)
        .eq('role', 'student')
        .select('id, email, full_name, role, roll_number, class_grade, section, house, phone, is_active, created_at')
        .single();

      if (error) return res.status(400).json({ error: error.message });
      return res.json({ student: data });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/results', async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      let query = adminClient
        .from('student_results')
        .select('*, student:profiles!student_results_student_id_fkey(full_name, roll_number, class_grade)')
        .order('created_at', { ascending: false });

      if (typeof req.query.studentId === 'string' && req.query.studentId) {
        query = query.eq('student_id', req.query.studentId);
      }

      const { data, error } = await query;
      if (error) return res.status(500).json({ error: error.message });
      return res.json({ results: data || [] });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/results', validateBody(resultCreateSchema), async (req, res, next) => {
    try {
      const v = req.validated;
      const adminClient = getAdminClient();
      const { data, error } = await adminClient
        .from('student_results')
        .insert({
          student_id: v.studentId,
          academic_year: v.academicYear,
          exam_name: v.examName,
          subject: v.subject,
          marks_obtained: v.marksObtained,
          max_marks: v.maxMarks,
          grade: v.grade,
          remarks: v.remarks || null,
          report_pdf_url: v.reportPdfUrl || null
        })
        .select('*')
        .single();

      if (error) return res.status(400).json({ error: error.message });
      return res.status(201).json({ result: data });
    } catch (err) {
      return next(err);
    }
  });

  router.delete('/results/:id', async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const { error } = await adminClient.from('student_results').delete().eq('id', req.params.id);
      if (error) return res.status(400).json({ error: error.message });
      return res.json({ message: 'Result record deleted.' });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/attendance', async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      let query = adminClient
        .from('student_attendance')
        .select('*, student:profiles!student_attendance_student_id_fkey(full_name, roll_number, class_grade)')
        .order('created_at', { ascending: false });

      if (typeof req.query.studentId === 'string' && req.query.studentId) {
        query = query.eq('student_id', req.query.studentId);
      }

      const { data, error } = await query;
      if (error) return res.status(500).json({ error: error.message });
      return res.json({ attendance: data || [] });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/attendance', validateBody(attendanceUpsertSchema), async (req, res, next) => {
    try {
      const v = req.validated;
      const adminClient = getAdminClient();
      const { data, error } = await adminClient
        .from('student_attendance')
        .upsert(
          {
            student_id: v.studentId,
            month_label: v.monthLabel,
            total_days: v.totalDays,
            present_days: v.presentDays
          },
          { onConflict: 'student_id,month_label' }
        )
        .select('*')
        .single();

      if (error) return res.status(400).json({ error: error.message });
      return res.status(201).json({ attendance: data });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

module.exports = { createAdminRouter };
