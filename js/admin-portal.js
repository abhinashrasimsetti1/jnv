document.addEventListener('DOMContentLoaded', async function () {
  var api = window.jnvApi;
  if (!api) return;

  var session = api.getSession();
  if (!session.accessToken) {
    window.location.replace('admin-login.html');
    return;
  }

  var adminFeedback = document.getElementById('adminFeedback');
  var navButtons = document.querySelectorAll('.portal-nav-btn');
  var panels = document.querySelectorAll('.portal-panel');
  var cachedNotices = [];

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

  var logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async function () {
      try { await api.request('/api/auth/logout', { method: 'POST' }); } catch (_e) {}
      api.clearSession();
      window.location.href = 'admin-login.html';
    });
  }

  async function verifyAdmin() {
    var me = await api.request('/api/auth/me');
    if (!me.profile || me.profile.role !== 'admin') {
      api.clearSession();
      window.location.replace('admin-login.html');
      return false;
    }
    document.getElementById('adminHeaderName').textContent = me.profile.full_name;
    return true;
  }

  async function loadOverview() {
    var data = await api.request('/api/admin/overview');
    var s = data.stats || {};
    document.getElementById('kpiTotalStudents').textContent = s.totalStudents || 0;
    document.getElementById('kpiPublishedNotices').textContent = s.publishedNotices || 0;
    document.getElementById('kpiPendingAdmissions').textContent = s.pendingAdmissions || 0;
    document.getElementById('kpiTotalAdmissionsSub').textContent = (s.totalAdmissions || 0) + ' total applications';
    document.getElementById('kpiNewContacts').textContent = s.newContacts || 0;
    document.getElementById('kpiTotalContactsSub').textContent = (s.totalContacts || 0) + ' total messages';
  }

  async function loadSiteStats() {
    var data = await api.request('/api/admin/site-stats');
    var st = data.stats || {};
    document.getElementById('stStudentsCount').value = st.studentsCount ?? 650;
    document.getElementById('stTeachersCount').value = st.teachersCount ?? 40;
    document.getElementById('stPassRate').value = st.passRate ?? 100;
    document.getElementById('stAcres').value = st.campusAcres ?? 30;
    document.getElementById('stLegacy').value = st.legacyYears ?? 30;
    document.getElementById('stBadge').value = st.heroBadge || '';
  }

  async function loadSiteContent() {
    var data = await api.request('/api/admin/site-content');
    var c = data.content || {};
    document.getElementById('scSchoolName').value = c.schoolName || '';
    document.getElementById('scSchoolSub').value = c.schoolSub || '';
    document.getElementById('scHeroTitle').value = c.heroTitle || '';
    document.getElementById('scHeroHighlight').value = c.heroHighlight || '';
    document.getElementById('scHeroSubtitle').value = c.heroSubtitle || '';
    document.getElementById('scHeroBgUrl').value = c.heroBgUrl || '';
    document.getElementById('scAboutHeading').value = c.aboutHeading || '';
    document.getElementById('scAboutLead1').value = c.aboutLead1 || '';
    document.getElementById('scAboutLead2').value = c.aboutLead2 || '';
    document.getElementById('scAboutHistory').value = c.aboutHistory || '';
    document.getElementById('scAboutVision').value = c.aboutVision || '';
    document.getElementById('scFooterDesc').value = c.footerDesc || '';
    document.getElementById('scFooterCredit').value = c.footerCredit || '';
  }

  async function loadContactInfo() {
    var data = await api.request('/api/admin/contact-info');
    var ci = data.contactInfo || {};
    document.getElementById('ciAddress').value = ci.address || '';
    document.getElementById('ciPhone').value = ci.phone || '';
    document.getElementById('ciEmail').value = ci.email || '';
    document.getElementById('ciHours').value = ci.officeHours || '';
    document.getElementById('ciFb').value = ci.facebookUrl || '';
    document.getElementById('ciTw').value = ci.twitterUrl || '';
    document.getElementById('ciIg').value = ci.instagramUrl || '';
    document.getElementById('ciYt').value = ci.youtubeUrl || '';
  }

  async function loadTestimonials() {
    var body = document.getElementById('adminTestimonialsBody');
    try {
      var data = await api.request('/api/admin/testimonials');
      var list = data.testimonials || [];
      if (!list.length) {
        body.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--text-light);">No testimonials added yet.</td></tr>';
        return;
      }
      body.innerHTML = list.map(function (t) {
        return (
          '<tr>' +
            '<td><strong>' + api.escapeHtml(t.name) + '</strong><br><small style="color:var(--text-light);">' + api.escapeHtml(t.role_label) + '</small></td>' +
            '<td>' + api.escapeHtml(t.quote) + '</td>' +
            '<td><span class="status-pill ' + (t.is_published ? 'status-approved' : 'status-under_review') + '">' + (t.is_published ? 'Published' : 'Hidden') + '</span></td>' +
            '<td><div class="portal-inline-actions">' +
              '<button type="button" class="btn btn-outline-dark btn-sm" data-testi-pub="' + api.escapeHtml(t.id) + '" data-pub="' + String(Boolean(t.is_published)) + '">' + (t.is_published ? 'Hide' : 'Show') + '</button>' +
              '<button type="button" class="btn btn-danger btn-sm" data-testi-del="' + api.escapeHtml(t.id) + '">Delete</button>' +
            '</div></td>' +
          '</tr>'
        );
      }).join('');
    } catch (err) {
      body.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--text-light);">' + api.escapeHtml(err.message) + '</td></tr>';
    }
  }

  async function loadGallery() {
    var grid = document.getElementById('adminGalleryGrid');
    var data = await api.request('/api/admin/gallery');
    var photos = data.photos || [];
    if (!photos.length) {
      grid.innerHTML = '<div class="notice-empty" style="grid-column:1/-1;">No gallery photos uploaded yet.</div>';
      return;
    }
    grid.innerHTML = photos.map(function (p) {
      return (
        '<article class="jnv-gallery-card">' +
          '<img class="jnv-gallery-thumb" src="' + api.escapeHtml(p.image_url) + '" alt="' + api.escapeHtml(p.title) + '">' +
          '<div class="jnv-gallery-body">' +
            '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">' +
              '<span class="notice-cat-badge">' + api.escapeHtml(p.category) + '</span>' +
              '<span class="status-pill ' + (p.is_published ? 'status-approved' : 'status-under_review') + '">' + (p.is_published ? 'Visible' : 'Hidden') + '</span>' +
            '</div>' +
            '<h4>' + api.escapeHtml(p.title) + '</h4>' +
            (p.caption ? '<p>' + api.escapeHtml(p.caption) + '</p>' : '') +
            '<div class="portal-inline-actions" style="margin-top:10px;">' +
              '<button type="button" class="btn btn-outline-dark btn-sm" data-gal-pub="' + api.escapeHtml(p.id) + '" data-pub="' + String(Boolean(p.is_published)) + '">' + (p.is_published ? 'Hide' : 'Show') + '</button>' +
              '<button type="button" class="btn btn-danger btn-sm" data-gal-del="' + api.escapeHtml(p.id) + '">Remove</button>' +
            '</div>' +
          '</div>' +
        '</article>'
      );
    }).join('');
  }

  async function loadNotices() {
    var body = document.getElementById('adminNoticesBody');
    var data = await api.request('/api/admin/notices');
    cachedNotices = data.notices || [];
    if (!cachedNotices.length) {
      body.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-light);">No notices created yet.</td></tr>';
      return;
    }
    body.innerHTML = cachedNotices.map(function (n) {
      return (
        '<tr>' +
          '<td><strong>' + api.escapeHtml(n.title) + '</strong><br><small style="color:var(--text-light);">' + api.escapeHtml(n.content.slice(0, 80)) + (n.content.length > 80 ? '...' : '') + '</small></td>' +
          '<td><span class="notice-cat-badge">' + api.escapeHtml(n.category) + '</span></td>' +
          '<td>' + api.escapeHtml(n.audience) + '</td>' +
          '<td>' +
            (n.is_published ? '<span class="status-pill status-approved">Published</span> ' : '<span class="status-pill status-under_review">Draft</span> ') +
            (n.is_pinned ? '<span class="notice-pin-badge">Pinned</span>' : '') +
          '</td>' +
          '<td>' + api.escapeHtml(api.formatDate(n.created_at)) + '</td>' +
          '<td><div class="portal-inline-actions">' +
            '<button type="button" class="btn btn-outline-dark btn-sm" data-notice-edit="' + api.escapeHtml(n.id) + '">Edit</button>' +
            '<button type="button" class="btn btn-outline-dark btn-sm" data-notice-pin="' + api.escapeHtml(n.id) + '" data-pinned="' + String(Boolean(n.is_pinned)) + '">' + (n.is_pinned ? 'Unpin' : 'Pin') + '</button>' +
            '<button type="button" class="btn btn-outline-dark btn-sm" data-notice-pub="' + api.escapeHtml(n.id) + '" data-published="' + String(Boolean(n.is_published)) + '">' + (n.is_published ? 'Hide' : 'Publish') + '</button>' +
            '<button type="button" class="btn btn-danger btn-sm" data-notice-del="' + api.escapeHtml(n.id) + '">Delete</button>' +
          '</div></td>' +
        '</tr>'
      );
    }).join('');
  }

  async function loadAdmissions() {
    var body = document.getElementById('adminAdmissionsBody');
    var filter = document.getElementById('admissionFilter').value;
    var qs = filter ? '?status=' + encodeURIComponent(filter) : '';
    var data = await api.request('/api/admin/admissions' + qs);
    var list = data.admissions || [];
    if (!list.length) {
      body.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-light);">No admission applications found.</td></tr>';
      return;
    }
    var statuses = ['submitted', 'under_review', 'shortlisted', 'approved', 'rejected'];
    body.innerHTML = list.map(function (a) {
      var opts = statuses.map(function (st) {
        return '<option value="' + st + '"' + (a.status === st ? ' selected' : '') + '>' + st.replace(/_/g, ' ') + '</option>';
      }).join('');
      return (
        '<tr data-adm-id="' + api.escapeHtml(a.id) + '">' +
          '<td><strong>' + api.escapeHtml(a.reference_id) + '</strong><br><small>' + api.escapeHtml(api.formatDate(a.created_at)) + '</small></td>' +
          '<td><strong>' + api.escapeHtml(a.student_name) + '</strong><br><small>Guardian: ' + api.escapeHtml(a.guardian_name) + '</small><br><small>DOB: ' + api.escapeHtml(a.dob) + '</small></td>' +
          '<td>' + api.escapeHtml(a.applying_class) + '<br><small>' + api.escapeHtml(a.category + ' · ' + a.area_type) + '</small><br><small>' + api.escapeHtml(a.district + ', ' + a.state) + '</small></td>' +
          '<td>' + api.escapeHtml(a.phone) + '<br><small>' + api.escapeHtml(a.email) + '</small></td>' +
          '<td>' +
            '<select class="adm-status-select" style="padding:6px;border:1px solid var(--cream-300);border-radius:4px;margin-bottom:6px;width:100%;">' + opts + '</select>' +
            '<input class="adm-remarks-input" type="text" value="' + api.escapeHtml(a.remarks || '') + '" placeholder="Remarks..." style="padding:6px;border:1px solid var(--cream-300);border-radius:4px;width:100%;font-size:0.8rem;">' +
          '</td>' +
          '<td><button type="button" class="btn btn-primary btn-sm adm-save-btn">Update</button></td>' +
        '</tr>'
      );
    }).join('');
  }

  async function loadContacts() {
    var body = document.getElementById('adminContactsBody');
    var data = await api.request('/api/admin/contacts');
    var list = data.contacts || [];
    if (!list.length) {
      body.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--text-light);">No inquiries received yet.</td></tr>';
      return;
    }
    var statuses = ['new', 'in_progress', 'resolved'];
    body.innerHTML = list.map(function (c) {
      var opts = statuses.map(function (st) {
        return '<option value="' + st + '"' + (c.status === st ? ' selected' : '') + '>' + st.replace(/_/g, ' ') + '</option>';
      }).join('');
      return (
        '<tr data-contact-id="' + api.escapeHtml(c.id) + '">' +
          '<td><strong>' + api.escapeHtml(c.name) + '</strong><br><small>' + api.escapeHtml(c.email) + '</small></td>' +
          '<td><strong>' + api.escapeHtml(c.subject || 'General Inquiry') + '</strong><p style="margin-top:4px;font-size:0.8rem;color:var(--text-light);">' + api.escapeHtml(c.message) + '</p></td>' +
          '<td>' + api.escapeHtml(api.formatDate(c.created_at)) + '</td>' +
          '<td>' +
            '<select class="cnt-status-select" style="padding:6px;border:1px solid var(--cream-300);border-radius:4px;margin-bottom:6px;width:100%;">' + opts + '</select>' +
            '<input class="cnt-notes-input" type="text" value="' + api.escapeHtml(c.admin_notes || '') + '" placeholder="Admin notes..." style="padding:6px;border:1px solid var(--cream-300);border-radius:4px;width:100%;font-size:0.8rem;">' +
          '</td>' +
          '<td><div class="portal-inline-actions">' +
            '<button type="button" class="btn btn-primary btn-sm cnt-save-btn">Save</button>' +
            '<button type="button" class="btn btn-danger btn-sm cnt-del-btn">Delete</button>' +
          '</div></td>' +
        '</tr>'
      );
    }).join('');
  }

  async function loadStudents() {
    var body = document.getElementById('adminStudentsBody');
    var resSelect = document.getElementById('resStudent');
    var attSelect = document.getElementById('attStudent');
    var data = await api.request('/api/admin/students');
    var students = data.students || [];

    var optionsHtml = students.length
      ? students.map(function (s) {
          return '<option value="' + api.escapeHtml(s.id) + '">' + api.escapeHtml(s.roll_number + ' - ' + s.full_name + ' (' + s.class_grade + ')') + '</option>';
        }).join('')
      : '<option value="">No students registered</option>';

    resSelect.innerHTML = optionsHtml;
    attSelect.innerHTML = optionsHtml;

    if (!students.length) {
      body.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-light);">No students registered yet.</td></tr>';
      return;
    }

    var classes = ['Class VI', 'Class VII', 'Class VIII', 'Class IX', 'Class X', 'Class XI', 'Class XII'];
    var houses = ['', 'Aravali', 'Nilgiri', 'Shivalik', 'Udayagiri'];

    body.innerHTML = students.map(function (s) {
      var classOpts = classes.map(function (c) { return '<option value="' + c + '"' + (s.class_grade === c ? ' selected' : '') + '>' + c + '</option>'; }).join('');
      var houseOpts = houses.map(function (h) { return '<option value="' + h + '"' + ((s.house || '') === h ? ' selected' : '') + '>' + (h || 'No House') + '</option>'; }).join('');
      return (
        '<tr data-stu-id="' + api.escapeHtml(s.id) + '">' +
          '<td><strong>' + api.escapeHtml(s.roll_number) + '</strong></td>' +
          '<td><input class="stu-name-inp" type="text" value="' + api.escapeHtml(s.full_name) + '" style="padding:5px 8px;border:1px solid var(--cream-300);border-radius:4px;width:140px;font-size:0.82rem;"></td>' +
          '<td>' +
            '<div style="display:flex;gap:4px;flex-wrap:wrap;">' +
              '<select class="stu-class-sel" style="padding:5px;border:1px solid var(--cream-300);border-radius:4px;font-size:0.78rem;">' + classOpts + '</select>' +
              '<input class="stu-sec-inp" type="text" value="' + api.escapeHtml(s.section || 'A') + '" style="padding:5px;border:1px solid var(--cream-300);border-radius:4px;width:44px;font-size:0.78rem;">' +
              '<select class="stu-house-sel" style="padding:5px;border:1px solid var(--cream-300);border-radius:4px;font-size:0.78rem;">' + houseOpts + '</select>' +
            '</div>' +
          '</td>' +
          '<td>' + api.escapeHtml(s.email) + '</td>' +
          '<td><span class="status-pill ' + (s.is_active ? 'status-approved' : 'status-rejected') + '">' + (s.is_active ? 'Active' : 'Inactive') + '</span></td>' +
          '<td><div class="portal-inline-actions">' +
            '<button type="button" class="btn btn-primary btn-sm stu-save-btn">Save</button>' +
            '<button type="button" class="btn btn-outline-dark btn-sm" data-stu-toggle="' + api.escapeHtml(s.id) + '" data-active="' + String(Boolean(s.is_active)) + '">' + (s.is_active ? 'Deactivate' : 'Activate') + '</button>' +
          '</div></td>' +
        '</tr>'
      );
    }).join('');
  }

  async function loadStaff() {
    var body = document.getElementById('adminStaffBody');
    var data = await api.request('/api/admin/staff');
    var staffList = data.staff || [];
    if (!staffList.length) {
      body.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-light);">No staff accounts created yet.</td></tr>';
      return;
    }
    body.innerHTML = staffList.map(function (st) {
      return (
        '<tr data-staff-id="' + api.escapeHtml(st.id) + '">' +
          '<td><input class="stf-name-inp" type="text" value="' + api.escapeHtml(st.full_name) + '" style="padding:5px 8px;border:1px solid var(--cream-300);border-radius:4px;width:140px;font-size:0.82rem;"></td>' +
          '<td><input class="stf-dept-inp" type="text" value="' + api.escapeHtml(st.department || '') + '" style="padding:5px 8px;border:1px solid var(--cream-300);border-radius:4px;width:120px;font-size:0.82rem;"></td>' +
          '<td><input class="stf-desig-inp" type="text" value="' + api.escapeHtml(st.designation || '') + '" style="padding:5px 8px;border:1px solid var(--cream-300);border-radius:4px;width:120px;font-size:0.82rem;"></td>' +
          '<td>' + api.escapeHtml(st.email) + '</td>' +
          '<td><span class="status-pill ' + (st.is_active ? 'status-approved' : 'status-rejected') + '">' + (st.is_active ? 'Active' : 'Inactive') + '</span></td>' +
          '<td><div class="portal-inline-actions">' +
            '<button type="button" class="btn btn-primary btn-sm stf-save-btn">Save</button>' +
            '<button type="button" class="btn btn-outline-dark btn-sm" data-staff-toggle="' + api.escapeHtml(st.id) + '" data-active="' + String(Boolean(st.is_active)) + '">' + (st.is_active ? 'Deactivate' : 'Activate') + '</button>' +
          '</div></td>' +
        '</tr>'
      );
    }).join('');
  }

  async function loadAdminResults() {
    var body = document.getElementById('adminResultsBody');
    var data = await api.request('/api/admin/results');
    var list = data.results || [];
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
          '<td><button type="button" class="btn btn-danger btn-sm" data-admin-res-del="' + api.escapeHtml(r.id) + '">Delete</button></td>' +
        '</tr>'
      );
    }).join('');
  }

  async function loadAdminAttendance() {
    var body = document.getElementById('adminAttendanceBody');
    var data = await api.request('/api/admin/attendance');
    var list = data.attendance || [];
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

  // ---- File Upload Listeners ----
  var noticeFileInput = document.getElementById('noticeFileInput');
  var noticeUploadStatus = document.getElementById('noticeUploadStatus');
  if (noticeFileInput) {
    noticeFileInput.addEventListener('change', async function () {
      var file = noticeFileInput.files && noticeFileInput.files[0];
      if (!file) return;
      noticeUploadStatus.textContent = 'Uploading...';
      try {
        var uploaded = await api.uploadFile('/api/admin/upload', file, 'notices');
        document.getElementById('noticeAttachment').value = uploaded.file.url;
        noticeUploadStatus.textContent = 'Uploaded!';
      } catch (err) {
        noticeUploadStatus.textContent = err.message || 'Upload failed';
      }
    });
  }

  var resPdfFileInput = document.getElementById('resPdfFileInput');
  var resPdfStatus = document.getElementById('resPdfStatus');
  if (resPdfFileInput) {
    resPdfFileInput.addEventListener('change', async function () {
      var file = resPdfFileInput.files && resPdfFileInput.files[0];
      if (!file) return;
      resPdfStatus.textContent = 'Uploading PDF...';
      try {
        var uploaded = await api.uploadFile('/api/admin/upload', file, 'marks');
        document.getElementById('resPdfUrl').value = uploaded.file.url;
        resPdfStatus.textContent = 'PDF Attached!';
      } catch (err) {
        resPdfStatus.textContent = err.message || 'Upload failed';
      }
    });
  }

  var heroBgFileInput = document.getElementById('heroBgFileInput');
  var heroBgUploadStatus = document.getElementById('heroBgUploadStatus');
  if (heroBgFileInput) {
    heroBgFileInput.addEventListener('change', async function () {
      var file = heroBgFileInput.files && heroBgFileInput.files[0];
      if (!file) return;
      heroBgUploadStatus.textContent = 'Uploading...';
      try {
        var uploaded = await api.uploadFile('/api/admin/upload', file, 'hero');
        document.getElementById('scHeroBgUrl').value = uploaded.file.url;
        heroBgUploadStatus.textContent = 'Uploaded! Click Save Website Content.';
      } catch (err) {
        heroBgUploadStatus.textContent = err.message || 'Upload failed';
      }
    });
  }

  // ---- Notice Create / Edit ----
  var createNoticeForm = document.getElementById('createNoticeForm');
  var noticeFormFeedback = document.getElementById('noticeFormFeedback');
  var editingNoticeIdEl = document.getElementById('editingNoticeId');
  var noticeCancelEditBtn = document.getElementById('noticeCancelEditBtn');

  function resetNoticeFormMode() {
    editingNoticeIdEl.value = '';
    createNoticeForm.reset();
    if (noticeUploadStatus) noticeUploadStatus.textContent = '';
    document.getElementById('noticeFormHeading').textContent = 'Publish New Notice';
    document.getElementById('noticeSubmitBtn').textContent = 'Publish Notice';
    noticeCancelEditBtn.style.display = 'none';
  }

  noticeCancelEditBtn.addEventListener('click', resetNoticeFormMode);

  createNoticeForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    api.clearFeedback(noticeFormFeedback);
    var fd = new FormData(createNoticeForm);
    var payload = {
      title: String(fd.get('title') || '').trim(),
      category: fd.get('category'),
      audience: fd.get('audience'),
      attachmentUrl: String(fd.get('attachmentUrl') || '').trim(),
      content: String(fd.get('content') || '').trim(),
      isPinned: Boolean(fd.get('isPinned')),
      isPublished: Boolean(fd.get('isPublished'))
    };
    var editId = editingNoticeIdEl.value.trim();
    try {
      if (editId) {
        await api.request('/api/admin/notices/' + editId, { method: 'PATCH', body: payload });
        api.showFeedback(noticeFormFeedback, 'success', 'Notice updated.');
      } else {
        await api.request('/api/admin/notices', { method: 'POST', body: payload });
        api.showFeedback(noticeFormFeedback, 'success', 'Notice published.');
      }
      resetNoticeFormMode();
      await Promise.all([loadNotices(), loadOverview()]);
    } catch (err) {
      api.showFeedback(noticeFormFeedback, 'error', err.message);
    }
  });

  document.getElementById('adminNoticesBody').addEventListener('click', async function (e) {
    var editBtn = e.target.closest('[data-notice-edit]');
    var pinBtn = e.target.closest('[data-notice-pin]');
    var pubBtn = e.target.closest('[data-notice-pub]');
    var delBtn = e.target.closest('[data-notice-del]');
    try {
      if (editBtn) {
        var nid = editBtn.getAttribute('data-notice-edit');
        var found = cachedNotices.find(function (x) { return String(x.id) === String(nid); });
        if (!found) return;
        editingNoticeIdEl.value = found.id;
        document.getElementById('noticeTitle').value = found.title || '';
        document.getElementById('noticeCategory').value = found.category || 'General';
        document.getElementById('noticeAudience').value = found.audience || 'all';
        document.getElementById('noticeAttachment').value = found.attachment_url || '';
        document.getElementById('noticeContent').value = found.content || '';
        createNoticeForm.querySelector('[name="isPinned"]').checked = Boolean(found.is_pinned);
        createNoticeForm.querySelector('[name="isPublished"]').checked = Boolean(found.is_published);
        document.getElementById('noticeFormHeading').textContent = 'Edit Notice';
        document.getElementById('noticeSubmitBtn').textContent = 'Save Notice Changes';
        noticeCancelEditBtn.style.display = 'inline-flex';
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (pinBtn) {
        var id = pinBtn.getAttribute('data-notice-pin');
        var isPinned = pinBtn.getAttribute('data-pinned') === 'true';
        await api.request('/api/admin/notices/' + id, { method: 'PATCH', body: { isPinned: !isPinned } });
        await loadNotices();
      } else if (pubBtn) {
        var pid = pubBtn.getAttribute('data-notice-pub');
        var isPub = pubBtn.getAttribute('data-published') === 'true';
        await api.request('/api/admin/notices/' + pid, { method: 'PATCH', body: { isPublished: !isPub } });
        await Promise.all([loadNotices(), loadOverview()]);
      } else if (delBtn) {
        var did = delBtn.getAttribute('data-notice-del');
        await api.request('/api/admin/notices/' + did, { method: 'DELETE' });
        await Promise.all([loadNotices(), loadOverview()]);
      }
    } catch (err) {
      api.showFeedback(adminFeedback, 'error', err.message);
    }
  });

  // ---- Gallery ----
  var uploadGalleryForm = document.getElementById('uploadGalleryForm');
  var galleryFormFeedback = document.getElementById('galleryFormFeedback');
  uploadGalleryForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    api.clearFeedback(galleryFormFeedback);
    var fileInput = document.getElementById('galFileInput');
    var file = fileInput.files && fileInput.files[0];
    if (!file) {
      api.showFeedback(galleryFormFeedback, 'error', 'Please select an image file.');
      return;
    }
    var btn = uploadGalleryForm.querySelector('button[type="submit"]');
    btn.disabled = true;
    try {
      var uploaded = await api.uploadFile('/api/admin/upload', file, 'gallery');
      await api.request('/api/admin/gallery', {
        method: 'POST',
        body: {
          title: document.getElementById('galTitle').value.trim(),
          category: document.getElementById('galCategory').value,
          caption: document.getElementById('galCaption').value.trim(),
          imageUrl: uploaded.file.url
        }
      });
      uploadGalleryForm.reset();
      api.showFeedback(galleryFormFeedback, 'success', 'Photo uploaded and published to homepage gallery!');
      await loadGallery();
    } catch (err) {
      api.showFeedback(galleryFormFeedback, 'error', err.message);
    } finally {
      btn.disabled = false;
    }
  });

  document.getElementById('adminGalleryGrid').addEventListener('click', async function (e) {
    var pubBtn = e.target.closest('[data-gal-pub]');
    var delBtn = e.target.closest('[data-gal-del]');
    try {
      if (pubBtn) {
        var gid = pubBtn.getAttribute('data-gal-pub');
        var cur = pubBtn.getAttribute('data-pub') === 'true';
        await api.request('/api/admin/gallery/' + gid, { method: 'PATCH', body: { isPublished: !cur } });
        await loadGallery();
      } else if (delBtn) {
        await api.request('/api/admin/gallery/' + delBtn.getAttribute('data-gal-del'), { method: 'DELETE' });
        await loadGallery();
      }
    } catch (err) {
      api.showFeedback(adminFeedback, 'error', err.message);
    }
  });

  // ---- Testimonials ----
  var createTestimonialForm = document.getElementById('createTestimonialForm');
  var testimonialFormFeedback = document.getElementById('testimonialFormFeedback');
  createTestimonialForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    api.clearFeedback(testimonialFormFeedback);
    var fd = new FormData(createTestimonialForm);
    try {
      await api.request('/api/admin/testimonials', { method: 'POST', body: Object.fromEntries(fd.entries()) });
      createTestimonialForm.reset();
      api.showFeedback(testimonialFormFeedback, 'success', 'Testimonial added and synced to homepage.');
      await loadTestimonials();
    } catch (err) {
      api.showFeedback(testimonialFormFeedback, 'error', err.message);
    }
  });

  document.getElementById('adminTestimonialsBody').addEventListener('click', async function (e) {
    var pubBtn = e.target.closest('[data-testi-pub]');
    var delBtn = e.target.closest('[data-testi-del]');
    try {
      if (pubBtn) {
        var tid = pubBtn.getAttribute('data-testi-pub');
        var cur = pubBtn.getAttribute('data-pub') === 'true';
        await api.request('/api/admin/testimonials/' + tid, { method: 'PATCH', body: { isPublished: !cur } });
        await loadTestimonials();
      } else if (delBtn) {
        await api.request('/api/admin/testimonials/' + delBtn.getAttribute('data-testi-del'), { method: 'DELETE' });
        await loadTestimonials();
      }
    } catch (err) {
      api.showFeedback(adminFeedback, 'error', err.message);
    }
  });

  // ---- Site Stats, Content, Contact ----
  var siteStatsForm = document.getElementById('siteStatsForm');
  var siteStatsFeedback = document.getElementById('siteStatsFeedback');
  siteStatsForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    api.clearFeedback(siteStatsFeedback);
    var fd = new FormData(siteStatsForm);
    try {
      var res = await api.request('/api/admin/site-stats', { method: 'PUT', body: Object.fromEntries(fd.entries()) });
      api.showFeedback(siteStatsFeedback, 'success', res.message || 'Website statistics updated!');
    } catch (err) {
      api.showFeedback(siteStatsFeedback, 'error', err.message);
    }
  });

  var siteContentForm = document.getElementById('siteContentForm');
  var siteContentFeedback = document.getElementById('siteContentFeedback');
  siteContentForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    api.clearFeedback(siteContentFeedback);
    var fd = new FormData(siteContentForm);
    try {
      var res = await api.request('/api/admin/site-content', { method: 'PUT', body: Object.fromEntries(fd.entries()) });
      api.showFeedback(siteContentFeedback, 'success', res.message || 'Website content updated!');
    } catch (err) {
      api.showFeedback(siteContentFeedback, 'error', err.message);
    }
  });

  var contactInfoForm = document.getElementById('contactInfoForm');
  var contactInfoFeedback = document.getElementById('contactInfoFeedback');
  contactInfoForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    api.clearFeedback(contactInfoFeedback);
    var fd = new FormData(contactInfoForm);
    try {
      var res = await api.request('/api/admin/contact-info', { method: 'PUT', body: Object.fromEntries(fd.entries()) });
      api.showFeedback(contactInfoFeedback, 'success', res.message || 'Contact info updated!');
    } catch (err) {
      api.showFeedback(contactInfoFeedback, 'error', err.message);
    }
  });

  // ---- Admissions & Inquiries ----
  document.getElementById('admissionFilter').addEventListener('change', loadAdmissions);
  document.getElementById('adminAdmissionsBody').addEventListener('click', async function (e) {
    var btn = e.target.closest('.adm-save-btn');
    if (!btn) return;
    var row = btn.closest('tr');
    var id = row.getAttribute('data-adm-id');
    var status = row.querySelector('.adm-status-select').value;
    var remarks = row.querySelector('.adm-remarks-input').value.trim();
    try {
      await api.request('/api/admin/admissions/' + id, { method: 'PATCH', body: { status: status, remarks: remarks } });
      api.showFeedback(adminFeedback, 'success', 'Admission application updated.');
      await loadOverview();
    } catch (err) {
      api.showFeedback(adminFeedback, 'error', err.message);
    }
  });

  document.getElementById('adminContactsBody').addEventListener('click', async function (e) {
    var saveBtn = e.target.closest('.cnt-save-btn');
    var delBtn = e.target.closest('.cnt-del-btn');
    var row = e.target.closest('tr');
    if (!row) return;
    var id = row.getAttribute('data-contact-id');
    try {
      if (saveBtn) {
        var status = row.querySelector('.cnt-status-select').value;
        var adminNotes = row.querySelector('.cnt-notes-input').value.trim();
        await api.request('/api/admin/contacts/' + id, { method: 'PATCH', body: { status: status, adminNotes: adminNotes } });
        api.showFeedback(adminFeedback, 'success', 'Inquiry updated.');
        await loadOverview();
      } else if (delBtn) {
        await api.request('/api/admin/contacts/' + id, { method: 'DELETE' });
        await Promise.all([loadContacts(), loadOverview()]);
      }
    } catch (err) {
      api.showFeedback(adminFeedback, 'error', err.message);
    }
  });

  // ---- Staff & Students ----
  var createStaffForm = document.getElementById('createStaffForm');
  var staffCreateFeedback = document.getElementById('staffCreateFeedback');
  createStaffForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    api.clearFeedback(staffCreateFeedback);
    var fd = new FormData(createStaffForm);
    var payload = Object.fromEntries(fd.entries());
    if (!payload.phone) delete payload.phone;
    try {
      await api.request('/api/admin/staff', { method: 'POST', body: payload });
      createStaffForm.reset();
      api.showFeedback(staffCreateFeedback, 'success', 'Staff account created successfully.');
      await Promise.all([loadStaff(), loadOverview()]);
    } catch (err) {
      api.showFeedback(staffCreateFeedback, 'error', err.message);
    }
  });

  document.getElementById('adminStaffBody').addEventListener('click', async function (e) {
    var saveBtn = e.target.closest('.stf-save-btn');
    var toggleBtn = e.target.closest('[data-staff-toggle]');
    try {
      if (saveBtn) {
        var row = saveBtn.closest('tr');
        var id = row.getAttribute('data-staff-id');
        await api.request('/api/admin/staff/' + id, {
          method: 'PATCH',
          body: {
            fullName: row.querySelector('.stf-name-inp').value.trim(),
            department: row.querySelector('.stf-dept-inp').value.trim(),
            designation: row.querySelector('.stf-desig-inp').value.trim()
          }
        });
        api.showFeedback(adminFeedback, 'success', 'Staff details saved (synced to Faculty Directory).');
      } else if (toggleBtn) {
        var sid = toggleBtn.getAttribute('data-staff-toggle');
        var active = toggleBtn.getAttribute('data-active') === 'true';
        await api.request('/api/admin/staff/' + sid, { method: 'PATCH', body: { isActive: !active } });
        await loadStaff();
      }
    } catch (err) {
      api.showFeedback(adminFeedback, 'error', err.message);
    }
  });

  var createStudentForm = document.getElementById('createStudentForm');
  var studentCreateFeedback = document.getElementById('studentCreateFeedback');
  createStudentForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    api.clearFeedback(studentCreateFeedback);
    var fd = new FormData(createStudentForm);
    var payload = Object.fromEntries(fd.entries());
    if (!payload.house) delete payload.house;
    if (!payload.phone) delete payload.phone;
    try {
      await api.request('/api/admin/students', { method: 'POST', body: payload });
      createStudentForm.reset();
      api.showFeedback(studentCreateFeedback, 'success', 'Student account created successfully.');
      await Promise.all([loadStudents(), loadOverview()]);
    } catch (err) {
      api.showFeedback(studentCreateFeedback, 'error', err.message);
    }
  });

  document.getElementById('adminStudentsBody').addEventListener('click', async function (e) {
    var saveBtn = e.target.closest('.stu-save-btn');
    var toggleBtn = e.target.closest('[data-stu-toggle]');
    try {
      if (saveBtn) {
        var row = saveBtn.closest('tr');
        var id = row.getAttribute('data-stu-id');
        var houseVal = row.querySelector('.stu-house-sel').value;
        await api.request('/api/admin/students/' + id, {
          method: 'PATCH',
          body: {
            fullName: row.querySelector('.stu-name-inp').value.trim(),
            classGrade: row.querySelector('.stu-class-sel').value,
            section: row.querySelector('.stu-sec-inp').value.trim(),
            house: houseVal || null
          }
        });
        api.showFeedback(adminFeedback, 'success', 'Student profile updated.');
      } else if (toggleBtn) {
        var tid = toggleBtn.getAttribute('data-stu-toggle');
        var active = toggleBtn.getAttribute('data-active') === 'true';
        await api.request('/api/admin/students/' + tid, { method: 'PATCH', body: { isActive: !active } });
        await loadStudents();
      }
    } catch (err) {
      api.showFeedback(adminFeedback, 'error', err.message);
    }
  });

  var addResultForm = document.getElementById('addResultForm');
  var resultFeedback = document.getElementById('resultFeedback');
  addResultForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    api.clearFeedback(resultFeedback);
    var fd = new FormData(addResultForm);
    try {
      await api.request('/api/admin/results', { method: 'POST', body: Object.fromEntries(fd.entries()) });
      api.showFeedback(resultFeedback, 'success', 'Exam result saved to student record.');
      addResultForm.querySelector('[name="subject"]').value = '';
      addResultForm.querySelector('[name="marksObtained"]').value = '';
      document.getElementById('resPdfUrl').value = '';
      if (resPdfFileInput) resPdfFileInput.value = '';
      if (resPdfStatus) resPdfStatus.textContent = '';
      await loadAdminResults();
    } catch (err) {
      api.showFeedback(resultFeedback, 'error', err.message);
    }
  });

  document.getElementById('adminResultsBody').addEventListener('click', async function (e) {
    var delBtn = e.target.closest('[data-admin-res-del]');
    if (!delBtn) return;
    try {
      await api.request('/api/admin/results/' + delBtn.getAttribute('data-admin-res-del'), { method: 'DELETE' });
      await loadAdminResults();
    } catch (err) {
      api.showFeedback(adminFeedback, 'error', err.message);
    }
  });

  var addAttendanceForm = document.getElementById('addAttendanceForm');
  var attendanceFeedback = document.getElementById('attendanceFeedback');
  addAttendanceForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    api.clearFeedback(attendanceFeedback);
    var fd = new FormData(addAttendanceForm);
    try {
      await api.request('/api/admin/attendance', { method: 'POST', body: Object.fromEntries(fd.entries()) });
      api.showFeedback(attendanceFeedback, 'success', 'Attendance record saved.');
      await loadAdminAttendance();
    } catch (err) {
      api.showFeedback(attendanceFeedback, 'error', err.message);
    }
  });

  var resourcesMgr = window.initResourcesManager({
    api: api,
    apiPrefix: '/api/admin',
    formId: 'createResourceForm',
    feedbackId: 'resourceFormFeedback',
    fileInputId: 'resourceFileInput',
    uploadStatusId: 'resourceUploadStatus',
    urlInputId: 'resourceFileUrl',
    listBodyId: 'adminResourcesBody'
  });

  // Initial Load
  try {
    var ok = await verifyAdmin();
    if (!ok) return;
    await Promise.all([
      loadOverview(),
      loadNotices(),
      loadAdmissions(),
      loadContacts(),
      loadStudents(),
      loadStaff(),
      loadSiteStats(),
      loadSiteContent(),
      loadContactInfo(),
      loadTestimonials(),
      loadGallery(),
      loadAdminResults(),
      loadAdminAttendance(),
      resourcesMgr.loadResources()
    ]);
  } catch (err) {
    if (err.status === 401 || err.status === 403) {
      api.clearSession();
      window.location.replace('admin-login.html');
      return;
    }
    api.showFeedback(adminFeedback, 'error', err.message || 'Unable to load admin console.');
  }
});
