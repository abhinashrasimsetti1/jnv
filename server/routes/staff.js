const express = require('express');
const { validateBody } = require('../middleware/validate');
const { createUploadHandler } = require('../services/storage');
const { createResourcesRouter } = require('./resourcesHelper');
const {
  noticeCreateSchema,
  resultCreateSchema,
  attendanceUpsertSchema
} = require('../validation/academicSchemas');

function createStaffRouter({ getAdminClient, requireAuth, requireRole }) {
  const router = express.Router();
  router.use(requireAuth, requireRole('staff'));

  router.post('/upload', ...createUploadHandler({ getAdminClient, allowedFolders: ['notices', 'marks', 'resources'] }));
  router.use('/resources', createResourcesRouter({ getAdminClient }));

  router.get('/overview', async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const [studentsRes, noticesRes, resultsRes, attendanceRes] = await Promise.all([
        adminClient.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'student').eq('is_active', true),
        adminClient.from('notices').select('id', { count: 'exact', head: true }).eq('is_published', true),
        adminClient.from('student_results').select('id', { count: 'exact', head: true }),
        adminClient.from('student_attendance').select('id', { count: 'exact', head: true })
      ]);

      return res.json({
        profile: req.profile,
        stats: {
          activeStudents: studentsRes.count || 0,
          publishedNotices: noticesRes.count || 0,
          resultsCount: resultsRes.count || 0,
          attendanceCount: attendanceRes.count || 0
        }
      });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/students', async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const { data, error } = await adminClient
        .from('profiles')
        .select('id, email, full_name, roll_number, class_grade, section, house, phone, is_active')
        .eq('role', 'student')
        .eq('is_active', true)
        .order('class_grade', { ascending: true })
        .order('roll_number', { ascending: true });

      if (error) return res.status(500).json({ error: error.message });
      return res.json({ students: data || [] });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/notices', async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const { data, error } = await adminClient
        .from('notices')
        .select('*')
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(30);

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
          is_pinned: false,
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

  router.get('/results', async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      let query = adminClient
        .from('student_results')
        .select('*, student:profiles!student_results_student_id_fkey(full_name, roll_number, class_grade)')
        .order('created_at', { ascending: false })
        .limit(50);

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
        .order('created_at', { ascending: false })
        .limit(50);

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

module.exports = { createStaffRouter };
