document.addEventListener('DOMContentLoaded', async function () {
  var api = window.jnvApi;
  if (!api) return;

  var form = document.getElementById('resultLookupForm');
  var feedback = document.getElementById('resultLookupFeedback');
  var output = document.getElementById('resultOutput');
  var summaryEl = document.getElementById('resultStudentSummary');
  var tbody = document.getElementById('publicResultsBody');

  if (form) {
    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      api.clearFeedback(feedback);
      output.style.display = 'none';

      var roll = document.getElementById('lookupRoll').value.trim();
      var exam = document.getElementById('lookupExam').value.trim();
      var qs = '?rollNumber=' + encodeURIComponent(roll) + (exam ? '&examName=' + encodeURIComponent(exam) : '');

      var btn = form.querySelector('button[type="submit"]');
      var orig = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = 'Searching... <i class="fas fa-spinner fa-spin"></i>';

      try {
        var data = await api.request('/api/public/results' + qs);
        var st = data.student;
        var sum = data.summary;
        var list = data.results || [];

        summaryEl.innerHTML =
          '<div class="kpi-grid" style="grid-template-columns:repeat(3,1fr);">' +
            '<div class="kpi-card"><div class="kpi-label">Student</div><div class="kpi-value" style="font-size:1.15rem;">' + api.escapeHtml(st.fullName) + '</div><div class="kpi-sub">Roll: ' + api.escapeHtml(st.rollNumber) + '</div></div>' +
            '<div class="kpi-card"><div class="kpi-label">Class &amp; House</div><div class="kpi-value" style="font-size:1.15rem;">' + api.escapeHtml((st.classGrade || '') + (st.section ? ' - ' + st.section : '')) + '</div><div class="kpi-sub">' + api.escapeHtml(st.house || 'Vidyalaya Student') + '</div></div>' +
            '<div class="kpi-card"><div class="kpi-label">Overall Score</div><div class="kpi-value" style="font-size:1.35rem;">' + api.escapeHtml(sum.percentage) + '%</div><div class="kpi-sub">' + api.escapeHtml(sum.totalObtained + ' / ' + sum.totalMax + ' marks') + '</div></div>' +
          '</div>';

        if (!list.length) {
          tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--text-light);">No published exam marks found for this query yet.</td></tr>';
        } else {
          tbody.innerHTML = list.map(function (r) {
            var pdf = r.report_pdf_url
              ? '<a class="notice-link" style="margin-top:0;" href="' + api.escapeHtml(r.report_pdf_url) + '" target="_blank" rel="noopener noreferrer"><i class="fas fa-file-pdf"></i> Download</a>'
              : '—';
            return (
              '<tr>' +
                '<td>' + api.escapeHtml(r.academic_year) + '</td>' +
                '<td>' + api.escapeHtml(r.exam_name) + '</td>' +
                '<td><strong>' + api.escapeHtml(r.subject) + '</strong></td>' +
                '<td>' + api.escapeHtml(r.marks_obtained + ' / ' + r.max_marks) + '</td>' +
                '<td><span class="status-pill status-approved">' + api.escapeHtml(r.grade) + '</span></td>' +
                '<td>' + api.escapeHtml(r.remarks || '—') + '</td>' +
                '<td>' + pdf + '</td>' +
              '</tr>'
            );
          }).join('');
        }
        output.style.display = 'block';
      } catch (err) {
        api.showFeedback(feedback, 'error', err.message || 'Could not find result.');
      } finally {
        btn.disabled = false;
        btn.innerHTML = orig;
      }
    });
  }

  // Load Exam Circulars + Exam Timetables
  var examNoticesList = document.getElementById('examNoticesList');
  var examTimetablesList = document.getElementById('examTimetablesList');
  try {
    var [noticesRes, ttRes] = await Promise.all([
      api.request('/api/public/notices?category=Exam&limit=10'),
      api.request('/api/public/resources?resourceType=Timetable')
    ]);
    var notices = noticesRes.notices || [];
    examNoticesList.innerHTML = notices.length
      ? notices.map(function (n) {
          var att = n.attachment_url
            ? '<a class="notice-link" href="' + api.escapeHtml(n.attachment_url) + '" target="_blank" rel="noopener noreferrer"><i class="fas fa-paperclip"></i> View Circular</a>'
            : '';
          return (
            '<article class="notice-item"><div class="notice-main">' +
              '<span class="notice-date">' + api.escapeHtml(api.formatDate(n.created_at)) + '</span>' +
              '<div class="notice-content"><div class="notice-meta"><span class="notice-cat-badge">Exam Notice</span></div><h4>' + api.escapeHtml(n.title) + '</h4><p>' + api.escapeHtml(n.content) + '</p>' + att + '</div>' +
            '</div></article>'
          );
        }).join('')
      : '<div class="notice-empty">No examination circulars published yet.</div>';

    var tts = ttRes.resources || [];
    examTimetablesList.innerHTML = tts.length
      ? tts.map(function (r) {
          return (
            '<article class="notice-item"><div class="notice-main">' +
              '<span class="notice-date">' + api.escapeHtml(r.class_grade) + '</span>' +
              '<div class="notice-content"><h4>' + api.escapeHtml(r.title) + '</h4>' +
              '<a class="notice-link" href="' + api.escapeHtml(r.file_url) + '" target="_blank" rel="noopener noreferrer"><i class="fas fa-download"></i> Download Timetable</a></div>' +
            '</div></article>'
          );
        }).join('')
      : '';
  } catch (_err) {}
});
