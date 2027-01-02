/* MA-504, h1, The home being paid for: window.Tower, the building in 3D. Needs MA-497/3a/stuff.js (the solids and the light) and h1/flat.js (the plan both pictures share, and the
   one without 3D, which stands in while this loads, for #flat and if it fails). What is true in the picture is said at the top of flat.js.
   var P = Tower({ host, night, calm, flat, hidden, data }); P.month P.part P.hide P.pad P.fit P.free P.arrive P.at P.on P.nudge; P.sky is the colour at the very top, as css. */
(function () {
	'use strict';
	var HERE = (document.currentScript && document.currentScript.src) || location.href, LIB = new URL('../../MA-497/kit/vendor/three.module.min.js', HERE).href, lib = null;
	/* metres, more or less: where the eye stands, how far off, how far a finger turns it */
	var EYE = 3.7, FAR = 25, TURN = 0.52, CLOTH = 0.5, SIDE = 0.24;

	/* ---- the sky, painted behind everything: its four colours, the sun, long clouds, far roofs, and stars. In css pixels ---- */
	var SKY_V = 'varying vec2 vP; uniform vec2 uRes; void main() { vP = vec2(position.x * 0.5 + 0.5, 0.5 - position.y * 0.5) * uRes; gl_Position = vec4(position.xy, 1.0, 1.0); }';
	var SKY_F = [
		'precision highp float; varying vec2 vP; uniform vec2 uRes; uniform vec3 uSky[4]; uniform vec3 uTown; uniform vec3 uLand; uniform vec3 uSunC; uniform vec3 uGlow; uniform vec3 uSun; uniform float uHz; uniform float uU; uniform float uPan; uniform float uNight; uniform float uPx; uniform float uLamp; uniform float uHour; uniform vec2 uQuiet;',
		'float h1(float n) { return fract(sin(n * 91.3458) * 47453.5453); } float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
		'float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }',
		/* one row of houses: how high the roofs stand at u, each cell its own house */
		'float roofs(float u, float seed) { float i = floor(u), f = fract(u), a = h1(i + seed), b = h1(i * 1.7 + seed + 3.1), h = 0.55 + 0.55 * a; float g = b > 0.35 ? (0.26 + 0.2 * a) * (1.0 - abs(f - 0.5) * 2.0) : 0.0; if (b > 0.93) g = 1.5 * max(0.0, 1.0 - abs(f - 0.5) * 7.0) + 0.3 * step(abs(f - 0.5), 0.2); float c = step(abs(f - 0.24 - 0.5 * b), 0.045) * 0.44 * step(0.4, a); return h + max(g, c); }',
		'void main() { vec2 p = vP; float t = clamp(p.y / uHz, 0.0, 1.0); vec3 c = mix(uSky[0], uSky[1], smoothstep(0.0, 0.46, t)); c = mix(c, uSky[2], smoothstep(0.34, 0.8, t)); c = mix(c, uSky[3], smoothstep(0.7, 1.0, t));',
		' vec2 s = p - uSun.xy; float d = length(s) / uSun.z; c = mix(c, uGlow, (uNight > 0.5 ? 0.34 : 0.62) * exp(-d * (uNight > 0.5 ? 0.7 : 0.3)));',
		/* long, flat clouds, lit from under by the sun */
		' vec2 q = vec2((p.x + uPan * 0.16) / (uU * 5.2), p.y / (uU * 0.92)); float n = ns(q + 3.7) * 0.6 + ns(q * vec2(2.3, 1.9) + 9.2) * 0.28 + ns(q * vec2(5.1, 3.1)) * 0.12; float band = smoothstep(0.04, 0.3, t) * (1.0 - smoothstep(0.72, 0.98, t)); float cl = smoothstep(0.54, 0.74, n) * band; c = mix(c, mix(uSky[3], uGlow, 0.45), cl * (uNight > 0.5 ? 0.2 : 0.62));',
		' if (uNight > 0.5) { vec2 g = (p + vec2(uPan * 0.1, 0.0)) / 26.0, i = floor(g), f = fract(g) - 0.5; float r = h2(i); vec2 o = vec2(h2(i + 4.0), h2(i + 9.0)) - 0.5; float st = smoothstep(0.06 + 0.05 * r, 0.0, length(f - o * 0.7)) * step(0.72, r) * (1.0 - smoothstep(0.3, 0.72, t)); c = mix(c, vec3(1.0), st * (0.4 + 0.6 * h2(i + 2.0)) * (1.0 - uHour * 0.75) * (1.0 - cl) * (p.x > uQuiet.x && p.y < uQuiet.y ? 0.0 : 1.0)); }',
		' if (uNight < 0.5) c = mix(c, uSunC, 0.6 * exp(-max(d - 1.0, 0.0) * 1.9)); float sd = smoothstep(uPx * 0.9, -uPx * 0.9, (d - 1.0) * uSun.z); if (uNight > 0.5) sd *= 1.0 - (1.0 - uHour) * smoothstep(uPx, -uPx, length(s - vec2(-0.42, -0.3) * uSun.z) - uSun.z * 0.92); c = mix(c, uSunC, sd);',
		/* the town: two rows of roofs and, in front of them, the tops of trees */
		' float y = (uHz - p.y) / uU, e = 1.2 * uPx / uU; float u1 = (p.x + uPan * 0.55) / (uU * 1.02), u2 = (p.x + uPan * 0.72) / (uU * 1.34) + 7.3;',
		' float a = roofs(u1, 11.0) * 0.78 + 0.5 + 0.25 * sin(u1 * 0.31); c = mix(c, mix(uTown, uSky[3], 0.52), smoothstep(e, -e, y - a)); float b = roofs(u2, 41.0) * 0.74 + 0.08; float ib = smoothstep(e, -e, y - b); c = mix(c, mix(uTown, uSky[3], 0.16), ib);',
		' vec2 w = vec2(fract(u2 * 4.0), fract(y * 3.4)); float on = step(0.62, h2(vec2(floor(u2 * 4.0), floor(y * 3.4)))) * step(abs(w.x - 0.5), 0.17) * step(abs(w.y - 0.5), 0.22) * step(y, b - 0.3) * step(0.2, y); c = mix(c, uNight > 0.5 ? vec3(1.0, 0.8, 0.46) : mix(vec3(1.0), uSky[3], 0.3), on * (uNight > 0.5 ? 0.7 : 0.12 + 0.6 * smoothstep(0.6, 1.0, uLamp)));',
		' float u3 = (p.x + uPan * 0.86) / (uU * 0.95); float i3 = floor(u3), f3 = fract(u3) - 0.5, r3 = h1(i3 + 5.0); float tr = 0.12 + (0.24 + 0.3 * r3) * sqrt(max(0.0, 1.0 - 4.0 * f3 * f3)); c = mix(c, mix(uTown, uLand, 0.62), smoothstep(e, -e, y - tr));',
		' c = mix(c, uLand, smoothstep(e, -e, y)); c += (h2(floor(p / uPx)) - 0.5) * 0.012; gl_FragColor = vec4(c, 1.0); }'
	].join('\n');
	/* ---- the ground: lawn, the path to the door, the pavement with its joints, the kerb and the road ---- */
	var LAND_V = 'varying vec2 vG; varying float vD; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vG = w.xz; vec4 m = viewMatrix * w; vD = -m.z; gl_Position = projectionMatrix * m; }';
	var LAND_F = [
		'precision highp float; varying vec2 vG; varying float vD; uniform vec3 uNear; uniform vec3 uLand; uniform vec3 uPath; uniform vec3 uRoad; uniform vec3 uInk; uniform vec3 uLampC; uniform vec4 uDoor; uniform vec4 uPost; uniform float uLamp;',
		'float band(float v, float a, float b) { float w = fwidth(v) * 0.75 + 1e-5; return smoothstep(a - w, a + w, v) * (1.0 - smoothstep(b - w, b + w, v)); }',
		'void main() { float x = vG.x, z = vG.y; float mow = mix(0.0, 0.5, step(0.5, fract((x * 0.8 + z * 0.35) / 2.6))); float far = smoothstep(20.0, 62.0, vD); vec3 c = mix(mix(uNear, uLand, 0.35 + mow * 0.5 * (1.0 - far)), uLand, far);',
		' float path = band(x, uDoor.x - 0.72, uDoor.x + 0.72) * band(z, -0.5, 1.6); float walk = max(band(z, 1.5, 3.1), max(path, band(z, 6.4, 7.7))); float jx = abs(fract(x / 1.1) - 0.5), jz = abs(fract((z - 1.5) / 0.8) - 0.5); float fj = (1.0 - smoothstep(0.0, 1.6, fwidth(x) * 20.0)); vec3 pv = mix(uPath, uInk, 0.1 * fj * max(step(0.478, jx), step(0.47, jz))); c = mix(c, pv, walk);',
		' c = mix(c, mix(uPath, vec3(1.0), 0.3), max(band(z, 3.1, 3.26), band(z, 6.24, 6.4))); c = mix(c, uRoad, band(z, 3.26, 6.24)); c = mix(c, mix(uPath, vec3(1.0), 0.35), band(z, 4.68, 4.8) * band(fract(x / 1.9), 0.0, 0.56) * 0.85);',
		' float l = uDoor.w * exp(-dot(vec2(x - uDoor.x, (z - 0.3) * 1.3), vec2(x - uDoor.x, (z - 0.3) * 1.3)) * 0.55) + uPost.w * exp(-dot(vec2(x - uPost.x, z - uPost.z), vec2(x - uPost.x, z - uPost.z)) * 0.34); c = mix(c, uLampC, clamp(l, 0.0, 0.72)); gl_FragColor = vec4(c, 1.0); }'
	].join('\n');
	/* the light a lit window throws on the wall round it */
	var HALO_V = 'attribute float aS; varying vec2 vU; varying float vS; void main() { vU = uv * 2.0 - 1.0; vS = aS; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }';
	var HALO_F = 'precision highp float; varying vec2 vU; varying float vS; uniform vec3 uC; void main() { vec2 q = max(abs(vU) - 0.3, 0.0) / 0.7; float d = 1.0 - clamp(length(q), 0.0, 1.0); float m = max(abs(vU.x), abs(vU.y)); gl_FragColor = vec4(uC * vS * d * d * mix(0.16, 1.0, smoothstep(0.34, 0.6, m)), 1.0); }';

	function works() { try { var c = document.createElement('canvas'), g = c.getContext('webgl2'); if (!g) return false; var x = g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); return true; } catch (e) { return false; } }
	var can = null;

	window.Tower = window.BUILDING = function (o) {
		var K = window.TowerKit; if (o.flat || !window.Stuff || (can === null ? (can = works()) : can) === false) return window.TowerFlat(o);
		var clamp = K.clamp, mix = K.mix, out = K.out, glide = K.glide, soft = K.soft, blend = K.blend, css = K.css;
		var P = { real: false, drawn: { triangles: 0, calls: 0, frames: 0, worst: 0 } }, host = o.host, ears = new Map(), dead = false, lost = false, night = !!o.night, hidden = !!o.hidden, shares = null, size = { w: 0, h: 0 }, pad = { top: 0, right: 0, bottom: 0, left: 0 }, yaw0 = 0.44, V = { f: 40, x: 0, y: 0 }, q = null, twin = null, T = null, S = null, G = null, C = null, gl = null, grip = null, told = false, want = false, gone = new Map(), free0 = null, slow = 0, dpr = Math.min(window.devicePixelRatio || 1, 2), seen = true;
		function say(k, v, x) { (ears.get(k) || []).slice().forEach(function (f) { f(v, x); }); }
		function ready() { if (!told && !dead) { told = true; say('ready'); } }
		var M = K.mover({ draw: draw, calm: function () { return !!o.calm; }, live: function () { return !dead && !!gl && !lost && seen; } }), p = M.p;
		p.m = 0; p.rise = 1; p.flag = 0; p.fade = 0; p.crane = 0; p.away = 0; p.yaw = 0; p.drop = 1; p.nowed = 0; ['top', 'right', 'bottom', 'left'].forEach(function (k) { p['pad' + k] = 0; });
		if (getComputedStyle(host).position === 'static') host.style.position = 'relative'; host.style.touchAction = 'pan-y';

		/* ---- looking: an eye at the height of a first floor window, upright walls, the picture moved into the room that is clear ---- */
		function see(x, y, z, a) { var s = Math.sin(a), c = Math.cos(a), d = FAR - (x * s + z * c); return [V.x + V.f * (x * c - z * s) / d, V.y - V.f * (y - EYE) / d]; }
		function angle() { return yaw0 + p.yaw; }
		function room() { return { w: Math.max(60, size.w - pad.left - pad.right), h: Math.max(60, size.h - pad.top - pad.bottom) }; }
		function corners() { var W = q.W, D = q.D, H = q.H, s = q.w ? 0.45 : 0.15; return [[-W / 2 - 0.15, 0, 0.1], [-W / 2 - 0.15, 0, -D], [W / 2 + s, 0, 0.1], [W / 2 + s, 0, -D], [-W / 2, H + 0.5, 0], [W / 2 + s, H + 0.5, 0], [W / 2, H + 0.5, -D], [q.pole, H + 3.3, -1.7], [q.w ? W / 2 : 0, q.w ? Math.max(H, q.top(0) + 0.9) : H, CLOTH], [0, -0.1, 1.1]]; }
		function frame() {
			var r = room(), L = 1e9; yaw0 = r.w / r.h < 0.56 ? 0.38 : 0.46; var R = -1e9, A = 1e9, B = -1e9; V.f = 1; V.x = 0; V.y = 0; corners().forEach(function (c) { var s = see(c[0], c[1], c[2], yaw0); L = Math.min(L, s[0]); R = Math.max(R, s[0]); A = Math.min(A, s[1]); B = Math.max(B, s[1]); });
			V.f = Math.min(r.w / (R - L), r.h / (B - A)); V.x = pad.left + r.w / 2 - (L + R) / 2 * V.f; V.y = pad.top + (r.h - (B - A) * V.f) * 0.72 - A * V.f;
			if (G) { var c = G.cam, n = 1, far = 320; c.projectionMatrix.makePerspective(-V.x / V.f * n, (size.w - V.x) / V.f * n, V.y / V.f * n, -(size.h - V.y) / V.f * n, n, far); c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); }
		}
		function plan() { var r = room(); q = K.plan(o.data, hidden, r.w / r.h); q.pole = mix(q.x0, q.xs, 0.46) + 0.1; return q; }
		function backdrop() { var h = K.hour(night, 0), c = h.sky.map(function (x) { return css(x); }); P.sky = c[0]; host.style.background = 'linear-gradient(' + c[0] + ',' + c[1] + ' 34%,' + c[2] + ' 54%,' + c[3] + ' 68%,' + css(h.lawn[1]) + ' 70%,' + css(h.lawn[0]) + ')'; }

		/* ==================== making it ==================== */
		function col(c) { return new T.Color().setRGB(c[0], c[1], c[2], T.SRGBColorSpace); }
		/* a loan's cloth; by night the light is blue, so the dye is warmer, or it would look like a pension's */
		function dye(i) { var c = col(K.cloth(i, night)); if (night) { c.r *= 1.14; c.g *= 1.24; c.b *= 0.84; } return c; }
		function start() {
			if (dead) return; S = window.Stuff(T, night); gl = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' }); gl.shadowMap.enabled = true; gl.shadowMap.autoUpdate = false; gl.shadowMap.type = T.PCFSoftShadowMap; gl.setPixelRatio(dpr); gl.info.autoReset = false;
			var n = gl.domElement; n.setAttribute('aria-hidden', 'true'); n.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'; n.addEventListener('webglcontextlost', function (e) { e.preventDefault(); fail(); });
			make(); host.insertBefore(n, host.firstChild); gl.setSize(size.w, size.h, false); frame(); if (want && !o.calm) { p.rise = 0; }
			ready(); gl.shadowMap.needsUpdate = true; M.now(); if (twin) { var old = twin; twin = null; p.rise = 1; old.free(); M.now(); } else if (want && !o.calm) { M.to({ rise: 1 }, 900, function (t) { return t; }); }
			want = false; P.real = true; host.style.background = '';
		}
		function fail() { if (lost || dead) return; lost = true; P.real = false; if (gl) { gl.domElement.remove(); gl.dispose(); gl = null; } if (!twin) stand(); say('fail'); }
		/* the flat picture, in this one's place */
		function stand() { if (twin || dead) return; twin = window.TowerFlat(Object.assign({}, o, { hidden: hidden })); twin.pad(pad); twin.month(p.m, 0); if (shares) twin.part(shares, 0); ears.forEach(function (l, k) { if (k !== 'ready' && k !== 'fail') l.forEach(function (f) { twin.on(k, f); }); }); if (want) { twin.arrive(); want = false; } P.sky = twin.sky; ready(); }

		function make() {
			C = K.paint(night); var sc = new T.Scene(), i; G = { scene: sc, cam: new T.PerspectiveCamera(30, 1, 1, 320), zones: [], panes: [], halo: null };
			G.cam.matrixAutoUpdate = true; G.light = S.light(sc, 10.5); if (slow > 1) G.light.sun.shadow.mapSize.set(1024, 1024);
			G.U = { uRes: { value: new T.Vector2(1, 1) }, uSky: { value: [0, 1, 2, 3].map(function () { return new T.Vector3(); }) }, uTown: { value: new T.Vector3() }, uLand: { value: new T.Vector3() }, uSunC: { value: new T.Vector3() }, uGlow: { value: new T.Vector3() }, uSun: { value: new T.Vector3() }, uHz: { value: 1 }, uU: { value: 1 }, uPan: { value: 0 }, uNight: { value: night ? 1 : 0 }, uPx: { value: 1 }, uLamp: { value: 1 }, uHour: { value: 0 }, uQuiet: { value: new T.Vector2(0, 0) } };
			var tri = new T.BufferGeometry(); tri.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); var sky = new T.Mesh(tri, new T.ShaderMaterial({ vertexShader: SKY_V, fragmentShader: SKY_F, uniforms: G.U, depthTest: false, depthWrite: false })); sky.frustumCulled = false; sky.renderOrder = -10; sc.add(sky);
			G.L = { uNear: { value: new T.Vector3() }, uLand: G.U.uLand, uPath: { value: new T.Vector3() }, uRoad: { value: new T.Vector3() }, uInk: { value: new T.Vector3().fromArray(C.ink) }, uLampC: { value: new T.Vector3().fromArray(blend(C.gold, C.white, 0.34)) }, uDoor: { value: new T.Vector4(q.door ? q.door.x : 0, 0, 0, 0) }, uPost: { value: new T.Vector4(0, 0, 2.3, 0) }, uLamp: G.U.uLamp };
			var flat = new T.PlaneGeometry(500, 500).rotateX(-Math.PI / 2), land = new T.Mesh(flat, new T.ShaderMaterial({ vertexShader: LAND_V, fragmentShader: LAND_F, uniforms: G.L })); land.renderOrder = -5; sc.add(land);
			G.shade = new T.Mesh(new T.PlaneGeometry(60, 40).rotateX(-Math.PI / 2), new T.ShadowMaterial({ color: col(blend(C.ink, C.c5, 0.25)), opacity: night ? 0.42 : 0.24 })); G.shade.position.y = 0.012; G.shade.receiveShadow = true; sc.add(G.shade);
			G.house = new T.Group(); sc.add(G.house); q.zones.forEach(zone); if (q.empty) plot(); else roof(); cloth(); crane(); street(); halos(); G.key = ''; gone.clear(); free0 = null; gl.compile(sc, G.cam);
		}
		function unmake() { if (!G) return; G.scene.traverse(function (n) { if (n.isInstancedMesh) n.dispose(); if (n.geometry) n.geometry.dispose(); if (n.material) [].concat(n.material).forEach(function (m) { if (S.skins.indexOf(m) < 0) m.dispose(); }); }); if (G.light.sun.shadow.map) G.light.sun.shadow.map.dispose(); G = null; }

		/* a wall's paint: what a filter leaves out goes pale, from the right */
		function paintFor(Z) {
			var m = S.skins[0].clone(), u = { uCut: { value: 99 }, uFade: { value: 0 }, uPale: { value: col(C.pale) } }; m.onBeforeCompile = function (s) {
				Object.assign(s.uniforms, u); s.vertexShader = 'varying float vWx;\n' + s.vertexShader.split('#include <begin_vertex>').join('#include <begin_vertex>\n vWx = (modelMatrix * vec4(transformed, 1.0)).x;');
				s.fragmentShader = 'varying float vWx; uniform float uCut; uniform float uFade; uniform vec3 uPale;\n' + s.fragmentShader.split('#include <color_fragment>').join('#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, uPale, 0.86 * uFade * smoothstep(uCut - 0.012, uCut + 0.012, vWx));');
			}; m.customProgramCacheKey = function () { return 'tower-wall'; }; Z.u = u; return m;
		}
		function opening(s, w, grow) {
			var h = s, x0 = w.x - w.w / 2 - grow, x1 = w.x + w.w / 2 + grow, y0 = w.y, y1 = w.y + w.h + grow, r = (x1 - x0) / 2; h.moveTo(x0, y0); h.lineTo(x1, y0); if (w.arch) { h.lineTo(x1, y1 - r); h.absarc(w.x, y1 - r, r, 0, Math.PI, false); } else { h.lineTo(x1, y1); h.lineTo(x0, y1); } h.lineTo(x0, y0); return h;
		}
		function zone(Z) {
			var g = new T.Group(), b = S.build(), fine = light(S.build()), W = q.W, D = q.D, c = C[Z.tone] || C.stone, wall = col(c), up = col(blend(c, C.white, night ? 0.03 : 0.07)), trim = col(C.trim), dark = col(C.glass), rec = Z.style === 'loggia' ? 0.62 : Z.style === 'frieze' ? 0.16 : 0.34, list = q.windows.filter(function (w) { return w.z === Z.i; }), panes = [], last = Z.i === q.zones.length - 1;
			var s = new T.Shape(); s.moveTo(-W / 2, 0); s.lineTo(W / 2, 0); s.lineTo(W / 2, Z.h); s.lineTo(-W / 2, Z.h); s.closePath(); list.forEach(function (w) { s.holes.push(opening(new T.Path(), w, 0)); }); if (Z.door) s.holes.push(opening(new T.Path(), { x: Z.door.x, y: 0.001, w: Z.door.w, h: Z.door.h, arch: true }, 0));
			b.add(new T.ExtrudeGeometry(s, { depth: rec, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -rec), { col: wall, top: up });
			b.box(W, Z.h, D - rec, { at: [0, 0, -rec - (D - rec) / 2], col: wall, top: up });
			list.forEach(function (w) {
				panes.push({ w: w, x: w.x, y: w.y + w.h / 2, z: -rec + 0.012, sx: w.w + 0.04, sy: w.h + 0.04, r: 0 }); if (Z.style === 'frieze') return;
				/* frame, sill, glazing bars */
				if (w.arch) { var f = opening(new T.Shape(), w, 0.085); f.holes.push(opening(new T.Path(), w, 0)); fine.add(new T.ExtrudeGeometry(f, { depth: 0.1, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -0.05), { col: trim }); if (Z.style === 'arch') fine.box(0.15, 0.2, 0.12, { at: [w.x, w.y + w.h + 0.0, 0.03], col: trim }); }
				else { [-1, 1].forEach(function (k) { fine.box(0.08, w.h, 0.1, { at: [w.x + k * (w.w / 2 + 0.04), w.y, 0], col: trim }); }); b.box(w.w + 0.24, 0.1, 0.16, { at: [w.x, w.y + w.h, 0.02], col: trim }); }
				if (Z.style !== 'loggia') { b.box(w.w + 0.28, 0.08, 0.24, { at: [w.x, w.y - 0.08, 0.04], col: trim }); tile(fine, 0.04, w.h, w.x, w.y, -rec + 0.1, trim); tile(fine, w.w, 0.04, w.x, w.y + w.h * 0.56, -rec + 0.1, trim); }
			});
			/* the two sides: plainer, the same windows at the same floors. Those in the lenders' corner light with the front's */
			if (Z.style !== 'frieze') {
				var deep = q.w / W * D, zs = deep > 0.8 ? [deep / 2, mix(deep, D, 0.32), mix(deep, D, 0.74)] : [deep + (D - deep) * 0.2, deep + (D - deep) * 0.52, deep + (D - deep) * 0.83]; if (zs[1] - zs[0] < 0.95) zs.splice(1, 1);
				Z.floors.forEach(function (f) { zs.forEach(function (z) { [1].forEach(function (k) {
					var ww = 0.62, hh = f.h * 0.54, y = f.y + f.h * 0.24, x = k * (W / 2); fine.box(0.07, hh + 0.14, ww + 0.14, { at: [x, y - 0.07, -z], col: trim }); fine.box(0.15, 0.07, ww + 0.24, { at: [x + k * 0.04, y - 0.1, -z], col: trim }); [[0.035, hh, 0, 0], [ww, 0.035, 0, hh * 0.56]].forEach(function (g) { fine.add(new T.PlaneGeometry(g[0], g[1]).translate(0, g[1] / 2, 0), { at: [x + 0.06, y + g[3], -z], turn: [0, Math.PI / 2, 0], col: trim }); });
					panes.push({ w: { side: k > 0 && z < deep + 0.25, at: Z.y + y, h: hh, x: k * W / 2, z: Z.i, far: true }, x: x + k * 0.042, y: y + hh / 2, z: -z, sx: ww, sy: hh, r: k * Math.PI / 2 });
				}); }); });
			}
			/* corner posts, the line where the lenders' stretch begins, and the ledge over the storey */
			b.box(0.3, Z.h, 0.3, { at: [W / 2 - 0.1, 0, -D + 0.1], col: trim }); [[-W / 2, 1], [W / 2, 1], [q.xs, 0]].forEach(function (x) { if (x[1]) b.box(0.3, Z.h, 0.3, { at: [x[0] + (x[0] < 0 ? 0.1 : -0.1), 0, -0.1], col: trim }); else if (q.w && q.xs > -W / 2 + 0.5) b.box(0.2, Z.h, 0.1, { at: [x[0], 0, 0.005], col: trim }); });
			var i, hh = Z.h < 0.4 ? 0.04 : 0.13; b.box(W + 0.26, hh, D + 0.26, { at: [0, Z.h - hh, -D / 2], col: trim });
			dress(Z, b, fine, list, rec);
			var paint = paintFor(Z); [b.done(Z.id), fine.done(Z.id + '-fine')].forEach(function (m, k) { m.children.forEach(function (x) { if (x.material === S.skins[0]) x.material = paint; if (k) x.castShadow = false; }); g.add(m); });
			stock(Z, g, list, rec, paint);
			/* the panes: one draw */
			var pg = new T.PlaneGeometry(1, 1), cs = [], pos = pg.attributes.position; for (i = 0; i < pos.count; i++) { var l = pos.getY(i) > 0 ? 0.84 : 1; cs.push(l, l, l); } pg.setAttribute('color', new T.BufferAttribute(new Float32Array(cs), 3));
			var im = new T.InstancedMesh(pg, new T.MeshBasicMaterial({ vertexColors: true }), panes.length), X = new T.Object3D(); panes.forEach(function (a, k) { X.position.set(a.x, a.y, a.z); X.rotation.set(0, a.r, 0); X.scale.set(a.sx, a.sy, 1); X.updateMatrix(); im.setMatrixAt(k, X.matrix); im.setColorAt(k, dark); }); im.frustumCulled = false; g.add(im); G.panes.push({ im: im, list: panes, Z: Z });
			Z.g = g; G.house.add(g); G.zones.push(Z);
		}
		function plain(g) { g.children.forEach(function (x) { x.castShadow = false; }); return g; }
		function light(b) { b.box = function (w, h, d, a) { var g = new T.BoxGeometry(w, h, d).translate(0, h / 2, 0); g.setIndex(Array.prototype.slice.call(g.index.array, 0, 30)); return b.add(g, a); }; return b; }
		function tile(b, w, h, x, y, z, c) { b.add(new T.PlaneGeometry(w, h).translate(0, h / 2, 0), { at: [x, y, z], col: c }); }
		function plant(b, x, y, z, h, pot, leaf) { b.drum(h * 0.16, h * 0.22, h * 0.34, { at: [x, y, z], col: col(pot), sides: 7 }); [[0, 0.72, 0.3], [-0.16, 0.5, 0.2], [0.17, 0.52, 0.2]].forEach(function (k) { b.ball(h * k[2], { at: [x + k[0] * h, y + k[1] * h, z], col: col(blend(leaf, C.ink, 0.12)), top: col(blend(leaf, C.gold, 0.22)), fine: 0 }); }); }
		var KEPT = new Map(window.Things ? [['loggia', 'workplace_pension'], ['arch', 'mutual_fund']].filter(function (x) { return window.Things.of(x[1]); }) : []);
		/* in the windows of a storey, the very picture its card shows, made shallow enough to stand behind the wall */
		function stock(Z, g, list, rec, paint) {
			var type = KEPT.get(Z.style); if (!type) return; var b = S.build(), o1 = { low: true, country: 'UK', id: Z.id }, s = window.Things.size(S, type, o1), most = 0, n; list.forEach(function (w) { if (w.side || (Z.style === 'loggia' && w.bay % 3)) return; var k = Math.min(w.w * 0.9 / s.w, w.h * (Z.style === 'loggia' ? 0.8 : 0.84) / s.h); most = Math.max(most, k); window.Things.pour(S, b, type, o1, { at: [w.x - (s.x0 + s.x1) / 2 * k, w.y + 0.01 - s.y0 * k, 0], k: k, low: true }); });
			if (!most) return; n = window.Things.done(S, b, Z.id + '-things'); var flat = Math.min(1, (rec - 0.1) / ((s.z1 - s.z0) * most)); n.scale.z = flat; n.position.z = -0.04 - s.z1 * most * flat; n.traverse(function (x) { if (!x.isMesh) return; x.castShadow = false; if (x.material === S.skins[0]) x.material = paint; }); g.add(n);
		}
		/* what makes each storey its own kind: a home, chairs to rest in, bars that rise, safes, a money box */
		function dress(Z, b, fine, list, rec) {
			var W = q.W, c = C[Z.tone] || C.stone, trim = col(C.trim), i, n, die = S.dice(Z.id), G1 = col(C.gold), ink = col(C.ink);
			list.forEach(function (w, k) {
				var x = w.x, y = w.y, z = -rec + 0.2, h = w.h, ww = w.w;
				if (Z.style === 'home') {
					/* shutters, curtains, flowers */
					if (ww < 0.9 && !w.arch) [-1, 1].forEach(function (s) { b.box(0.2, h, 0.05, { at: [x + s * (ww / 2 + 0.2), y, 0.035], col: col(blend(C.trim, C.c3, 0.5)), top: col(blend(C.trim, C.c3, 0.38)) }); for (i = 1; i < 6; i++) tile(fine, 0.15, 0.025, x + s * (ww / 2 + 0.2), y + h * i / 6, 0.066, col(blend(C.trim, C.c3, 0.72))); });
					[-1, 1].forEach(function (s) { fine.add(new T.PlaneGeometry(ww * 0.24, h * 0.94), { at: [x + s * ww * 0.37, y + h * 0.5, -rec + 0.05], col: col(blend(C.trim, C.c1, 0.2)) }); });
					if ((k + w.j) % 3 === 0 && !w.side) { b.box(ww + 0.1, 0.13, 0.2, { at: [x, y + 0.0, 0.13], col: col(blend(C.c4, C.ink, 0.2)) }); for (i = 0; i < 5; i++) fine.ball(0.085, { at: [x + (i - 2) * ww * 0.23, y + 0.18 + 0.03 * (i % 2), 0.15], col: col(i % 2 ? C.coral : blend(C.leaf, C.gold, 0.12)), fine: 0 }); }
				} else if (Z.style === 'loggia') {
					for (n = Math.round(ww / 0.15), i = 0; i <= n; i++) fine.box(0.035, 0.34, 0.035, { at: [x - ww / 2 + ww * i / n, y, -0.07], col: trim }); b.box(ww, 0.05, 0.09, { at: [x, y + 0.34, -0.07], col: trim }); if (w.side) return;
					if (w.bay % 3 === 0) { /* the chair: stock() */ } else if (w.bay % 3 === 1) { plant(fine, x + 0.24, y, z, 0.74, C.c1, C.leaf); b.drum(0.16, 0.16, 0.03, { at: [x - 0.18, y + 0.34, z], col: trim, sides: 10 }); fine.box(0.04, 0.34, 0.04, { at: [x - 0.18, y, z], col: trim }); fine.drum(0.045, 0.05, 0.09, { at: [x - 0.2, y + 0.37, z], col: G1, sides: 8 }); }
					else plant(fine, x - 0.05, y, z, 0.86, C.gold, C.leaf);
				} else if (Z.style === 'arch' && !w.side && !KEPT.has('arch')) {
					[0.26, 0.4, 0.58, 0.8].forEach(function (k2, j) { b.box(ww * 0.17, h * k2, 0.13, { at: [x - ww * 0.36 + j * ww * 0.24, y, -0.13], col: col(j === 3 ? C.c3 : blend(C.c4, C.ink, 0.34)), top: col(j === 3 ? blend(C.c3, C.white, 0.14) : blend(C.c4, C.ink, 0.16)) }); });
				} else if (Z.style === 'vault' && !w.side) {
					var s = Math.min(ww, h) * 0.9, sy = y + s * 0.47; b.box(s, s * 0.94, 0.2, { at: [x, y, -0.19], col: col(blend(c, C.ink, 0.3)), top: col(blend(c, C.ink, 0.1)) }); fine.add(new T.CylinderGeometry(s * 0.37, s * 0.37, 0.06, 14), { at: [x, sy, -0.07], turn: [Math.PI / 2, 0, 0], col: col(blend(C.trim, c, 0.18)) }); fine.add(new T.CylinderGeometry(s * 0.27, s * 0.27, 0.04, 14), { at: [x, sy, -0.03], turn: [Math.PI / 2, 0, 0], col: col(blend(c, C.white, 0.24)) }); [0, 1].forEach(function (k3) { fine.add(new T.BoxGeometry(s * 0.46, 0.035, 0.03), { at: [x, sy, 0.01], turn: [0, 0, k3 * Math.PI / 2 + 0.5], col: G1 }); }); fine.add(new T.CylinderGeometry(s * 0.09, s * 0.09, 0.05, 8), { at: [x, sy, 0.02], turn: [Math.PI / 2, 0, 0], col: G1 });
				} else if (Z.style === 'vault' || Z.style === 'arch') { /* plain behind the cloth */ }
			});
			var d = Z.door; if (d) {
				var r = d.w / 2, f = opening(new T.Shape(), { x: d.x, y: 0, w: d.w, h: d.h, arch: true }, 0.13); f.holes.push(opening(new T.Path(), { x: d.x, y: 0, w: d.w, h: d.h, arch: true }, 0)); b.add(new T.ExtrudeGeometry(f, { depth: 0.16, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -0.04), { col: trim });
				b.box(d.w, d.h - r, 0.08, { at: [d.x, 0, -0.2], col: col(blend(C.ink, C.c2, 0.34)) }); b.add(new T.CircleGeometry(r, 12, 0, Math.PI), { at: [d.x, d.h - r, -0.18], col: col(C.gold), glow: true }); [-1, 1].forEach(function (s) { b.box(r * 0.66, (d.h - r) * 0.34, 0.03, { at: [d.x + s * r * 0.47, 0.1, -0.15], col: col(blend(C.ink, C.c2, 0.52)) }); b.box(r * 0.66, (d.h - r) * 0.34, 0.03, { at: [d.x + s * r * 0.47, (d.h - r) * 0.55, -0.15], col: col(blend(C.ink, C.c2, 0.52)) }); }); b.ball(0.045, { at: [d.x + 0.07, (d.h - r) * 0.5, -0.12], col: G1, fine: 0 });
				[0, 1, 2].forEach(function (k) { b.box(d.w + 0.95 - k * 0.24, 0.05, 0.62 - k * 0.18, { at: [d.x, k * 0.05 - 0.02, 0.31 - k * 0.09], col: col(blend(C.trim, C.stone, 0.2 - k * 0.07)) }); });
				[-1, 1].forEach(function (s) { var x = d.x + s * (r + 0.27); b.box(0.05, 0.05, 0.16, { at: [x, d.h * 0.9, 0.08], col: col(C.slate) }); b.drum(0.06, 0.085, 0.19, { at: [x, d.h * 0.66, 0.16], col: G1, glow: true, sides: 6 }); b.drum(0.11, 0.02, 0.09, { at: [x, d.h * 0.66 + 0.19, 0.16], col: col(C.slate), sides: 6 }); });
			}
			if (Z.style === 'home') {
				/* an iron balcony along the first floor, as far as the lenders' stretch */
				if (Z.floors.length > 2) { var y = Z.floors[1].y, x0 = q.x0 + 0.34, x1 = (q.w ? q.xs : q.x1) - 0.22, w = x1 - x0, m = (x0 + x1) / 2; b.box(w, 0.09, 0.46, { at: [m, y + 0.05, 0.22], col: trim }); b.box(w, 0.045, 0.045, { at: [m, y + 0.5, 0.42], col: col(C.slate) }); for (n = Math.round(w / 0.17), i = 0; i <= n; i++) fine.box(0.028, 0.38, 0.028, { at: [x0 + w * i / n, y + 0.13, 0.42], col: col(C.slate) }); [x0, x1].forEach(function (x) { b.box(0.045, 0.045, 0.42, { at: [x, y + 0.5, 0.21], col: col(C.slate) }); }); for (n = Math.max(2, Math.round(w / 1.3)), i = 0; i <= n; i++) b.box(0.1, 0.24, 0.3, { at: [x0 + 0.14 + (w - 0.28) * i / n, y - 0.18, 0.13], col: trim }); plant(b, x0 + 0.3, y + 0.13, 0.22, 0.5, C.gold, C.leaf); plant(b, x1 - 0.3, y + 0.13, 0.22, 0.42, C.coral, C.leaf); }
				/* the cat, on the sill of a window of its own */
				var sill = list.filter(function (w) { return !w.side && w.j === (Z.floors.length > 2 ? 2 : 0); }).pop(); if (sill) { var k = C.ink, cx = sill.x + sill.w * 0.12, cy = sill.y, cz = 0.05; b.add(new T.SphereGeometry(0.1, 7, 6), { at: [cx, cy + 0.1, cz], scale: [0.95, 1.15, 0.85], col: col(blend(k, C.c4, 0.2)) }); b.ball(0.072, { at: [cx - 0.03, cy + 0.255, cz + 0.02], col: col(blend(k, C.c4, 0.2)) }); [-1, 1].forEach(function (s) { b.add(new T.ConeGeometry(0.03, 0.06, 4), { at: [cx - 0.03 + s * 0.04, cy + 0.325, cz + 0.02], col: col(blend(k, C.c4, 0.2)) }); }); b.add(new T.TorusGeometry(0.11, 0.022, 5, 8, Math.PI * 1.1), { at: [cx + 0.1, cy - 0.02, cz + 0.05], turn: [0, 0.2, -Math.PI * 0.62], col: col(blend(k, C.c4, 0.2)) }); }
			}
		}
		/* the terrace on top: a garden room, a chimney, washing on a line, pots, the pole for the flag. None of it is measured */
		/* nothing owned yet: the footings, pegs and a line, and the crane waiting */
		function plot() { var b = S.build(), c = col(blend(C.stone, C.white, 0.5)), W = q.W, D = q.D, i; G.roof = new T.Group(); G.house.add(G.roof); G.flag = new T.Object3D(); G.bunt = new T.Object3D(); [[0, -0.15, W, 0.3], [0, -D + 0.15, W, 0.3], [-W / 2 + 0.15, -D / 2, 0.3, D], [W / 2 - 0.15, -D / 2, 0.3, D], [q.x0 + W * 0.6, -D / 2, 0.3, D]].forEach(function (k) { b.box(k[2], 0.3, k[3], { at: [k[0], 0, k[1]], col: c }); }); b.box(W - 0.3, 0.06, D - 0.3, { at: [0, 0, -D / 2], col: col(C.sand) }); [[-1, 0.3], [1, 0.3], [-1, -D - 0.3], [1, -D - 0.3]].forEach(function (k) { b.box(0.08, 0.8, 0.08, { at: [k[0] * (W / 2 + 0.3), 0, k[1]], col: col(C.plank) }); }); b.box(W + 0.6, 0.03, 0.03, { at: [0, 0.62, 0.3], col: col(C.coral) }); [-1, 1].forEach(function (k) { b.box(0.03, 0.03, D + 0.6, { at: [k * (W / 2 + 0.3), 0.62, -D / 2], col: col(C.coral) }); }); for (i = 0; i < 12; i++) b.box(0.36, 0.12, 0.2, { at: [W * 0.28 + (i % 4) * 0.38, 0.3 + Math.floor(i / 4) * 0.125, -0.5], col: col(blend(C.c1, C.trim, i % 2 ? 0.26 : 0.1)) }); G.roof.add(b.done('plot')); }
		function roof() {
			var b = S.build(), f = light(S.build()), W = q.W, D = q.D, trim = col(C.trim), slate = col(C.slate), i, n, cx = mix(q.x0, q.xs, 0.46), g = new T.Group(); G.roof = g; G.house.add(g); b.box(W + 0.3, 0.1, D + 0.3, { at: [0, 0, -D / 2], col: trim }); b.box(W + 0.5, 0.1, D + 0.5, { at: [0, 0.1, -D / 2], col: trim }); for (i = 0, n = Math.round(W / 0.36); i <= n; i++) f.box(0.1, 0.1, 0.1, { at: [-W / 2 + i * W / n, -0.2, 0.2], col: trim }); g.add(b.done('cornice')); b = S.build(); var up = new T.Group(); up.position.y = 0.2; g.add(up);
			n = Math.round(W / 0.34); for (i = 0; i <= n; i++) f.box(0.075, 0.34, 0.075, { at: [q.x0 + 0.05 + (W - 0.1) * i / n, 0, -0.06], col: trim }); b.box(W + 0.1, 0.07, 0.16, { at: [0, 0.34, -0.06], col: trim }); n = Math.round(D / 0.4); for (i = 1; i <= n; i++) [1].forEach(function (s) { f.box(0.075, 0.34, 0.075, { at: [s * (W / 2 - 0.05), 0, -D * i / n], col: trim }); }); [1, -1].forEach(function (s) { b.box(0.16, 0.07, D, { at: [s * (W / 2 - 0.05), 0.34, -D / 2], col: trim }); b.ball(0.13, { at: [s * (W / 2 - 0.05), 0.5, -0.06], col: col(C.gold), fine: 1 }); });
			/* the garden room, lit at night */
			var rw = Math.min(1.9, W * 0.34), red = col(blend(C.c1, C.trim, 0.1)); b.box(rw, 0.95, 1.5, { at: [cx, 0, -1.9], col: trim }); [-1, 0, 1].forEach(function (k) { b.box(rw * 0.22, 0.52, 0.03, { at: [cx + k * rw * 0.29, 0.26, -1.14], col: col(K.lit(night, 0.6)), glow: true }); }); [0, 1].forEach(function (k) { b.box(0.03, 0.5, 0.34, { at: [cx + rw / 2, 0.26, -1.6 - k * 0.6], col: col(K.lit(night, 0.6)), glow: true }); });
			var hip = new T.CylinderGeometry(0.34, 1, 0.66, 4, 1).rotateY(Math.PI / 4).translate(0, 0.33, 0); b.add(hip, { at: [cx, 0.95, -1.9], scale: [(rw + 0.34) / 1.414, 1, 1.84 / 1.414], col: slate, top: col(blend(C.slate, C.white, 0.14)) }); b.box(rw + 0.3, 0.06, 1.8, { at: [cx, 0.92, -1.9], col: trim });
			b.drum(0.035, 0.028, 1.75, { at: [q.pole, 1.5, -1.9], col: trim, sides: 6 }); b.ball(0.075, { at: [q.pole, 3.28, -1.9], col: col(C.gold) });
			[q.x0 + 0.55].forEach(function (x) { b.box(0.5, 1.15, 0.5, { at: [x, 0, -2.4], col: red }); b.box(0.62, 0.1, 0.62, { at: [x, 1.12, -2.4], col: trim }); [-0.11, 0.12].forEach(function (k) { b.drum(0.08, 0.065, 0.26, { at: [x + k, 1.22, -2.4], col: red, sides: 8 }); }); });
			/* washing: brought in when the pennants go up */
			var wb = S.build();
			var a = cx + rw / 2 + 0.5, e = q.x1 - 0.36; if (e - a > 1) { [a, e].forEach(function (x) { wb.drum(0.03, 0.025, 1.28, { at: [x, 0, -0.9], col: slate, sides: 5 }); }); wb.box(e - a, 0.018, 0.018, { at: [(a + e) / 2, 1.2, -0.9], col: slate }); n = Math.max(3, Math.round((e - a) / 0.42)); for (i = 0; i < n; i++) { var hh = [0.52, 0.36, 0.46, 0.3, 0.5][i % 5]; wb.box((e - a) / n * 0.72, hh, 0.02, { at: [a + (e - a) * (i + 0.5) / n, 1.2 - hh, -0.9 + 0.01 * (i % 2)], col: col([C.white, C.coral, C.water, C.gold, C.trim][i % 5]) }); } }
			plant(b, q.x0 + 0.42, 0, -0.5, 0.86, C.c1, C.leaf); plant(b, q.x0 + 0.95, 0, -0.42, 0.62, C.gold, C.leaf); if (e - a <= 1) plant(b, q.x1 - 0.5, 0, -0.6, 0.8, C.c1, C.leaf);
			/* cash: a money box on the parapet, if there is a storey for it */
			if (q.zones.some(function (Z) { return Z.tone === 'c3'; })) { var x = mix(q.x0, q.xs, 0.86), gr = col(C.c3), gt = col(blend(C.c3, C.white, 0.16)); b.add(new T.SphereGeometry(0.3, 9, 6), { at: [x, 0.74, -0.16], scale: [1.25, 1, 0.95], col: gr, top: gt }); b.add(new T.CylinderGeometry(0.09, 0.1, 0.1, 8), { at: [x - 0.38, 0.72, -0.1], turn: [0, 0, Math.PI / 2], col: gt }); [[-0.18, 0.08], [0.18, 0.08], [-0.18, -0.12], [0.18, -0.12]].forEach(function (k) { b.drum(0.06, 0.07, 0.16, { at: [x + k[0], 0.4, -0.16 + k[1]], col: gr, sides: 6 }); }); [-1, 1].forEach(function (s) { b.add(new T.ConeGeometry(0.07, 0.13, 4), { at: [x - 0.2, 1.04, -0.16 + s * 0.14], turn: [s * 0.3, 0, 0.2], col: gr }); }); b.box(0.2, 0.03, 0.05, { at: [x + 0.04, 1.02, -0.16], col: col(C.ink) }); }
			up.add(b.done('roof')); up.add(plain(f.done('roof-fine'))); G.wash = wb.done('washing'); up.add(G.wash);
			/* the flag, rolled up until nothing is owed */
			var fg = new T.PlaneGeometry(2.1, 1.12, 14, 3).translate(1.05, 0, 0), pos = fg.attributes.position; for (i = 0; i < pos.count; i++) { var u = pos.getX(i); pos.setZ(i, 0.16 * Math.sin(u * 3.3) * Math.min(1, u * 1.4)); pos.setY(i, pos.getY(i) - 0.05 * u + 0.05 * Math.sin(u * 3.3)); } fg.computeVertexNormals(); G.flag = new T.Mesh(fg, new T.MeshLambertMaterial({ color: col(C.gold), side: T.DoubleSide, emissive: col(C.gold), emissiveIntensity: 0.22 })); G.flag.castShadow = true; G.flag.position.set(q.pole + 0.03, 2.68, -1.9); up.add(G.flag);
			var pb = S.build(), dyes = [C.c1, C.gold, C.c2, C.white, C.c3, C.coral, C.c5]; [[q.x0 + 0.06, -1], [q.x1 - 0.06, 1]].forEach(function (e) {
				function hung(t) { return new T.Vector3(mix(q.pole, e[0], t), mix(3.14, 0.56, t) - 0.34 * Math.sin(Math.PI * t), mix(-1.9, -0.04, t)); } var m = Math.max(6, Math.round(Math.hypot(e[0] - q.pole, 3.2) / 0.42)), j; for (j = 0; j < m; j++) { var v0 = hung((j + (e[1] > 0 ? 0 : 1)) / m), v1 = hung((j + (e[1] > 0 ? 1 : 0)) / m), dx = v1.x - v0.x, dz = v1.z - v0.z, run = Math.hypot(dx, dz), long = Math.hypot(run, v1.y - v0.y), turn = [0, -Math.atan2(dz, dx), Math.atan2(v1.y - v0.y, run)], mid = [(v0.x + v1.x) / 2, (v0.y + v1.y) / 2, (v0.z + v1.z) / 2], tri = new T.Shape(); pb.add(new T.BoxGeometry(long * 1.04, 0.024, 0.024), { at: mid, turn: turn, col: slate }); tri.moveTo(-long * 0.44, 0); tri.lineTo(0, -0.44); tri.lineTo(long * 0.44, 0); tri.closePath(); pb.add(new T.ShapeGeometry(tri), { at: mid, turn: turn, col: col(dyes[j % dyes.length]), glow: true }); }
			}); G.bunt = plain(pb.done('pennants')); up.add(G.bunt);
		}

		/* the lenders' stretch: a corner of the building in poles and cloth, as wide on the side as on the front */
		function cloth() {
			var g = new T.Group(); G.cloth = g; G.scene.add(g); G.deep = q.w / q.W * q.D; if (!q.w) return; var w = q.w, s = G.deep, x0 = q.xs, x1 = q.x1, X = x1 + SIDE, path = [[x0, 0.04], [x0, CLOTH - 0.06], [x0 + 0.06, CLOTH], [x1, CLOTH], [X, CLOTH - SIDE], [X, -s]], pts = [], run = 0, i, j;
			for (i = 0; i < path.length - 1; i++) { var a = path[i], b = path[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 0.062)), nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L; for (j = 0; j < n + (i === path.length - 2 ? 1 : 0); j++) { var t = j / n, u = run + L * t, k = Math.sin(u * 23) * 0.5 + Math.sin(u * 9.1 + 1) * 0.32; pts.push([mix(a[0], b[0], t) - nx * 0.034 * k, mix(a[1], b[1], t) - nz * 0.034 * k, k]); } run += L; }
			var P3 = [], N3 = [], C3 = [], I3 = []; pts.forEach(function (v, k) { var u = pts[Math.max(0, k - 1)], x = pts[Math.min(pts.length - 1, k + 1)], dx = x[0] - u[0], dz = x[1] - u[1], l = Math.hypot(dx, dz) || 1, sh = 0.93 + 0.1 * v[2]; [0, 1].forEach(function (y) { P3.push(v[0], y, v[1]); N3.push(-dz / l, 0, dx / l); var f = Math.min(1, sh); C3.push(f, f, f); }); if (k) { var o1 = k * 2; I3.push(o1 - 2, o1, o1 - 1, o1, o1 + 1, o1 - 1); } });
			var cg = new T.BufferGeometry(); cg.setAttribute('position', new T.BufferAttribute(new Float32Array(P3), 3)); cg.setAttribute('normal', new T.BufferAttribute(new Float32Array(N3), 3)); cg.setAttribute('color', new T.BufferAttribute(new Float32Array(C3), 3)); cg.setIndex(I3);
			G.cm = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, emissive: col(C.trim), emissiveIntensity: night ? 0.15 : 0.16 }); G.bands = new T.InstancedMesh(cg, G.cm, q.loans.length); q.loans.forEach(function (l, k) { G.bands.setColorAt(k, dye(l.tint)); }); G.bands.castShadow = G.bands.receiveShadow = true; G.bands.frustumCulled = false; g.add(G.bands);
			G.fall = new T.Mesh(cg, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, transparent: true })); G.fall.visible = false; G.fall.castShadow = true; G.scene.add(G.fall);
			/* one turn of pipe round the corner, drawn at every lift; a turn of boards; the posts */
			function turn(r, c, off, drop) { var b = S.build(), z = CLOTH + off, x = X + off; b.box(x1 - x0 + 0.12, r, r, { at: [(x0 + x1) / 2 - 0.06, drop || 0, z], col: c }); b.add(new T.BoxGeometry((SIDE + off) * 1.414 + r * 0.6, r, r).translate(0, r / 2, 0), { at: [(x1 + x) / 2, drop || 0, CLOTH + off - (SIDE + off) / 2], turn: [0, Math.PI / 4, 0], col: c }); b.box(r, r, CLOTH - SIDE + s + 0.14, { at: [x, drop || 0, (CLOTH - SIDE - s - 0.1) / 2], col: c }); b.box(r, r, CLOTH + 0.1, { at: [x0 - off * 0.6, drop || 0, CLOTH / 2], col: c }); return b; }
			function one(b, count, cast) { var m = b.done('x').children[0], im = new T.InstancedMesh(m.geometry, G.pm, count); im.castShadow = !!cast; im.receiveShadow = true; im.frustumCulled = false; g.add(im); return im; }
			G.pm = S.skins[0].clone(); var pole = col(C.pole), plank = col(C.plank); G.lifts = one(turn(0.042, pole, 0.1), 18, true); G.seams = one(turn(0.085, plank, 0.07), Math.max(1, q.loans.length)); G.rails = one(turn(0.042, pole, 0.1), 2);
			var d = S.build(); d.box(w + 0.16, 0.07, CLOTH + 0.1, { at: [(x0 + x1) / 2, 0, (CLOTH + 0.1) / 2], col: plank }); d.box(SIDE + 0.1, 0.07, CLOTH - SIDE + s + 0.1, { at: [x1 + (SIDE + 0.1) / 2, 0, (CLOTH - SIDE - s) / 2], col: plank }); for (i = 0; i < 4; i++) d.box(w + 0.17, 0.02, 0.018, { at: [(x0 + x1) / 2, 0.062, 0.12 + i * 0.13], col: col(blend(C.plank, C.ink, 0.3)) }); G.deck = d.done('deck'); g.add(G.deck);
			var at = [], np = Math.max(1, Math.round(w / 0.85)), ns = Math.max(1, Math.round(s / 0.9)); for (i = 0; i <= np; i++) at.push([mix(x0 + 0.02, x1 - 0.02, i / np), CLOTH + 0.1]); for (i = 0; i <= ns; i++) at.push([X + 0.1, mix(CLOTH - SIDE - 0.02, -s, i / ns)]); at.push([x0 - 0.06, 0.1]); var pb = S.build(); pb.drum(0.027, 0.027, 1, { col: pole, sides: 6 }); G.poles = one(pb, at.length, true); G.poles.at = at; var fb = S.build(); fb.box(0.2, 0.05, 0.2, { col: plank }); G.feet = one(fb, at.length);
			/* a cross brace for every other lift */
			var bb = S.build(), bw = (x1 - x0) / np; bb.add(new T.BoxGeometry(Math.hypot(bw, 0.95), 0.03, 0.025), { turn: [0, 0, Math.atan2(0.95, bw)], at: [0, 0.475, 0], col: pole }); G.brace = one(bb, 18); G.brace.bw = bw; G.brace.np = np;
			/* bricks, a barrow and cones at its foot, which go when it does */
			var t2 = S.build(), br = col(blend(C.c1, C.trim, 0.26)); for (i = 0; i < 9; i++) t2.box(0.3, 0.1, 0.16, { at: [x1 + 0.72 + (i % 3) * 0.32, Math.floor(i / 3) * 0.105, 0.95 + (Math.floor(i / 3) % 2) * 0.03], col: i % 2 ? br : col(blend(C.c1, C.ink, 0.12)) }); t2.box(1.05, 0.05, 0.3, { at: [x1 + 1.04, -0.02, 0.95], col: plank });
			[[x0 + 0.2, 1.15], [x0 + 0.95, 1.25]].forEach(function (k) { t2.drum(0.12, 0.025, 0.36, { at: [k[0], 0.02, k[1]], col: col(C.coral), sides: 8 }); t2.drum(0.083, 0.062, 0.08, { at: [k[0], 0.17, k[1]], col: col(C.white), sides: 8 }); t2.box(0.28, 0.03, 0.28, { at: [k[0], 0, k[1]], col: col(C.coral) }); });
			G.site = plain(t2.done('site')); G.scene.add(G.site);
		}
		function crane() {
			if (!q.w && !q.empty) return; var g = new T.Group(), jib = new T.Group(), b = S.build(), y = col(C.gold), yd = col(blend(C.gold, C.c4, 0.34)), slate = col(C.slate), top = 13.1, r = 0.19, i, n = 15, s = top / n; G.crane = g; G.jib = jib; g.position.set(q.x1 - 0.5, 0, -q.D - 1.3); g.rotation.y = 0.2;
			[[-r, -r], [r, -r], [-r, r], [r, r]].forEach(function (k) { b.box(0.07, top, 0.07, { at: [k[0], 0, k[1]], col: y }); }); for (i = 0; i < n; i++) { var L = Math.hypot(2 * r, s), a = Math.atan2(s, 2 * r) * (i % 2 ? 1 : -1); [r, -r].forEach(function (z) { b.add(new T.BoxGeometry(L, 0.045, 0.04), { at: [0, s * (i + 0.5), z], turn: [0, 0, a], col: yd }); }); b.add(new T.BoxGeometry(0.04, 0.045, L), { at: [r, s * (i + 0.5), 0], turn: [-a, 0, 0], col: yd }); b.box(2 * r, 0.04, 0.04, { at: [0, s * (i + 1), r], col: yd }); } b.box(1.1, 0.24, 1.1, { at: [0, 0, 0], col: col(blend(C.stone, C.white, 0.4)) }); g.add(plain(b.done('mast')));
			b = S.build(); var J = 5.6, B = 1.9, h = 0.42; [[0, 0.16], [0, -0.16]].forEach(function (k) { b.box(J + B, 0.06, 0.06, { at: [-(J - B) / 2, 0, k[1]], col: y }); }); b.add(new T.BoxGeometry(J, 0.055, 0.055), { at: [-J / 2, h / 2 + 0.1, 0], turn: [0, 0, Math.atan2(h * 0.7, J)], col: y }); for (i = 0; i < 12; i++) { var x = -J * (i + 0.5) / 12, hh = mix(h + 0.1, 0.1, (i + 0.5) / 12); b.add(new T.BoxGeometry(Math.hypot(J / 12, hh), 0.035, 0.035), { at: [x, hh / 2 + 0.03, 0.08 * (i % 2 ? 1 : -1)], turn: [0, 0, Math.atan2(hh, J / 12) * (i % 2 ? 1 : -1)], col: yd }); }
			b.drum(0.17, 0.05, 1.15, { at: [0, 0, 0], col: y, sides: 4 }); [[-J * 0.62, 0.22], [B * 0.9, 0.1]].forEach(function (k) { var L2 = Math.hypot(k[0], 1.12 - k[1]); b.add(new T.BoxGeometry(L2, 0.025, 0.025), { at: [k[0] / 2, (1.12 + k[1]) / 2, 0], turn: [0, 0, -Math.atan2(1.12 - k[1], k[0])], col: slate }); });
			b.box(0.62, 0.5, 0.46, { at: [B - 0.3, -0.5, 0], col: slate }); b.box(0.42, 0.46, 0.4, { at: [-0.34, -0.48, 0.2], col: y }); b.box(0.3, 0.24, 0.02, { at: [-0.34, -0.3, 0.41], col: col(C.glass), glow: false }); b.ball(0.07, { at: [-J, 0.12, 0], col: col(C.coral), glow: true, fine: 0 });
			var hx = -J * 0.44; b.box(0.26, 0.1, 0.34, { at: [hx, -0.08, 0], col: slate }); [-0.06, 0.06].forEach(function (k) { b.box(0.018, 0.5, 0.018, { at: [hx + k, -0.58, 0], col: slate }); }); b.box(0.16, 0.14, 0.12, { at: [hx, -0.7, 0], col: col(C.coral) }); [-0.34, 0.34].forEach(function (k) { b.add(new T.BoxGeometry(0.5, 0.016, 0.016), { at: [hx + k / 2, -0.86, 0], turn: [0, 0, k > 0 ? -0.78 : 0.78], col: slate }); }); b.box(0.9, 0.07, 0.34, { at: [hx, -1.12, 0], col: col(C.plank) }); b.box(0.9, 0.07, 0.34, { at: [hx, -1.2, 0], col: col(blend(C.plank, C.ink, 0.16)) }); jib.add(plain(b.done('jib'))); jib.position.y = top; g.add(jib); G.scene.add(g);
		}
		function tree(b, x, z, h, word, warm, few) {
			var d = S.dice(word), c = blend(C.leaf, C.gold, warm || 0), k = h / 4, i; b.drum(0.13 * k, 0.08 * k, 1.9 * k, { at: [x, 0, z], col: col(blend(C.c4, C.ink, 0.4)), sides: 6 }); [[0, 2.55, 0, 1.05], [-0.66, 2.1, 0.2, 0.72], [0.66, 2.2, -0.15, 0.76], [0.1, 2.05, 0.6, 0.68], [-0.2, 3.25, -0.1, 0.72], [0.36, 2.95, 0.3, 0.62]].slice(0, few || 6).forEach(function (l) { b.ball(l[3] * k * (0.94 + 0.14 * d()), { at: [x + l[0] * k, l[1] * k, z + l[2] * k], turn: [d() * 3, d() * 3, 0], col: col(blend(c, C.ink, 0.2)), top: col(blend(c, C.gold, 0.2)), rough: 0.05 }); });
		}
		function street() {
			var b = S.build(), f = S.build(), slate = col(C.slate), trim = col(C.trim), i, lx = q.x0 - 1.25, leaf = C.leaf, hedge = col(blend(leaf, C.ink, 0.18)), ht = col(blend(leaf, C.gold, 0.16)); G.L.uPost.value.x = lx;
			/* the street lamp */
			b.drum(0.16, 0.1, 0.34, { at: [lx, 0, 2.3], col: slate, sides: 8 }); b.drum(0.055, 0.04, 2.7, { at: [lx, 0.3, 2.3], col: slate, sides: 6 }); b.box(0.46, 0.045, 0.045, { at: [lx, 2.7, 2.3], col: slate }); b.drum(0.1, 0.17, 0.4, { at: [lx, 3.0, 2.3], col: col(blend(C.gold, C.white, 0.3)), glow: true, sides: 6 }); b.drum(0.24, 0.04, 0.2, { at: [lx, 3.4, 2.3], col: slate, sides: 6 }); b.ball(0.05, { at: [lx, 3.63, 2.3], col: col(C.gold), fine: 0 });
			/* hedges either side of the path, tubs by the door, a pillar box, a bench */
			var dx = q.door ? q.door.x : 0; [[q.x0 - 0.5, dx - 0.9], [dx + 0.9, q.w ? q.xs - 0.25 : q.x1 + 0.3]].forEach(function (e) { var w = e[1] - e[0]; if (w < 0.3) return; b.box(w, 0.42, 0.36, { at: [(e[0] + e[1]) / 2, 0, 1.05], col: hedge, top: ht }); for (i = 0; i < Math.round(w / 0.3); i++) f.ball(0.21, { at: [e[0] + 0.15 + i * (w - 0.3) / Math.max(1, Math.round(w / 0.3) - 1), 0.42, 1.05], col: hedge, top: ht, fine: 0, rough: 0.06 }); });
			[-1, 1].forEach(function (s) { var x = dx + s * 0.78; b.drum(0.17, 0.21, 0.3, { at: [x, 0, 0.5], col: col(blend(C.c2, C.ink, 0.1)), sides: 8 }); b.drum(0.03, 0.03, 0.34, { at: [x, 0.28, 0.5], col: col(blend(C.c4, C.ink, 0.3)), sides: 5 }); b.ball(0.25, { at: [x, 0.74, 0.5], col: hedge, top: ht, rough: 0.05 }); });
			var bx = q.x1 + 1.5, rd = col(C.c1); b.drum(0.19, 0.19, 0.12, { at: [bx, 0, 2.1], col: col(C.ink), sides: 12 }); b.drum(0.17, 0.17, 0.86, { at: [bx, 0.1, 2.1], col: rd, sides: 12 }); b.drum(0.21, 0.19, 0.07, { at: [bx, 0.95, 2.1], col: rd, sides: 12 }); b.drum(0.19, 0.06, 0.08, { at: [bx, 1.02, 2.1], col: rd, sides: 12 }); b.box(0.2, 0.035, 0.03, { at: [bx, 0.78, 2.26], col: col(C.ink) });
			var sx = q.x0 - 2.5; [0, 1, 2].forEach(function (k) { f.box(1.2, 0.035, 0.09, { at: [sx, 0.38, 1.75 + k * 0.12], col: col(C.plank) }); }); [0, 1].forEach(function (k) { f.box(1.2, 0.09, 0.035, { at: [sx, 0.55 + k * 0.16, 1.66], col: col(C.plank) }); }); [-0.45, 0.45].forEach(function (k) { f.box(0.05, 0.8, 0.05, { at: [sx + k, 0, 1.66], col: slate }); f.box(0.05, 0.38, 0.05, { at: [sx + k, 0, 2.0], col: slate }); });
			[[q.x0 - 13, q.x0 - 3.1], [q.x0 - 1.7, q.x1 + 1.1], [q.x1 + 2.5, q.x1 + 40]].forEach(function (e) { f.box(e[1] - e[0], 0.62, 0.5, { at: [(e[0] + e[1]) / 2, 0, -6.2], col: hedge, top: ht }); }); [[q.x0 - 3.1, q.x0 - 1.7], [q.x1 + 1.1, q.x1 + 2.5]].forEach(function (e) { [0, 1].forEach(function (k) { f.box(0.12, 0.86, 0.12, { at: [e[k], 0, -6.2], col: trim }); }); for (i = 1; i < 6; i++) f.box(0.07, 0.56, 0.04, { at: [mix(e[0], e[1], i / 6), 0.08, -6.2], col: trim }); f.box(e[1] - e[0], 0.06, 0.05, { at: [(e[0] + e[1]) / 2, 0.46, -6.2], col: trim }); });
			/* trees: one over the house, the rest down the lawn */
			tree(b, q.x0 - 2.1, -1.2, 5.4, 'a', 0.08); tree(b, q.x1 + 3.4, -2.4, 4.4, 'b', 0.3, 5); tree(f, q.x0 - 5.2, -7, 5.2, 'c', 0.16, 5); tree(f, q.x1 + 6.8, -8, 5.6, 'd', 0.02, 5); tree(f, q.x0 - 9.5, -15, 6.4, 'e', 0.3, 5);
			for (i = 0; i < 7; i++) { var z = -3.4 - (i % 3) * 1.1, x = (i < 4 ? q.x0 - 1.6 - i * 1.5 : q.x1 + 1.2 + (i - 4) * 1.9); f.ball(0.46 + 0.12 * (i % 3), { at: [x, 0.3, z], scale: [1.3, 0.9, 1], col: hedge, top: ht, rough: 0.06 }); }
			G.street = b.done('street'); G.scene.add(G.street); G.scene.add(plain(f.done('far')));
		}
		function halos() {
			var l = []; G.panes.forEach(function (a) { if (a.Z.style !== 'frieze') a.list.forEach(function (x) { if (!x.w.far || x.r > 0) l.push({ a: x, Z: a.Z }); }); }); if (q.zones[0] && q.zones[0].door) { var d = q.zones[0].door; l.push({ a: { w: { side: false, at: 0, h: d.h, x: d.x }, x: d.x, y: d.h * 0.7, z: 0, sx: d.w * 1.3, sy: d.h, r: 0, out: true }, Z: q.zones[0] }); }
			var g = new T.PlaneGeometry(1, 1), s = new Float32Array(l.length), X = new T.Object3D(); g.setAttribute('aS', new T.InstancedBufferAttribute(s, 1)); G.haloC = { value: new T.Vector3() }; G.halo = new T.InstancedMesh(g, new T.ShaderMaterial({ vertexShader: HALO_V, fragmentShader: HALO_F, uniforms: { uC: G.haloC }, transparent: true, depthWrite: false, blending: T.AdditiveBlending }), l.length); G.halo.frustumCulled = false; G.halo.renderOrder = 5; G.halo.list = l;
			l.forEach(function (k, i) { var a = k.a; X.position.set(a.r ? a.x + 0.02 : a.x, k.Z.y + a.y - 0.03, a.r ? a.z : 0.11); X.rotation.set(0, a.r, 0); X.scale.set(a.sx + 0.95, a.sy + 0.95, 1); X.updateMatrix(); G.halo.setMatrixAt(i, X.matrix); }); G.scene.add(G.halo);
		}

		/* ==================== drawing it ==================== */
		var O = null, skyWas = '';
		function put(im, i, x, y, z, sx, sy, sz, rz) { O.position.set(x, y, z); O.rotation.set(0, 0, rz || 0); O.scale.set(sx, Math.max(1e-5, sy), sz); O.updateMatrix(); im.setMatrixAt(i, O.matrix); }
		function draw() {
			if (!G || !size.w) return; O = O || new T.Object3D(); var t0 = performance.now(), i, moved = false; ['top', 'right', 'bottom', 'left'].forEach(function (k) { if (p['pad' + k] !== pad[k]) { pad[k] = p['pad' + k]; moved = true; } }); if (moved) frame();
			var a = angle(), c = G.cam, hr = clamp(p.m / Math.max(1, q.clear), 0, 1), h = K.hour(night, hr), st = K.stage(p.rise, q.zones.length), s = q.stack(p.m), full = s.length ? s[s.length - 1].y1 : 0, top = full * st.cloth, U = G.U, y = 0;
			c.position.set(FAR * Math.sin(a), EYE, FAR * Math.cos(a)); c.rotation.set(0, a, 0); c.updateMatrixWorld();
			/* the sky and the ground */
			for (i = 0; i < 4; i++) U.uSky.value[i].fromArray(h.sky[i]); U.uTown.value.fromArray(h.town); U.uLand.value.fromArray(blend(h.lawn[1], h.sky[3], night ? 0.1 : 0.22)); U.uSunC.value.fromArray(h.sun); U.uGlow.value.fromArray(h.glow); U.uRes.value.set(size.w, size.h); U.uHz.value = V.y; var unit = V.f / FAR; U.uU.value = unit * 1.25; U.uPan.value = (a - yaw0) * V.f + 400; U.uPx.value = 1 / dpr; U.uLamp.value = h.lamp; U.uHour.value = hr; U.uQuiet.value.fromArray(K.quiet(size, pad));
			var rr = clamp(size.w * 0.042, 15, 30); U.uSun.value.set(mix(pad.left * 0.42 + rr, K.west(size, pad, rr), hr) - p.yaw * V.f * 0.2, V.y - mix(night ? 4.1 : 3.1, 1.9, hr) * unit * 1.25, rr);
			G.L.uNear.value.fromArray(h.lawn[0]); G.L.uPath.value.fromArray(h.path); G.L.uRoad.value.fromArray(h.road); var lamp = night ? 1 : soft((h.lamp - 0.3) / 0.7), on = st.lit({ at: 0, x: 0 }, q.W, q.H); G.L.uDoor.value.w = (night ? 0.5 : 0.42) * lamp * on; G.L.uPost.value.w = (night ? 0.42 : 0.34) * lamp;
			var css1 = css(h.sky[0]); if (css1 !== skyWas) { skyWas = P.sky = css1; say('sky', css1); } G.light.set(hr, { x: 0, y: 5.4, z: -1 });
			/* the storeys, one on the other */
			G.zones.forEach(function (Z, k) { var g = st.floor(k), f = p['f' + k] == null ? 1 : p['f' + k]; Z.g.position.set(0, y, 0.3 * (p['n' + k] || 0)); Z.g.scale.y = g; Z.g.visible = g > 0.001; y += Z.h * g; Z.u.uCut.value = K.cut(q, f); Z.u.uFade.value = p.fade; });
			G.roof.position.y = y; G.roof.scale.y = st.roof; G.roof.visible = st.roof > 0.01;
			/* the windows: dark under the cloth, lit as soon as it has gone past them */
			var L = col(K.lit(night, h.lamp)), Lh = col(blend(K.lit(night, h.lamp), C.white, 0.25)), dk = col(C.glass), pl = col(blend(C.pale, C.ink, night ? 0.1 : 0.12)), cc = new T.Color(), key = [full.toFixed(3), p.rise, p.fade.toFixed(3), h.lamp.toFixed(3)].concat(q.zones.map(function (Z, k) { return (p['f' + k] == null ? 1 : p['f' + k]).toFixed(3); })).join();
			if (key !== G.key) {
				G.key = key; function glowOf(w, Z) { var f = p['f' + Z.i] == null ? 1 : p['f' + Z.i], out1 = p.fade * soft((w.x - K.cut(q, f)) / 0.3 + 0.5); return { on: mix(K.glow(w, full), 1, p.fade) * st.lit(w, q.W, q.H) * (1 - out1), off: out1 }; }
				G.panes.forEach(function (x) { x.list.forEach(function (n, k) { var v = glowOf(n.w, x.Z); cc.copy(dk).lerp((k * 7 + x.Z.i) % 3 ? L : Lh, v.on).lerp(pl, v.off * 0.9); x.im.setColorAt(k, cc); }); x.im.instanceColor.needsUpdate = true; });
				var ha = G.halo.geometry.attributes.aS; G.halo.list.forEach(function (n, k) { ha.array[k] = glowOf(n.a.w, n.Z).on * lamp * (n.a.w.far ? 0.5 : 1); }); ha.needsUpdate = true;
			}
			G.haloC.value.fromArray(blend(C.gold, C.coral, 0.2)).multiplyScalar((night ? 0.34 : 0.3) + 0.2 * clamp(p.flag, 0, 1));
			/* poles and cloth */
			if (q.w) {
				var ex = top > 0.001 ? 0.62 * clamp(top / 0.6, 0, 1) : 0, any = top > 0.001, off = 0.14 * p.nowed; G.cloth.visible = G.site.visible = any; G.cloth.position.set(off, 0, off); G.site.scale.y = clamp(top / 0.5, 0.001, 1);
				s.forEach(function (b, k) { var hh = (b.y1 - b.y0) * st.cloth; put(G.bands, k, 0, b.y0 * st.cloth, 0, 1, hh, 1); put(G.seams, k, 0, b.y0 * st.cloth - 0.04, 0, k && hh > 0.2 ? 1 : 0.0001, k && hh > 0.2 ? 1 : 0, 1); }); G.bands.instanceMatrix.needsUpdate = G.seams.instanceMatrix.needsUpdate = true;
				for (i = 0; i < 18; i++) { var k1 = clamp((top - (i + 1) * 0.95 + 0.1) / 0.16, 0, 1), k2 = clamp((top - (i + 1) * 0.95) / 0.2, 0, 1); put(G.lifts, i, 0, (i + 1) * 0.95, 0, k1 ? 1 : 0.0001, k1, 1); put(G.brace, i, q.xs + G.brace.bw * (0.5 + i % G.brace.np), i * 0.95, CLOTH + 0.13, k2 ? 1 : 0.0001, k2, 1); } G.lifts.count = G.brace.count = Math.max(1, Math.min(18, Math.ceil(top / 0.95))); G.lifts.instanceMatrix.needsUpdate = G.brace.instanceMatrix.needsUpdate = true;
				G.poles.at.forEach(function (v, k) { put(G.poles, k, v[0], 0, v[1], 1, top + ex, 1); put(G.feet, k, v[0], 0, v[1], 1, 1, 1); }); G.poles.instanceMatrix.needsUpdate = G.feet.instanceMatrix.needsUpdate = true; G.deck.position.y = top - 0.03; [0.52, 0.94].forEach(function (v, k) { put(G.rails, k, 0, top + ex * v - 0.05, 0, 1, 1, 1); }); G.rails.instanceMatrix.needsUpdate = true;
				/* one person, one country: the cloth is lifted off so that the front can be read */
				var see1 = 1 - 0.94 * p.fade; G.cm.transparent = p.fade > 0; G.cm.opacity = see1; G.bands.castShadow = see1 > 0.5; G.cloth.visible = any && p.fade < 0.98;
				if (p.drop < 1) { var e = p.drop, sq = mix(1, 0.16, soft((e - 0.55) / 0.45)); G.fall.visible = true; G.fall.position.set(0.3 * e, p.dropY * (1 - e * e), 0.55 * soft(e * 1.3)); G.fall.scale.set(1, p.dropH * sq, 1); G.fall.material.opacity = e < 0.8 ? 1 : (1 - e) * 5; } else G.fall.visible = false;
			}
			if (G.crane) { var aw = q.empty ? 0 : p.away; G.crane.visible = aw < 0.999 && st.roof > 0.01; G.crane.position.y = (p.rise < 1 ? -16 * (1 - glide(clamp((p.rise - 0.3) / 0.3, 0, 1))) : 0) - 18 * aw; G.jib.rotation.y = 0.16 + st.crane + p.crane * Math.PI * 2; }
			G.flag.visible = p.flag > 0.01; G.flag.position.y = mix(1.5, 2.68, clamp(p.flag, 0, 1)); G.bunt.visible = p.flag > 0.01; if (G.wash) G.wash.visible = !G.bunt.visible; G.bunt.scale.y = clamp(p.flag, 0.01, 1.04); G.flag.scale.set(Math.max(0.01, clamp(p.flag * 1.15, 0, 1.06)), clamp(0.3 + p.flag * 0.7, 0.3, 1.04), 1);
			var sk = [p.m, p.rise, p.flag, p.drop, p.nowed, p.fade > 0.5].concat(G.zones.map(function (Z, k) { return p['n' + k] || 0; })).join(); if (sk !== G.sk) { G.sk = sk; gl.shadowMap.needsUpdate = true; } gl.info.reset(); gl.render(G.scene, c); P.drawn.triangles = gl.info.render.triangles; P.drawn.calls = gl.info.render.calls; P.drawn.frames++;
			ended(full); if (grip) { var l0 = see(q.xs, top, CLOTH, a), l1 = see(q.x1 + SIDE, top, CLOTH, a); grip.put(l0[0], l1[0] - l0[0], Math.min(l0[1], l1[1]), q.w > 0 && top > 0 && p.rise >= 1 && p.fade < 0.5); } say('frame');
			/* frames that come late after they were asked for: fewer pixels first, then a smaller shadow */
			if (M.late < 200) { var d = M.late; if (P.drawn.frames > 8) P.drawn.worst = Math.max(P.drawn.worst, d); late = d > 24 ? late + 1 : Math.max(0, late - 0.34); if (late > 6 && slow < 3) { late = 0; slow++; if (slow < 3) { dpr = Math.max(1, slow === 1 ? Math.min(dpr, 1.5) : 1.15); gl.setPixelRatio(dpr); gl.setSize(size.w, size.h, false); M.touch(); } else { var sh = G.light.sun.shadow; sh.mapSize.set(1024, 1024); if (sh.map) { sh.map.dispose(); sh.map = null; } } } } P.drawn.ms = performance.now() - t0;
		}
		var late = 0;
		/* a loan has just ended: its cloth comes down, the crane goes round once. The last one: the crane goes and the flag goes up */
		function ended(full) {
			var free = !(full > 1e-6), fresh = gone.size === 0 && q.loans.length > 0 || free0 === null; q.loans.forEach(function (l) {
				var g = p.m >= l.end - 0.001; if (gone.get(l.id) === g) return; gone.set(l.id, g); if (!g || fresh || o.calm || p.rise < 1) return; var b = q.stack(Math.max(0, l.end - 1)).filter(function (x) { return x.l === l; })[0]; G.fall.material.color.copy(dye(l.tint)); p.dropY = b.y0; p.dropH = Math.max(0.45, Math.min(1.5, b.y1 - b.y0)); p.drop = 0; M.to({ drop: 1 }, 640, function (t) { return t; }); if (p.crane < 0.6) { p.crane += 1; M.to({ crane: 0 }, 1300, glide); }
			});
			if (free0 !== free) { var ms = free0 === null ? 0 : 1; free0 = free; M.to({ flag: free ? 1 : 0 }, ms * (free ? 760 : 240), free ? K.land : out, ms && free ? 160 : 0); M.to({ away: free ? 1 : 0 }, ms * 680, glide, ms && free ? 60 : 0); }
		}

		/* ==================== a finger on it ==================== */
		function onto(e) { var b = host.getBoundingClientRect(), k = size.w / (b.width || 1); return { x: (e.clientX - b.left) * k, y: (e.clientY - b.top) * k, k: k }; }
		/* where the line of sight through a pixel meets the plane z = at, or x = at */
		function meet(x, y, axis, at) { var a = angle(), s = Math.sin(a), c = Math.cos(a), u = (x - V.x) / V.f, v = (V.y - y) / V.f, d = [u * c - s, v, -u * s - c], o1 = [FAR * s, EYE, FAR * c], t = (at - o1[axis]) / d[axis]; return t > 0 ? [o1[0] + d[0] * t, o1[1] + d[1] * t, o1[2] + d[2] * t] : null; }
		function named(x, y) {
			var t = q.top(p.m), m, n; if (q.w && p.fade < 0.5) { m = meet(x, y, 2, CLOTH); if (m && m[0] >= q.xs && m[0] <= q.x1 + SIDE && m[1] >= 0 && m[1] <= t + 0.1) return K.hit(q, p.m, Math.min(m[0], q.x1), Math.min(m[1], t)); m = meet(x, y, 0, q.x1 + SIDE); if (m && m[2] <= CLOTH && m[2] >= -G.deep && m[1] >= 0 && m[1] <= t) return K.hit(q, p.m, q.x1, m[1]); }
			m = meet(x, y, 2, 0); n = m && m[0] >= q.x0 - 0.2 && m[0] <= q.x1 + 0.2 ? K.hit(Object.assign({}, q, { top: function () { return -1; } }), p.m, m[0], m[1]) : null; if (n) return n; m = meet(x, y, 0, angle() > 0 ? q.x1 : q.x0); if (m && m[2] <= 0 && m[2] >= -q.D) { n = K.hit(Object.assign({}, q, { top: function () { return -1; } }), p.m, 0, m[1]); if (n) return n; } return null;
		}
		var hold = null;
		function still(e) { return e.target !== host && e.target.closest && e.target.closest('button,a,input,summary,label,[role=slider],[data-still]'); }
		function down(e) { if (e.button || twin || !gl || still(e)) return; hold = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: p.yaw, go: false }; }
		function move(e) {
			if (!hold) { if (e.pointerType === 'mouse' && gl && !twin && !still(e)) { var a = onto(e); host.style.cursor = named(a.x, a.y) ? 'pointer' : 'grab'; } return; } if (e.pointerId !== hold.id) return; var dx = e.clientX - hold.x; if (!hold.go) { if (Math.abs(dx) < 8 || Math.abs(e.clientY - hold.y) > Math.abs(dx)) return; hold.go = true; hold.x = e.clientX; dx = 0; try { host.setPointerCapture(e.pointerId); } catch (x) { /* a made-up pointer */ } host.style.cursor = 'grabbing'; }
			var v = hold.yaw - dx / Math.max(300, size.w * 0.6) * 1.15; if (Math.abs(v) > TURN) v = Math.sign(v) * (TURN + 0.12 * (1 - Math.exp(-(Math.abs(v) - TURN) * 3))); M.to({ yaw: v }, 0);
		}
		function up(e) { if (!hold || e.pointerId !== hold.id) return; var h = hold; hold = null; host.style.cursor = ''; if (h.go) { if (Math.abs(p.yaw) > TURN) M.to({ yaw: Math.sign(p.yaw) * TURN }, 320, out); return; } if (Math.hypot(e.clientX - h.x, e.clientY - h.y) > 8 || e.type === 'pointercancel') return; var a = onto(e), n = named(a.x, a.y); if (n) { P.nudge(n); say('press', n, { x: a.x, y: a.y }); } }
		host.addEventListener('pointerdown', down); host.addEventListener('pointermove', move); host.addEventListener('pointerup', up); host.addEventListener('pointercancel', up);
		grip = K.grip(host, function (y, e) { if (twin || !gl) return; if (y == null) { var a = onto(e), n0 = named(a.x, a.y); if (n0) { P.nudge(n0); say('press', n0, a); } return; } var at = see((q.xs + q.x1) / 2, 0, CLOTH, angle()), e1 = see((q.xs + q.x1) / 2, 1, CLOTH, angle()), i = q.monthAt(Math.max(0, (at[1] - y) / (at[1] - e1[1]))); if (i !== Math.round(p.m)) { P.month(i, 0); say('month', i); } }); grip.put(0, 0, 0, false);

		/* ==================== the contract ==================== */
		P.month = function (i, ms) { i = clamp(+i || 0, 0, q.months - 1); if (twin) twin.month(i, ms); M.to({ m: i }, gl ? ms || 0 : 0, out); return P; };
		P.part = function (x, ms) { shares = x || null; if (twin) twin.part(x, ms); var t = 0, to = {}; (o.data.parts || []).forEach(function (k) { t += +k.share || 0; }); t = t || 1; q.zones.forEach(function (Z) { var v = shares ? clamp((+shares[Z.id] || 0) / (Z.share * t), 0, 1) : 1; if (hidden && shares) v = v > 0 ? 1 : 0; if (p['f' + Z.i] == null) p['f' + Z.i] = 1; to['f' + Z.i] = v; }); to.fade = shares ? 1 : 0; M.to(to, gl ? (ms == null ? 520 : ms) : 0, out); return P; };
		P.hide = function (on) { on = !!on; if (on === hidden) return P; hidden = on; if (twin) twin.hide(on); plan(); if (gl) { unmake(); make(); frame(); gl.shadowMap.needsUpdate = true; if (shares) P.part(shares, 0); M.now(); } return P; };
		P.pad = function (x, ms) { var to = {}; Object.keys(x || {}).forEach(function (k) { to['pad' + k] = +x[k] || 0; }); if (twin) twin.pad(x, ms); if (!size.w || !gl || !ms) { Object.keys(x || {}).forEach(function (k) { pad[k] = +x[k] || 0; }); M.to(to, 0); if (size.w) { var was = q.W; if (Math.abs(K.plan(o.data, hidden, room().w / room().h).W - was) > 0.45) { plan(); if (gl) { unmake(); make(); if (shares) P.part(shares, 0); } } frame(); } } else M.to(to, ms, out); return P; };
		P.fit = function () { var w = host.clientWidth, h = host.clientHeight; if (!w || !h) return P; size = { w: w, h: h }; if (twin) twin.fit(); var was = q && q.W; plan(); if (gl) { gl.setSize(w, h, false); if (Math.abs(q.W - was) > 0.02) { unmake(); make(); if (shares) P.part(shares, 0); } } frame(); if (gl) M.now(); return P; };
		P.free = function () { dead = true; M.stop(); clearTimeout(wait); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', vis); host.removeEventListener('pointerdown', down); host.removeEventListener('pointermove', move); host.removeEventListener('pointerup', up); host.removeEventListener('pointercancel', up); grip.free(); if (twin) twin.free(); if (gl) { unmake(); S.free(); gl.domElement.remove(); gl.dispose(); gl.forceContextLoss(); gl = null; } host.style.cursor = ''; };
		P.arrive = function () { if (o.calm || lost) return P; if (!gl) { if (twin) twin.arrive(); else want = true; return P; } p.rise = 0; M.to({ rise: 1 }, 900, function (t) { return t; }); return P; };
		P.at = function (name) {
			if (twin) return twin.at(name); if (!q || !size.w) return { x: 0, y: 0, box: [0, 0, 0, 0], seen: false }; var a = angle(), b, z = 0, r, l; if (name === 'end') { r = see(q.pole + 0.6, q.H + 2.8, -1.9, a); return { x: r[0], y: r[1], box: [r[0] - 22, r[1] - 22, r[0] + 22, r[1] + 22], seen: true }; } b = K.box(q, p.m, name); if (!b) return { x: 0, y: 0, box: [0, 0, 0, 0], seen: false };
			if (name === 'owed' || q.loans.some(function (x) { return x.id === name; })) { z = CLOTH; } r = [[b[0], b[1]], [b[0], b[3]], [b[2], b[1]], [b[2], b[3]]].map(function (c) { return see(c[0], c[1], z, a); }); var xs = r.map(function (c) { return c[0]; }), ys = r.map(function (c) { return c[1]; }), L = Math.min.apply(null, xs), R = Math.max.apply(null, xs); l = [L, (r[1][1] + r[3][1]) / 2, R, (r[0][1] + r[2][1]) / 2]; return { x: (L + R) / 2, y: (l[1] + l[3]) / 2, box: l, top: Math.min.apply(null, ys), seen: l[3] - l[1] > 0.5 && R - L > 0.5 };
		};
		P.nudge = function (name) { if (twin) { twin.nudge(name); return P; } var z = q.zones.filter(function (Z) { return Z.id === name; })[0], k = z ? 'n' + z.i : 'nowed', to = {}; if (!z && name === 'end') return P; if (p[k] == null) p[k] = 0; to[k] = 1; M.to(to, 110, out, 0, function () { var b = {}; b[k] = 0; M.to(b, 280, out); }); return P; };
		P.on = function (k, f) { if (!ears.has(k)) ears.set(k, []); ears.get(k).push(f); if (twin && k !== 'ready' && k !== 'fail') twin.on(k, f); if (k === 'ready' && told) f(); return P; };
		/* a loan's cloth, as css, for its board; where things stand, for a test */
		P.cloth = function (id) { var l = q.loans.filter(function (x) { return x.id === id; })[0]; return css(K.cloth(l ? l.tint : 0, night)); }; P.turn = function (v, ms) { M.to({ yaw: clamp(v, -TURN, TURN) }, ms || 0, out); return P; }; P.state = function () { return { m: p.m, yaw: p.yaw, rise: p.rise, top: q.top(p.m), W: q.W, H: q.H, w: q.w, dpr: dpr, slow: slow }; };
		var ro = new ResizeObserver(function () { if (!dead && (host.clientWidth !== size.w || host.clientHeight !== size.h)) P.fit(); }), io = new IntersectionObserver(function (l) { seen = l[l.length - 1].isIntersecting && !document.hidden; if (seen) M.touch(); }); function vis() { seen = !document.hidden; if (seen) M.touch(); }
		ro.observe(host); io.observe(host); document.addEventListener('visibilitychange', vis);
		backdrop(); q = K.plan(o.data, hidden, 0.6); q.pole = mix(q.x0, q.xs, 0.46) + 0.1; P.fit();
		var wait = setTimeout(function () { if (!gl && !dead) stand(); }, 420); lib = lib || import(LIB); lib.then(function (m) { clearTimeout(wait); if (dead) return; T = m; if (!size.w) P.fit(); try { start(); } catch (e) { if (window.console) console.error(e); fail(); } }, function () { clearTimeout(wait); lib = null; fail(); });
		return P;
	};
})();
