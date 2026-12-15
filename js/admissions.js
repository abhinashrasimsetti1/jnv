document.addEventListener('DOMContentLoaded', function () {
  var api = window.jnvApi;
  if (!api) return;

  var admissionForm = document.getElementById('admissionForm');
  var admissionFeedback = document.getElementById('admissionFeedback');
  var statusTrackForm = document.getElementById('statusTrackForm');
  var trackFeedback = document.getElementById('trackFeedback');
  var statusResultBox = document.getElementById('statusResultBox');

  if (admissionForm) {
    admissionForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      api.clearFeedback(admissionFeedback);
      var btn = admissionForm.querySelector('button[type="submit"]');
      var orig = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = 'Submitting... <i class="fas fa-spinner fa-spin"></i>';

      var fd = new FormData(admissionForm);
      var payload = Object.fromEntries(fd.entries());

      try {
        var res = await api.request('/api/public/admissions', {
          method: 'POST',
          body: payload
        });
        var ref = res.application && res.application.reference_id ? res.application.reference_id : '';
        api.showFeedback(
          admissionFeedback,
          'success',
          'Application submitted! Your Reference ID is ' + ref + '. Please save it to track your status.'
        );
        var refInput = document.getElementById('trackRef');
        var dobInput = document.getElementById('trackDob');
        if (refInput && ref) refInput.value = ref;
        if (dobInput && payload.dob) dobInput.value = payload.dob;
        admissionForm.reset();
      } catch (err) {
        api.showFeedback(admissionFeedback, 'error', err.message || 'Unable to submit application.');
      } finally {
        btn.disabled = false;
        btn.innerHTML = orig;
      }
    });
  }

  if (statusTrackForm) {
    statusTrackForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      api.clearFeedback(trackFeedback);
      statusResultBox.classList.remove('show');
      statusResultBox.innerHTML = '';

      var ref = document.getElementById('trackRef').value.trim().toUpperCase();
      var dob = document.getElementById('trackDob').value.trim();

      var btn = statusTrackForm.querySelector('button[type="submit"]');
      var orig = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = 'Checking... <i class="fas fa-spinner fa-spin"></i>';

      try {
        var data = await api.request(
          '/api/public/admissions/status?referenceId=' + encodeURIComponent(ref) + '&dob=' + encodeURIComponent(dob)
        );
        var app = data.application;
        var statusLabel = String(app.status || '').replace(/_/g, ' ');
        statusResultBox.innerHTML =
          '<div class="status-row"><strong>Reference ID</strong><span>' + api.escapeHtml(app.reference_id) + '</span></div>' +
          '<div class="status-row"><strong>Applicant</strong><span>' + api.escapeHtml(app.student_name) + '</span></div>' +
          '<div class="status-row"><strong>Class</strong><span>' + api.escapeHtml(app.applying_class) + '</span></div>' +
          '<div class="status-row"><strong>Location</strong><span>' + api.escapeHtml(app.district + ', ' + app.state) + '</span></div>' +
          '<div class="status-row"><strong>Status</strong><span class="status-pill status-' + api.escapeHtml(app.status) + '">' + api.escapeHtml(statusLabel) + '</span></div>' +
          '<div class="status-row"><strong>Remarks</strong><span>' + api.escapeHtml(app.remarks || 'Pending review by Admission Cell') + '</span></div>' +
          '<div class="status-row"><strong>Submitted On</strong><span>' + api.escapeHtml(api.formatDate(app.created_at)) + '</span></div>';
        statusResultBox.classList.add('show');
      } catch (err) {
        api.showFeedback(trackFeedback, 'error', err.message || 'Application not found.');
      } finally {
        btn.disabled = false;
        btn.innerHTML = orig;
      }
    });
  }
});
