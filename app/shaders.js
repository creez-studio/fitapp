// The same drawing code as the Android app.
const COMMON=`#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
uniform mat4 uModel, uViewProj, uLight;
uniform vec4 uAct[4], uFlex[4], uXray, uLimits, uParams, uHair, uCloth;
`;
const SKIN=`
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNormal; layout(location=2) in vec2 aUv; layout(location=3) in uvec4 aJoints; layout(location=4) in vec4 aWeights; layout(location=5) in vec3 aTint; layout(location=6) in float aGlow; layout(location=7) in uvec4 aMuscle;
layout(std140) uniform Bones { mat4 bones[128]; };
mat4 skin() { vec4 w = aWeights / max(dot(aWeights, vec4(1.0)), 1e-4); return bones[aJoints.x] * w.x + bones[aJoints.y] * w.y + bones[aJoints.z] * w.z + bones[aJoints.w] * w.w; }
// Working muscles swell a little, so they really move.
vec3 swell() {
  if (aMuscle.x == 0u || (uXray.w > 0.5 && aPos.x < 0.0)) return aPos; int g = int(aMuscle.x) - 1;
  float on = max(uAct[g >> 2][g & 3], step(aPos.z, uXray.x) * 0.35);
  return aPos + aNormal * (float(aMuscle.y) / 255.0) * uFlex[g >> 2][g & 3] * on * 0.011;
}
// Hair and loose clothes lag behind, hang down and never go through the floor.
vec4 place() {
  vec3 p = (skin() * vec4(swell(), 1.0)).xyz; float h = float(aMuscle.z) / 255.0, c = float(aMuscle.w) / 255.0; if (h + c == 0.0) return vec4(p, 1.0);
  p += uHair.xyz * h + uCloth.xyz * c; p.xy += sin(aPos.z * 34.0 + aPos.x * 21.0 + uCloth.w * 9.0) * length(uCloth.xyz) * 0.3 * c;
  p.z = max(p.z, uHair.w); return vec4(p, 1.0);
}
`;
export const BODY_VERTEX=COMMON+SKIN+`
out vec3 vWorld, vNormal, vTint, vRest, vRestNormal; out vec4 vLight; out vec2 vUv; out float vGlow;
void main() { mat4 m = uModel * skin(); vec4 w = uModel * place(); vWorld = w.xyz; vNormal = normalize((m * vec4(aNormal, 0.0)).xyz);
  gl_Position = uViewProj * w; vLight = uLight * vec4(w.xyz + vNormal * 0.012, 1.0); vTint = pow(aTint, vec3(2.2)); vRest = aPos; vRestNormal = aNormal; vUv = aUv; vGlow = aGlow; }
`;
export const SHADOW_VERTEX=COMMON+SKIN+"void main() { gl_Position = uLight * (uModel * place()); }";
export const SHADOW_FRAGMENT="#version 300 es\nprecision mediump float; void main() {}";
export const INK_VERTEX=COMMON+SKIN+`
out float vGlow;
void main() { mat4 m = uModel * skin(); gl_Position = uViewProj * (uModel * place()); vec2 n = (uViewProj * (m * vec4(aNormal, 0.0))).xy; n /= max(length(n), 1e-5);
  gl_Position.xy += n * uParams.xy * gl_Position.w; gl_Position.z += 0.0003 * gl_Position.w; vGlow = aGlow; }
`;
const TO_SCREEN="vec3 toScreen(vec3 c) { c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }\n";
export const INK_FRAGMENT="#version 300 es\nprecision highp float; in float vGlow; uniform vec4 uInk; out vec4 oColor;\n"+TO_SCREEN+"void main() { if (vGlow > 0.5) discard; oColor = vec4(toScreen(uInk.rgb), 1.0); }";
export const BODY_FRAGMENT=COMMON+TO_SCREEN+`
in vec3 vWorld, vNormal, vTint, vRest, vRestNormal; in vec4 vLight; in vec2 vUv; in float vGlow; out vec4 oColor;
struct Fibre { vec4 a, b, n, m; };
layout(std140) uniform Fibres { Fibre fibres[64]; };
uniform vec4 uCamera, uKey, uRim, uTape, uHot, uShade, uRimColor, uGlow, uInfo;
uniform sampler2D uTex; uniform sampler2DShadow uShadow;
float pick(vec4 v[4], int g) { return v[g >> 2][g & 3]; }
float edge(float a, float b, float x) { return smoothstep(a, b, x); }
void main() {
  vec3 n = normalize(vNormal); if (!gl_FrontFacing) n = -n;
  vec3 v = normalize(uCamera.xyz - vWorld), key = uKey.xyz, a = vTint, shade = uShade.rgb; if (uInfo.x > 0.5) a *= texture(uTex, vUv).rgb;
  // Muscles. Each one is a belly from origin to insertion, with tendons and fibres.
  float flip = vRest.x < 0.0 ? -1.0 : 1.0, height = 0.0, best = 0.0, second = 0.0, along = 0.0, across = 0.0, pen = 0.0; int group = -1;
  bool body = uInfo.w > 0.5 && vRest.z > uLimits.z && vRest.z < uLimits.y && abs(vRest.x) < uLimits.x, side = !(uXray.w > 0.5 && vRest.x < 0.0);
  if (body && (uLimits.w > 0.5 || uXray.x > 0.0) && side) {
    vec3 p = vec3(abs(vRest.x), vRest.yz), rn = normalize(vRestNormal) * vec3(flip, 1.0, 1.0); int count = int(uXray.z);
    for (int i = 0; i < count; i++) {
      vec4 fn = fibres[i].n; float face = dot(rn, fn.xyz); if (face <= 0.0) continue;
      vec4 fa = fibres[i].a, fb = fibres[i].b, fm = fibres[i].m; vec3 T = fb.xyz - fa.xyz; float L = length(T); T /= L; vec3 q = p - fa.xyz; float u = dot(q, T) / L; if (u <= 0.0 || u >= 1.0 || abs(dot(q, fn.xyz)) > 0.14) continue;
      float k = 1.0 - u, w = k * k * fa.w + 2.0 * u * k * (2.0 * fn.w - (fa.w + fb.w) * 0.5) + u * u * fb.w;
      float x = (dot(q, cross(fn.xyz, T)) - fm.y * 4.0 * u * k) / w, r = max(0.0, 1.0 - min(u, k) * L / (w * 0.6));
      float h = (1.0 - x * x - r * r) * min(face / 0.35, 1.0); if (h <= 0.0) continue;
      if (fm.w > 0.5) { vec3 c = abs(vec3(u) - vec3(0.40, 0.62, 0.82)); h *= edge(0.0, 0.055, min(c.x, min(c.y, c.z))) * 0.92 + 0.08; }
      if (h > best) { second = best; best = h; group = int(fm.x); along = u; across = x; pen = fm.z; height = sqrt(h) * w * 0.55; } else second = max(second, h);
    }
  }
  float reveal = body && side ? 1.0 - edge(-0.02, 0.02, vRest.z - uXray.x) : 0.0, act = group >= 0 ? pick(uAct, group) : 0.0, flex = group >= 0 ? pick(uFlex, group) : 0.0;
  height *= 1.25 + flex * 0.5;
  vec3 dx = dFdx(vWorld), dy = dFdy(vWorld); float hx = dFdx(height), hy = dFdy(height), bw = fwidth(best), line = across * 5.5 - pen * abs(across) * 4.0 + pen * along * 9.0, lw = fwidth(line);
  float seen = max(reveal, group >= 0 ? edge(0.03, 0.05 + bw, best) * act : 0.0), hot = 0.0;
  if (body && seen > 0.0) {
    vec3 r1 = cross(dy, n), r2 = cross(n, dx); float det = dot(dx, r1);
    vec3 bumped = normalize(max(abs(det), 1e-12) * n - sign(det) * (hx * r1 + hy * r2)); n = normalize(mix(n, bumped, seen * 0.9));
    float belly = edge(0.0, 0.85, best), gap = edge(0.0, 0.22, best - second), fibre = (1.0 - edge(0.0, 0.16 + lw, abs(fract(line) - 0.5))) * clamp(1.2 - lw * 2.2, 0.0, 1.0);
    float tendon = 1.0 - edge(0.03, 0.16, min(along, 1.0 - along)), wd = (along - fract(uXray.y * 0.55) * 1.5 + 0.25) * 5.0, wave = exp(-wd * wd);
    vec3 calm = mix(vec3(0.045, 0.050, 0.070), vec3(0.40, 0.42, 0.50), belly * (0.25 + 0.75 * gap)); calm *= 1.0 - fibre * 0.34; calm = mix(calm, vec3(0.62, 0.64, 0.70), tendon * 0.55 * belly);
    hot = act * (0.45 + 0.55 * flex);
    vec3 lively = mix(vec3(0.020, 0.050, 0.0), mix(vec3(0.17, 0.36, 0.010), vec3(0.42, 0.80, 0.040), hot), belly * (0.22 + 0.78 * gap));
    lively *= 1.0 - fibre * 0.46; lively += vec3(0.42, 0.38, 0.10) * wave * belly * (0.35 + 0.65 * flex); lively = mix(lively, vec3(0.80, 0.92, 0.50), tendon * 0.45 * belly);
    vec3 flesh = group >= 0 && best > 0.0 ? mix(calm, lively, act) : vec3(0.075, 0.080, 0.105);
    a = mix(a, flesh, seen); shade = mix(shade, vec3(0.42, 0.44, 0.52), seen);
  }
  float l = dot(n, key), e = fwidth(dot(normalize(vNormal), key)) * 1.2 + 0.012; vec3 sc = vLight.xyz / vLight.w * 0.5 + 0.5; float sh = 0.0;
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) sh += texture(uShadow, vec3(sc.xy + vec2(float(i), float(j)) / 1024.0, sc.z - 0.0012));
  sh /= 9.0;
  float soft = seen * 0.22, lit = edge(0.10 - e - soft, 0.10 + e + soft, l) * edge(0.35, 0.65, sh), mid = edge(-0.42 - e, -0.42 + e, l);
  vec3 dark = a * shade, deep = dark * vec3(0.72, 0.70, 0.82), col = mix(mix(deep, dark, mid), a, lit);
  float hi = edge(0.80 - e - soft, 0.80 + e + soft, l) * lit; col += a * hi * (0.10 + 0.16 * seen);
  float sp = pow(max(dot(n, normalize(key + v)), 0.0), mix(18.0, 60.0, uInfo.z)); col += vec3(1.0, 0.96, 0.88) * edge(0.46, 0.54, sp) * uInfo.y * lit * (1.0 - seen);
  float fr = 1.0 - max(dot(n, v), 0.0), rl = max(dot(n, uRim.xyz), 0.0), rf = fr * (0.35 + rl);
  col = mix(col, uRimColor.rgb * (0.10 + a * 1.15), edge(0.59, 0.65, rf) * step(0.05, rl) * 0.85 * (1.0 - seen));
  col += a * hot * seen * 0.08;
  // A bright line sweeps over the body while the muscles appear.
  if (body && uXray.x > 0.0 && uXray.x < 1.95) { float s = (vRest.z - uXray.x) * 55.0; col = mix(col, uHot.rgb * 1.3, exp(-s * s)); }
  if (uParams.z > 0.0 && abs(vRest.x) < uParams.z) { vec4 d = abs(vec4(vRest.z) - uTape); col = mix(col, uHot.rgb * 1.05, 1.0 - edge(0.0045, 0.0060, min(min(d.x, d.y), min(d.z, d.w)))); }
  oColor = vec4(toScreen(mix(col, uGlow.rgb, vGlow)), 1.0);
}
`;
