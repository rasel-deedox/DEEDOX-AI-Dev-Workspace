(function () {
  var STORAGE_KEY = 'deedox_docs_access_config';
  var ADMIN_AUTH_KEY = 'deedox_docs_admin_unlocked';
  var VALID_PINS = ['2525', 'deedox2026'];

  var defaultConfig = {
    visible: true,
    scheduleEnabled: false,
    startDateTime: '',
    endDateTime: '',
    durationHours: 0,
    durationSetAt: '',
    overrideMode: 'none'
  };

  function loadConfig() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return Object.assign({}, defaultConfig);
      return Object.assign({}, defaultConfig, JSON.parse(raw));
    } catch (e) {
      return Object.assign({}, defaultConfig);
    }
  }

  function saveConfig(cfg) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
    } catch (e) {
      // ignore storage errors
    }
  }

  function isAdminUnlocked() {
    try {
      return localStorage.getItem(ADMIN_AUTH_KEY) === 'true';
    } catch (e) {
      return false;
    }
  }

  function setAdminUnlocked(val) {
    try {
      if (val) {
        localStorage.setItem(ADMIN_AUTH_KEY, 'true');
      } else {
        localStorage.removeItem(ADMIN_AUTH_KEY);
      }
    } catch (e) {
      // ignore
    }
  }

  function evaluateAccess(cfg) {
    if (cfg.overrideMode && cfg.overrideMode !== 'none') {
      return { allowed: true, reason: 'Override active: ' + cfg.overrideMode.replace('_', ' ') };
    }
    if (!cfg.visible) {
      return { allowed: false, reason: 'Public access is currently disabled by an administrator.' };
    }
    if (cfg.scheduleEnabled) {
      var now = Date.now();
      if (cfg.durationHours > 0 && cfg.durationSetAt) {
        var startMs = Date.parse(cfg.durationSetAt);
        var endMs = startMs + cfg.durationHours * 3600 * 1000;
        if (now < startMs || now > endMs) {
          return {
            allowed: false,
            reason: 'Scheduled duration window (' + cfg.durationHours + 'h) has expired.'
          };
        }
      }
      if (cfg.startDateTime) {
        var sMs = Date.parse(cfg.startDateTime);
        if (!isNaN(sMs) && now < sMs) {
          return {
            allowed: false,
            reason: 'Scheduled to open on ' + new Date(sMs).toLocaleString() + '.'
          };
        }
      }
      if (cfg.endDateTime) {
        var eMs = Date.parse(cfg.endDateTime);
        if (!isNaN(eMs) && now > eMs) {
          return {
            allowed: false,
            reason: 'Scheduled availability ended on ' + new Date(eMs).toLocaleString() + '.'
          };
        }
      }
    }
    return { allowed: true, reason: 'Publicly available' };
  }

  function renderAccessState() {
    var cfg = loadConfig();
    var unlocked = isAdminUnlocked();
    var status = evaluateAccess(cfg);

    var docsShell = document.getElementById('docsMainShell');
    var lockedCard = document.getElementById('docsLockedCard');
    var lockedReason = document.getElementById('docsLockedReason');
    var statusBadge = document.getElementById('docsStatusBadge');
    var adminPanel = document.getElementById('docsAdminPanel');
    var adminToggleBtn = document.getElementById('docsAdminToggleBtn');

    if (statusBadge) {
      if (status.allowed) {
        statusBadge.textContent = cfg.overrideMode !== 'none'
          ? 'LIVE OVERRIDE (' + cfg.overrideMode.toUpperCase().replace('_', ' ') + ')'
          : 'PUBLIC LIVE';
        statusBadge.style.background = 'rgba(16, 185, 129, 0.14)';
        statusBadge.style.color = '#10B981';
        statusBadge.style.borderColor = 'rgba(16, 185, 129, 0.35)';
      } else {
        statusBadge.textContent = '403 RESTRICTED';
        statusBadge.style.background = 'rgba(239, 68, 68, 0.14)';
        statusBadge.style.color = '#EF4444';
        statusBadge.style.borderColor = 'rgba(239, 68, 68, 0.35)';
      }
    }

    if (status.allowed) {
      if (docsShell) docsShell.style.display = 'grid';
      if (lockedCard) lockedCard.style.display = 'none';
    } else {
      if (docsShell) docsShell.style.display = 'none';
      if (lockedCard) lockedCard.style.display = 'block';
      if (lockedReason) lockedReason.textContent = status.reason;
    }

    if (adminToggleBtn) {
      adminToggleBtn.textContent = unlocked ? 'Admin Controls (Unlocked)' : 'Admin Access';
    }

    if (adminPanel) {
      var authBox = document.getElementById('adminPinBox');
      var controlsBox = document.getElementById('adminControlsBox');
      if (unlocked) {
        if (authBox) authBox.style.display = 'none';
        if (controlsBox) controlsBox.style.display = 'block';
        syncAdminInputs(cfg);
      } else {
        if (authBox) authBox.style.display = 'block';
        if (controlsBox) controlsBox.style.display = 'none';
      }
    }
  }

  function syncAdminInputs(cfg) {
    var visCheck = document.getElementById('adminDocsVisible');
    var schedCheck = document.getElementById('adminScheduleEnabled');
    var startInput = document.getElementById('adminStartTime');
    var endInput = document.getElementById('adminEndTime');
    var durSelect = document.getElementById('adminDurationHours');
    var overrideSelect = document.getElementById('adminOverrideMode');

    if (visCheck) visCheck.checked = !!cfg.visible;
    if (schedCheck) schedCheck.checked = !!cfg.scheduleEnabled;
    if (startInput) startInput.value = cfg.startDateTime || '';
    if (endInput) endInput.value = cfg.endDateTime || '';
    if (durSelect) durSelect.value = String(cfg.durationHours || 0);
    if (overrideSelect) overrideSelect.value = cfg.overrideMode || 'none';
  }

  function initAdminEvents() {
    var toggleBtn = document.getElementById('docsAdminToggleBtn');
    var lockedUnlockBtn = document.getElementById('lockedAdminUnlockBtn');
    var adminPanel = document.getElementById('docsAdminPanel');
    var closeAdminBtn = document.getElementById('closeAdminPanelBtn');

    function openPanel() {
      if (adminPanel) {
        adminPanel.style.display = 'block';
        adminPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }

    if (toggleBtn) {
      toggleBtn.addEventListener('click', function () {
        if (!adminPanel) return;
        adminPanel.style.display = adminPanel.style.display === 'none' ? 'block' : 'none';
      });
    }
    if (lockedUnlockBtn) {
      lockedUnlockBtn.addEventListener('click', openPanel);
    }
    if (closeAdminBtn) {
      closeAdminBtn.addEventListener('click', function () {
        if (adminPanel) adminPanel.style.display = 'none';
      });
    }

    var pinBtn = document.getElementById('adminPinSubmitBtn');
    var pinInput = document.getElementById('adminPinInput');
    var pinErr = document.getElementById('adminPinError');

    function handleUnlock() {
      if (!pinInput) return;
      var val = (pinInput.value || '').trim();
      if (VALID_PINS.indexOf(val) !== -1) {
        setAdminUnlocked(true);
        if (pinErr) pinErr.style.display = 'none';
        pinInput.value = '';
        renderAccessState();
      } else {
        if (pinErr) pinErr.style.display = 'block';
      }
    }

    if (pinBtn) pinBtn.addEventListener('click', handleUnlock);
    if (pinInput) {
      pinInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') handleUnlock();
      });
    }

    var lockOutBtn = document.getElementById('adminLockOutBtn');
    if (lockOutBtn) {
      lockOutBtn.addEventListener('click', function () {
        setAdminUnlocked(false);
        renderAccessState();
      });
    }

    var saveBtn = document.getElementById('adminSaveScheduleBtn');
    var saveNotice = document.getElementById('adminSaveNotice');
    if (saveBtn) {
      saveBtn.addEventListener('click', function () {
        var cfg = loadConfig();
        var visCheck = document.getElementById('adminDocsVisible');
        var schedCheck = document.getElementById('adminScheduleEnabled');
        var startInput = document.getElementById('adminStartTime');
        var endInput = document.getElementById('adminEndTime');
        var durSelect = document.getElementById('adminDurationHours');
        var overrideSelect = document.getElementById('adminOverrideMode');

        cfg.visible = visCheck ? visCheck.checked : true;
        cfg.scheduleEnabled = schedCheck ? schedCheck.checked : false;
        cfg.startDateTime = startInput ? startInput.value : '';
        cfg.endDateTime = endInput ? endInput.value : '';
        var hrs = durSelect ? parseInt(durSelect.value, 10) || 0 : 0;
        cfg.durationHours = hrs;
        cfg.durationSetAt = hrs > 0 ? new Date().toISOString() : '';
        cfg.overrideMode = overrideSelect ? overrideSelect.value : 'none';

        saveConfig(cfg);
        renderAccessState();
        if (saveNotice) {
          saveNotice.style.display = 'inline-block';
          setTimeout(function () { saveNotice.style.display = 'none'; }, 2500);
        }
      });
    }

    var quickButtons = document.querySelectorAll('[data-override-quick]');
    quickButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var mode = btn.getAttribute('data-override-quick');
        var cfg = loadConfig();
        if (mode === 'disable_all') {
          cfg.visible = false;
          cfg.overrideMode = 'none';
        } else {
          cfg.visible = true;
          cfg.overrideMode = mode;
        }
        saveConfig(cfg);
        renderAccessState();
      });
    });
  }

  function initSearchAndNav() {
    var searchInput = document.getElementById('docsSearchInput');
    var navLinks = document.querySelectorAll('#docsSidebarNav a[href^="#"]');
    var sections = document.querySelectorAll('[data-doc-section]');

    if (searchInput) {
      searchInput.addEventListener('input', function () {
        var q = (searchInput.value || '').trim().toLowerCase();
        navLinks.forEach(function (link) {
          var targetId = (link.getAttribute('href') || '').replace('#', '');
          var sec = document.getElementById(targetId);
          var textMatch = link.textContent.toLowerCase().indexOf(q) !== -1 ||
            (sec && sec.textContent.toLowerCase().indexOf(q) !== -1);
          link.style.display = !q || textMatch ? 'flex' : 'none';
        });
      });

      searchInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          var q = (searchInput.value || '').trim().toLowerCase();
          if (!q) return;
          for (var i = 0; i < sections.length; i++) {
            if (sections[i].textContent.toLowerCase().indexOf(q) !== -1) {
              sections[i].scrollIntoView({ behavior: 'smooth', block: 'start' });
              break;
            }
          }
        }
      });
    }

    // Highlight active section on scroll
    window.addEventListener('scroll', function () {
      var scrollPos = window.scrollY + 140;
      var activeId = '';
      sections.forEach(function (sec) {
        if (sec.offsetTop <= scrollPos) {
          activeId = sec.getAttribute('id');
        }
      });
      navLinks.forEach(function (link) {
        var hrefId = (link.getAttribute('href') || '').replace('#', '');
        if (hrefId === activeId) {
          link.classList.add('docs-nav-active');
        } else {
          link.classList.remove('docs-nav-active');
        }
      });
    });
  }

  function initExports() {
    var mdBtn = document.getElementById('exportMarkdownBtn');
    var pdfBtn = document.getElementById('exportPdfBtn');

    if (pdfBtn) {
      pdfBtn.addEventListener('click', function () {
        window.print();
      });
    }

    if (mdBtn) {
      mdBtn.addEventListener('click', function () {
        var sections = document.querySelectorAll('[data-doc-section]');
        var lines = [
          '# DEEDOX AI Dev Workspace: YC Pitch Deck & Technical Documentation',
          '',
          'Generated from live /docs portal (' + new Date().toISOString() + ')',
          ''
        ];
        sections.forEach(function (sec) {
          var heading = sec.querySelector('h2');
          if (heading) {
            lines.push('## ' + heading.textContent.trim());
            lines.push('');
          }
          var paragraphs = sec.querySelectorAll('p, li');
          paragraphs.forEach(function (el) {
            var txt = el.textContent.replace(/\s+/g, ' ').trim();
            if (!txt) return;
            if (el.tagName.toLowerCase() === 'li') {
              lines.push('- ' + txt);
            } else {
              lines.push(txt);
              lines.push('');
            }
          });
          lines.push('');
        });

        var mdContent = lines.join('\n').replace(/\u2014/g, ':').replace(/\u2013/g, '-');
        var blob = new Blob([mdContent], { type: 'text/markdown;charset=utf-8' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'DEEDOX-AI-Dev-Workspace-Docs.md';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      });
    }

    var shareBtn = document.getElementById('copyShareLinkBtn');
    if (shareBtn) {
      shareBtn.addEventListener('click', function () {
        var shareUrl = window.location.href;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(shareUrl).then(function () {
            var orig = shareBtn.textContent;
            shareBtn.textContent = 'Copied Link!';
            setTimeout(function () {
              shareBtn.textContent = orig;
            }, 1800);
          });
        }
      });
    }
  }

  function syncFromControlPlane() {
    var cfg = loadConfig();
    if (cfg.overrideMode && cfg.overrideMode !== 'none') {
      return;
    }
    fetch('https://deedox-control-plane.deedox-lab.workers.dev/api/v1/client-config', {
      cache: 'no-store'
    })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (!data || !data.flags) return;
        var current = loadConfig();
        if (current.overrideMode && current.overrideMode !== 'none') return;
        current.visible = data.flags.docsPublicVisible !== false;
        if (data.flags.docsScheduleStart && data.flags.docsScheduleEnd) {
          current.scheduleEnabled = true;
          current.startDateTime = data.flags.docsScheduleStart;
          current.endDateTime = data.flags.docsScheduleEnd;
        }
        saveConfig(current);
        renderAccessState();
      })
      .catch(function () {
        // Keep local config if offline
      });
  }

  document.addEventListener('DOMContentLoaded', function () {
    renderAccessState();
    initAdminEvents();
    initSearchAndNav();
    initExports();
    syncFromControlPlane();
  });
})();
