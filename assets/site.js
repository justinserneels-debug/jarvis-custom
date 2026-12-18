(() => {
  const r = window.JARVIS_RELEASE || {};
  function release(platform) {
    const p = platform === 'linux' ? (r.linux || {}) : r;
    let url = null;
    try { const u = new URL(p.downloadUrl); if (u.protocol === 'https:' && !u.username && !u.password) url = u.href; } catch (_) {}
    return { live: p.approved === true && !!url, url, sha256: p.sha256 || '' };
  }
  function platform(el) { return el.closest('#linux') ? 'linux' : 'windows'; }
  for (const el of document.querySelectorAll('[data-release-version]')) el.textContent = r.version || '6.0.1';
  for (const el of document.querySelectorAll('[data-download]')) {
    const name = el.dataset.download === 'linux' ? 'linux' : 'windows';
    const p = release(name);
    if (p.live) { el.href = p.url; el.removeAttribute('aria-disabled'); el.removeAttribute('tabindex'); el.textContent = name === 'linux' ? 'Download for Linux ↓' : 'Download Windows Setup (.exe) ↓'; el.classList.add('primary'); }
    else { el.removeAttribute('href'); el.setAttribute('aria-disabled','true'); el.setAttribute('tabindex','-1'); el.textContent = name === 'linux' ? 'Coming soon' : 'Windows Setup (.exe) · upload pending'; el.classList.remove('primary'); }
  }
  for (const el of document.querySelectorAll('[data-release-status]')) if (release(platform(el)).live) el.textContent = 'Public pre-release available';
  for (const el of document.querySelectorAll('[data-release-note]')) if (release(platform(el)).live) el.textContent = 'Testing build. See the installation guide for requirements and known limitations.';
  for (const hash of document.querySelectorAll('[data-checksum]')) { const p = release(platform(hash)); if (p.live && /^[a-f0-9]{64}$/i.test(p.sha256)) { hash.hidden = false; hash.querySelector('code').textContent = p.sha256; } }
  const pause = document.querySelector('[data-animation-toggle]');
  if (pause) pause.addEventListener('click', () => { const visual = pause.closest('.visual'); const paused = visual.dataset.paused !== 'true'; visual.dataset.paused = String(paused); pause.setAttribute('aria-pressed', String(paused)); pause.textContent = paused ? 'Play motion' : 'Pause motion'; });
})();
