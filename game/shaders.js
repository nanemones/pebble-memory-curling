// Custom GLSL Pebbled Ice & Pebble Memory Shader.
// Renders under-ice rings/lines, crystalline pebble micro-texture,
// persistent glassy Pebble Memory polished lanes (R), and luminous active broom trails (G).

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
varying vec2 vUv;
varying vec3 vWorldPos;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float pebbleNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main() {
  vec3 baseCol = texture2D(uSheetTex, vUv).rgb * uIceTint;
  vec4 field = texture2D(uIceField, vec2(vUv.x, 1.0 - vUv.y));
  float polish = field.r; // Persistent Pebble Memory polished lane (0..1)
  float wet = field.g;    // Active broom melt-water brush trail (0..1)

  // Crystalline pebble micro-relief (smoothed into glass inside polished lanes)
  vec2 pCoord = vWorldPos.xz * 26.0;
  float grain = pebbleNoise(pCoord) * 0.65 + pebbleNoise(pCoord * 2.4 + 11.7) * 0.35;
  float smoothAmt = clamp(polish * 0.85 + wet * 0.65, 0.0, 0.94);
  float relief = (grain - 0.5) * (1.0 - smoothAmt);

  vec3 N = normalize(vec3(relief * 0.14, 1.0, (pebbleNoise(pCoord + 3.1) - 0.5) * 0.14 * (1.0 - smoothAmt)));
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L1 = normalize(vec3(2.8, 9.5, 4.4) - vWorldPos);
  vec3 L2 = normalize(vec3(-2.8, 9.0, -2.0) - vWorldPos);
  float shininess = mix(20.0, 84.0, clamp(polish + wet * 0.5, 0.0, 1.0));
  float spec = pow(max(dot(N, normalize(L1 + V)), 0.0), shininess) * 0.48
             + pow(max(dot(N, normalize(L2 + V)), 0.0), shininess) * 0.36;

  // Warm rinkside lamp bounce near sideboards
  float edgeGlow = smoothstep(1.35, 2.38, abs(vWorldPos.x));
  vec3 warmBounce = uLampColor * edgeGlow * (0.72 + 0.28 * sin(vWorldPos.z * 1.45)) * 0.13;
  vec3 col = baseCol + vec3(relief * 0.05) + warmBounce;

  // Persistent Pebble Memory Lane: crisp translucent icy-teal mirror sheen without blowing out rings!
  float pMask = smoothstep(0.08, 0.85, polish);
  float pEdge = smoothstep(0.06, 0.26, polish) * (1.0 - smoothstep(0.32, 0.72, polish));
  vec3 glassTint = mix(baseCol * vec3(0.84, 0.97, 1.04), vec3(0.45, 0.86, 0.98), 0.32);
  col = mix(col, glassTint, pMask * 0.68);
  col += vec3(0.28, 0.76, 0.96) * pEdge * 0.28;
  col += vec3(0.75, 0.94, 1.0) * spec * (0.10 + pMask * 0.34);

  // Active Sweep Melt-Water Brush Trail: bright shimmering icy-cyan scrub marks!
  float wMask = smoothstep(0.06, 0.84, wet);
  float scrub = 0.5 + 0.5 * sin(vWorldPos.z * 42.0 + sin(vWorldPos.x * 18.0) * 2.2 - uTime * 8.0);
  float sparkle = pow(hash21(floor(vWorldPos.xz * 34.0) + floor(uTime * 5.0)), 12.0);
  vec3 wetCol = mix(vec3(0.38, 0.88, 1.0), vec3(0.92, 0.99, 1.0), 0.45 + scrub * 0.4);
  col = mix(col, wetCol, wMask * 0.55);
  col += vec3(0.55, 0.92, 1.0) * wMask * (0.18 + scrub * 0.14 + sparkle * 0.65);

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
    },
    vertexShader: ICE_VERT,
    fragmentShader: ICE_FRAG,
  });
}
