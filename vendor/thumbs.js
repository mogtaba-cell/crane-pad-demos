/* Client-side 3D thumbnail generator. Renders each product once to a dataURL. */
(function (global) {
  const cache = {};
  let R, scene, cam, env, ready = false;
  function T() { return global.THREE; }
  function init() {
    if (ready) return true;
    const t = T(); if (!t || !global.PadModels) return false;
    const cv = document.createElement('canvas'); cv.width = cv.height = 360;
    R = new t.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true });
    R.setPixelRatio(1); R.setSize(360, 360, false);
    R.shadowMap.enabled = true; R.shadowMap.type = t.PCFSoftShadowMap;
    R.outputColorSpace = t.SRGBColorSpace; R.toneMapping = t.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
    scene = new t.Scene();
    // env
    const c = document.createElement('canvas'); c.width = 16; c.height = 256;
    const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#c4ccd6'); g.addColorStop(1, '#5a626c');
    x.fillStyle = g; x.fillRect(0, 0, 16, 256);
    const tex = new t.CanvasTexture(c); tex.mapping = t.EquirectangularReflectionMapping; tex.colorSpace = t.SRGBColorSpace;
    const pm = new t.PMREMGenerator(R); pm.compileEquirectangularShader(); env = pm.fromEquirectangular(tex).texture; tex.dispose(); pm.dispose();
    scene.environment = env;
    scene.add(new t.HemisphereLight(0xffffff, 0x4b5565, 0.85));
    const key = new t.DirectionalLight(0xffffff, 2.1); key.position.set(6, 10, 7); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { near: 1, far: 40, left: -8, right: 8, top: 8, bottom: -8 });
    key.shadow.bias = -0.0004; key.shadow.radius = 5; scene.add(key);
    const fill = new t.DirectionalLight(0xbfd2ff, 0.5); fill.position.set(-7, 4, -3); scene.add(fill);
    const rim = new t.DirectionalLight(0xffd9b0, 0.6); rim.position.set(-2, 5, -8); scene.add(rim);
    const ground = new t.Mesh(new t.PlaneGeometry(60, 60), new t.ShadowMaterial({ opacity: 0.26 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
    cam = new t.PerspectiveCamera(32, 1, 0.1, 100);
    ready = true; return true;
  }
  function renderOne(p) {
    const t = T();
    const g = global.PadModels.build(p); const f = global.PadModels.frame(g); scene.add(f.group);
    const r = f.radius, cy = f.center.y, az = -0.62, el = 0.46;
    const dist = r / Math.sin((cam.fov * Math.PI / 180) / 2) * 1.18;
    cam.position.set(Math.cos(el) * Math.sin(az) * dist, Math.sin(el) * dist + cy * 0.3, Math.cos(el) * Math.cos(az) * dist);
    cam.lookAt(0, cy * 0.78, 0); cam.updateProjectionMatrix();
    R.render(scene, cam);
    const url = R.domElement.toDataURL('image/png');
    scene.remove(f.group); f.group.traverse(n => { if (n.geometry) n.geometry.dispose(); if (n.material) (Array.isArray(n.material) ? n.material : [n.material]).forEach(m => m.dispose()); });
    return url;
  }
  function get(id) { return cache[id]; }
  function fill(root) {
    (root || document).querySelectorAll('img[data-pad]').forEach(img => {
      const id = img.getAttribute('data-pad'); if (cache[id]) img.src = cache[id];
    });
  }
  function generateAll(products) {
    if (!init()) return false;
    products.forEach(p => { if (!cache[p.id]) { try { cache[p.id] = renderOne(p); } catch (e) {} } });
    fill(); return true;
  }
  global.PadThumbs = { generateAll, get, fill, init };
})(typeof window !== 'undefined' ? window : this);
