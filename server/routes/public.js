const crypto = require('crypto');
const express = require('express');
const { z } = require('zod');
const { validateBody, requireSupabase } = require('../middleware/validate');
const {
  DEFAULT_CAMPUS_STATS,
  DEFAULT_SITE_CONTENT,
  DEFAULT_CONTACT_INFO
} = require('../config/siteDefaults');

const contactSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name').max(100),
  email: z.string().trim().email('Please enter a valid email address'),
  subject: z.string().trim().max(150).optional().default('General Inquiry'),
  message: z.string().trim().min(10, 'Message must be at least 10 characters').max(2000)
});

const admissionSchema = z.object({
  studentName: z.string().trim().min(2, 'Student name is required').max(120),
  guardianName: z.string().trim().min(2, 'Parent/Guardian name is required').max(120),
  dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date of birth must be in YYYY-MM-DD format'),
  gender: z.enum(['Male', 'Female', 'Other']),
  category: z.enum(['General', 'OBC', 'SC', 'ST']),
  areaType: z.enum(['Rural', 'Urban']),
  applyingClass: z.enum(['Class VI', 'Class IX', 'Class XI']),
  previousSchool: z.string().trim().min(2, 'Previous school name is required').max(180),
  district: z.string().trim().min(2, 'District is required').max(100),
  state: z.string().trim().min(2, 'State is required').max(100),
  phone: z.string().trim().min(8, 'Valid phone number is required').max(20),
  email: z.string().trim().email('Valid email address is required')
});

function generateReferenceId() {
  const year = new Date().getFullYear();
  const suffix = crypto.randomInt(100000, 999999);
  return `JNV-${year}-${suffix}`;
}

function createPublicRouter({ getPublicClient, getAdminClient, isConfigured }) {
  const router = express.Router();
  const checkDb = requireSupabase(isConfigured);

  router.get('/site-data', checkDb, async (req, res, next) => {
    try {
      const publicClient = getPublicClient();
      const [settingsRes, galleryRes, testimonialsRes] = await Promise.all([
        publicClient
          .from('site_settings')
          .select('key, value')
          .in('key', ['campus_stats', 'site_content', 'contact_info']),
        publicClient
          .from('gallery_photos')
          .select('id, title, category, caption, image_url, created_at')
          .eq('is_published', true)
          .order('created_at', { ascending: false })
          .limit(36),
        publicClient
          .from('testimonials')
          .select('id, name, role_label, quote, created_at')
          .eq('is_published', true)
          .order('created_at', { ascending: true })
          .limit(20)
      ]);

      const settingsMap = {};
      for (const row of settingsRes.data || []) {
        settingsMap[row.key] = row.value;
      }

      return res.json({
        campusStats: Object.assign({}, DEFAULT_CAMPUS_STATS, settingsMap.campus_stats || {}),
        siteContent: Object.assign({}, DEFAULT_SITE_CONTENT, settingsMap.site_content || {}),
        contactInfo: Object.assign({}, DEFAULT_CONTACT_INFO, settingsMap.contact_info || {}),
        gallery: galleryRes.data || [],
        testimonials: testimonialsRes.error ? [] : (testimonialsRes.data || [])
      });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/notices', checkDb, async (req, res, next) => {
    try {
      const publicClient = getPublicClient();
      const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);
      const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';

      let query = publicClient
        .from('notices')
        .select('id, title, content, category, audience, attachment_url, is_pinned, created_at')
        .eq('is_published', true)
        .in('audience', ['public', 'all'])
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(limit);

      if (category && ['Academic', 'Admissions', 'Exam', 'Events', 'General'].includes(category)) {
        query = query.eq('category', category);
      }

      const { data, error } = await query;
      if (error) {
        return res.status(500).json({ error: 'Unable to load notices.' });
      }

      return res.json({ notices: data || [] });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/results', checkDb, async (req, res, next) => {
    try {
      const rollNumber = typeof req.query.rollNumber === 'string' ? req.query.rollNumber.trim() : '';
      const examName = typeof req.query.examName === 'string' ? req.query.examName.trim() : '';

      if (!rollNumber) {
        return res.status(400).json({ error: 'Please enter a valid Student Roll Number.' });
      }

      const adminClient = getAdminClient();
      const { data: student, error: stuErr } = await adminClient
        .from('profiles')
        .select('id, full_name, roll_number, class_grade, section, house')
        .eq('role', 'student')
        .eq('is_active', true)
        .eq('roll_number', rollNumber)
        .maybeSingle();

      if (stuErr) {
        return res.status(500).json({ error: 'Unable to look up student record.' });
      }
      if (!student) {
        return res.status(404).json({ error: 'No active student found with that Roll Number.' });
      }

      let query = adminClient
        .from('student_results')
        .select('id, academic_year, exam_name, subject, marks_obtained, max_marks, grade, remarks, report_pdf_url, created_at')
        .eq('student_id', student.id)
        .order('created_at', { ascending: false });

      if (examName) {
        query = query.eq('exam_name', examName);
      }

      const { data: results, error: resErr } = await query;
      if (resErr) {
        return res.status(500).json({ error: 'Unable to load examination results.' });
      }

      const list = results || [];
      const totalObtained = list.reduce((sum, r) => sum + Number(r.marks_obtained || 0), 0);
      const totalMax = list.reduce((sum, r) => sum + Number(r.max_marks || 0), 0);
      const percentage = totalMax > 0 ? Number(((totalObtained / totalMax) * 100).toFixed(1)) : 0;

      return res.json({
        student: {
          fullName: student.full_name,
          rollNumber: student.roll_number,
          classGrade: student.class_grade,
          section: student.section,
          house: student.house
        },
        summary: {
          subjectsCount: list.length,
          totalObtained,
          totalMax,
          percentage
        },
        results: list
      });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/resources', checkDb, async (req, res, next) => {
    try {
      const publicClient = getPublicClient();
      const classGrade = typeof req.query.classGrade === 'string' ? req.query.classGrade.trim() : '';
      const resourceType = typeof req.query.resourceType === 'string' ? req.query.resourceType.trim() : '';

      let query = publicClient
        .from('academic_resources')
        .select('id, title, class_grade, resource_type, subject, file_url, created_at')
        .eq('is_published', true)
        .order('created_at', { ascending: false })
        .limit(80);

      if (classGrade) {
        query = query.eq('class_grade', classGrade);
      }
      if (resourceType) {
        query = query.eq('resource_type', resourceType);
      }

      const { data, error } = await query;
      if (error) {
        return res.status(500).json({ error: 'Unable to load academic resources.' });
      }

      return res.json({ resources: data || [] });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/faculty', checkDb, async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const { data, error } = await adminClient
        .from('profiles')
        .select('full_name, department, designation')
        .eq('role', 'staff')
        .eq('is_active', true)
        .order('department', { ascending: true })
        .order('full_name', { ascending: true });

      if (error) {
        return res.status(500).json({ error: 'Unable to load faculty directory.' });
      }

      const faculty = (data || []).map((f) => ({
        full_name: f.full_name,
        department: f.department,
        designation: f.designation
      }));

      return res.json({ faculty });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/contact', checkDb, validateBody(contactSchema), async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const { name, email, subject, message } = req.validated;

      const { data, error } = await adminClient
        .from('contact_messages')
        .insert({
          name,
          email,
          subject: subject || 'General Inquiry',
          message
        })
        .select('id, created_at')
        .single();

      if (error) {
        return res.status(500).json({ error: 'Failed to submit your message. Please try again.' });
      }

      return res.status(201).json({
        message: 'Thank you! Your inquiry has been received by the Vidyalaya office.',
        id: data.id,
        createdAt: data.created_at
      });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/admissions', checkDb, validateBody(admissionSchema), async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const payload = req.validated;
      const referenceId = generateReferenceId();

      const { data, error } = await adminClient
        .from('admission_applications')
        .insert({
          reference_id: referenceId,
          student_name: payload.studentName,
          guardian_name: payload.guardianName,
          dob: payload.dob,
          gender: payload.gender,
          category: payload.category,
          area_type: payload.areaType,
          applying_class: payload.applyingClass,
          previous_school: payload.previousSchool,
          district: payload.district,
          state: payload.state,
          phone: payload.phone,
          email: payload.email
        })
        .select('reference_id, student_name, applying_class, status, created_at')
        .single();

      if (error) {
        return res.status(500).json({ error: 'Unable to submit admission application. Please try again.' });
      }

      return res.status(201).json({
        message: 'Admission application submitted successfully. Save your Reference ID to track status.',
        application: data
      });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/admissions/status', checkDb, async (req, res, next) => {
    try {
      const referenceId = typeof req.query.referenceId === 'string' ? req.query.referenceId.trim().toUpperCase() : '';
      const dob = typeof req.query.dob === 'string' ? req.query.dob.trim() : '';

      if (!referenceId || !/^\d{4}-\d{2}-\d{2}$/.test(dob)) {
        return res.status(400).json({
          error: 'Please provide both a valid Reference ID and Date of Birth (YYYY-MM-DD).'
        });
      }

      const adminClient = getAdminClient();
      const { data, error } = await adminClient
        .from('admission_applications')
        .select('reference_id, student_name, applying_class, district, state, status, remarks, created_at, updated_at')
        .eq('reference_id', referenceId)
        .eq('dob', dob)
        .maybeSingle();

      if (error) {
        return res.status(500).json({ error: 'Unable to look up application status.' });
      }

      if (!data) {
        return res.status(404).json({
          error: 'No matching application found. Verify your Reference ID and Date of Birth.'
        });
      }

      return res.json({ application: data });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

module.exports = { createPublicRouter };
