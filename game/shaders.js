// Custom GLSL Translucent Pebbled Ice & Two-Way Pebble Memory Shader.
// Features sub-surface ring parallax (frozen 2 inches under ice), warm overhead lamp
// specular reflections along swept Mirror Fast Lanes, Frosted Seam Edge ridges,
// luminous active broom trails, and [I] Ice-Reader Pebble Lens chevrons!

const THREE = window.THREE;

const ICE_VERT = `
varying vec2 vUv;
varying vec3 vWorldPos;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const ICE_FRAG = `
precision highp float;
uniform sampler2D uSheetTex;
uniform sampler2D uIceField;
uniform vec3 uIceTint;
uniform vec3 uLampColor;
uniform vec3 uCamPos;
uniform float uTime;
uniform float uIceLens;
varying vec2 vUv;
varying vec3 vWorldPos;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float pNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main() {
  vec3 V = normalize(uCamPos - vWorldPos);
  // Subtle sub-surface parallax so house rings & club crest sit visibly beneath 2" of clear ice
  vec2 iceDepthOffset = vec2(-V.x / 4.75, V.z / 25.0) * 0.022;
  vec3 baseCol = texture2D(uSheetTex, clamp(vUv + iceDepthOffset, 0.001, 0.999)).rgb * uIceTint;

  vec2 fUv = vec2(vUv.x, 1.0 - vUv.y);
  vec4 field = texture2D(uIceField, fUv);
  float polish = field.r; // Persistent Mirror Fast Lane
  float wet = field.g;    // Active broom melt-water brush trail

  // Compute Frost Seam Edge ridge gradient from left/right neighbors in uIceField
  float pL = texture2D(uIceField, fUv + vec2(-0.018, 0.0)).r;
  float pR = texture2D(uIceField, fUv + vec2(0.018, 0.0)).r;
  float seamGrad = clamp(abs(pL - pR) * 2.4, 0.0, 1.0);

  // Fine crystalline pebble frost micro-relief (smoothed into mirror glass inside swept lanes)
  vec2 pCoord = vWorldPos.xz * 28.0;
  float grain = pNoise(pCoord) * 0.62 + pNoise(pCoord * 2.6 + 11.7) * 0.38;
  float smoothAmt = clamp(polish * 0.88 + wet * 0.65, 0.0, 0.95);
  float relief = (grain - 0.5) * (1.0 - smoothAmt);

  vec3 N = normalize(vec3(relief * 0.16, 1.0, (pNoise(pCoord + 3.1) - 0.5) * 0.16 * (1.0 - smoothAmt)));
  vec3 L1 = normalize(vec3(2.6, 8.8, 3.8) - vWorldPos);
  vec3 L2 = normalize(vec3(-2.6, 8.5, -1.6) - vWorldPos);
  float shininess = mix(18.0, 96.0, clamp(polish + wet * 0.55, 0.0, 1.0));
  float spec = pow(max(dot(N, normalize(L1 + V)), 0.0), shininess) * 0.52
             + pow(max(dot(N, normalize(L2 + V)), 0.0), shininess) * 0.40;

  // Warm rinkside pendant/lantern lamp bounce reflected off the ice edges & polished mirror lanes!
  float lampWave = 0.68 + 0.32 * sin(vWorldPos.z * 1.65);
  float edgeGlow = smoothstep(1.25, 2.38, abs(vWorldPos.x));
  vec3 warmEdge = uLampColor * edgeGlow * lampWave * 0.16;

  vec3 col = baseCol + vec3(relief * 0.055) + warmEdge;

  // Mirror Fast Lane (Persistent Pebble Memory) + Warm Reflected Lamp Sheen
  float pMask = smoothstep(0.08, 0.84, polish);
  vec3 mirrorCol = mix(baseCol * vec3(0.84, 0.96, 1.04), vec3(0.36, 0.82, 0.97), 0.28 + uIceLens * 0.12);
  col = mix(col, mirrorCol, pMask * (0.58 + uIceLens * 0.12));
  // Golden overhead lamp sheen reflected cleanly along smooth polished lanes without blowing out rings
  col += mix(vec3(0.76, 0.92, 1.0), uLampColor, 0.55) * pMask * lampWave * (0.09 + spec * 0.38);

  // Frosted Seam Edge Ridge highlighting ("Ride the Seam" boundary!)
  vec3 seamCol = mix(vec3(0.30, 0.82, 1.0), vec3(1.0, 0.84, 0.38), uIceLens * 0.72);
  col += seamCol * seamGrad * (0.22 + uIceLens * 0.32);

  // [I] Ice-Reader Pebble Lens directional glide chevrons inside swept fast lanes!
  if (uIceLens > 0.05 && pMask > 0.16) {
    float chev = smoothstep(0.80, 0.96, sin((vWorldPos.z * 5.2 + abs(fract(vWorldPos.x * 1.4) - 0.5) * 3.0) + uTime * 2.5));
    col += vec3(0.28, 0.92, 1.0) * chev * pMask * uIceLens * 0.22;
  }

  // Active Sweep Melt-Water Brush Trail: bright icy-cyan scrub marks + frost sparkle!
  float wMask = smoothstep(0.06, 0.84, wet);
  float scrub = 0.5 + 0.5 * sin(vWorldPos.z * 44.0 + sin(vWorldPos.x * 19.0) * 2.2 - uTime * 8.0);
  float sparkle = pow(hash21(floor(vWorldPos.xz * 36.0) + floor(uTime * 5.0)), 11.0);
  vec3 wetCol = mix(vec3(0.34, 0.88, 1.0), vec3(0.95, 1.0, 1.0), 0.48 + scrub * 0.38);
  col = mix(col, wetCol, wMask * 0.58);
  col += vec3(0.62, 0.94, 1.0) * wMask * (0.20 + scrub * 0.15 + sparkle * 0.72);

  float endShade = smoothstep(21.5, 19.2, vWorldPos.z) * smoothstep(-3.7, -2.5, vWorldPos.z);
  gl_FragColor = vec4(col * (0.88 + 0.12 * endShade), 1.0);
}
`;

export function createIceMaterial(sheetTex, fieldTex, venue) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSheetTex: { value: sheetTex },
      uIceField: { value: fieldTex },
      uIceTint: { value: new THREE.Vector3(...venue.iceTint) },
      uLampColor: { value: new THREE.Color(venue.lampColor) },
      uCamPos: { value: new THREE.Vector3(0, 10, 4) },
      uTime: { value: 0 },
      uIceLens: { value: 0 },
    },
    vertexShader: ICE_VERT,
    fragmentShader: ICE_FRAG,
  });
}
