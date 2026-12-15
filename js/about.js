document.addEventListener('DOMContentLoaded', async function () {
  var api = window.jnvApi;
  var grid = document.getElementById('facultyDirectoryGrid');
  if (!api || !grid) return;

  try {
    var data = await api.request('/api/public/faculty');
    var list = data.faculty || [];
    if (!list.length) {
      grid.innerHTML = '<div class="notice-empty" style="grid-column:1/-1;">Faculty profiles added by the administrator will appear here automatically.</div>';
      return;
    }
    grid.innerHTML = list.map(function (f) {
      var initial = (f.full_name || 'F').trim().charAt(0).toUpperCase();
      return (
        '<article class="faculty-card">' +
          '<div class="faculty-avatar">' + api.escapeHtml(initial) + '</div>' +
          '<div class="faculty-info">' +
            '<h4>' + api.escapeHtml(f.full_name) + '</h4>' +
            '<p>' + api.escapeHtml(f.designation || 'Faculty') + (f.department ? ' · ' + api.escapeHtml(f.department) : '') + '</p>' +
          '</div>' +
        '</article>'
      );
    }).join('');
  } catch (err) {
    grid.innerHTML = '<div class="notice-empty" style="grid-column:1/-1;">' + api.escapeHtml(err.message || 'Unable to load faculty directory.') + '</div>';
  }
});
