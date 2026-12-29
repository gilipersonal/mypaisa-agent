/* MA-497, option 3a: what every thing in the world is made of. Stuff(T, night) gives the colours, the one way to build a shape and the one light, so a house, a
   lighthouse and a rock look carved from the same block. A shape is many simple solids poured into one mesh with its colours in its corners: few draws, no pictures. */
(function () {
	'use strict';
	window.Stuff = function (T, night) {
		var S = { T: T, night: !!night }, one = new T.Color();
		/* a tone goes from its darkest to its palest; the middle is the app's own token. Walls are the same cream on every island, so that a kind is told by its roofs, trees and rock */
		var DAY = { c1: '#C2381F', c2: '#2453C9', c3: '#1D7A3E', c4: '#8A5300', c5: '#6B3FB8', stone: '#4A5872', sand: '#DCC9A6', leaf: '#4C8C4A', cream: '#FFF1E2', ink: '#13213A', glass: '#22355A', gold: '#E0A43A', water: '#5FB8C9' };
		var DARK = { c1: '#D8492C', c2: '#3F6FE0', c3: '#2F9A57', c4: '#B4761A', c5: '#8156D2', stone: '#8D99AE', sand: '#3A4766', leaf: '#3F8060', cream: '#E9DDD6', ink: '#0C1526', glass: '#FFD27A', gold: '#F6BC4F', water: '#3F8FB0' };
		var STEP = { dark: ['#0B1224', 0.42], deep: ['#0F1A33', 0.2], base: ['#FFFFFF', 0], lit: ['#FFE9D2', 0.2], pale: ['#FFF4E8', 0.48], wash: ['#FFF8F0', 0.74] };
		S.c = function (tone, step) { var c = new T.Color((S.night ? DARK : DAY)[tone] || tone), m = STEP[step || 'base']; return m[1] ? c.lerp(new T.Color(m[0]), m[1]) : c; };
		/* always the same scatter for the same word, so a tree never moves between two visits */
		S.dice = function (word) { var h = 2166136261; String(word).split('').forEach(function (x) { h = Math.imul(h ^ x.charCodeAt(0), 16777619); }); return function () { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; };
		var skin = new T.MeshLambertMaterial({ vertexColors: true }), glow = new T.MeshBasicMaterial({ vertexColors: true }), clear = new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.72 });
		S.skins = [skin, glow, clear];

		/* var b = S.build(); b.add(geometry, {at, turn, scale, col, top, soft, glow, clear, rough}); b.done(name) -> a group of at most three meshes.
		   at [x,y,z]; turn [x,y,z] in radians; scale a number or three; col a colour from S.c; top a second colour the solid turns into towards its top (a cheap, soft shade where things meet);
		   soft keeps round normals (balls, jars, clouds); glow is lit by itself at night only (windows, lamps); clear is glass or water; rough 0..0.1 varies each facet a little */
		S.build = function () {
			var b = {}, heaps = [[], [], []], M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler();
			b.add = function (geo, o) {
				o = o || {}; var g = geo.index ? geo.toNonIndexed() : geo.clone(), k = o.scale === undefined ? [1, 1, 1] : Array.isArray(o.scale) ? o.scale : [o.scale, o.scale, o.scale], at = o.at || [0, 0, 0], tn = o.turn || [0, 0, 0];
				if (!o.soft) { g.deleteAttribute('normal'); g.computeVertexNormals(); }
				g.computeBoundingBox(); var y0 = g.boundingBox.min.y, h = g.boundingBox.max.y - y0 || 1, p = g.attributes.position, n = p.count, c = new Float32Array(n * 3), die = S.dice(n + '|' + at.join()), col = o.col || S.c('cream'), i, f, j = 1;
				for (i = 0; i < n; i++) { if (i % 3 === 0 && o.rough) j = 1 + (die() - 0.5) * 2 * o.rough; f = (p.getY(i) - y0) / h; one.copy(col); if (o.top) one.lerp(o.top, f); c[i * 3] = one.r * j; c[i * 3 + 1] = one.g * j; c[i * 3 + 2] = one.b * j; }
				g.setAttribute('color', new T.BufferAttribute(c, 3)); g.applyMatrix4(M.compose(new T.Vector3(at[0], at[1], at[2]), Q.setFromEuler(E.set(tn[0], tn[1], tn[2])), new T.Vector3(k[0], k[1], k[2])));
				if (k[0] * k[1] * k[2] < 0) throw new Error('a solid turned inside out: use turn, not a negative scale');
				heaps[o.glow && S.night ? 1 : o.clear ? 2 : 0].push(g); return b;
			};
			b.box = function (w, h, d, o) { return b.add(new T.BoxGeometry(w, h, d).translate(0, h / 2, 0), o); };
			/* a drum, a cone, a pillar: r at the foot, r2 at the top */
			b.drum = function (r, r2, h, o) { return b.add(new T.CylinderGeometry(r2, r, h, (o && o.sides) || 12).translate(0, h / 2, 0), o); };
			b.ball = function (r, o) { return b.add(new T.IcosahedronGeometry(r, (o && o.fine) || 1), o); };
			/* a roof with two slopes: w wide (its ridge runs along d), h high */
			b.roof = function (w, h, d, o) { var s = new T.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath(); return b.add(new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2), o); };
			/* a flat outline of [x, z] corners made h thick, its top at y = h */
			b.slab = function (pts, h, o) { var s = new T.Shape(pts.map(function (q) { return new T.Vector2(q[0], -q[1]); })); return b.add(new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2), o); };
			/* a turned shape: [r, y] from foot to top */
			b.turned = function (pts, o) { return b.add(new T.LatheGeometry(pts.map(function (q) { return new T.Vector2(q[0], q[1]); }), (o && o.sides) || 14), o); };
			b.done = function (name) {
				var out = new T.Group(); out.name = name || '';
				heaps.forEach(function (list, i) {
					if (!list.length) return; var n = 0, at = 0, geo = new T.BufferGeometry(), all = {}; list.forEach(function (g) { n += g.attributes.position.count; });
					['position', 'normal', 'color'].forEach(function (k) { all[k] = new Float32Array(n * 3); });
					list.forEach(function (g) { ['position', 'normal', 'color'].forEach(function (k) { all[k].set(g.attributes[k].array, at * 3); }); at += g.attributes.position.count; g.dispose(); });
					['position', 'normal', 'color'].forEach(function (k) { geo.setAttribute(k, new T.BufferAttribute(all[k], 3)); });
					var m = new T.Mesh(geo, S.skins[i]); m.castShadow = i === 0; m.receiveShadow = i !== 1; out.add(m);
				});
				return out;
			};
			return b;
		};

		/* the one light. set(hour): 0 is this morning, 1 the last day, when everything is paid: the sun goes over from the upper left to the right and gets warmer. reach is half the width it must shade */
		S.light = function (scene, reach) {
			var sun = new T.DirectionalLight(0xffffff, 1), sky = new T.HemisphereLight(0xffffff, 0xffffff, 1), r = reach || 6, L = { sun: sun, sky: sky, dir: new T.Vector3() };
			sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.normalBias = 0.02; sun.shadow.bias = -0.0005; scene.add(sun, sun.target, sky);
			L.set = function (hour, at) {
				var a = -0.62 + hour * 1.15, up = 0.98 - Math.abs(hour - 0.35) * 0.5, x = at || { x: 0, y: 0, z: 0 }, C = sun.shadow.camera;
				L.dir.set(Math.sin(a) * 0.9, up, 0.62).normalize(); sun.target.position.set(x.x, x.y, x.z); sun.position.copy(sun.target.position).addScaledVector(L.dir, r * 4);
				sun.color.set(S.night ? '#B9CBFF' : '#FFF3DF').lerp(one.set(S.night ? '#FFE2B8' : '#FFC98F'), hour * 0.7); sun.intensity = S.night ? 2.2 : 2.5;
				sky.color.set(S.night ? '#9DB0EA' : '#DCE6FF'); sky.groundColor.set(S.night ? '#4A4F86' : '#F0C4A6'); sky.intensity = S.night ? 2.3 : 1.9;
				C.left = C.bottom = -r; C.right = C.top = r; C.near = r; C.far = r * 7; C.updateProjectionMatrix();
			};
			L.set(0); return L;
		};
		S.free = function () { S.skins.forEach(function (m) { m.dispose(); }); };
		return S;
	};
})();
