const express = require('express');

function computeStudentSummary(results, attendance) {
  const totalMarks = results.reduce((sum, r) => sum + Number(r.marks_obtained || 0), 0);
  const totalMax = results.reduce((sum, r) => sum + Number(r.max_marks || 0), 0);
  const averagePercentage = totalMax > 0 ? Number(((totalMarks / totalMax) * 100).toFixed(1)) : 0;

  const totalDays = attendance.reduce((sum, a) => sum + Number(a.total_days || 0), 0);
  const presentDays = attendance.reduce((sum, a) => sum + Number(a.present_days || 0), 0);
  const attendancePercentage = totalDays > 0 ? Number(((presentDays / totalDays) * 100).toFixed(1)) : 0;

  return {
    totalExamsRecorded: results.length,
    averagePercentage,
    totalDays,
    presentDays,
    attendancePercentage
  };
}

function createStudentRouter({ getAdminClient, requireAuth, requireRole }) {
  const router = express.Router();
  router.use(requireAuth, requireRole('student'));

  router.get('/dashboard', async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const studentId = req.profile.id;

      const [resultsRes, attendanceRes, noticesRes] = await Promise.all([
        adminClient
          .from('student_results')
          .select('id, academic_year, exam_name, subject, marks_obtained, max_marks, grade, remarks, report_pdf_url, created_at')
          .eq('student_id', studentId)
          .order('created_at', { ascending: false }),
        adminClient
          .from('student_attendance')
          .select('id, month_label, total_days, present_days, created_at')
          .eq('student_id', studentId)
          .order('created_at', { ascending: false }),
        adminClient
          .from('notices')
          .select('id, title, content, category, audience, attachment_url, is_pinned, created_at')
          .eq('is_published', true)
          .in('audience', ['students', 'all'])
          .order('is_pinned', { ascending: false })
          .order('created_at', { ascending: false })
          .limit(15)
      ]);

      if (resultsRes.error || attendanceRes.error || noticesRes.error) {
        return res.status(500).json({ error: 'Unable to load student dashboard data.' });
      }

      const results = resultsRes.data || [];
      const attendance = attendanceRes.data || [];
      const notices = noticesRes.data || [];

      return res.json({
        profile: req.profile,
        summary: computeStudentSummary(results, attendance),
        results,
        attendance,
        notices
      });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/results', async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const { data, error } = await adminClient
        .from('student_results')
        .select('id, academic_year, exam_name, subject, marks_obtained, max_marks, grade, remarks, report_pdf_url, created_at')
        .eq('student_id', req.profile.id)
        .order('created_at', { ascending: false });

      if (error) {
        return res.status(500).json({ error: 'Unable to load academic results.' });
      }

      return res.json({ results: data || [] });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/attendance', async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const { data, error } = await adminClient
        .from('student_attendance')
        .select('id, month_label, total_days, present_days, created_at')
        .eq('student_id', req.profile.id)
        .order('created_at', { ascending: false });

      if (error) {
        return res.status(500).json({ error: 'Unable to load attendance records.' });
      }

      return res.json({ attendance: data || [] });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/notices', async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const { data, error } = await adminClient
        .from('notices')
        .select('id, title, content, category, audience, attachment_url, is_pinned, created_at')
        .eq('is_published', true)
        .in('audience', ['students', 'all'])
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) {
        return res.status(500).json({ error: 'Unable to load student notices.' });
      }

      return res.json({ notices: data || [] });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

module.exports = { createStudentRouter, computeStudentSummary };
