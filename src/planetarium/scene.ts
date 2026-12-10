// Les couches 3D du planétarium (three.js) : ciel diurne et crépusculaire, Voie lactée,
// étoiles, constellations, grilles, planètes texturées, images des relevés et sol.
//
// La caméra est au centre d'une sphère de rayon 1. Les objets célestes sont dans le groupe
// `celeste`, dont la matrice (J2000 → scène) est mise à jour à chaque image.
import * as THREE from 'three';
import type { Mat3, Vec3 } from '../astro';
import type { CorpsCiel } from './calc';
import { baseTangente } from './calc';

const DEG = Math.PI / 180;

// Fonctions GLSL partagées : masse d'air, bruit, coordonnées galactiques.
const GLSL_COMMUN = /* glsl */ `
  float masseAir(float hDeg) {
    float h = max(hDeg, -1.0);
    return min(40.0, 1.0 / (sin(radians(h + 244.0 / (165.0 + 47.0 * pow(max(h, 0.0), 1.1)))) + 1e-4));
  }
  float hash1(float n) { return fract(sin(n) * 43758.5453123); }
  float hash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float bruit(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * bruit(p); p *= 2.07; a *= 0.5; } return s; }
`;

/** Silhouette de l'horizon (collines du Boulonnais, haies et arbres), en radians selon l'azimut. */
const GLSL_SILHOUETTE = /* glsl */ `
  float silhouette(float az) {
    // Collines douces
    float h = 0.7 + 0.45 * sin(az * 2.0 + 1.3) + 0.3 * sin(az * 5.0 + 0.4) + 0.12 * sin(az * 13.0 + 2.0);
    // Haies et bosquets : une bande d'arbres dont la hauteur varie, faite de couronnes qui se chevauchent
    float bosquet = smoothstep(0.3, 0.75, 0.5 + 0.5 * sin(az * 6.0 + 0.8) * cos(az * 2.7 + 2.1));
    float haie = 0.0;
    for (int k = 0; k < 3; k++) {
      float f = 60.0 + float(k) * 37.0;
      float t = az * f + float(k) * 3.7;
      float c = floor(t), x = fract(t) - 0.5;
      float r = 0.55 + 0.45 * hash1(c + float(k) * 17.0);
      float couronne = sqrt(max(0.0, r * r - x * x * 1.6)) * (0.9 + 1.6 * hash1(c * 1.7 + float(k)));
      haie = max(haie, couronne * step(0.25, hash1(c + 31.0 * float(k))));
    }
    float arbres = bosquet * (0.35 + haie * 1.1);
    // Quelques toits vers Boulogne-sur-Mer (ouest-nord-ouest)
    float maison = 0.0;
    float dO = abs(az - radians(285.0));
    if (dO < radians(9.0)) { float m = floor(az * 160.0); maison = step(0.5, hash1(m * 3.3)) * (0.5 + 0.6 * hash1(m)) * (1.0 - bosquet); }
    return radians(max(0.25, h) + arbres + maison);
  }
`;

export interface Couches {
  scene: THREE.Scene;
  celeste: THREE.Group;
  ciel: THREE.ShaderMaterial;
  voie: THREE.ShaderMaterial;
  etoiles: THREE.ShaderMaterial;
  etoilesPts: THREE.Points;
  astresPts: THREE.Points;
  constellations: THREE.LineSegments;
  grilleEq: THREE.LineSegments;
  grilleAz: THREE.Group;
  ecliptique: THREE.Line;
  sol: THREE.ShaderMaterial;
  solMesh: THREE.Mesh;
  planetes: Map<string, { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; anneau?: THREE.Mesh }>;
  images: THREE.Group;
}

// ---------------------------------------------------------------- Ciel (fond)

function creerCiel(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthTest: false, depthWrite: false,
    uniforms: {
      uSoleil: { value: new THREE.Vector3(0, -1, 0) }, uHs: { value: -30 },
      uLune: { value: new THREE.Vector3(0, -1, 0) }, uLuneEclat: { value: 0 },
      uPollution: { value: 1 }, uAtmo: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSoleil, uLune; uniform float uHs, uLuneEclat, uPollution, uAtmo;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float alt = max(d.y, 0.0);
        float jour = smoothstep(-7.0, 6.0, uHs);
        float crep = exp(-pow((uHs + 5.0) / 7.0, 2.0));
        vec3 zenNuit = vec3(0.004, 0.006, 0.016), horNuit = vec3(0.012, 0.016, 0.03);
        vec3 zenJour = vec3(0.16, 0.38, 0.78), horJour = vec3(0.62, 0.77, 0.93);
        vec3 zen = mix(zenNuit, zenJour, jour), hor = mix(horNuit, horJour, jour);
        vec3 c = mix(hor, zen, pow(alt, 0.42));
        float cs = dot(d, uSoleil);
        // Crépuscule : lueur orangée basse du côté du Soleil, bleu profond à l'opposé
        float cote = 0.35 + 0.65 * pow(max(0.0, cs * 0.5 + 0.5), 2.5);
        c += crep * cote * exp(-alt / 0.14) * vec3(0.95, 0.42, 0.14);
        c += crep * (1.0 - cote) * exp(-alt / 0.3) * vec3(0.08, 0.1, 0.22);
        c += crep * 0.08 * vec3(0.25, 0.3, 0.55) * (1.0 - alt);
        // Halo du Soleil
        c += smoothstep(-8.0, 2.0, uHs) * (pow(max(cs, 0.0), 300.0) * 1.5 + pow(max(cs, 0.0), 12.0) * 0.25) * vec3(1.0, 0.92, 0.75);
        // Lune : lueur et ciel éclairé
        float cl = max(dot(d, uLune), 0.0);
        c += uLuneEclat * (pow(cl, 400.0) * 0.22 + pow(cl, 30.0) * 0.04 + 0.012) * vec3(0.6, 0.7, 0.9) * (1.0 - jour);
        // Pollution lumineuse : dôme général et lueur de Boulogne-sur-Mer à l'ouest-nord-ouest
        float az = atan(d.x, -d.z);
        float boulogne = exp(-pow((az - radians(-75.0)) / 0.45, 2.0));
        c += (1.0 - jour) * uPollution * exp(-alt / 0.16) * (vec3(0.03, 0.022, 0.012) + boulogne * vec3(0.05, 0.032, 0.014));
        c += (1.0 - jour) * 0.004 * exp(-alt / 0.25) * vec3(0.3, 0.8, 0.4); // lueur nocturne
        c = mix(vec3(0.0), c, uAtmo);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
}

// ---------------------------------------------------------------- Voie lactée

function creerVoieLactee(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending,
    uniforms: { uTex: { value: null }, uPrete: { value: 0 }, uEclat: { value: 1 }, uMatGal: { value: new THREE.Matrix3() } },
    vertexShader: /* glsl */ `
      varying vec3 vJ; varying float vH;
      void main() { vJ = position; vec4 w = modelMatrix * vec4(position, 1.0); vH = w.y;
        gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z = gl_Position.w; }`,
    fragmentShader: /* glsl */ `
      ${GLSL_COMMUN}
      uniform sampler2D uTex; uniform float uPrete, uEclat; uniform mat3 uMatGal;
      varying vec3 vJ; varying float vH;
      void main() {
        vec3 d = normalize(vJ);
        vec3 c;
        if (uPrete > 0.5) {
          float ra = atan(d.y, d.x);
          float u = fract(0.5 - ra / 6.28318530718);
          float v = 0.5 + asin(clamp(d.z, -1.0, 1.0)) / 3.14159265359;
          c = texture2D(uTex, vec2(u, v)).rgb;
          c = max(c - 0.035, 0.0) * 1.15;
        } else {
          // Modèle de secours : bande galactique, bulbe vers le Sagittaire et nuages de poussière
          vec3 g = uMatGal * d;
          float b = asin(clamp(g.z, -1.0, 1.0)), l = atan(g.y, g.x);
          float largeur = (0.15 + 0.07 * cos(l)) * (0.75 + 0.5 * fbm(d * 3.0));
          float bande = exp(-pow(b / largeur, 2.0)) * (0.35 + 0.65 * exp(-pow(l / 1.1, 2.0)));
          float bulbe = exp(-(l * l + b * b * 4.0) / 0.06);
          float poussiere = smoothstep(0.42, 0.7, fbm(d * 9.0)) * exp(-pow(b / 0.05, 2.0));
          float grain = 0.7 + 0.6 * fbm(d * 22.0);
          float i = (bande * grain * (1.0 - 0.75 * poussiere) + bulbe * 0.6);
          c = i * vec3(0.16, 0.15, 0.17);
        }
        float h = degrees(asin(clamp(vH, -1.0, 1.0)));
        float ext = exp(-0.12 * (masseAir(h) - 1.0));
        gl_FragColor = vec4(c * uEclat * ext, 1.0);
      }`,
  });
}

// ---------------------------------------------------------------- Étoiles (et astres vus comme des points)

function creerMatEtoiles(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending,
    uniforms: {
      uMagLim: { value: 6.3 }, uTaille: { value: 1 }, uTemps: { value: 0 }, uScint: { value: 1 }, uAtmo: { value: 1 },
      uEclat: { value: 1 }, uSol: { value: 1 },
    },
    vertexShader: /* glsl */ `
      ${GLSL_COMMUN}
      attribute float aMag; attribute vec3 aCouleur; attribute float aPhase;
      uniform float uMagLim, uTaille, uTemps, uScint, uAtmo, uEclat, uSol;
      varying vec3 vCouleur; varying float vI, vHalo;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        float h = degrees(asin(clamp(w.y / length(w.xyz), -1.0, 1.0)));
        float X = masseAir(h);
        float m = aMag + uAtmo * 0.22 * (X - 1.0);
        float rel = uMagLim - m;
        if (rel < 0.0 || (uSol > 0.5 && h < -0.6)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
        float b = pow(10.0, 0.4 * min(rel, 14.0));
        float tw = 1.0;
        if (aPhase >= 0.0) {
          float s = uScint * uAtmo * (0.12 + 0.88 * clamp((X - 1.0) / 6.0, 0.0, 1.0));
          tw = 1.0 + s * 0.5 * sin(uTemps * (6.0 + fract(aPhase * 13.0) * 9.0) + aPhase * 6.283) * sin(uTemps * (2.3 + aPhase) + aPhase * 19.0);
        }
        float r = uTaille * (1.15 + 1.0 * pow(b, 0.22));
        vI = smoothstep(0.0, 1.2, rel) * tw * uEclat * (0.85 + 0.5 * clamp(log(b) / 6.9, 0.0, 1.0));
        vHalo = clamp((b - 15.0) / 1500.0, 0.0, 1.0);
        vec3 rouge = vec3(1.0, 0.55, 0.35);
        vCouleur = mix(aCouleur, aCouleur * rouge, uAtmo * clamp((X - 2.0) / 12.0, 0.0, 0.8));
        gl_PointSize = min(2.0 * r * (2.6 + vHalo * 4.0), 160.0);
        gl_Position = projectionMatrix * viewMatrix * w;
        gl_Position.z = gl_Position.w * 0.999;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vCouleur; varying float vI, vHalo;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float x = d * (2.6 + vHalo * 4.0);
        float coeur = exp(-x * x * 1.8);
        float halo = vHalo * 0.22 * exp(-x * 0.9) * (1.0 - d);
        float a = (coeur + halo) * vI;
        if (a < 0.002) discard;
        gl_FragColor = vec4(vCouleur * a, 1.0);
      }`,
  });
}

/** Couleur d'une étoile selon son indice B-V, un peu saturée pour l'œil. */
export function couleurEtoile(bv: number): [number, number, number] {
  const t = Math.max(-0.4, Math.min(2, bv));
  const stops: [number, number[]][] = [
    [-0.4, [0.58, 0.68, 1]], [0, [0.78, 0.85, 1]], [0.4, [1, 1, 1]], [0.8, [1, 0.94, 0.82]], [1.2, [1, 0.8, 0.55]], [2, [1, 0.6, 0.38]],
  ];
  for (let i = 1; i < stops.length; i++) {
    if (t <= stops[i][0]) {
      const [t0, c0] = stops[i - 1], [t1, c1] = stops[i];
      const f = (t - t0) / (t1 - t0);
      return c0.map((x, k) => x + (c1[k] - x) * f) as [number, number, number];
    }
  }
  return [1, 0.6, 0.38];
}

function creerPoints(n: number, mat: THREE.ShaderMaterial, dynamique = false): THREE.Points {
  const g = new THREE.BufferGeometry();
  const pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
  const mag = new THREE.BufferAttribute(new Float32Array(n), 1);
  const col = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
  const ph = new THREE.BufferAttribute(new Float32Array(n), 1);
  if (dynamique) for (const a of [pos, mag, col, ph]) a.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', pos); g.setAttribute('aMag', mag); g.setAttribute('aCouleur', col); g.setAttribute('aPhase', ph);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2);
  const p = new THREE.Points(g, mat);
  p.frustumCulled = false;
  return p;
}

// ---------------------------------------------------------------- Lignes

function lignes(segments: Vec3[][], couleur: number, opacite: number, ordre: number): THREE.LineSegments {
  const pts: number[] = [];
  for (const s of segments) for (let i = 1; i < s.length; i++) pts.push(...s[i - 1], ...s[i]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: couleur, transparent: true, opacity: opacite, depthTest: false, depthWrite: false }));
  l.renderOrder = ordre; l.frustumCulled = false;
  return l;
}

/** Cercles de déclinaison et méridiens horaires (repère J2000). */
function grilleEquatoriale(): THREE.LineSegments {
  const segs: Vec3[][] = [];
  for (let dec = -80; dec <= 80; dec += 10) {
    const s: Vec3[] = [];
    for (let ra = 0; ra <= 360; ra += 2) s.push([Math.cos(dec * DEG) * Math.cos(ra * DEG), Math.cos(dec * DEG) * Math.sin(ra * DEG), Math.sin(dec * DEG)]);
    segs.push(s);
  }
  for (let ra = 0; ra < 360; ra += 15) {
    const s: Vec3[] = [];
    for (let dec = -90; dec <= 90; dec += 2) s.push([Math.cos(dec * DEG) * Math.cos(ra * DEG), Math.cos(dec * DEG) * Math.sin(ra * DEG), Math.sin(dec * DEG)]);
    segs.push(s);
  }
  return lignes(segs, 0x4f8fd8, 0.28, 3);
}

/** Almicantarats et verticaux, avec l'horizon et le méridien plus marqués (repère de la scène). */
function grilleAzimutale(): THREE.Group {
  const g = new THREE.Group();
  const v = (az: number, h: number): Vec3 => [Math.cos(h * DEG) * Math.sin(az * DEG), Math.sin(h * DEG), -Math.cos(h * DEG) * Math.cos(az * DEG)];
  const segs: Vec3[][] = [];
  for (let h = -80; h <= 80; h += 10) { if (h === 0) continue; const s: Vec3[] = []; for (let az = 0; az <= 360; az += 2) s.push(v(az, h)); segs.push(s); }
  for (let az = 0; az < 360; az += 15) { const s: Vec3[] = []; for (let h = -90; h <= 90; h += 2) s.push(v(az, h)); segs.push(s); }
  g.add(lignes(segs, 0x6fd39a, 0.22, 3));
  const horizon: Vec3[] = []; for (let az = 0; az <= 360; az += 1) horizon.push(v(az, 0));
  const meridien: Vec3[] = []; for (let h = -90; h <= 90; h += 1) meridien.push(v(0, h)); for (let h = 90; h >= -90; h -= 1) meridien.push(v(180, h));
  g.add(lignes([horizon], 0x8fe3b0, 0.5, 3), lignes([meridien], 0x8fe3b0, 0.35, 3));
  return g;
}

function ligneEcliptique(): THREE.Line {
  const eps = 23.4393 * DEG;
  const pts: number[] = [];
  for (let l = 0; l <= 360; l += 1) {
    const x = Math.cos(l * DEG), y = Math.sin(l * DEG);
    pts.push(x, y * Math.cos(eps), y * Math.sin(eps));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const l = new THREE.Line(g, new THREE.LineDashedMaterial({ color: 0xffc46b, transparent: true, opacity: 0.45, dashSize: 0.01, gapSize: 0.008, depthTest: false, depthWrite: false }));
  l.computeLineDistances(); l.renderOrder = 3; l.frustumCulled = false;
  return l;
}

// ---------------------------------------------------------------- Sol

function creerSol(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthTest: false, depthWrite: false, transparent: true,
    uniforms: { uJour: { value: 0 }, uOpacite: { value: 1 }, uLuneEclat: { value: 0 } },
    vertexShader: /* glsl */ `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }`,
    fragmentShader: /* glsl */ `
      ${GLSL_COMMUN}
      ${GLSL_SILHOUETTE}
      uniform float uJour, uOpacite, uLuneEclat;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float alt = asin(clamp(d.y, -1.0, 1.0));
        float az = atan(d.x, -d.z); if (az < 0.0) az += 6.28318530718;
        float hz = silhouette(az);
        float bord = fwidth(alt) * 1.5;
        float dedans = 1.0 - smoothstep(hz - bord, hz + bord, alt);
        if (dedans <= 0.0) discard;
        vec3 nuit = vec3(0.006, 0.008, 0.01) + uLuneEclat * vec3(0.01, 0.012, 0.014);
        vec3 jour = vec3(0.12, 0.16, 0.09);
        vec3 c = mix(nuit, jour, uJour);
        // Le relief s'assombrit vers le haut (silhouettes) et s'éclaircit au loin (brume)
        float prof = clamp(-alt / 0.5, 0.0, 1.0);
        c = mix(c * 0.55 + vec3(0.004, 0.005, 0.008) * (1.0 - uJour), c, prof);
        c *= 0.85 + 0.3 * fbm(vec3(az * 6.0, alt * 30.0, 1.0));
        gl_FragColor = vec4(c, uOpacite * dedans);
      }`,
  });
}

// ---------------------------------------------------------------- Planètes

function creerMatAstre(tex: THREE.Texture | null, couleur: [number, number, number], soleil: boolean): THREE.ShaderMaterial {
  // « transparent » pour être dessiné après les étoiles (la Lune les occulte), mais opaque en pratique.
  return new THREE.ShaderMaterial({
    depthTest: true, depthWrite: true, transparent: true,
    uniforms: {
      uTex: { value: tex }, uAvecTex: { value: tex ? 1 : 0 }, uCouleur: { value: new THREE.Vector3(...couleur) },
      uSoleil: { value: new THREE.Vector3(1, 0, 0) }, uVersObs: { value: new THREE.Vector3(1, 0, 0) }, uRot: { value: new THREE.Matrix3() },
      uCendree: { value: 0 }, uEstSoleil: { value: soleil ? 1 : 0 }, uExt: { value: new THREE.Vector3(1, 1, 1) },
    },
    vertexShader: /* glsl */ `
      uniform mat3 uRot; varying vec3 vN; varying vec2 vUv;
      void main() { vN = normalize(uRot * normal); vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex; uniform float uAvecTex, uCendree, uEstSoleil; uniform vec3 uCouleur, uSoleil, uVersObs, uExt;
      varying vec3 vN; varying vec2 vUv;
      void main() {
        vec3 base = uAvecTex > 0.5 ? texture2D(uTex, vUv).rgb : uCouleur;
        vec3 n = normalize(vN);
        vec3 c;
        if (uEstSoleil > 0.5) {
          float mu = max(dot(n, uVersObs), 0.0);
          c = base * (0.35 + 0.75 * pow(mu, 0.5)) * 1.25;
        } else {
          float l = dot(n, uSoleil);
          float jour = smoothstep(-0.02, 0.12, l) * (0.25 + 0.85 * max(l, 0.0));
          c = base * (jour + uCendree);
        }
        gl_FragColor = vec4(c * uExt, 1.0);
      }`,
  });
}

function creerAnneau(tex: THREE.Texture): THREE.Mesh {
  const geo = new THREE.RingGeometry(1.24, 2.27, 160, 1);
  geo.rotateX(-Math.PI / 2); // dans le plan équatorial (perpendiculaire à l'axe y = pôle)
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthTest: true, depthWrite: false,
    uniforms: { uTex: { value: tex }, uEclat: { value: 1 }, uExt: { value: new THREE.Vector3(1, 1, 1) } },
    vertexShader: /* glsl */ `varying float vR; void main() { vR = length(position.xz); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex; uniform float uEclat; uniform vec3 uExt; varying float vR;
      void main() { vec4 t = texture2D(uTex, vec2((vR - 1.24) / (2.27 - 1.24), 0.5)); gl_FragColor = vec4(t.rgb * uEclat * uExt * 1.35, t.a); }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.renderOrder = 7;
  return m;
}

// ---------------------------------------------------------------- Assemblage

export function creerCouches(): Couches {
  const scene = new THREE.Scene();
  const celeste = new THREE.Group();
  celeste.matrixAutoUpdate = false;
  scene.add(celeste);

  const ciel = creerCiel();
  const cielMesh = new THREE.Mesh(new THREE.SphereGeometry(5, 64, 32), ciel);
  cielMesh.renderOrder = 0; cielMesh.frustumCulled = false;
  scene.add(cielMesh);

  const voie = creerVoieLactee();
  const voieMesh = new THREE.Mesh(new THREE.SphereGeometry(4, 128, 64), voie);
  voieMesh.renderOrder = 1; voieMesh.frustumCulled = false;
  celeste.add(voieMesh);

  const images = new THREE.Group(); // renderOrder laissé à 0 : un groupe ordonné passerait après le sol
  celeste.add(images);

  const etoiles = creerMatEtoiles();
  const etoilesPts = creerPoints(0, etoiles);
  etoilesPts.renderOrder = 4;
  celeste.add(etoilesPts);
  const astresPts = creerPoints(9, etoiles, true);
  astresPts.renderOrder = 4;
  celeste.add(astresPts);

  const constellations = lignes([], 0x5a86d8, 0.5, 3);
  celeste.add(constellations);
  const grilleEq = grilleEquatoriale(); grilleEq.visible = false; celeste.add(grilleEq);
  const ecliptique = ligneEcliptique(); ecliptique.visible = false; celeste.add(ecliptique);
  const grilleAz = grilleAzimutale(); grilleAz.visible = false; scene.add(grilleAz);

  const sol = creerSol();
  const solMesh = new THREE.Mesh(new THREE.SphereGeometry(3, 128, 64), sol);
  solMesh.renderOrder = 20; solMesh.frustumCulled = false;
  scene.add(solMesh);

  return { scene, celeste, ciel, voie, etoiles, etoilesPts, astresPts, constellations, grilleEq, grilleAz, ecliptique, sol, solMesh, planetes: new Map(), images };
}

/** Remplit les étoiles (vecteurs J2000, magnitudes, B-V). */
export function remplirEtoiles(c: Couches, vec: Float64Array, mag: Float32Array, bv: Float32Array, n: number) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3), m = new Float32Array(n), col = new Float32Array(n * 3), ph = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = vec[i * 3]; pos[i * 3 + 1] = vec[i * 3 + 1]; pos[i * 3 + 2] = vec[i * 3 + 2];
    m[i] = mag[i];
    const k = couleurEtoile(bv[i]);
    col[i * 3] = k[0]; col[i * 3 + 1] = k[1]; col[i * 3 + 2] = k[2];
    ph[i] = (Math.sin(i * 12.9898) * 43758.5453) % 1 * 0.5 + 0.5;
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aMag', new THREE.BufferAttribute(m, 1));
  g.setAttribute('aCouleur', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2);
  c.etoilesPts.geometry.dispose();
  c.etoilesPts.geometry = g;
}

export function remplirConstellations(c: Couches, segments: Vec3[][]) {
  const pts: number[] = [];
  for (const s of segments) for (let i = 1; i < s.length; i++) pts.push(...s[i - 1], ...s[i]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  c.constellations.geometry.dispose();
  c.constellations.geometry = g;
}

/** Crée les sphères texturées des astres du système solaire. */
export function creerPlanetes(c: Couches, corps: CorpsCiel[], base: string) {
  const chargeur = new THREE.TextureLoader();
  const charger = (f: string) => {
    const t = chargeur.load(new URL(`planetes/${f}`, base).href);
    t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4;
    return t;
  };
  corps.forEach((k, i) => {
    const mat = creerMatAstre(k.texture ? charger(k.texture) : null, k.couleur, k.id === 'soleil');
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 48), mat);
    mesh.matrixAutoUpdate = false; mesh.frustumCulled = false;
    mesh.renderOrder = 6 + (8 - i) * 0.01;
    c.celeste.add(mesh);
    let anneau: THREE.Mesh | undefined;
    if (k.id === 'saturne') { anneau = creerAnneau(charger('anneaux-saturne.png')); mesh.add(anneau); }
    c.planetes.set(k.id, { mesh, mat, anneau });
  });
}

const tmpM = new THREE.Matrix4();

/** Place, oriente et éclaire chaque astre ; met à jour son point lumineux quand le disque est trop petit. */
export function majPlanetes(c: Couches, corps: CorpsCiel[], pxParRad: number, extinction: (v: Vec3) => [number, number, number]) {
  const pos = c.astresPts.geometry.getAttribute('position') as THREE.BufferAttribute;
  const mag = c.astresPts.geometry.getAttribute('aMag') as THREE.BufferAttribute;
  const col = c.astresPts.geometry.getAttribute('aCouleur') as THREE.BufferAttribute;
  const ph = c.astresPts.geometry.getAttribute('aPhase') as THREE.BufferAttribute;
  corps.forEach((k, i) => {
    const p = c.planetes.get(k.id);
    if (!p) return;
    // Tri par distance : les plus proches sont dessinées en dernier (occultations par la Lune)
    p.mesh.renderOrder = 6 + 1 / (1 + k.dist);
    if (p.anneau) p.anneau.renderOrder = p.mesh.renderOrder + 0.0001;
    const s = Math.tan(k.rayon);
    const X = k.meridien, Y = k.pole;
    const Z: Vec3 = [X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]];
    tmpM.set(
      X[0] * s, Y[0] * s, Z[0] * s, k.v[0],
      X[1] * s, Y[1] * s, Z[1] * s, k.v[1],
      X[2] * s, Y[2] * s, Z[2] * s, k.v[2],
      0, 0, 0, 1,
    );
    p.mesh.matrix.copy(tmpM);
    p.mesh.matrixWorldNeedsUpdate = true;
    const u = p.mat.uniforms;
    (u.uRot.value as THREE.Matrix3).set(X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]);
    (u.uSoleil.value as THREE.Vector3).set(...k.versSoleil);
    (u.uVersObs.value as THREE.Vector3).set(-k.v[0], -k.v[1], -k.v[2]);
    u.uCendree.value = k.id === 'lune' ? 0.03 * (1 - k.phase) : 0.0;
    const ext = extinction(k.v);
    (u.uExt.value as THREE.Vector3).set(...ext);
    if (p.anneau) {
      const am = p.anneau.material as THREE.ShaderMaterial;
      am.uniforms.uEclat.value = 0.35 + 0.65 * Math.abs(Y[0] * k.versSoleil[0] + Y[1] * k.versSoleil[1] + Y[2] * k.versSoleil[2]) ** 0.5;
      (am.uniforms.uExt.value as THREE.Vector3).set(...ext);
    }
    const rpx = k.rayon * pxParRad;
    p.mesh.visible = rpx > (k.id === 'soleil' || k.id === 'lune' ? 4 : 2);
    pos.setXYZ(i, k.v[0], k.v[1], k.v[2]);
    // Le point lumineux s'efface quand le disque devient visible (sauf halo du Soleil et de la Lune)
    const efface = k.id === 'soleil' || k.id === 'lune' ? Math.max(0, Math.min(6, (rpx - 30) / 20)) : Math.max(0, (rpx - 2) * 1.6);
    mag.setX(i, k.mag + efface + (k.id === 'soleil' ? 12 : k.id === 'lune' ? 4 : 0));
    col.setXYZ(i, ...k.couleur);
    ph.setX(i, -1); // les planètes ne scintillent (presque) pas
  });
  pos.needsUpdate = mag.needsUpdate = col.needsUpdate = ph.needsUpdate = true;
}

/** Matrice J2000 → scène appliquée au groupe céleste. */
export function majCeleste(c: Couches, m: Mat3) {
  c.celeste.matrix.set(m[0][0], m[0][1], m[0][2], 0, m[1][0], m[1][1], m[1][2], 0, m[2][0], m[2][1], m[2][2], 0, 0, 0, 0, 1);
  c.celeste.matrixWorldNeedsUpdate = true;
}

// ---------------------------------------------------------------- Images des relevés (zoom profond)

export interface ImageCiel { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; cible: number; ra: number; dec: number; fov: number; releve: string; nee: number }

/**
 * Pose une image TAN (nord en haut, est à gauche) sur le plan tangent à la sphère céleste :
 * avec une caméra au centre, cette projection gnomonique est exactement celle de l'image.
 */
export function creerImageCiel(tex: THREE.Texture, ra: number, dec: number, fovDeg: number): { mesh: THREE.Mesh; mat: THREE.ShaderMaterial } {
  const { c, est, nord } = baseTangente(ra, dec);
  const t = Math.tan((fovDeg / 2) * DEG);
  const coin = (se: number, sn: number) => [c[0] + est[0] * se * t + nord[0] * sn * t, c[1] + est[1] * se * t + nord[1] * sn * t, c[2] + est[2] * se * t + nord[2] * sn * t];
  const g = new THREE.BufferGeometry();
  // est à gauche : u = 0 du côté +est
  g.setAttribute('position', new THREE.Float32BufferAttribute([...coin(1, 1), ...coin(-1, 1), ...coin(-1, -1), ...coin(1, -1)], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2));
  g.setIndex([0, 2, 1, 0, 3, 2]);
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending,
    uniforms: { uTex: { value: tex }, uOpacite: { value: 0 }, uNoir: { value: 0.06 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.998; }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex; uniform float uOpacite, uNoir; varying vec2 vUv;
      void main() {
        vec3 c = texture2D(uTex, vUv).rgb;
        c = max(c - uNoir, 0.0) / (1.0 - uNoir);
        vec2 e = min(vUv, 1.0 - vUv);
        float bord = smoothstep(0.0, 0.08, min(e.x, e.y));
        gl_FragColor = vec4(c * uOpacite * bord, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.renderOrder = 2; mesh.frustumCulled = false;
  return { mesh, mat };
}
