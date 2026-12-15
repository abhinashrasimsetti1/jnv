document.addEventListener('DOMContentLoaded', async function () {
  var api = window.jnvApi;
  if (!api) return;

  var portalRole = document.body.getAttribute('data-portal-role'); // 'student' | 'staff' | 'admin'
  var portalDestMap = {
    admin: 'admin-portal.html',
    staff: 'staff-portal.html',
    student: 'student-portal.html'
  };
  var portalDest = portalDestMap[portalRole] || 'student-portal.html';

  // Always require explicit credentials on the login page (never auto-redirect)
  // and clear any previous session when landing on a login screen.
  api.clearSession();

  // Toggle password visibility
  document.querySelectorAll('.password-toggle').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var targetId = btn.getAttribute('data-target');
      var input = document.getElementById(targetId);
      if (!input) return;
      var isHidden = input.type === 'password';
      input.type = isHidden ? 'text' : 'password';
      var icon = btn.querySelector('i');
      if (icon) {
        icon.className = isHidden ? 'fas fa-eye-slash' : 'fas fa-eye';
      }
    });
  });

  // Tab switching (e.g., Admin Sign In vs First-Time Setup)
  var tabButtons = document.querySelectorAll('.auth-tab');
  var tabPanels = document.querySelectorAll('.auth-panel');
  tabButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var target = btn.getAttribute('data-tab');
      tabButtons.forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      tabPanels.forEach(function (p) {
        p.style.display = p.id === target ? 'block' : 'none';
      });
    });
  });

  // Login Form
  var loginForm = document.getElementById('loginForm');
  var loginFeedback = document.getElementById('loginFeedback');
  if (loginForm) {
    loginForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      api.clearFeedback(loginFeedback);
      var btn = loginForm.querySelector('button[type="submit"]');
      var orig = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = 'Signing in... <i class="fas fa-spinner fa-spin"></i>';

      var fd = new FormData(loginForm);
      try {
        var res = await api.request('/api/auth/login', {
          method: 'POST',
          body: {
            email: String(fd.get('email') || '').trim(),
            password: String(fd.get('password') || ''),
            portalRole: portalRole
          }
        });
        api.setSession({
          accessToken: res.accessToken,
          refreshToken: res.refreshToken,
          profile: res.profile
        });
        window.location.href = portalDest;
      } catch (err) {
        api.showFeedback(loginFeedback, 'error', err.message || 'Sign in failed.');
      } finally {
        btn.disabled = false;
        btn.innerHTML = orig;
      }
    });
  }

  // Admin First-Time Setup Form
  var adminSetupForm = document.getElementById('adminSetupForm');
  var adminSetupFeedback = document.getElementById('adminSetupFeedback');
  if (adminSetupForm) {
    adminSetupForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      api.clearFeedback(adminSetupFeedback);
      var btn = adminSetupForm.querySelector('button[type="submit"]');
      var orig = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = 'Creating Admin... <i class="fas fa-spinner fa-spin"></i>';

      var fd = new FormData(adminSetupForm);
      var payload = Object.fromEntries(fd.entries());
      if (!payload.phone) delete payload.phone;

      try {
        var res = await api.request('/api/auth/register-admin', {
          method: 'POST',
          body: payload
        });
        api.showFeedback(adminSetupFeedback, 'success', res.message || 'Admin account created! Switch to Sign In.');
        adminSetupForm.reset();
      } catch (err) {
        api.showFeedback(adminSetupFeedback, 'error', err.message || 'Admin setup failed.');
      } finally {
        btn.disabled = false;
        btn.innerHTML = orig;
      }
    });
  }
});
