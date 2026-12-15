document.addEventListener('DOMContentLoaded', async function () {
  var api = window.jnvApi;
  if (!api) return;

  var session = api.getSession();
  if (!session.accessToken) {
    window.location.replace('staff-login.html');
    return;
  }

  var staffFeedback = document.getElementById('staffFeedback');
  var navButtons = document.querySelectorAll('.portal-nav-btn');
  var panels = document.querySelectorAll('.portal-panel');

  function activatePanel(panelId) {
    navButtons.forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-panel') === panelId); });
    panels.forEach(function (p) { p.classList.toggle('active', p.id === panelId); });
  }

  navButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      activatePanel(btn.getAttribute('data-panel'));
    });
  });

  document.querySelectorAll('[data-jump]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      activatePanel(btn.getAttribute('data-jump'));
    });
  });

  document.getElementById('logoutBtn').addEventListener('click', async function () {
    try { await api.request('/api/auth/logout', { method: 'POST' }); } catch (_e) {}
    api.clearSession();
    window.location.href = 'staff-login.html';
  });

  async function loadOverview() {
    var data = await api.request('/api/staff/overview');
    if (!data.profile || data.profile.role !== 'staff') {
      api.clearSession();
      window.location.replace('staff-login.html');
      return false;
    }
    var p = data.profile;
    var s = data.stats || {};
    document.getElementById('staffHeaderName').textContent = p.full_name + (p.designation ? ' (' + p.designation + ')' : '');
    document.getElementById('kpiDept').textContent = p.department || 'Faculty';
    document.getElementById('kpiDesignation').textContent = p.designation || 'Staff Member';
    document.getElementById('kpiActiveStudents').textContent = s.activeStudents || 0;
    document.getElementById('kpiResultsCount').textContent = s.resultsCount || 0;
    document.getElementById('kpiAttendanceCount').textContent = s.attendanceCount || 0;
    return true;
  }

  async function loadStudents() {
    var data = await api.request('/api/staff/students');
    var students = data.students || [];
    var optionsHtml = students.length
      ? students.map(function (s) {
          return '<option value="' + api.escapeHtml(s.id) + '">' + api.escapeHtml(s.roll_number + ' - ' + s.full_name + ' (' + s.class_grade + ')') + '</option>';
        }).join('')
      : '<option value="">No active students</option>';

    document.getElementById('resStudent').innerHTML = optionsHtml;
    document.getElementById('attStudent').innerHTML = optionsHtml;

    var body = document.getElementById('staffStudentsBody');
    if (!students.length) {
      body.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--text-light);">No students registered yet.</td></tr>';
      return;
    }
    body.innerHTML = students.map(function (s) {
      return (
        '<tr>' +
          '<td><strong>' + api.escapeHtml(s.roll_number) + '</strong></td>' +
          '<td>' + api.escapeHtml(s.full_name) + '</td>' +
          '<td>' + api.escapeHtml((s.class_grade || '') + (s.section ? ' - ' + s.section : '')) + '</td>' +
          '<td>' + api.escapeHtml(s.house || '—') + '</td>' +
          '<td>' + api.escapeHtml(s.email) + '</td>' +
        '</tr>'
      );
    }).join('');
  }

  async function loadResults() {
    var data = await api.request('/api/staff/results');
    var list = data.results || [];
    var body = document.getElementById('staffResultsBody');
    if (!list.length) {
      body.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--text-light);">No exam marks recorded yet.</td></tr>';
      return;
    }
    body.innerHTML = list.map(function (r) {
      var st = r.student || {};
      var pdfCell = r.report_pdf_url
        ? '<a class="notice-link" style="margin-top:0;" href="' + api.escapeHtml(r.report_pdf_url) + '" target="_blank" rel="noopener noreferrer"><i class="fas fa-file-pdf"></i> PDF</a>'
        : '—';
      return (
        '<tr>' +
          '<td><strong>' + api.escapeHtml(st.full_name || 'Student') + '</strong><br><small>' + api.escapeHtml((st.roll_number || '') + ' · ' + (st.class_grade || '')) + '</small></td>' +
          '<td>' + api.escapeHtml(r.exam_name) + '<br><small>' + api.escapeHtml(r.academic_year) + '</small></td>' +
          '<td>' + api.escapeHtml(r.subject) + '</td>' +
          '<td>' + api.escapeHtml(r.marks_obtained + ' / ' + r.max_marks) + '</td>' +
          '<td><span class="status-pill status-approved">' + api.escapeHtml(r.grade) + '</span></td>' +
          '<td>' + pdfCell + '</td>' +
          '<td><button type="button" class="btn btn-danger btn-sm" data-res-del="' + api.escapeHtml(r.id) + '">Delete</button></td>' +
        '</tr>'
      );
    }).join('');
  }

  async function loadAttendance() {
    var data = await api.request('/api/staff/attendance');
    var list = data.attendance || [];
    var body = document.getElementById('staffAttendanceBody');
    if (!list.length) {
      body.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--text-light);">No attendance records yet.</td></tr>';
      return;
    }
    body.innerHTML = list.map(function (a) {
      var st = a.student || {};
      var pct = Number(a.total_days) > 0 ? ((Number(a.present_days) / Number(a.total_days)) * 100).toFixed(1) : '0.0';
      return (
        '<tr>' +
          '<td><strong>' + api.escapeHtml(st.full_name || 'Student') + '</strong><br><small>' + api.escapeHtml(st.roll_number || '') + '</small></td>' +
          '<td>' + api.escapeHtml(a.month_label) + '</td>' +
          '<td>' + api.escapeHtml(a.present_days + ' / ' + a.total_days) + '</td>' +
          '<td><span class="status-pill ' + (Number(pct) >= 75 ? 'status-approved' : 'status-under_review') + '">' + pct + '%</span></td>' +
        '</tr>'
      );
    }).join('');
  }

  async function loadNotices() {
    var data = await api.request('/api/staff/notices');
    var list = data.notices || [];
    var body = document.getElementById('staffNoticesBody');
    if (!list.length) {
      body.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--text-light);">No notices yet.</td></tr>';
      return;
    }
    body.innerHTML = list.map(function (n) {
      return (
        '<tr>' +
          '<td><strong>' + api.escapeHtml(n.title) + '</strong><br><small style="color:var(--text-light);">' + api.escapeHtml(n.content.slice(0, 80)) + '</small></td>' +
          '<td><span class="notice-cat-badge">' + api.escapeHtml(n.category) + '</span></td>' +
          '<td>' + api.escapeHtml(n.audience) + '</td>' +
          '<td>' + api.escapeHtml(api.formatDate(n.created_at)) + '</td>' +
        '</tr>'
      );
    }).join('');
  }

  var resPdfFileInput = document.getElementById('resPdfFileInput');
  var resPdfStatus = document.getElementById('resPdfStatus');
  if (resPdfFileInput) {
    resPdfFileInput.addEventListener('change', async function () {
      var file = resPdfFileInput.files && resPdfFileInput.files[0];
      if (!file) return;
      resPdfStatus.textContent = 'Uploading PDF...';
      try {
        var uploaded = await api.uploadFile('/api/staff/upload', file, 'marks');
        document.getElementById('resPdfUrl').value = uploaded.file.url;
        resPdfStatus.textContent = 'PDF Attached!';
      } catch (err) {
        resPdfStatus.textContent = err.message || 'Upload failed';
      }
    });
  }

  var noticeFileInput = document.getElementById('noticeFileInput');
  var noticeUploadStatus = document.getElementById('noticeUploadStatus');
  if (noticeFileInput) {
    noticeFileInput.addEventListener('change', async function () {
      var file = noticeFileInput.files && noticeFileInput.files[0];
      if (!file) return;
      noticeUploadStatus.textContent = 'Uploading...';
      try {
        var uploaded = await api.uploadFile('/api/staff/upload', file, 'notices');
        document.getElementById('noticeAttachment').value = uploaded.file.url;
        noticeUploadStatus.textContent = 'Uploaded!';
      } catch (err) {
        noticeUploadStatus.textContent = err.message || 'Upload failed';
      }
    });
  }

  var addResultForm = document.getElementById('addResultForm');
  var resultFeedback = document.getElementById('resultFeedback');
  addResultForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    api.clearFeedback(resultFeedback);
    var fd = new FormData(addResultForm);
    try {
      await api.request('/api/staff/results', { method: 'POST', body: Object.fromEntries(fd.entries()) });
      api.showFeedback(resultFeedback, 'success', 'Exam marks published.');
      addResultForm.querySelector('[name="subject"]').value = '';
      addResultForm.querySelector('[name="marksObtained"]').value = '';
      document.getElementById('resPdfUrl').value = '';
      if (resPdfFileInput) resPdfFileInput.value = '';
      if (resPdfStatus) resPdfStatus.textContent = '';
      await Promise.all([loadResults(), loadOverview()]);
    } catch (err) {
      api.showFeedback(resultFeedback, 'error', err.message);
    }
  });

  document.getElementById('staffResultsBody').addEventListener('click', async function (e) {
    var btn = e.target.closest('[data-res-del]');
    if (!btn) return;
    try {
      await api.request('/api/staff/results/' + btn.getAttribute('data-res-del'), { method: 'DELETE' });
      await Promise.all([loadResults(), loadOverview()]);
    } catch (err) {
      api.showFeedback(staffFeedback, 'error', err.message);
    }
  });

  var addAttendanceForm = document.getElementById('addAttendanceForm');
  var attendanceFeedback = document.getElementById('attendanceFeedback');
  addAttendanceForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    api.clearFeedback(attendanceFeedback);
    var fd = new FormData(addAttendanceForm);
    try {
      await api.request('/api/staff/attendance', { method: 'POST', body: Object.fromEntries(fd.entries()) });
      api.showFeedback(attendanceFeedback, 'success', 'Attendance saved.');
      await Promise.all([loadAttendance(), loadOverview()]);
    } catch (err) {
      api.showFeedback(attendanceFeedback, 'error', err.message);
    }
  });

  var createNoticeForm = document.getElementById('createNoticeForm');
  var noticeFeedback = document.getElementById('noticeFeedback');
  createNoticeForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    api.clearFeedback(noticeFeedback);
    var fd = new FormData(createNoticeForm);
    try {
      await api.request('/api/staff/notices', {
        method: 'POST',
        body: {
          title: String(fd.get('title') || '').trim(),
          category: fd.get('category'),
          audience: fd.get('audience'),
          attachmentUrl: String(fd.get('attachmentUrl') || '').trim(),
          content: String(fd.get('content') || '').trim(),
          isPublished: true
        }
      });
      createNoticeForm.reset();
      document.getElementById('noticeAttachment').value = '';
      if (noticeUploadStatus) noticeUploadStatus.textContent = '';
      api.showFeedback(noticeFeedback, 'success', 'Notice published.');
      await loadNotices();
    } catch (err) {
      api.showFeedback(noticeFeedback, 'error', err.message);
    }
  });

  var resourcesMgr = window.initResourcesManager({
    api: api,
    apiPrefix: '/api/staff',
    formId: 'createResourceForm',
    feedbackId: 'resourceFormFeedback',
    fileInputId: 'resourceFileInput',
    uploadStatusId: 'resourceUploadStatus',
    urlInputId: 'resourceFileUrl',
    listBodyId: 'staffResourcesBody'
  });

  try {
    var ok = await loadOverview();
    if (!ok) return;
    await Promise.all([loadStudents(), loadResults(), loadAttendance(), loadNotices(), resourcesMgr.loadResources()]);
  } catch (err) {
    if (err.status === 401 || err.status === 403) {
      api.clearSession();
      window.location.replace('staff-login.html');
      return;
    }
    api.showFeedback(staffFeedback, 'error', err.message || 'Unable to load staff dashboard.');
  }
});
