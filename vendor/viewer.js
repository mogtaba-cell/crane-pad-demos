/* Live interactive 3D viewer for Concept B. Depends on THREE (UMD) + PadModels.
   window.PadViewer.create(canvas, opts) -> { setProduct, dispose, pause, resume } */
(function (global) {
  function THREE() { return global.THREE; }

  let sharedEnv = null;
  function gradientEnv(renderer) {
    if (sharedEnv) return sharedEnv;
    const T = THREE();
    const cv = document.createElement('canvas'); cv.width = 16; cv.height = 256;
    const ctx = cv.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#dfe8f5'); g.addColorStop(0.42, '#9fb0c8');
    g.addColorStop(0.5, '#59708f'); g.addColorStop(0.72, '#1b2740'); g.addColorStop(1, '#0a0e17');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 16, 256);
    // a couple of bright streaks for specular interest
    ctx.fillStyle = 'rgba(255,170,90,0.5)'; ctx.fillRect(0, 70, 16, 10);
    ctx.fillStyle = 'rgba(90,220,255,0.35)'; ctx.fillRect(0, 150, 16, 8);
    const tex = new T.CanvasTexture(cv); tex.mapping = T.EquirectangularReflectionMapping; tex.colorSpace = T.SRGBColorSpace;
    const pmrem = new T.PMREMGenerator(renderer); pmrem.compileEquirectangularShader();
    sharedEnv = pmrem.fromEquirectangular(tex).texture; tex.dispose(); pmrem.dispose();
    return sharedEnv;
  }

  function create(canvas, opts) {
    opts = opts || {};
    const T = THREE();
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;

    const scene = new T.Scene();
    scene.environment = gradientEnv(renderer);
    const camera = new T.PerspectiveCamera(32, 1, 0.1, 100);

    scene.add(new T.HemisphereLight(0xcfe0ff, 0x10151f, 0.7));
    const key = new T.DirectionalLight(0xffffff, 2.2); key.position.set(5, 9, 6);
    key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1; key.shadow.camera.far = 40;
    Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7 });
    key.shadow.bias = -0.0004; key.shadow.radius = 6; scene.add(key);
    const rim = new T.DirectionalLight(0xff8a4e, 0.8); rim.position.set(-4, 3, -6); scene.add(rim);
    const cyan = new T.PointLight(0x38e0d0, 0.6, 30); cyan.position.set(-5, 2, 4); scene.add(cyan);

    // shadow catcher
    const ground = new T.Mesh(new T.PlaneGeometry(50, 50), new T.ShadowMaterial({ opacity: 0.33 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

    // glow platform ring (futuristic accent)
    let ring = null;
    if (opts.platform !== false) {
      ring = new T.Mesh(new T.RingGeometry(0.1, 0.1, 64), new T.MeshBasicMaterial({ color: 0xff8a4e, transparent: true, opacity: 0.85, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.002; scene.add(ring);
    }

    const pivot = new T.Group(); scene.add(pivot);
    let model = null, radius = 1, cy = 0;

    let az = -0.6, el = 0.42, tAz = -0.6, tEl = 0.42, velAz = 0;
    let dragging = false, lastX = 0, lastY = 0, idle = 0;
    let scrollTilt = 0;
    const autospin = opts.autospin !== false;

    function fit() {
      const dist = radius / Math.sin((camera.fov * Math.PI / 180) / 2) * (opts.zoom || 1.15);
      camera._dist = dist;
    }
    function placeCamera() {
      const d = camera._dist || 5;
      const e = el + scrollTilt * 0.25;
      camera.position.set(Math.cos(e) * Math.sin(az) * d, Math.sin(e) * d + cy * 0.3, Math.cos(e) * Math.cos(az) * d);
      camera.lookAt(0, cy * 0.72, 0);
    }

    function setProduct(p, animate) {
      if (model) { pivot.remove(model); disposeObj(model); }
      const g = PadModels.build(p);
      const f = PadModels.frame(g);
      model = f.group; radius = f.radius; cy = f.center.y;
      pivot.add(model);
      if (ring) {
        pivot.remove(ring);
        ring.geometry.dispose();
        ring.geometry = new T.RingGeometry(radius * 1.02, radius * 1.12, 80);
        ring.position.y = 0.002; pivot.add(ring);
      }
      fit();
      if (animate) { model.scale.setScalar(0.6); model._in = 0; }
    }

    function disposeObj(o) {
      o.traverse(n => { if (n.geometry) n.geometry.dispose(); if (n.material) { (Array.isArray(n.material) ? n.material : [n.material]).forEach(m => m.dispose()); } });
    }

    // interaction
    function down(e) { dragging = true; idle = 0; lastX = (e.touches ? e.touches[0].clientX : e.clientX); lastY = (e.touches ? e.touches[0].clientY : e.clientY); velAz = 0; canvas.classList.add('grabbing'); }
    function move(e) {
      if (!dragging) return;
      const x = (e.touches ? e.touches[0].clientX : e.clientX), y = (e.touches ? e.touches[0].clientY : e.clientY);
      const dx = x - lastX, dy = y - lastY; lastX = x; lastY = y;
      tAz += dx * 0.01; velAz = dx * 0.01;
      tEl = Math.max(0.08, Math.min(1.25, tEl + dy * 0.008));
      if (e.cancelable) e.preventDefault();
    }
    function up() { dragging = false; idle = 0; canvas.classList.remove('grabbing'); }
    canvas.addEventListener('pointerdown', down);
    addEventListener('pointermove', move, { passive: false });
    addEventListener('pointerup', up);
    canvas.addEventListener('touchstart', down, { passive: true });
    canvas.addEventListener('touchmove', move, { passive: false });
    canvas.addEventListener('touchend', up);

    let onScroll = null;
    if (opts.scrollReact) {
      onScroll = () => { scrollTilt = Math.min(1, (scrollY || 0) / 600); };
      addEventListener('scroll', onScroll, { passive: true });
    }

    // auto-cycle flagship products
    let cycleT = 0, cycleIdx = 0;
    const cycle = opts.cycle || null;

    let paused = false, raf = 0, t0 = performance.now();
    function resize() {
      const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
      if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) {
        renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
      }
    }
    function loop(now) {
      raf = requestAnimationFrame(loop);
      if (paused) return;
      const dt = Math.min(0.05, (now - t0) / 1000); t0 = now;
      resize();
      if (!dragging) {
        idle += dt;
        if (autospin && idle > (opts.idleDelay || 0.8)) { tAz += (opts.spin || 0.28) * dt + velAz; velAz *= 0.92; }
      }
      az += (tAz - az) * Math.min(1, dt * 9);
      el += (tEl - el) * Math.min(1, dt * 9);
      if (cycle && !dragging) {
        cycleT += dt;
        if (cycleT > (opts.cycleEvery || 5)) { cycleT = 0; cycleIdx = (cycleIdx + 1) % cycle.length; setProduct(cycle[cycleIdx], true); }
      }
      if (model) {
        model.position.y = Math.sin(now / 1000 * 1.1) * radius * 0.03;
        if (model._in != null && model._in < 1) { model._in = Math.min(1, model._in + dt * 3); const s = 0.6 + 0.4 * ease(model._in); model.scale.setScalar(s); }
      }
      if (ring) ring.material.opacity = 0.7 + Math.sin(now / 700) * 0.22;
      placeCamera();
      renderer.render(scene, camera);
    }
    function ease(x) { return 1 - Math.pow(1 - x, 3); }
    raf = requestAnimationFrame(loop);

    return {
      setProduct,
      pause() { paused = true; },
      resume() { paused = false; t0 = performance.now(); },
      dispose() {
        cancelAnimationFrame(raf);
        canvas.removeEventListener('pointerdown', down);
        removeEventListener('pointermove', move); removeEventListener('pointerup', up);
        canvas.removeEventListener('touchstart', down); canvas.removeEventListener('touchmove', move); canvas.removeEventListener('touchend', up);
        if (onScroll) removeEventListener('scroll', onScroll);
        if (model) disposeObj(model);
        renderer.dispose();
      }
    };
  }

  global.PadViewer = { create };
})(typeof window !== 'undefined' ? window : this);
