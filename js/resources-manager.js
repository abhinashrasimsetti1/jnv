(function (global) {
  function initResourcesManager(opts) {
    var api = opts.api;
    var apiPrefix = opts.apiPrefix; // '/api/admin' or '/api/staff'
    var form = document.getElementById(opts.formId);
    var feedback = document.getElementById(opts.feedbackId);
    var fileInput = document.getElementById(opts.fileInputId);
    var uploadStatus = document.getElementById(opts.uploadStatusId);
    var urlInput = document.getElementById(opts.urlInputId);
    var listBody = document.getElementById(opts.listBodyId);

    async function loadResources() {
      if (!listBody) return;
      var data = await api.request(apiPrefix + '/resources');
      var list = data.resources || [];
      if (!list.length) {
        listBody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--text-light);">No academic resources uploaded yet.</td></tr>';
        return;
      }
      listBody.innerHTML = list.map(function (r) {
        return (
          '<tr>' +
            '<td><strong>' + api.escapeHtml(r.title) + '</strong>' + (r.subject ? '<br><small>' + api.escapeHtml(r.subject) + '</small>' : '') + '</td>' +
            '<td>' + api.escapeHtml(r.class_grade) + '</td>' +
            '<td><span class="notice-cat-badge">' + api.escapeHtml(r.resource_type) + '</span></td>' +
            '<td><a class="notice-link" style="margin-top:0;" href="' + api.escapeHtml(r.file_url) + '" target="_blank" rel="noopener noreferrer"><i class="fas fa-download"></i> View</a></td>' +
            '<td><button type="button" class="btn btn-danger btn-sm" data-resource-del="' + api.escapeHtml(r.id) + '">Delete</button></td>' +
          '</tr>'
        );
      }).join('');
    }

    if (fileInput) {
      fileInput.addEventListener('change', async function () {
        var file = fileInput.files && fileInput.files[0];
        if (!file) return;
        if (uploadStatus) uploadStatus.textContent = 'Uploading...';
        try {
          var uploaded = await api.uploadFile(apiPrefix + '/upload', file, 'resources');
          if (urlInput) urlInput.value = uploaded.file.url;
          if (uploadStatus) uploadStatus.textContent = 'Uploaded!';
        } catch (err) {
          if (uploadStatus) uploadStatus.textContent = err.message || 'Upload failed';
        }
      });
    }

    if (form) {
      form.addEventListener('submit', async function (e) {
        e.preventDefault();
        api.clearFeedback(feedback);
        var fd = new FormData(form);
        var payload = Object.fromEntries(fd.entries());
        try {
          await api.request(apiPrefix + '/resources', {
            method: 'POST',
            body: payload
          });
          form.reset();
          if (uploadStatus) uploadStatus.textContent = '';
          api.showFeedback(feedback, 'success', 'Academic resource published to Downloads.');
          await loadResources();
        } catch (err) {
          api.showFeedback(feedback, 'error', err.message || 'Unable to publish resource.');
        }
      });
    }

    if (listBody) {
      listBody.addEventListener('click', async function (e) {
        var btn = e.target.closest('[data-resource-del]');
        if (!btn) return;
        try {
          await api.request(apiPrefix + '/resources/' + btn.getAttribute('data-resource-del'), { method: 'DELETE' });
          await loadResources();
        } catch (err) {
          api.showFeedback(feedback, 'error', err.message);
        }
      });
    }

    return { loadResources: loadResources };
  }

  global.initResourcesManager = initResourcesManager;
})(window);
