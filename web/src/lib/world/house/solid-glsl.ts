/** What the home's 3D picture paints by hand (MA-504), each on the graphics card: the sky with its far town, the ground to
 * the horizon, and the light a lit window throws on the wall round it. They write the page's own colours as they are. */

const NOISE = /* glsl */ `
float h1(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ns(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y);
}`;

/** The sky fills the picture, in css pixels from its top left. */
export const SKY_V = /* glsl */ `
varying vec2 vP;
uniform vec2 uRes;
void main() {
	vP = vec2(position.x * 0.5 + 0.5, 0.5 - position.y * 0.5) * uRes;
	gl_Position = vec4(position.xy, 1.0, 1.0);
}`;

/** uHz is where the horizon is and uU how many px a unit of the town is; uSun its place and radius; uPan how far the house
 * has been turned, which moves what is nearer more; no star stands right of uQuiet.x and above uQuiet.y. */
export const SKY_F = /* glsl */ `
precision highp float;
varying vec2 vP;
uniform vec3 uSky[4];
uniform vec3 uTown, uLand, uSunC, uGlow, uSun;
uniform float uHz, uU, uPan, uNight, uPx, uLamp, uHour;
uniform vec2 uQuiet;
${NOISE}
// one row of houses: how high the roofs stand at u, each cell its own house
float roofs(float u, float seed) {
	float i = floor(u), f = fract(u), a = h1(i + seed), b = h1(i * 1.7 + seed + 3.1);
	float gable = b > 0.35 ? (0.26 + 0.2 * a) * (1.0 - abs(f - 0.5) * 2.0) : 0.0;
	if (b > 0.93) gable = 1.5 * max(0.0, 1.0 - abs(f - 0.5) * 7.0) + 0.3 * step(abs(f - 0.5), 0.2);
	float chimney = step(abs(f - 0.24 - 0.5 * b), 0.045) * 0.44 * step(0.4, a);
	return 0.55 + 0.55 * a + max(gable, chimney);
}
void main() {
	vec2 p = vP;
	float t = clamp(p.y / uHz, 0.0, 1.0);
	vec3 c = mix(uSky[0], uSky[1], smoothstep(0.0, 0.46, t));
	c = mix(c, uSky[2], smoothstep(0.34, 0.8, t));
	c = mix(c, uSky[3], smoothstep(0.7, 1.0, t));
	bool night = uNight > 0.5;
	vec2 s = p - uSun.xy;
	float d = length(s) / uSun.z;
	c = mix(c, uGlow, (night ? 0.34 : 0.62) * exp(-d * (night ? 0.7 : 0.3)));
	// long, flat clouds, lit from under by the sun
	vec2 q = vec2((p.x + uPan * 0.16) / (uU * 5.2), p.y / (uU * 0.92));
	float n = ns(q + 3.7) * 0.6 + ns(q * vec2(2.3, 1.9) + 9.2) * 0.28 + ns(q * vec2(5.1, 3.1)) * 0.12;
	float cloud = smoothstep(0.54, 0.74, n) * smoothstep(0.04, 0.3, t) * (1.0 - smoothstep(0.72, 0.98, t));
	c = mix(c, mix(uSky[3], uGlow, 0.45), cloud * (night ? 0.2 : 0.62));
	if (night) {
		vec2 g = (p + vec2(uPan * 0.1, 0.0)) / 26.0, i = floor(g), f = fract(g) - 0.5;
		float r = h2(i);
		vec2 o = vec2(h2(i + 4.0), h2(i + 9.0)) - 0.5;
		float star = smoothstep(0.06 + 0.05 * r, 0.0, length(f - o * 0.7)) * step(0.72, r);
		star *= (1.0 - smoothstep(0.3, 0.72, t)) * (0.4 + 0.6 * h2(i + 2.0)) * (1.0 - uHour * 0.75) * (1.0 - cloud);
		c = mix(c, vec3(1.0), star * (p.x > uQuiet.x && p.y < uQuiet.y ? 0.0 : 1.0));
	} else c = mix(c, uSunC, 0.6 * exp(-max(d - 1.0, 0.0) * 1.9));
	float disc = smoothstep(uPx * 0.9, -uPx * 0.9, (d - 1.0) * uSun.z);
	// the moon is a crescent, and full in the last month
	float bite = smoothstep(uPx, -uPx, length(s - vec2(-0.42, -0.3) * uSun.z) - uSun.z * 0.92);
	if (night) disc *= 1.0 - (1.0 - uHour) * bite;
	c = mix(c, uSunC, disc);
	// the town: two rows of roofs, some windows lit, and in front of them the tops of trees
	float y = (uHz - p.y) / uU, e = 1.2 * uPx / uU;
	float u1 = (p.x + uPan * 0.55) / (uU * 1.02), u2 = (p.x + uPan * 0.72) / (uU * 1.34) + 7.3;
	float far = roofs(u1, 11.0) * 0.78 + 0.5 + 0.25 * sin(u1 * 0.31), near = roofs(u2, 41.0) * 0.74 + 0.08;
	c = mix(c, mix(uTown, uSky[3], 0.52), smoothstep(e, -e, y - far));
	c = mix(c, mix(uTown, uSky[3], 0.16), smoothstep(e, -e, y - near));
	vec2 w = vec2(fract(u2 * 4.0), fract(y * 3.4));
	float on = step(0.62, h2(vec2(floor(u2 * 4.0), floor(y * 3.4)))) * step(abs(w.x - 0.5), 0.17);
	on *= step(abs(w.y - 0.5), 0.22) * step(y, near - 0.3) * step(0.2, y);
	vec3 lit = night ? vec3(1.0, 0.8, 0.46) : mix(vec3(1.0), uSky[3], 0.3);
	c = mix(c, lit, on * (night ? 0.7 : 0.12 + 0.6 * smoothstep(0.6, 1.0, uLamp)));
	float u3 = (p.x + uPan * 0.86) / (uU * 0.95), f3 = fract(u3) - 0.5;
	float trees = 0.12 + (0.24 + 0.3 * h1(floor(u3) + 5.0)) * sqrt(max(0.0, 1.0 - 4.0 * f3 * f3));
	c = mix(c, mix(uTown, uLand, 0.62), smoothstep(e, -e, y - trees));
	c = mix(c, uLand, smoothstep(e, -e, y));
	// a grain finer than one shade, so that no band shows
	c += (h2(floor(p / uPx)) - 0.5) * 0.012;
	gl_FragColor = vec4(c, 1.0);
}`;

export const LAND_V = /* glsl */ `
varying vec2 vG;
varying float vD;
void main() {
	vec4 w = modelMatrix * vec4(position, 1.0);
	vec4 m = viewMatrix * w;
	vG = w.xz;
	vD = -m.z;
	gl_Position = projectionMatrix * m;
}`;

/** The lawn in mown stripes, the path to the door, the pavement with its joints, the kerbs and the road. uDoor and uPost
 * are where a lamp stands, in x and z, and how bright it is, in w. */
export const LAND_F = /* glsl */ `
precision highp float;
varying vec2 vG;
varying float vD;
uniform vec3 uNear, uLand, uPath, uRoad, uInk, uLampC;
uniform vec4 uDoor, uPost;
uniform float uWalk;
float band(float v, float a, float b) {
	float w = fwidth(v) * 0.75 + 1e-5;
	return smoothstep(a - w, a + w, v) * (1.0 - smoothstep(b - w, b + w, v));
}
float pool(vec2 off, float much) { return exp(-dot(off, off) * much); }
void main() {
	float x = vG.x, z = vG.y;
	float mow = 0.5 * step(0.5, fract((x * 0.8 + z * 0.35) / 2.6));
	float far = smoothstep(20.0, 62.0, vD);
	vec3 c = mix(mix(uNear, uLand, 0.35 + mow * 0.5 * (1.0 - far)), uLand, far);
	float path = uWalk * band(x, uDoor.x - 0.72, uDoor.x + 0.72) * band(z, -0.5, 1.6);
	float walk = max(band(z, 1.5, 3.1), max(path, band(z, 6.4, 7.7)));
	float jx = abs(fract(x / 1.1) - 0.5), jz = abs(fract((z - 1.5) / 0.8) - 0.5);
	float joint = (1.0 - smoothstep(0.0, 1.6, fwidth(x) * 20.0)) * max(step(0.478, jx), step(0.47, jz));
	c = mix(c, mix(uPath, uInk, 0.1 * joint), walk);
	c = mix(c, mix(uPath, vec3(1.0), 0.3), max(band(z, 3.1, 3.26), band(z, 6.24, 6.4)));
	c = mix(c, uRoad, band(z, 3.26, 6.24));
	c = mix(c, mix(uPath, vec3(1.0), 0.35), band(z, 4.68, 4.8) * band(fract(x / 1.9), 0.0, 0.56) * 0.85);
	float lamps = uDoor.w * pool(vec2(x - uDoor.x, (z - uDoor.z) * 1.3), 0.55);
	lamps += uPost.w * pool(vec2(x - uPost.x, z - uPost.z), 0.34);
	gl_FragColor = vec4(mix(c, uLampC, clamp(lamps, 0.0, 0.72)), 1.0);
}`;

export const HALO_V = /* glsl */ `
attribute float aS;
varying vec2 vU;
varying float vS;
void main() {
	vU = uv * 2.0 - 1.0;
	vS = aS;
	gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}`;
export const HALO_F = /* glsl */ `
precision highp float;
varying vec2 vU;
varying float vS;
uniform vec3 uC;
void main() {
	float d = 1.0 - clamp(length(max(abs(vU) - 0.3, 0.0) / 0.7), 0.0, 1.0);
	float m = max(abs(vU.x), abs(vU.y));
	gl_FragColor = vec4(uC * vS * d * d * mix(0.16, 1.0, smoothstep(0.34, 0.6, m)), 1.0);
}`;
