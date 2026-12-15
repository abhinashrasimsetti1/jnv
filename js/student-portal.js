document.addEventListener('DOMContentLoaded', async function () {
  var api = window.jnvApi;
  if (!api) return;

  var session = api.getSession();
  if (!session.accessToken) {
    window.location.replace('student-login.html');
    return;
  }

  var portalFeedback = document.getElementById('portalFeedback');
  var profileFeedback = document.getElementById('profileFeedback');

  // Panel switching
  var navButtons = document.querySelectorAll('.portal-nav-btn');
  var panels = document.querySelectorAll('.portal-panel');
  navButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var target = btn.getAttribute('data-panel');
      navButtons.forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      panels.forEach(function (p) { p.classList.toggle('active', p.id === target); });
    });
  });

  // Logout
  var logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async function () {
      try { await api.request('/api/auth/logout', { method: 'POST' }); } catch (_e) {}
      api.clearSession();
      window.location.href = 'student-login.html';
    });
  }

  function renderNoticeItems(container, notices) {
    if (!container) return;
    if (!notices.length) {
      container.innerHTML = '<div class="notice-empty">No notices available right now.</div>';
      return;
    }
    container.innerHTML = notices.map(function (n) {
      var pin = n.is_pinned ? '<span class="notice-pin-badge"><i class="fas fa-thumbtack"></i> Pinned</span>' : '';
      var att = n.attachment_url
        ? '<a class="notice-link" href="' + api.escapeHtml(n.attachment_url) + '" target="_blank" rel="noopener noreferrer"><i class="fas fa-paperclip"></i> Attachment</a>'
        : '';
      return (
        '<article class="notice-item">' +
          '<div class="notice-main">' +
            '<span class="notice-date">' + api.escapeHtml(api.formatDate(n.created_at)) + '</span>' +
            '<div class="notice-content">' +
              '<div class="notice-meta"><span class="notice-cat-badge">' + api.escapeHtml(n.category) + '</span>' + pin + '</div>' +
              '<h4>' + api.escapeHtml(n.title) + '</h4>' +
              '<p>' + api.escapeHtml(n.content) + '</p>' +
              att +
            '</div>' +
          '</div>' +
        '</article>'
      );
    }).join('');
  }

  async function loadDashboard() {
    try {
      var data = await api.request('/api/student/dashboard');
      var profile = data.profile;
      var summary = data.summary || {};

      if (!profile || profile.role !== 'student') {
        api.clearSession();
        window.location.replace('student-login.html');
        return;
      }

      document.getElementById('studentHeaderName').textContent = profile.full_name + ' (' + (profile.roll_number || '') + ')';
      document.getElementById('kpiClass').textContent = (profile.class_grade || '—') + (profile.section ? ' - ' + profile.section : '');
      document.getElementById('kpiRoll').textContent = 'Roll No: ' + (profile.roll_number || '—');
      document.getElementById('kpiHouse').textContent = profile.house || 'Unassigned';
      document.getElementById('kpiAttendance').textContent = (summary.attendancePercentage || 0) + '%';
      document.getElementById('kpiAttendanceDays').textContent = (summary.presentDays || 0) + ' / ' + (summary.totalDays || 0) + ' days';
      document.getElementById('kpiAverage').textContent = (summary.averagePercentage || 0) + '%';
      document.getElementById('kpiExamsCount').textContent = (summary.totalExamsRecorded || 0) + ' subject records';

      // Profile form
      document.getElementById('profName').value = profile.full_name || '';
      document.getElementById('profPhone').value = profile.phone || '';
      document.getElementById('profEmail').value = profile.email || '';
      document.getElementById('profRoll').value = profile.roll_number || '';
      document.getElementById('profClass').value = (profile.class_grade || '') + (profile.section ? ' - ' + profile.section : '');
      document.getElementById('profHouse').value = profile.house || 'Not Assigned';

      // Notices
      var notices = data.notices || [];
      renderNoticeItems(document.getElementById('overviewNotices'), notices.slice(0, 4));
      renderNoticeItems(document.getElementById('studentNoticesList'), notices);

      // Results table
      var resultsBody = document.getElementById('resultsTableBody');
      var results = data.results || [];
      if (!results.length) {
        resultsBody.innerHTML = '<tr><td colspan="8" style="text-align:center;color:var(--text-light);">No exam results published yet.</td></tr>';
      } else {
        resultsBody.innerHTML = results.map(function (r) {
          var pct = Number(r.max_marks) > 0 ? ((Number(r.marks_obtained) / Number(r.max_marks)) * 100).toFixed(1) : '0.0';
          var pdfLink = r.report_pdf_url
            ? '<a class="notice-link" style="margin-top:0;" href="' + api.escapeHtml(r.report_pdf_url) + '" target="_blank" rel="noopener noreferrer"><i class="fas fa-file-pdf"></i> Download</a>'
            : '—';
          return (
            '<tr>' +
              '<td>' + api.escapeHtml(r.academic_year) + '</td>' +
              '<td>' + api.escapeHtml(r.exam_name) + '</td>' +
              '<td><strong>' + api.escapeHtml(r.subject) + '</strong></td>' +
              '<td>' + api.escapeHtml(r.marks_obtained) + ' / ' + api.escapeHtml(r.max_marks) + '</td>' +
              '<td>' + pct + '%</td>' +
              '<td><span class="status-pill status-approved">' + api.escapeHtml(r.grade) + '</span></td>' +
              '<td>' + api.escapeHtml(r.remarks || '—') + '</td>' +
              '<td>' + pdfLink + '</td>' +
            '</tr>'
          );
        }).join('');
      }

      // Attendance table
      var attBody = document.getElementById('attendanceTableBody');
      var attendance = data.attendance || [];
      if (!attendance.length) {
        attBody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--text-light);">No attendance records uploaded yet.</td></tr>';
      } else {
        attBody.innerHTML = attendance.map(function (a) {
          var pct = Number(a.total_days) > 0 ? ((Number(a.present_days) / Number(a.total_days)) * 100).toFixed(1) : '0.0';
          return (
            '<tr>' +
              '<td><strong>' + api.escapeHtml(a.month_label) + '</strong></td>' +
              '<td>' + api.escapeHtml(a.present_days) + '</td>' +
              '<td>' + api.escapeHtml(a.total_days) + '</td>' +
              '<td><span class="status-pill ' + (Number(pct) >= 75 ? 'status-approved' : 'status-under_review') + '">' + pct + '%</span></td>' +
            '</tr>'
          );
        }).join('');
      }
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        api.clearSession();
        window.location.replace('student-login.html');
        return;
      }
      api.showFeedback(portalFeedback, 'error', err.message || 'Failed to load student dashboard.');
    }
  }

  var profileForm = document.getElementById('profileForm');
  if (profileForm) {
    profileForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      api.clearFeedback(profileFeedback);
      var btn = profileForm.querySelector('button[type="submit"]');
      btn.disabled = true;
      try {
        var res = await api.request('/api/auth/me', {
          method: 'PATCH',
          body: {
            fullName: document.getElementById('profName').value.trim(),
            phone: document.getElementById('profPhone').value.trim()
          }
        });
        api.setSession({ profile: res.profile });
        document.getElementById('studentHeaderName').textContent = res.profile.full_name + ' (' + (res.profile.roll_number || '') + ')';
        api.showFeedback(profileFeedback, 'success', 'Profile updated successfully.');
      } catch (err) {
        api.showFeedback(profileFeedback, 'error', err.message || 'Unable to update profile.');
      } finally {
        btn.disabled = false;
      }
    });
  }

  await loadDashboard();
});
