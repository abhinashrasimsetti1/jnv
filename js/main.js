document.addEventListener('DOMContentLoaded', function() {

  // Scroll indicator
  var indicator = document.getElementById('scrollIndicator');
  if (indicator) {
    window.addEventListener('scroll', function() {
      var s = document.body.scrollTop || document.documentElement.scrollTop;
      var h = document.documentElement.scrollHeight - document.documentElement.clientHeight;
      indicator.style.width = h > 0 ? (s / h) * 100 + '%' : '0%';
    });
  }

  // Header & Back to Top
  var header = document.getElementById('header');
  var backTop = document.getElementById('backTop');
  window.addEventListener('scroll', function() {
    if (header) {
      if (window.scrollY > 80) { header.classList.add('scrolled'); } else { header.classList.remove('scrolled'); }
    }
    if (backTop) {
      if (window.scrollY > 500) { backTop.classList.add('visible'); } else { backTop.classList.remove('visible'); }
    }
  });
  if (backTop) {
    backTop.addEventListener('click', function() { window.scrollTo({ top: 0, behavior: 'smooth' }); });
  }

  // Hamburger
  var hamburger = document.getElementById('hamburger');
  var navMenu = document.getElementById('navMenu');
  if (hamburger && navMenu) {
    hamburger.addEventListener('click', function() {
      this.classList.toggle('active');
      navMenu.classList.toggle('active');
    });

    document.querySelectorAll('.nav-link').forEach(function(link) {
      link.addEventListener('click', function() {
        document.querySelectorAll('.nav-link').forEach(function(l) { l.classList.remove('active'); });
        this.classList.add('active');
        navMenu.classList.remove('active');
        hamburger.classList.remove('active');
      });
    });
  }

  // Smooth scroll
  document.querySelectorAll('a[href^="#"]').forEach(function(a) {
    a.addEventListener('click', function(e) {
      var targetSelector = this.getAttribute('href');
      if (!targetSelector || targetSelector === '#') return;
      var t = document.querySelector(targetSelector);
      if (t) { e.preventDefault(); t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    });
  });

  // ---- ANIMATED COUNTERS ----
  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }

  function animateCounters() {
    document.querySelectorAll('[data-count]').forEach(function(el) {
      if (el.dataset.counted) return;
      var rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight - 80 && rect.bottom > 0) {
        el.dataset.counted = 'true';
        var target = parseInt(el.getAttribute('data-count'), 10);
        var duration = 1800;
        var start = null;
        function step(ts) {
          if (!start) start = ts;
          var p = Math.min((ts - start) / duration, 1);
          el.textContent = Math.round(easeOutCubic(p) * target);
          if (p < 1) { requestAnimationFrame(step); } else { el.textContent = target; }
        }
        requestAnimationFrame(step);
      }
    });
  }
  window.addEventListener('scroll', animateCounters);
  animateCounters();

  // ---- SCROLL REVEAL ----
  if ('IntersectionObserver' in window) {
    var revealObs = new IntersectionObserver(function(entries) {
      entries.forEach(function(e) {
        if (e.isIntersecting) { e.target.classList.add('visible'); revealObs.unobserve(e.target); }
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
    document.querySelectorAll('.reveal').forEach(function(el) { revealObs.observe(el); });

    var tlObs = new IntersectionObserver(function(entries) {
      entries.forEach(function(e) {
        if (e.isIntersecting) { e.target.classList.add('revealed'); tlObs.unobserve(e.target); }
      });
    }, { threshold: 0.3 });
    document.querySelectorAll('.tl-item').forEach(function(el) { tlObs.observe(el); });

    document.querySelectorAll('.acad-card, .ach-card, .cs-item, .cs-featured, .pillar-card').forEach(function(card) {
      card.style.opacity = '0';
      card.style.transform = 'translateY(24px)';
      var obs = new IntersectionObserver(function(entries) {
        if (entries[0].isIntersecting) {
          card.style.opacity = '1';
          card.style.transform = 'translateY(0)';
          card.style.transition = 'all 0.6s cubic-bezier(0.22, 1, 0.36, 1)';
          obs.unobserve(card);
        }
      }, { threshold: 0.1 });
      obs.observe(card);
    });
  }

  // ---- TESTIMONIALS FLOAT (duplicate for seamless loop) ----
  var testiTrack = document.getElementById('testiTrack');
  if (testiTrack) {
    var cards = testiTrack.querySelectorAll('.testi-float-card');
    if (cards.length > 0) {
      var clone = testiTrack.innerHTML;
      testiTrack.innerHTML = clone + clone;
    }
  }

  // ---- PARALLAX HOVER ON HERO ----
  window.addEventListener('mousemove', function(e) {
    var circles = document.querySelectorAll('.hero-circle');
    if (!circles.length) return;
    var x = e.clientX / window.innerWidth;
    var y = e.clientY / window.innerHeight;
    circles.forEach(function(c, i) {
      var s = (i + 1) * 6;
      c.style.transform = 'translate(' + (x * s - s / 2) + 'px, ' + (y * s - s / 2) + 'px)';
    });
  });

  // ---- DYNAMIC SITE STATS & CAMPUS GALLERY ----
  var galleryGrid = document.getElementById('galleryGrid');
  var galleryFilters = document.getElementById('galleryFilters');
  var allGalleryPhotos = [];

  function applyStatCounter(id, value) {
    var el = document.getElementById(id);
    if (!el || value === undefined || value === null) return;
    el.setAttribute('data-count', String(value));
    if (el.dataset.counted) {
      el.textContent = String(value);
    }
  }

  function renderGallery(category) {
    if (!galleryGrid || !window.jnvApi) return;
    var filtered = category
      ? allGalleryPhotos.filter(function(p) { return p.category === category; })
      : allGalleryPhotos;
    if (!filtered.length) {
      galleryGrid.innerHTML = '<div class="notice-empty" style="grid-column:1/-1;">No photos uploaded in this category yet.</div>';
      return;
    }
    galleryGrid.innerHTML = filtered.map(function(p) {
      return (
        '<article class="jnv-gallery-card" data-photo-id="' + window.jnvApi.escapeHtml(p.id) + '">' +
          '<img class="jnv-gallery-thumb" src="' + window.jnvApi.escapeHtml(p.image_url) + '" alt="' + window.jnvApi.escapeHtml(p.title) + '" loading="lazy">' +
          '<div class="jnv-gallery-body">' +
            '<span class="notice-cat-badge">' + window.jnvApi.escapeHtml(p.category) + '</span>' +
            '<h4>' + window.jnvApi.escapeHtml(p.title) + '</h4>' +
            (p.caption ? '<p>' + window.jnvApi.escapeHtml(p.caption) + '</p>' : '') +
          '</div>' +
        '</article>'
      );
    }).join('');
  }

  function applySiteContentAndContact(content, contactInfo) {
    if (content) {
      document.querySelectorAll('[data-site-field]').forEach(function(el) {
        var key = el.getAttribute('data-site-field');
        if (content[key] !== undefined && content[key] !== null && String(content[key]).trim() !== '') {
          el.textContent = content[key];
        }
      });
      var heroBgPhoto = document.getElementById('heroBgPhoto');
      if (heroBgPhoto && content.heroBgUrl) {
        heroBgPhoto.src = content.heroBgUrl;
      }
    }
    if (contactInfo) {
      document.querySelectorAll('[data-contact-field]').forEach(function(el) {
        var key = el.getAttribute('data-contact-field');
        if (contactInfo[key]) {
          el.textContent = contactInfo[key];
        }
      });
      document.querySelectorAll('[data-social-field]').forEach(function(el) {
        var key = el.getAttribute('data-social-field');
        var url = contactInfo[key];
        if (url && url.trim()) {
          el.href = url.trim();
          el.target = '_blank';
          el.rel = 'noopener noreferrer';
        }
      });
    }
  }

  function renderTestimonials(list) {
    if (!testiTrack || !window.jnvApi || !list || !list.length) return;
    var cardsHtml = list.map(function(t) {
      var initial = (t.name || 'N').trim().charAt(0).toUpperCase();
      return (
        '<div class="testi-float-card">' +
          '<div class="tfc-icon">' + window.jnvApi.escapeHtml(initial) + '</div>' +
          '<div class="tfc-text">' +
            '<p>"' + window.jnvApi.escapeHtml(t.quote) + '"</p>' +
            '<strong>' + window.jnvApi.escapeHtml(t.name) + '</strong>' +
            '<span>' + window.jnvApi.escapeHtml(t.role_label) + '</span>' +
          '</div>' +
        '</div>'
      );
    }).join('');
    testiTrack.innerHTML = cardsHtml + cardsHtml;
  }

  async function loadSiteData() {
    if (!window.jnvApi) return;
    try {
      var data = await window.jnvApi.request('/api/public/site-data');
      applySiteContentAndContact(data.siteContent, data.contactInfo);

      var st = data.campusStats;
      if (st) {
        var badgeEl = document.getElementById('heroBadgeText');
        if (badgeEl && st.heroBadge) badgeEl.textContent = st.heroBadge;

        applyStatCounter('statStudentsCard', st.studentsCount);
        applyStatCounter('statTeachersCard', st.teachersCount);
        applyStatCounter('statPassCard', st.passRate);
        applyStatCounter('statAcresCard', st.campusAcres);
        applyStatCounter('statStudentsBar', st.studentsCount);
        applyStatCounter('statTeachersBar', st.teachersCount);
        applyStatCounter('statLegacyBar', st.legacyYears);
        applyStatCounter('statPassBar', st.passRate);

        var heroMap = {
          statStudentsHero: st.studentsCount + '+',
          statTeachersHero: st.teachersCount + '+',
          statPassHero: st.passRate + '%',
          statLegacyHero: st.legacyYears + '+'
        };
        Object.keys(heroMap).forEach(function(id) {
          var el = document.getElementById(id);
          if (el) el.textContent = heroMap[id];
        });
        animateCounters();
      }
      if (galleryGrid) {
        allGalleryPhotos = data.gallery || [];
        renderGallery('');
      }
      if (data.testimonials && data.testimonials.length) {
        renderTestimonials(data.testimonials);
      }
    } catch (_err) {
      // Keep default HTML values when database isn't available
    }
  }

  if (galleryFilters) {
    galleryFilters.addEventListener('click', function(e) {
      var btn = e.target.closest('[data-gallery-cat]');
      if (!btn) return;
      galleryFilters.querySelectorAll('.notice-filter-btn').forEach(function(b) { b.classList.remove('active'); });
      btn.classList.add('active');
      renderGallery(btn.getAttribute('data-gallery-cat') || '');
    });
  }

  var lightbox = document.getElementById('galleryLightbox');
  var lightboxClose = document.getElementById('lightboxClose');
  if (galleryGrid && lightbox) {
    galleryGrid.addEventListener('click', function(e) {
      var card = e.target.closest('[data-photo-id]');
      if (!card) return;
      var pid = card.getAttribute('data-photo-id');
      var photo = allGalleryPhotos.find(function(item) { return String(item.id) === String(pid); });
      if (!photo) return;
      document.getElementById('lightboxImg').src = photo.image_url;
      document.getElementById('lightboxImg').alt = photo.title;
      document.getElementById('lightboxCat').textContent = photo.category;
      document.getElementById('lightboxTitle').textContent = photo.title;
      document.getElementById('lightboxDesc').textContent = photo.caption || '';
      lightbox.classList.add('open');
    });
    if (lightboxClose) {
      lightboxClose.addEventListener('click', function() { lightbox.classList.remove('open'); });
    }
    lightbox.addEventListener('click', function(e) {
      if (e.target === lightbox) lightbox.classList.remove('open');
    });
  }

  loadSiteData();

  // ---- PUBLIC NOTICES & FLASH NEWS TICKER (Dynamic from Express + Supabase) ----
  var noticesList = document.getElementById('noticesList');
  var noticeFilters = document.getElementById('noticeFilters');
  var flashTickerTrack = document.getElementById('flashTickerTrack');

  function renderFlashTicker(notices) {
    if (!flashTickerTrack || !window.jnvApi) return;
    if (!notices || !notices.length) {
      flashTickerTrack.innerHTML = '<a class="flash-ticker-item" href="#notices">Welcome to Jawahar Navodaya Vidyalaya, Peddapuram — Check Admissions &amp; Notices.</a>';
      return;
    }
    var itemsHtml = notices.map(function(n) {
      var href = n.attachment_url ? window.jnvApi.escapeHtml(n.attachment_url) : '#notices';
      var extraAttr = n.attachment_url ? ' target="_blank" rel="noopener noreferrer"' : '';
      return (
        '<a class="flash-ticker-item" href="' + href + '"' + extraAttr + '>' +
          '<span class="flash-ticker-badge">' + window.jnvApi.escapeHtml(n.category) + '</span>' +
          window.jnvApi.escapeHtml(n.title) +
        '</a>'
      );
    }).join('');
    flashTickerTrack.innerHTML = itemsHtml + itemsHtml;
  }

  async function loadPublicNotices(category) {
    if (!noticesList || !window.jnvApi) return;
    noticesList.innerHTML = '<div class="notice-empty">Loading latest notices...</div>';
    try {
      var qs = category ? '?category=' + encodeURIComponent(category) : '';
      var data = await window.jnvApi.request('/api/public/notices' + qs);
      var notices = data.notices || [];
      if (!category) {
        renderFlashTicker(notices);
      }
      if (!notices.length) {
        noticesList.innerHTML = '<div class="notice-empty">No announcements published in this category yet.</div>';
        return;
      }
      noticesList.innerHTML = notices.map(function(n) {
        var pinBadge = n.is_pinned ? '<span class="notice-pin-badge"><i class="fas fa-thumbtack"></i> Pinned</span>' : '';
        var att = n.attachment_url
          ? '<a class="notice-link" href="' + window.jnvApi.escapeHtml(n.attachment_url) + '" target="_blank" rel="noopener noreferrer"><i class="fas fa-paperclip"></i> View Circular</a>'
          : '';
        return (
          '<article class="notice-item">' +
            '<div class="notice-main">' +
              '<span class="notice-date">' + window.jnvApi.escapeHtml(window.jnvApi.formatDate(n.created_at)) + '</span>' +
              '<div class="notice-content">' +
                '<div class="notice-meta">' +
                  '<span class="notice-cat-badge">' + window.jnvApi.escapeHtml(n.category) + '</span>' +
                  pinBadge +
                '</div>' +
                '<h4>' + window.jnvApi.escapeHtml(n.title) + '</h4>' +
                '<p>' + window.jnvApi.escapeHtml(n.content) + '</p>' +
                att +
              '</div>' +
            '</div>' +
          '</article>'
        );
      }).join('');
    } catch (err) {
      noticesList.innerHTML = '<div class="notice-empty">' + window.jnvApi.escapeHtml(err.message || 'Unable to load notices right now.') + '</div>';
    }
  }

  if (noticesList) {
    loadPublicNotices('');
  }

  if (noticeFilters) {
    noticeFilters.addEventListener('click', function(e) {
      var btn = e.target.closest('.notice-filter-btn');
      if (!btn) return;
      noticeFilters.querySelectorAll('.notice-filter-btn').forEach(function(b) { b.classList.remove('active'); });
      btn.classList.add('active');
      loadPublicNotices(btn.getAttribute('data-category') || '');
    });
  }

  // ---- CONTACT FORM (Real Backend Submission) ----
  var contactForm = document.getElementById('contactForm');
  var contactFeedback = document.getElementById('contactFeedback');
  if (contactForm && window.jnvApi) {
    contactForm.addEventListener('submit', async function(e) {
      e.preventDefault();
      window.jnvApi.clearFeedback(contactFeedback);
      var btn = this.querySelector('button[type="submit"]');
      var orig = btn.innerHTML;
      btn.innerHTML = 'Sending... <i class="fas fa-spinner fa-spin"></i>';
      btn.disabled = true;

      var formData = new FormData(contactForm);
      var payload = {
        name: String(formData.get('name') || '').trim(),
        email: String(formData.get('email') || '').trim(),
        subject: String(formData.get('subject') || '').trim(),
        message: String(formData.get('message') || '').trim()
      };

      try {
        var res = await window.jnvApi.request('/api/public/contact', {
          method: 'POST',
          body: payload
        });
        window.jnvApi.showFeedback(contactFeedback, 'success', res.message || 'Message sent successfully!');
        contactForm.reset();
      } catch (err) {
        window.jnvApi.showFeedback(contactFeedback, 'error', err.message || 'Could not send message.');
      } finally {
        btn.innerHTML = orig;
        btn.disabled = false;
      }
    });
  }

});
