(() => {
  const guide = document.getElementById('guide');
  const frame = document.getElementById('intro-target');
  const progress = document.getElementById('intro-progress');
  const params = new URLSearchParams(location.search);
  const images = [
    ['./target.png', 'เพลงพราย'],
    ['./mama-target.png', 'MAMA Spicy'],
    ['./soy-cup-ar/target.webp', 'แก้วน้ำเต้าหู้']
  ];
  function prefetch(src) {
    const img = new Image();
    return new Promise(resolve => {
      const timeout = setTimeout(() => resolve(false), 9000);
      const finish = ok => { clearTimeout(timeout); resolve(ok); };
      img.onerror = () => finish(false);
      img.onload = () => {
        if (!img.decode) { finish(true); return; }
        img.decode().then(() => finish(true), () => finish(false));
      };
      img.src = src;
    });
  }
  function visibleHold(duration) {
    return new Promise(resolve => {
      let last = null, elapsed = 0;
      function frame(now) {
        if (!document.hidden && last !== null) elapsed += Math.min(50, now - last);
        last = document.hidden ? null : now;
        if (elapsed >= duration) resolve(); else requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
  }
  if (params.has('preview') || params.has('demo')) {
    guide.dataset.intro = 'done';
    window.arIntroComplete = Promise.resolve(true);
    return;
  }
  const loads = images.map(([src]) => prefetch(src));
  window.arIntroComplete = (async () => {
    let allShown = true;
    for (let i = 0; i < images.length; i++) {
      if (!(await loads[i])) { allShown = false; continue; }
      const [src, label] = images[i];
      frame.src = src;
      frame.alt = 'ภาพสแกน ' + label;
      frame.dataset.target = String(i + 1);
      progress.textContent = (i + 1) + ' / ' + images.length + ' · ' + label + (i === 2 && params.has('mama') ? ' (เปิดผ่าน Preview Guide)' : '');
      await visibleHold(1150);
    }
    const [src,label] = images[params.has('mama') ? 1 : 0];
    frame.src = src;
    frame.alt = 'ภาพสแกน ' + label;
    frame.dataset.target = params.has('mama') ? '2' : '1';
    progress.hidden = true;
    guide.dataset.intro = allShown ? 'done' : 'partial';
    return allShown;
  })();
})();
