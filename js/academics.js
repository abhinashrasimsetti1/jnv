document.addEventListener('DOMContentLoaded', function () {
  var api = window.jnvApi;
  if (!api) return;

  var listEl = document.getElementById('resourcesList');
  var classFilter = document.getElementById('resClassFilter');
  var typeFilter = document.getElementById('resTypeFilter');
  if (!listEl) return;

  async function loadResources() {
    listEl.innerHTML = '<div class="notice-empty">Loading academic downloads...</div>';
    var cg = classFilter ? classFilter.value : '';
    var rt = typeFilter ? typeFilter.value : '';
    var params = [];
    if (cg) params.push('classGrade=' + encodeURIComponent(cg));
    if (rt) params.push('resourceType=' + encodeURIComponent(rt));
    var qs = params.length ? '?' + params.join('&') : '';

    try {
      var data = await api.request('/api/public/resources' + qs);
      var resources = data.resources || [];
      if (!resources.length) {
        listEl.innerHTML = '<div class="notice-empty">No study materials, syllabus, or timetables uploaded in this filter yet.</div>';
        return;
      }
      listEl.innerHTML = resources.map(function (r) {
        var sub = r.subject ? ' · ' + api.escapeHtml(r.subject) : '';
        return (
          '<article class="notice-item">' +
            '<div class="notice-main">' +
              '<span class="notice-date">' + api.escapeHtml(r.class_grade) + '</span>' +
              '<div class="notice-content">' +
                '<div class="notice-meta"><span class="notice-cat-badge">' + api.escapeHtml(r.resource_type) + '</span></div>' +
                '<h4>' + api.escapeHtml(r.title) + '</h4>' +
                '<p>Published ' + api.escapeHtml(api.formatDate(r.created_at)) + sub + '</p>' +
                '<a class="notice-link" href="' + api.escapeHtml(r.file_url) + '" target="_blank" rel="noopener noreferrer"><i class="fas fa-download"></i> Download File</a>' +
              '</div>' +
            '</div>' +
          '</article>'
        );
      }).join('');
    } catch (err) {
      listEl.innerHTML = '<div class="notice-empty">' + api.escapeHtml(err.message || 'Unable to load resources.') + '</div>';
    }
  }

  if (classFilter) classFilter.addEventListener('change', loadResources);
  if (typeFilter) typeFilter.addEventListener('change', loadResources);
  loadResources();
});
