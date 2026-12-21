/* Parametric 3D models for The Crane Pad Shop demo.
   Depends on global THREE (UMD). Exposes window.PadModels. Pure geometry — no renderer. */
(function (global) {
  let THREE;

  // ---- palette ----
  const COL = {
    orange: 0xe8551c, orangeDark: 0xb53f12,
    hiviz: 0xf4c20b, hivizEdge: 0x1b1d22,
    charcoal: 0x24272d, charcoalHi: 0x33373f,
    steel: 0xccd2d8, steelDark: 0x8a929b,
    black: 0x202329, rubber: 0x16181c,
    green: 0x1f6b43, canvas: 0x14243e, canvasHi: 0x24416e,
    recess: 0x14161a
  };

  function plastic(color, rough) {
    const m = new THREE.MeshPhysicalMaterial({
      color, roughness: rough == null ? 0.52 : rough, metalness: 0.02,
      clearcoat: 0.45, clearcoatRoughness: 0.5, reflectivity: 0.3
    });
    return m;
  }
  function metal(color, rough) {
    return new THREE.MeshStandardMaterial({ color, roughness: rough == null ? 0.33 : rough, metalness: 0.85 });
  }
  function fabric(color) {
    return new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0.0 });
  }

  // rounded-rectangle slab, thickness along +Y, centred at origin
  function slab(w, t, d, r, mat, bevel) {
    r = Math.min(r, w / 2 - 0.001, d / 2 - 0.001);
    const s = new THREE.Shape();
    const x = w / 2, z = d / 2;
    s.moveTo(-x + r, -z);
    s.lineTo(x - r, -z); s.quadraticCurveTo(x, -z, x, -z + r);
    s.lineTo(x, z - r); s.quadraticCurveTo(x, z, x - r, z);
    s.lineTo(-x + r, z); s.quadraticCurveTo(-x, z, -x, z - r);
    s.lineTo(-x, -z + r); s.quadraticCurveTo(-x, -z, -x + r, -z);
    const bv = bevel == null ? Math.min(t * 0.28, 0.9) : bevel;
    const g = new THREE.ExtrudeGeometry(s, {
      depth: Math.max(t - bv * 2, 0.01), bevelEnabled: true,
      bevelThickness: bv, bevelSize: bv, bevelSegments: 3, curveSegments: 10
    });
    g.rotateX(-Math.PI / 2);
    g.translate(0, t / 2, 0);
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, mat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    return mesh;
  }

  function ring(outer, inner, h, mat) {
    const g = new THREE.CylinderGeometry(outer, outer, h, 48, 1, false);
    const m = new THREE.Mesh(g, mat); m.castShadow = true; return m;
  }

  function group(children) { const g = new THREE.Group(); children.forEach(c => c && g.add(c)); return g; }

  // ---------- builders ----------
  // all dims in "model units" (~ mm/100). returns a Group centred on XZ, sitting on y=0.

  function cranePad(w, d, t, opts) {
    opts = opts || {};
    const base = opts.hiviz ? COL.hiviz : (opts.steel ? COL.steel : (opts.dark ? COL.charcoal : COL.orange));
    const mat = opts.steel ? metal(base) : plastic(base);
    const g = new THREE.Group();
    const body = slab(w, t, d, Math.min(w, d) * 0.08, mat);
    g.add(body);

    // central bearing recess
    const rec = ring(Math.min(w, d) * 0.3, 0, t * 0.22, plastic(COL.recess, 0.7));
    rec.position.y = t - t * 0.08;
    g.add(rec);
    const recRing = new THREE.Mesh(
      new THREE.TorusGeometry(Math.min(w, d) * 0.3, t * 0.06, 12, 48),
      plastic(opts.hiviz ? COL.hivizEdge : (opts.steel ? COL.steelDark : COL.orangeDark))
    );
    recRing.rotation.x = Math.PI / 2; recRing.position.y = t * 0.98; g.add(recRing);

    if (opts.steel) {
      // bolt holes + lifting eye
      const bx = w / 2 - w * 0.1, bz = d / 2 - d * 0.1;
      [[bx, bz], [-bx, bz], [bx, -bz], [-bx, -bz]].forEach(([x, z]) => {
        const h = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.03, w * 0.03, t * 1.2, 16), plastic(COL.recess, 0.6));
        h.position.set(x, t / 2, z); g.add(h);
      });
    } else {
      // rope handles on two opposite edges (torus arcs)
      const handleMat = plastic(opts.hiviz ? COL.hivizEdge : COL.charcoal, 0.8);
      [-1, 1].forEach(sgn => {
        const hd = new THREE.Mesh(new THREE.TorusGeometry(Math.min(w, d) * 0.14, t * 0.08, 10, 24, Math.PI), handleMat);
        hd.position.set(sgn * (w / 2 - w * 0.04), t * 0.5, 0);
        hd.rotation.z = sgn > 0 ? 0 : Math.PI;
        hd.rotation.y = Math.PI / 2;
        g.add(hd);
      });
    }
    // hi-viz corner stripes
    if (opts.hiviz) {
      const strip = (x, z) => {
        const b = new THREE.Mesh(new THREE.BoxGeometry(w * 0.26, t * 0.12, d * 0.05), plastic(COL.hivizEdge, 0.6));
        b.position.set(x, t + t * 0.02, z); return b;
      };
      g.add(strip(0, d / 2 - d * 0.06)); g.add(strip(0, -(d / 2 - d * 0.06)));
    }
    return g;
  }

  function stackPads(count, w, d, t, opts) {
    opts = opts || {};
    const base = opts.hiviz ? COL.hiviz : (opts.dark ? COL.charcoal : COL.black);
    const g = new THREE.Group();
    const gap = t * 0.14;
    for (let i = 0; i < count; i++) {
      const col = opts.hiviz ? (i % 2 ? COL.hivizEdge : COL.hiviz) : base;
      const p = slab(w, t, d, Math.min(w, d) * 0.1, plastic(col));
      p.position.y = i * (t + gap);
      // slight playful offset on the top pad
      if (i === count - 1) { p.rotation.y = 0.14; }
      if (opts.recess && i === count - 1) {
        const rc = slab(w * 0.72, t * 0.4, d * 0.72, w * 0.05, plastic(COL.recess, 0.7));
        rc.position.y = i * (t + gap) + t * 0.62; rc.rotation.y = 0.14; g.add(rc);
      }
      if (opts.stack) {
        // interlock nubs
        const nub = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.05, w * 0.05, t * 0.3, 12), plastic(col));
        nub.position.set(w * 0.28, i * (t + gap) + t, d * 0.28); g.add(nub);
        const nub2 = nub.clone(); nub2.position.x = -w * 0.28; g.add(nub2);
      }
      g.add(p);
    }
    return g;
  }

  function groundMat(w, d, t, opts) {
    opts = opts || {};
    const g = new THREE.Group();
    const body = slab(w, t, d, Math.min(w, d) * 0.04, plastic(opts.color || COL.rubber, 0.78));
    g.add(body);
    // stud grid on top
    const cols = Math.min(12, Math.round(w / 1.2)), rows = Math.min(7, Math.round(d / 1.2));
    const studMat = plastic(0x2a2d33, 0.8);
    const studGeo = new THREE.CylinderGeometry(Math.min(w / cols, d / rows) * 0.18, Math.min(w / cols, d / rows) * 0.2, t * 0.5, 10);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const s = new THREE.Mesh(studGeo, studMat);
      s.position.set(-w / 2 + (i + 0.5) * (w / cols), t + t * 0.1, -d / 2 + (j + 0.5) * (d / rows));
      g.add(s);
    }
    // hand slots on short edges
    [-1, 1].forEach(sg => {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(w * 0.16, t * 0.6, d * 0.05), plastic(COL.recess, 0.7));
      slot.position.set(sg * (w / 2 - w * 0.12), t * 0.7, 0); g.add(slot);
    });
    return g;
  }

  function block(w, d, t, opts) {
    opts = opts || {};
    const col = opts.color || COL.charcoal;
    const g = new THREE.Group();
    const body = slab(w, t, d, Math.min(w, d) * 0.08, plastic(col));
    g.add(body);
    // interlock ridges top + bottom
    const ridge = (y) => {
      for (let i = -1; i <= 1; i++) {
        const r = new THREE.Mesh(new THREE.BoxGeometry(w * 0.82, t * 0.12, d * 0.14), plastic(opts.color ? 0x2b2e34 : COL.charcoalHi));
        r.position.set(0, y, i * d * 0.28); g.add(r);
      }
    };
    ridge(t + t * 0.05);
    return g;
  }

  function sleeper(w, d, t) {
    const g = new THREE.Group();
    const body = slab(w, t, d, d * 0.12, plastic(COL.charcoal));
    g.add(body);
    // length grooves
    for (let i = -2; i <= 2; i++) {
      const gr = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, t * 0.08, d * 0.06), plastic(COL.charcoalHi));
      gr.position.set(0, t + t * 0.02, i * d * 0.17); g.add(gr);
    }
    return g;
  }

  function bag() {
    const g = new THREE.Group();
    const L = 3.2, R = 0.95;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(R, R, L, 32, 1, false), fabric(COL.canvas));
    body.rotation.z = Math.PI / 2; body.position.y = R; body.castShadow = true; g.add(body);
    [-1, 1].forEach(s => {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(R, 28, 20, 0, Math.PI * 2, 0, Math.PI / 2), fabric(COL.canvas));
      cap.rotation.z = s > 0 ? -Math.PI / 2 : Math.PI / 2; cap.position.set(s * L / 2, R, 0); g.add(cap);
    });
    // zip line
    const zip = new THREE.Mesh(new THREE.BoxGeometry(L, 0.06, 0.12), fabric(COL.canvasHi));
    zip.position.y = R * 1.9; g.add(zip);
    // strap handles
    [-1, 1].forEach(s => {
      const h = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.07, 10, 24, Math.PI), fabric(COL.canvasHi));
      h.position.set(s * 0.7, R * 1.95, 0); g.add(h);
    });
    const label = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.02, 0.7), fabric(COL.orange));
    label.position.set(0, R, R * 0.92); g.add(label);
    return g;
  }

  function holder() {
    const g = new THREE.Group();
    const back = slab(2.6, 0.18, 2.2, 0.15, plastic(COL.charcoal));
    back.rotation.x = Math.PI / 2; back.position.set(0, 1.5, -0.5); g.add(back);
    // two arms
    [-1, 1].forEach(s => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 1.4), plastic(COL.orange));
      arm.position.set(s * 0.9, 0.5, 0.1); arm.castShadow = true; g.add(arm);
      const lip = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.5, 0.2), plastic(COL.orange));
      lip.position.set(s * 0.9, 0.7, 0.75); g.add(lip);
    });
    // pads resting in it
    for (let i = 0; i < 3; i++) {
      const p = slab(2.2, 0.26, 1.7, 0.18, plastic(i % 2 ? COL.orange : COL.charcoal));
      p.position.set(0, 0.75 + i * 0.32, 0.1); p.rotation.x = -0.12; g.add(p);
    }
    return g;
  }

  // dims parsed from "600×600×40mm" → [600,600,40] (mm). Scale factor /100.
  function parseDims(size) {
    const m = (size || '').match(/(\d+)\s*[×x]\s*(\d+)(?:\s*[×x]\s*(\d+))?/i);
    if (!m) return null;
    return [Number(m[1]), Number(m[2]), m[3] ? Number(m[3]) : null];
  }

  const K = 0.01; // mm -> units

  // Map a product object to a Group.
  function build(p) {
    THREE = global.THREE;
    const d = parseDims(p.size) || [600, 600, 40];
    const W = d[0] * K, D = (d[1] || d[0]) * K, T = (d[2] || 40) * K;
    switch (p.id) {
      case 'spl': return cranePad(W, D, T, { steel: true });
      case 'gpm': return groundMat(W, D, Math.max(T, 0.18), { color: COL.rubber });
      case 'bog': return groundMat(W, D, Math.max(T, 0.5), { color: 0x101216 });
      case 'mod': return groundMat(W, D, 0.3, { color: COL.green });
      case 'jbk': return block(W, D, Math.max(T, 1.2), { color: COL.charcoal });
      case 'cbk': return block(W, D, Math.max(T, 0.9), { color: COL.orange });
      case 'slp': return sleeper(W, Math.max(D, 0.9), Math.max(T, 0.9));
      case 'mhf': return stackPads(4, W, D, Math.max(T, 0.28), { dark: true });
      case 'mhr': return stackPads(4, W, D, Math.max(T, 0.28), { dark: true, recess: true });
      case 'mhs': return stackPads(4, W, D, Math.max(T, 0.28), { dark: true, stack: true });
      case 'mhh': return stackPads(4, W, D, Math.max(T, 0.28), { hiviz: true, stack: true });
      case 'cvp': return stackPads(4, W, D, Math.max(T, 0.24), { dark: true });
      case 'cvs': return stackPads(4, W, D, Math.max(T, 0.24), { dark: true, stack: true });
      case 'sth': return holder();
      case 'bag': return bag();
      default:
        return cranePad(W, D, Math.max(T, 0.4), { hiviz: !!p.hv, dark: !p.hv && p.cat !== 'crane' });
    }
  }

  // Centre group on XZ and drop to y=0; return {group, radius}
  function frame(g) {
    THREE = global.THREE;
    const box = new THREE.Box3().setFromObject(g);
    const c = box.getCenter(new THREE.Vector3());
    g.position.x -= c.x; g.position.z -= c.z; g.position.y -= box.min.y;
    const box2 = new THREE.Box3().setFromObject(g);
    const sph = box2.getBoundingSphere(new THREE.Sphere());
    return { group: g, radius: sph.radius, center: sph.center };
  }

  global.PadModels = { build, frame, COL, parseDims };
})(typeof window !== 'undefined' ? window : this);
