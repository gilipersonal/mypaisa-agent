/* MA-504, h2 "The sum, standing up": the lit picture, WebGL 2 with nothing to download. window.Sum(o) keeps the contract in the brief and in flat.js (load that first or last, both work).

   Every solid is drawn as what it is, a true box of layered glass: each pixel follows one ray into the block, adds up how far it goes through each band, comes out behind and sees the
   ground there. The light does the same the other way: for every spot of ground, a wide low sun is followed back through both blocks, so the long colours on the floor are the blocks' own
   glass, at their own height, and move when the blocks do. Two small passes, drawn only when something moves. If WebGL 2 is missing or is lost, flat.js carries on where it stood. */
(function () {
	'use strict';
	var MAX = 12, LW = 448, LH = 144;
	function lin(c) { return [0, 1, 2].map(function (i) { var x = Math.max(0, c[i]); return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); }

	var HEAD = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D;\n';
	/* the borrowing: one row a loan, each already stacked on the one below, and in the last row the whole. x in px -> height in px */
	var GROUND = [
		'uniform sampler2D uStr; uniform vec4 uAxis; uniform vec4 uGr; uniform vec3 uFloor; uniform int uLoans;',
		'float row(float j, int l) { int i = int(floor(j)), k = min(i + 1, int(uAxis.w)); return mix(texelFetch(uStr, ivec2(i, l), 0).r, texelFetch(uStr, ivec2(k, l), 0).r, j - float(i)); }',
		'float when(float x) { return clamp((x - uAxis.x) / max(uAxis.y - uAxis.x, 1.0), 0.0, 1.0) * uAxis.w; }',
		'float total(float x) { float j = when(x); return mix(uGr.w, mix(row(j, 15) * uAxis.z, uGr.z * (1.0 - j / max(uAxis.w, 1.0)), uGr.x), uGr.y); }',
		'float slide(float z) { return 1.0 - smoothstep(0.0, 1.0, (z - uFloor.x) / (-uFloor.x * 0.86)); }',
		'float land(float x, float z) { return (total(x) - uGr.w) * slide(z); }'
	].join('\n');
	var FULL = HEAD + 'in vec2 aP; void main() { gl_Position = vec4(aP, 0.0, 1.0); }';

	/* ---- the light on the ground ---- */
	var LIGHT = HEAD + GROUND + [
		'uniform vec4 uMap; uniform vec3 uSun; uniform int uBoxes; uniform vec4 uLo[26]; uniform vec4 uHi[26]; uniform vec3 uIn[26]; uniform float uPass; uniform vec2 uRes; out vec4 oC;',
		'void main() { vec2 f = gl_FragCoord.xy / uRes; float x = mix(uMap.x, uMap.y, f.x), z = mix(uMap.z, uMap.w, f.y), y = land(x, z); vec3 sum = vec3(0.0); int n = int(uPass);',
		'for (int s = 0; s < n; s++) { float r = sqrt((float(s) + 0.5) / uPass), t = float(s) * 2.39996; vec3 d = vec3(-uSun.x + cos(t) * r * uSun.z, 1.0, -uSun.y + sin(t) * r * uSun.z * 0.7), o = vec3(x, y, z); vec3 T = vec3(1.0);',
		'for (int i = 0; i < uBoxes; i++) { vec3 a = (uLo[i].xyz - o) / d, b = (uHi[i].xyz - o) / d, lo = min(a, b), hi = max(a, b); float t0 = max(max(lo.x, lo.z), max(lo.y, 0.0)), t1 = min(min(hi.x, hi.z), hi.y); if (t1 > t0) { float l = (t1 - t0) * length(d) * uHi[i].w; T *= exp(-uIn[i] * min(l, 2.4)); } }',
		'sum += T; } oC = vec4(sum / uPass, 1.0); }'
	].join('\n');

	/* ---- the room: a wall with no corner, the borrowed ground, its cut face, the floor below ---- */
	var LOOK = [
		'uniform sampler2D uLit; uniform vec4 uMap; uniform vec3 uPaper, uWall0, uWall1, uGlow, uWarm; uniform vec2 uCab; uniform float uNight, uBack; uniform vec4 uView; uniform float uY;',
		'float h2(vec2 q) { return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); }',
		'vec3 lit(float x, float z) { return texture(uLit, clamp(vec2((x - uMap.x) / (uMap.y - uMap.x), (z - uMap.z) / (uMap.w - uMap.z)), 0.002, 0.998)).rgb; }',
		'vec3 wall(float sx, float sy) { float t = clamp(sy / max(uY, 1.0), 0.0, 1.0); vec3 c = mix(uWall0, uWall1, t * t); vec2 g = vec2(sx / uView.z - 0.2, (sy - uY * 0.62) / uView.z); return c + uGlow * exp(-dot(g, g) * 5.0); }',
		'vec3 floorAt(float x, float z, float shade) { vec3 T = lit(x, z); float away = smoothstep(uBack * 0.9, uBack + 240.0, z); T = mix(T, vec3(1.0), away); float m = min(T.r, min(T.g, T.b)); vec3 hue = T - m; if (uNight > 0.5) hue += vec3(0.0, 0.2, 0.16) * max(0.0, hue.r - max(hue.g, hue.b)); vec3 c = uNight > 0.5 ? uPaper * (0.44 + 0.56 * m * shade) * uWarm + hue * (0.34 + 0.56 * hue) : uPaper * (0.17 + 0.85 * min(T * 0.94 + hue * 0.5 + 0.06 * m, vec3(1.0)) * uWarm * mix(vec3(0.93, 0.74, 0.66), vec3(1.0), shade)); return mix(max(c, vec3(0.0)), wall(x + uCab.x * z, uY - uCab.y * z), smoothstep(uBack * 0.5, uBack + 190.0, z)); }',
		'vec3 show(vec3 c, vec2 px) { c = clamp(c, 0.0, 1.0); c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); return c + (h2(px) - 0.5) * 0.012; }'
	].join('\n');
	var ROOM = HEAD + GROUND + LOOK + [
		'uniform vec3 uZoom; uniform vec4 uUp; uniform vec3 uEnds; uniform float uPx, uNowX, uPast; uniform vec3 uLoan[12]; uniform vec3 uRim; uniform vec3 uSun; uniform vec4 uMir; uniform vec4 uB[12]; uniform vec3 uC[12]; uniform int uN; out vec4 oC;',
		'void main() { vec2 s = vec2(gl_FragCoord.x, uView.w - gl_FragCoord.y) / uPx, q = (s - uZoom.yz) / uZoom.x; float a = uCab.x, b = max(uCab.y, 0.02), Yh = uY - q.y, zf = uFloor.x, S = uGr.w, w = 1.0 / (uPx * uZoom.x); vec3 c;',
		'float xf = q.x - a * zf, yf = Yh - b * zf, th = total(xf) - S, far = yf - th; if (abs(far) < 6.0 + abs(total(xf + 3.0) - total(xf - 3.0))) { vec2 g = vec2(xf, yf), e0 = vec2(xf - 3.0, total(xf - 3.0) - S); float d = 1e3; for (int i = 1; i <= 8; i++) { float x = xf - 3.0 + float(i) * 0.75; vec2 e1 = vec2(x, total(x) - S), v = e1 - e0; d = min(d, distance(g, e0 + v * clamp(dot(g - e0, v) / max(dot(v, v), 1e-6), 0.0, 1.0))); e0 = e1; } far = far < 0.0 ? -d : d; }',
		/* the top of the ground, and the wall it turns into */
		'vec3 sheet = vec3(0.0); if (far > -3.0 * w) { float z; if (Yh >= 0.0) z = Yh / b; else { float lo = zf, hi = 0.0; for (int i = 0; i < 9; i++) { z = 0.5 * (lo + hi); if (Yh - b * z - land(q.x - a * z, z) > 0.0) lo = z; else hi = z; } } float x = q.x - a * z, k = slide(z), gx = (total(x + 9.0) - total(x - 9.0)) / 18.0 * k * k, gz = (land(x, z + 2.0) - land(x, z - 2.0)) / 4.0;',
		'vec3 n = normalize(vec3(-gx, 1.0, -gz)), sun = normalize(vec3(-uSun.x, 1.0, -uSun.y)); float shade = mix(1.0, clamp(dot(n, sun) / sun.y, 0.2, 1.0), 0.5); sheet = floorAt(x, z, shade);',
		/* a polished floor gives a little of the front back */
		'if (z < 0.0 && uN > 0) { float xr = x + a * -z * 0.0, yr = b * -z * 1.5 - land(x, z); if (xr > uMir.x && xr < uMir.y && yr < uMir.z) { vec3 m = uC[0]; for (int i = 0; i < uN; i++) if (yr >= uB[i].x) m = uC[i]; sheet = mix(sheet, m * (uNight > 0.5 ? 1.5 : 1.0), (uNight > 0.5 ? 0.6 : 0.4) * exp(-yr / 20.0)); } } }',
		'c = sheet;',
		/* the cut face: a layer a loan, clear where it is already paid */
		'if (far < 2.0 * w && yf > -S - w) { float j = min(when(xf), uAxis.w - 0.5), h = yf + S, t = total(xf), y0 = 0.0, y1 = t, e = 1e3; vec3 m = uLoan[0]; for (int l = 0; l < uLoans; l++) { float top = mix(row(j, l) / max(row(j, 15), 1e-5), float(l + 1) / float(uLoans), uGr.x) * t; if (h <= top || l == uLoans - 1) { m = uLoan[l]; y1 = top; e = min(h - y0, top - h); break; } y0 = top; }',
		'float d = t - h; m *= 0.84 + 0.5 * exp(-d / 20.0) + 0.14 * smoothstep(y0, max(y1, y0 + 1.0), h); if (y1 - y0 > 2.0) m = mix(m, m * 1.7 + 0.02, (1.0 - smoothstep(0.0, 1.5 * w + 0.5, e)) * 0.5);',
		'float gone = (1.0 - smoothstep(uNowX - w, uNowX + w, xf)) * uPast; m = mix(m, mix(uPaper * (uNight > 0.5 ? 0.9 : 0.86), m, uNight > 0.5 ? 0.24 : 0.2), gone); m = mix(m, lit(xf, zf + 2.0) * m * 1.6, uNight > 0.5 ? 0.3 : 0.18);',
		'c = mix(m, c, smoothstep(-w, w, far)); }',
		/* the floor below, in the shade of the ground above it */
		'if (yf < -S + w) { float z = (Yh + S) / b, x = q.x - a * z, d = zf - z, need = d / max(-uSun.y, 0.1), up = total(x - uSun.x * need), sh = smoothstep(need - 8.0 - need * 0.3, need + 8.0 + need * 0.3, up) * step(0.5, up); vec3 low = uPaper * uWarm * (uNight > 0.5 ? mix(1.0, 0.5, sh) : 1.02) * (uNight > 0.5 ? vec3(1.0) : mix(vec3(1.0), vec3(0.7, 0.66, 0.68), sh)); c = mix(c, low, smoothstep(w, -w, yf + S)); }',
		/* the line itself */
		'c = mix(c, uRim, (1.0 - smoothstep(1.2, 1.2 + 1.4 * w, abs(far))) * step(-S - 1.0, yf) * (uNight > 0.5 ? 0.9 : 1.0) * smoothstep(0.0, 1.2, total(xf)));',
		'c = mix(c, uUp.rgb, uUp.a * (1.0 - smoothstep(0.0, uEnds.x, s.y))); oC = vec4(show(c, gl_FragCoord.xy), 1.0); }'
	].join('\n');

	/* ---- the blocks ---- */
	var BOXV = HEAD + 'in vec3 aV; in vec2 aI; uniform vec2 uCab; uniform float uY; uniform vec3 uZoom; uniform vec2 uSize; out vec3 vP; flat out vec2 vI; void main() { vP = aV; vI = aI; vec2 s = vec2(aV.x + uCab.x * aV.z, uY - aV.y - uCab.y * aV.z) * uZoom.x + uZoom.yz; gl_Position = vec4(s.x / uSize.x * 2.0 - 1.0, 1.0 - s.y / uSize.y * 2.0, 0.0, 1.0); }';
	var GLASS = HEAD + GROUND + LOOK + [
		'in vec3 vP; flat in vec2 vI; uniform vec3 uZoom, uSun, uRim, uEdge; uniform float uPx, uDense, uTop, uFoot, uMode, uSee; uniform vec4 uBox, uHush; uniform vec4 uB[12]; uniform vec3 uC[12]; uniform vec3 uT[12]; uniform int uN; out vec4 oC;',
		'float line(float d, float t, float w) { return 1.0 - smoothstep(t - w, t + w, d); }',
		'void main() { int k = int(vI.y + 0.5); float face = vI.x, D = uBox.w - uBox.z, w = 0.6 / (uPx * uZoom.x); vec3 p = vP; vec4 b = uB[k]; float x0 = uBox.x, x1 = uBox.y, z0 = uBox.z + b.z, z1 = uBox.w + b.z; vec2 s = uCab * 0.36; vec3 c;',
		'if (uMode > 0.5) {', /* the clear glass: what is ours once it is paid for */
		'float a; vec3 tint = uT[uN - 1]; for (int j = uN - 1; j >= 0; j--) if (p.y <= uB[j].y) tint = uT[j]; if (face < 0.5) { float g = (p.x - x0) * 0.55 + (p.y - uFoot) * 0.9, r = D * 1.1, st = smoothstep(0.0, 1.0, sin(g / r * 1.9 + 0.5) * 0.5 + 0.2) ; a = mix(0.2, 0.34, st); float e = min(min(p.x - x0, x1 - p.x), uTop - p.y); a += 0.3 * exp(-e / 9.0); c = mix(tint, vec3(1.0), uNight > 0.5 ? 0.05 : (uFoot < 1.0 ? 0.12 : 0.5) + 0.3 * st); if (uFoot < 1.0) a += 0.16; if (uNight > 0.5) { c *= 0.5; } float ln = max(line(uTop - p.y, 2.0, w), line(min(p.x - x0, x1 - p.x), 1.7, w)); c = mix(c, uEdge, ln); a = mix(a, 1.0, ln); }',
		'else if (face < 1.5) { a = uNight > 0.5 ? 0.3 : 0.4; c = mix(uEdge, tint, 0.5) * (uNight > 0.5 ? 0.6 : 1.0); float ln = max(line(uTop - p.y, 1.6, w), line(z1 - p.z, 2.4, w * 2.0)); c = mix(c, uEdge, ln); a = mix(a, 1.0, ln); }',
		'else if (face < 2.5) { float sh = smoothstep(0.0, 1.0, (p.x - x0) / (x1 - x0)); a = 0.55; c = mix(vec3(1.0), tint, 0.25 + 0.5 * sh) * (uNight > 0.5 ? 0.55 : 1.0); float ln = max(line(z1 - p.z, 3.2, w * 2.0), max(line(p.x - x0, 1.6, w), 0.0)); c = mix(c, uEdge, ln); a = mix(a, 1.0, ln); }',
		'else { a = 0.07; c = uEdge; float ln = max(line(min(p.x - x0, x1 - p.x), 0.8, w), line(uTop - p.y, 0.8, w)); a = mix(a, 0.4, ln); }',
		'a *= uSee; oC = vec4(show(c, gl_FragCoord.xy) * a, a); return; }',
		/* how far the eye goes through each band, and where it comes out */
		'float tb = z1 - p.z, tl = (p.x - x0) / max(s.x, 1e-3), td = (p.y - uFoot) / max(s.y, 1e-3), t = max(0.0, min(tb, min(tl, td))), y2 = p.y - s.y * t, run = max(p.y - y2, 1e-3); vec3 T = vec3(1.0);',
		'for (int j = 0; j < uN; j++) { float l = max(0.0, min(p.y, uB[j].y) - max(y2, uB[j].x)) / run; if (j == k && b.z != 0.0) l = 1.0; else if (b.z != 0.0) l = 0.0; T *= pow(uT[j], vec3(l * t / D * 1.55)); }',
		'vec3 e = vec3(p.x - s.x * t, y2, p.z + t); float go = max(e.y, 0.0) / max(uCab.y, 0.02); vec3 back = floorAt(e.x - uCab.x * go, e.z + go, 1.0);',
		/* the light inside: it comes in at the top, the left and the back, and fades with the way it has to go */
		'float deep = min(min((p.x - x0) / max(uSun.x, 0.1), uTop - p.y), (z1 - p.z) / max(-uSun.y, 0.1)), glow = exp(-max(deep, 0.0) / (D * 0.62)), grade = smoothstep(b.x, max(b.y, b.x + 1.0), p.y); vec3 body = uC[k];',
		/* and it stands in the glass as shafts, which lean with the sun and so move with the months */
		'float q = (p.x - x0) + p.z * 0.35 - (uTop - p.y) * uSun.x * 0.72, sp = D * 2.3, sf = 0.5 + 0.5 * sin(q / sp * 2.6 + 0.9) * sin(q / sp * 1.1 + 2.0); sf = smoothstep(0.55, 0.62, sf) * (0.35 + 0.65 * smoothstep(0.62, 0.8, sf)) * exp(-(uTop - p.y) / (D * 4.6));',
		'vec3 inner = body * (0.74 + 0.26 * glow + 0.2 * grade + 0.3 * sf) + uT[k] * (0.03 * glow + 0.07 * sf); c = mix(T * back, inner, uDense);',
		'if (face < 0.5) { float up = b.y - p.y, lo = p.y - b.x, le = p.x - x0, ri = x1 - p.x, thin = smoothstep(3.0, 11.0, b.y - b.x), ew = clamp(D * 0.055, 3.0, 5.0), q0 = b.z == 0.0 ? smoothstep(uHush.x - 14.0, uHush.x, p.x) * (1.0 - smoothstep(uHush.y, uHush.y + 26.0, p.x)) * smoothstep(uHush.z - 3.0, uHush.z, p.y) * (1.0 - smoothstep(uHush.w, uHush.w + 3.0, p.y)) : 0.0, loud = 1.0 - q0;',
		/* cut edges: a bright one on the left, a deep one on the right, a lit lip along the top of every band */
		'c = mix(c, c * 1.5 + uT[k] * 0.05, line(le, ew, w)); c = mix(c, c * 0.66, line(ri, ew, w)); c = mix(c, mix(c, uT[k], 0.34), line(up, 2.6, w) * thin * loud); c = mix(c, mix(uT[k], vec3(1.0), 0.5), 0.8 * line(up, 0.9, w) * thin * loud + 0.4 * line(le, 0.8, w)); c *= 1.0 - 0.34 * line(lo, 1.0, w) * thin;',
		'c = mix(c, uT[k], 0.14 * line(abs(le - s.x * D - ew), 0.5, w)); c *= 1.0 + 0.1 * smoothstep(s.x * D + ew + 1.0, s.x * D + ew - 1.0, le);',
		'if (k > 0) { float o = clamp(-uB[k - 1].z / D, 0.0, 1.0); c *= 1.0 - 0.45 * o * exp(-lo / 12.0); } if (b.z < -0.5) c *= 1.06; }',
		'else if (face < 1.5) { c = mix(T * back * 0.6, body * (0.4 + 0.4 * glow + 0.14 * grade + 0.3 * sf), 0.72); c = mix(c, uT[k], 0.1 * exp(-(z1 - p.z) / 7.0) + 0.2 * smoothstep(0.1, 1.0, (p.z - z0) / D) * (0.4 + 0.6 * exp(-(p.y - b.x) / (D * 0.9)))); c = mix(c, uT[k], 0.4 * line(b.y - p.y, 0.8, w) * smoothstep(3.0, 11.0, b.y - b.x) + 0.45 * line(z1 - p.z, 1.6, w * 2.0) + 0.4 * line(p.z - z0, 1.4, w * 2.0)); }',
		'else { float sh = clamp((p.x - x0) / (x1 - x0) * 0.6 + (1.0 - (p.z - z0) / D) * 0.4, 0.0, 1.0); c = mix(mix(body * 1.5, uT[k], 0.45), mix(uT[k], vec3(1.0), 0.35), (1.0 - sh) * 0.75); c *= uNight > 0.5 ? 0.66 : 1.0; c = mix(c, mix(uT[k], vec3(1.0), 0.7), 0.8 * max(line(z1 - p.z, 2.2, w * 2.0), line(p.x - x0, 1.2, w))); }',
		'if (face < 3.5) { c *= mix(vec3(1.0), uWarm, 0.35); } oC = vec4(show(c, gl_FragCoord.xy) * uSee, uSee); }'
	].join('\n');

	function Lit(host, A) {
		var cv = document.createElement('canvas'), gl = cv.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' }); if (!gl) return null;
		cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'; cv.setAttribute('aria-hidden', 'true');
		var W = 1, H = 1, best = Math.min(2, Math.max(1, window.devicePixelRatio || 1)), moving = best, sharp = best, pass = 24, slow = 0, gone = false, L = A.LAST + 1, mix = window.SumCore.tools.mix, blend = window.SumCore.tools.blend, soft = window.SumCore.tools.soft, C = window.SumCore.tools.C;
		function shade(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
		function program(v, f) {
			var p = gl.createProgram(), a = shade(gl.VERTEX_SHADER, v), b = shade(gl.FRAGMENT_SHADER, f), u = {}; gl.attachShader(p, a); gl.attachShader(p, b); gl.bindAttribLocation(p, 0, v === FULL ? 'aP' : 'aV'); gl.bindAttribLocation(p, 1, 'aI'); gl.linkProgram(p);
			if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('shader: ' + (gl.getShaderInfoLog(a) || '') + (gl.getShaderInfoLog(b) || '') + (gl.getProgramInfoLog(p) || ''));
			var n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (var i = 0; i < n; i++) { var x = gl.getActiveUniform(p, i), name = x.name.split('[')[0]; u[name] = gl.getUniformLocation(p, x.name); } return { p: p, u: u };
		}
		var light = program(FULL, LIGHT), room = program(FULL, ROOM), glass = program(BOXV, GLASS);
		var quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); var solids = gl.createBuffer();
		function tex(w, h, int, fmt, type, data, filter) { var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, int, w, h, 0, fmt, type, data); [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k[0], k[1]); }); return t; }
		/* the borrowing, stacked */
		var rows = new Float32Array(L * 16), n = Math.min(MAX, A.loans.length); for (var i = 0; i < L; i++) { var y = 0; for (var l = 0; l < 16; l++) { if (l < n) y += A.loans[l].owed[i] / Math.max(1, A.top); rows[l * L + i] = l === 15 ? A.owed[i] / Math.max(1, A.top) : y; } }
		gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); var strata = tex(L, 16, gl.R32F, gl.RED, gl.FLOAT, rows, gl.NEAREST), map = tex(LW, LH, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, gl.LINEAR), fb = gl.createFramebuffer();
		gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, map, 0); if (gl.getError()) throw new Error('webgl');
		function lost(e) { e.preventDefault(); if (!gone) { gone = true; A.fail(new Error('the 3D was lost')); } } cv.addEventListener('webglcontextlost', lost); host.insertBefore(cv, host.firstChild);

		function set(P, v) { Object.keys(v).forEach(function (k) { var u = P.u[k], x = v[k]; if (!u) return; if (k === 'uStr' || k === 'uLit' || k === 'uN' || k === 'uLoans' || k === 'uBoxes') gl.uniform1i(u, x); else if (typeof x === 'number') gl.uniform1f(u, x); else if (x.of === 3) gl.uniform3fv(u, x.v); else if (x.of === 4) gl.uniform4fv(u, x.v); else if (x.length === 2) gl.uniform2fv(u, x); else if (x.length === 3) gl.uniform3fv(u, x); else gl.uniform4fv(u, x); }); }
		function list(of, all) { var v = new Float32Array(of * all.length); all.forEach(function (x, i) { for (var j = 0; j < of; j++) v[i * of + j] = x[j] || 0; }); return { of: of, v: v }; }
		function use(P, buf) { gl.useProgram(P.p); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(0); if (buf === quad) { gl.disableVertexAttribArray(1); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); } else { gl.enableVertexAttribArray(1); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12); } }
		function fitted() { var w = Math.round(W * sharp), h = Math.round(H * sharp); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } }
		function absorb(c, k) { return lin(c).map(function (x) { return -Math.log(Math.max(0.012, x)) * (k === undefined ? 1 : k); }); }

		/* the three faces that are seen, and the back of the clear glass */
		function faces(out, B, y0, y1, zo, band, which) {
			var x0 = B.x0, x1 = B.x1, z0 = B.z0 + zo, z1 = B.z1 + zo, put = function (q, face) { [0, 1, 2, 0, 2, 3].forEach(function (i) { out.push(q[i][0], q[i][1], q[i][2], face, band); }); };
			if (which.indexOf('b') >= 0) put([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], 3); if (which.indexOf('r') >= 0) put([[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], 1);
			if (which.indexOf('t') >= 0) put([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], 2); if (which.indexOf('f') >= 0) put([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], 0);
		}

		return {
			kind: 'lit', size: function (w, h) { W = w; H = h; fitted(); },
			free: function () { gone = true; cv.removeEventListener('webglcontextlost', lost); [light, room, glass].forEach(function (p) { gl.deleteProgram(p.p); }); [strata, map].forEach(function (t) { gl.deleteTexture(t); }); gl.deleteFramebuffer(fb); [quad, solids].forEach(function (b) { gl.deleteBuffer(b); }); var x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); cv.remove(); },
			paint: function (f, busy, late) {
				if (gone) return;
				/* frames that come late after they were asked for (not a finger that is slow): fewer pixels while it moves first, then fewer rays of sun. At rest it is always drawn sharp */
				if (busy) { slow = late > 24 ? slow + 1 : Math.max(0, slow - 0.34); if (slow > 8) { slow = 0; if (moving > 1.5) moving = 1.5; else if (pass > 12) pass = 12; else if (moving > 1) moving = 1; } } sharp = busy ? moving : best; fitted();
				var K = A.colours(f.n), G = f.G, D = f.D, B1 = f.box, B2 = f.box2, warm = blend(f.n ? blend(C.mist, [1, 1, 1], 0.72) : [1, 1, 1], f.n ? blend(C.gold, [1, 1, 1], 0.5) : blend(C.gold, [1, 1, 1], 0.55), soft(f.t) * 0.7), ours = Math.max(0, f.ours), lo = [], hi = [], sun = [];
				var own = f.own.map(function (k) { return [Math.min(k.y0, ours), Math.min(k.y1, ours), -k.out * D * 0.72, 0]; }), owe = f.owed.map(function (k) { return [k.y0 + f.off.y, k.y1 + f.off.y, -k.out * D * 0.72, 0]; });
				function box(B, y0, y1, zo, c, k) { if (y1 - y0 < 0.05) return; lo.push([B.x0, y0, B.z0 + zo, 0]); hi.push([B.x1, y1, B.z1 + zo, 1 / D]); sun.push(absorb(c, k)); }
				own.forEach(function (k, i) { box(B1, k[0], k[1], k[2], K.through(f.own[i].tone), 1.0); }); if (f.tall - ours > 0.5 && f.own.length) box(B1, ours, f.tall, 0, blend(K.through(f.own[f.own.length - 1].tone), [1, 1, 1], 0.45), 0.35);
				if (f.oweTop > 0) owe.forEach(function (k, i) { box(B2, k[0], k[1], k[2], blend(K.through('c1'), K.loanThrough(i), soft(f.lift * 1.4)), 0.75 * (1 - f.pt)); });
				if (!lo.length) { lo = hi = [[0, 0, 0, 0]]; sun = [[0, 0, 0]]; }
				var MAP = [-G.W * 0.12, G.W * 1.12, -G.deep - 4, D + 130], ground = { uStr: 0, uAxis: [G.xa, G.xb, G.real, A.LAST], uGr: [f.hid, f.fall, G.S, G.S], uFloor: [-G.deep, 0, 0], uLoans: n };
				gl.disable(gl.BLEND); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, strata);
				gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, LW, LH); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); use(light, quad); set(light, ground); set(light, { uMap: MAP, uSun: [f.sun.x, f.sun.z, f.sun.r || 0.17], uBoxes: Math.min(26, lo.length), uLo: list(4, lo), uHi: list(4, hi), uIn: list(3, sun), uPass: pass, uRes: [LW, LH] }); gl.drawArrays(gl.TRIANGLES, 0, 3);
				var look = { uLit: 1, uMap: MAP, uPaper: lin(K.paper), uWall0: lin(K.wall[0]), uWall1: lin(K.wall[1]), uGlow: f.n ? lin(blend(C.c5, C.coral, 0.25)).map(function (x) { return x * 0.22; }) : [0.05, 0.035, 0], uWarm: lin(warm), uCab: [f.a, f.b], uNight: f.n ? 1 : 0, uBack: D + 40, uView: [0, 0, W, cv.height], uY: G.Y, uZoom: [f.k, f.ox, f.oy], uPx: sharp, uSun: [f.sun.x, f.sun.z, f.sun.r || 0.17], uRim: lin(K.rim), uSize: [W, H] };
				gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.bindTexture(gl.TEXTURE_2D, map); /* property's coral is the lightest glass by day: a shade deeper, so that white words hold on it */ var cols = f.own.map(function (k) { var c = lin(K.body(k.tone)); return k.tone === 'c1' && !f.n ? c.map(function (x) { return x * 0.8; }) : c; }), N = Math.min(MAX, own.length);
				use(room, quad); set(room, ground); set(room, look); var behind = A.behind(); set(room, { uUp: lin(behind || [0, 0, 0]).concat(behind ? 1 : 0), uEnds: [Math.max(40, G.T), 0, 0], uNowX: A.X(f.m), uPast: f.m > 0.001 ? f.fall : 0, uLoan: list(3, (A.loans.length ? A.loans : [0]).slice(0, MAX).map(function (l, i) { return lin(K.loan(i)); })), uMir: [B1.x0, B1.x1, ours, 0] }); if (N) set(room, { uN: N, uB: list(4, own), uC: list(3, cols) }); else set(room, { uN: 0 }); gl.drawArrays(gl.TRIANGLES, 0, 3);
				gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindBuffer(gl.ARRAY_BUFFER, solids);
				function stack(B, all, cs, ts, v) { if (!v.length || !all.length) return; gl.bindBuffer(gl.ARRAY_BUFFER, solids); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.DYNAMIC_DRAW); use(glass, solids); gl.activeTexture(gl.TEXTURE1); set(glass, ground); set(glass, look); set(glass, { uBox: [B.x0, B.x1, B.z0, B.z1], uN: all.length, uB: list(4, all), uC: list(3, cs), uT: list(3, ts) }); return true; }
				function shut(all, B) { var v = []; all.forEach(function (k, i) { if (k[1] - k[0] < 0.05) return; var next = all[i + 1], above = !next || next[1] - next[0] < 0.05 || k[2] !== 0 || next[2] !== 0; faces(v, B, k[0], k[1], k[2], i, above ? 'rtf' : 'rf'); }); return v; }
				var ts = f.own.map(function (k) { return lin(blend(K.through(k.tone), K.body(k.tone), f.n ? 0.15 : 0.4)); }), clear = f.tall - ours > 0.5 && N > 0, v = [], band = Math.max(0, N - 1), foot = { uFoot: 0, uTop: ours, uMode: 0, uDense: f.n ? 0.74 : 0.86, uSee: 1, uEdge: lin(K.edge), uHush: f.hush };
				if (clear) { faces(v, B1, ours, f.tall, 0, band, 'b'); if (stack(B1, own, cols, ts, v)) { set(glass, { uFoot: ours, uTop: f.tall, uMode: 1, uDense: 1, uSee: 1, uEdge: lin(K.edge) }); gl.drawArrays(gl.TRIANGLES, 0, v.length / 5); } }
				v = shut(own, B1); if (stack(B1, own, cols, ts, v)) { set(glass, foot); gl.drawArrays(gl.TRIANGLES, 0, v.length / 5); }
				if (clear) { v = []; faces(v, B1, ours, f.tall, 0, band, 'rtf'); stack(B1, own, cols, ts, v); set(glass, { uB: list(4, f.own.map(function (k) { return [k.y0, k.y1, 0, 0]; })), uFoot: ours, uTop: f.tall, uMode: 1, uDense: 1, uSee: 1, uEdge: lin(K.edge) }); gl.drawArrays(gl.TRIANGLES, 0, v.length / 5); }
				if (f.oweTop > 0 && f.pt < 0.995) { var far = soft(f.lift * 1.4); v = shut(owe, B2); if (stack(B2, owe, f.owed.map(function (k) { return lin(blend(K.body('c1'), K.loan(k.i), far)); }), f.owed.map(function (k) { return lin(blend(K.through('c1'), K.loanThrough(k.i), far)); }), v)) { set(glass, { uFoot: f.off.y, uTop: f.off.y + f.oweTop, uMode: 0, uDense: f.n ? 0.8 : 0.92, uSee: 1 - f.pt, uHush: [0, 0, 0, 0], uEdge: lin(K.rim) }); gl.drawArrays(gl.TRIANGLES, 0, v.length / 5); } }
				if (gl.isContextLost()) lost({ preventDefault: function () {} });
			}
		};
	}

	window.Sum = function (o) {
		var flat = !!o.flat || !!(window.K && window.K.flat && window.K.flat());
		return window.SumCore(o, function (host, A) { if (!flat) { try { return Lit(host, A); } catch (e) { if (window.console) console.warn('Sum: drawn flat, ' + e.message); } } return window.SumFlat(host, A); });
	};
})();
