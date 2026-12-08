(() => {
  const r = window.JARVIS_RELEASE || {};
  let url = null;
  try { const u = new URL(r.downloadUrl); if (u.protocol === 'https:' && !u.username && !u.password) url = u.href; } catch (_) {}
  const live = r.approved === true && !!url;
  for (const el of document.querySelectorAll('[data-release-version]')) el.textContent = r.version || '6.0.1';
  for (const el of document.querySelectorAll('[data-download]')) {
    if (live) { el.href = url; el.removeAttribute('aria-disabled'); el.removeAttribute('tabindex'); el.textContent = el.dataset.download === 'linux' ? 'Download for Linux ↓' : 'Download for Windows ↓'; el.classList.add('primary'); }
  }
  for (const el of document.querySelectorAll('[data-release-status]')) if (live) el.textContent = 'Public download available';
  for (const el of document.querySelectorAll('[data-release-note]')) if (live) el.textContent = 'Download the approved release and follow the installation guide.';
  for (const hash of document.querySelectorAll('[data-checksum]')) { if (live && /^[a-f0-9]{64}$/i.test(r.sha256 || '')) { hash.hidden = false; hash.querySelector('code').textContent = r.sha256; } }
  const pause = document.querySelector('[data-animation-toggle]');
  if (pause) pause.addEventListener('click', () => { const visual = pause.closest('.visual'); const paused = visual.dataset.paused !== 'true'; visual.dataset.paused = String(paused); pause.setAttribute('aria-pressed', String(paused)); pause.textContent = paused ? 'Play motion' : 'Pause motion'; });
})();
