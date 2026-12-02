// Procedural painterly PBR textures and animated GLSL ice-water shader for high-fidelity 3D visuals.
import * as THREE from 'three';

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export interface VillageTextures {
  snow: THREE.CanvasTexture;
  cobble: THREE.CanvasTexture;
  stoneWall: THREE.CanvasTexture;
  timber: THREE.CanvasTexture;
  shingles: THREE.CanvasTexture;
  turf: THREE.CanvasTexture;
}

let cachedTextures: VillageTextures | null = null;

export function getVillageTextures(): VillageTextures {
  if (cachedTextures) return cachedTextures;

  // 1. Painterly snow surface with soft blue drift shading & sparkle grain
  const [snowC, snowCtx] = makeCanvas(256);
  const snowGrad = snowCtx.createLinearGradient(0, 0, 256, 256);
  snowGrad.addColorStop(0, '#f4f9ff');
  snowGrad.addColorStop(0.5, '#e6f0fa');
  snowGrad.addColorStop(1, '#eef6ff');
  snowCtx.fillStyle = snowGrad;
  snowCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    const r = 4 + (i % 14);
    snowCtx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.45)' : 'rgba(182,208,235,0.22)';
    snowCtx.beginPath();
    snowCtx.arc(x, y, r, 0, Math.PI * 2);
    snowCtx.fill();
  }

  // 2. Cobblestone plaza / road texture
  const [cobC, cobCtx] = makeCanvas(256);
  cobCtx.fillStyle = '#75685a';
  cobCtx.fillRect(0, 0, 256, 256);
  const rows = 8;
  const cols = 6;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (256 / cols / 2);
    for (let c = -1; c <= cols; c++) {
      const x = c * (256 / cols) + offset + 3;
      const y = r * (256 / rows) + 3;
      const w = 256 / cols - 6;
      const h = 256 / rows - 6;
      const shade = 150 + ((r * 17 + c * 31) % 35);
      cobCtx.fillStyle = `rgb(${shade}, ${shade - 10}, ${shade - 22})`;
      cobCtx.beginPath();
      cobCtx.roundRect(x, y, w, h, 7);
      cobCtx.fill();
      cobCtx.strokeStyle = 'rgba(235,245,255,0.35)';
      cobCtx.lineWidth = 1.5;
      cobCtx.stroke();
    }
  }

  // 3. Chiseled stone masonry for Castle & Tower
  const [stC, stCtx] = makeCanvas(256);
  stCtx.fillStyle = '#626d7a';
  stCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 8; r++) {
    const off = (r % 2) * 32;
    for (let c = -1; c < 5; c++) {
      const x = c * 64 + off + 2;
      const y = r * 32 + 2;
      const tone = 138 + ((r * 23 + c * 41) % 32);
      stCtx.fillStyle = `rgb(${tone}, ${tone + 8}, ${tone + 18})`;
      stCtx.fillRect(x, y, 60, 28);
      stCtx.fillStyle = 'rgba(255,255,255,0.16)';
      stCtx.fillRect(x, y, 60, 4);
      stCtx.fillStyle = 'rgba(25,35,48,0.22)';
      stCtx.fillRect(x, y + 24, 60, 4);
    }
  }

  // 4. Warm timber planks for bridges, docks, beams
  const [tmC, tmCtx] = makeCanvas(256);
  tmCtx.fillStyle = '#754925';
  tmCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 8; r++) {
    const y = r * 32;
    const tone = 118 + ((r * 19) % 28);
    tmCtx.fillStyle = `rgb(${tone}, ${Math.round(tone * 0.62)}, ${Math.round(tone * 0.34)})`;
    tmCtx.fillRect(0, y + 1, 256, 29);
    tmCtx.fillStyle = 'rgba(40,20,5,0.28)';
    tmCtx.fillRect(0, y + 30, 256, 2);
    for (let g = 0; g < 6; g++) {
      tmCtx.fillStyle = 'rgba(255,210,165,0.08)';
      tmCtx.fillRect((g * 47 + r * 19) % 220, y + 7 + (g % 3) * 6, 36, 2);
    }
  }

  // 5. Stylized roof shingles (grayscale-tinted so material color shines through)
  const [shC, shCtx] = makeCanvas(256);
  shCtx.fillStyle = '#c8c8c8';
  shCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 10; r++) {
    const off = (r % 2) * 16;
    for (let c = -1; c < 9; c++) {
      const x = c * 32 + off;
      const y = r * 25.6;
      const v = 205 + ((r * 13 + c * 29) % 35);
      shCtx.fillStyle = `rgb(${v},${v},${v})`;
      shCtx.beginPath();
      shCtx.roundRect(x + 1, y + 1, 30, 24, [0, 0, 8, 8]);
      shCtx.fill();
      shCtx.strokeStyle = 'rgba(0,0,0,0.2)';
      shCtx.lineWidth = 1.5;
      shCtx.stroke();
    }
  }

  // 6. Frosted pine-green slope turf
  const [tfC, tfCtx] = makeCanvas(256);
  tfCtx.fillStyle = '#336b4a';
  tfCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 320; i++) {
    const x = (i * 59) % 256;
    const y = (i * 103) % 256;
    tfCtx.fillStyle = i % 4 === 0 ? 'rgba(235,248,255,0.22)' : 'rgba(28,74,48,0.35)';
    tfCtx.beginPath();
    tfCtx.arc(x, y, 5 + (i % 9), 0, Math.PI * 2);
    tfCtx.fill();
  }

  cachedTextures = {
    snow: finalizeTexture(snowC, 3, 3),
    cobble: finalizeTexture(cobC, 2, 2),
    stoneWall: finalizeTexture(stC, 2, 2),
    timber: finalizeTexture(tmC, 2, 2),
    shingles: finalizeTexture(shC, 2, 2),
    turf: finalizeTexture(tfC, 4, 4),
  };
  return cachedTextures;
}

// Custom GLSL water shader with animated ripples, specular highlights, and icy shoreline glow.
export function createIceWaterMaterial(darkness: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uDarkness: { value: darkness },
      uShallowColor: { value: new THREE.Color('#53c6e8') },
      uDeepColor: { value: new THREE.Color('#195a85') },
      uNightColor: { value: new THREE.Color('#0c2845') },
    },
    transparent: true,
    vertexShader: `
      varying vec2 vUv;
      uniform float uTime;
      void main() {
        vUv = uv;
        vec3 pos = position;
        pos.z += sin(pos.x * 2.2 + uTime * 1.8) * 0.03 + cos(pos.y * 2.6 + uTime * 1.4) * 0.03;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uDarkness;
      uniform vec3 uShallowColor;
      uniform vec3 uDeepColor;
      uniform vec3 uNightColor;
      void main() {
        float dist = length(vUv - 0.5) * 2.0;
        float wave1 = sin(vUv.x * 26.0 + uTime * 2.1 + cos(vUv.y * 18.0 - uTime * 1.5));
        float wave2 = cos(vUv.y * 22.0 - uTime * 1.7 + sin(vUv.x * 16.0 + uTime * 1.2));
        float ripple = (wave1 + wave2) * 0.5;
        vec3 dayCol = mix(uDeepColor, uShallowColor, smoothstep(0.25, 0.95, dist) * 0.7 + ripple * 0.12);
        vec3 baseCol = mix(dayCol, uNightColor, uDarkness * 0.72);
        float foam = smoothstep(0.84, 0.98, dist + ripple * 0.05);
        float glint = smoothstep(0.75, 0.98, ripple) * (1.0 - uDarkness * 0.55);
        vec3 finalCol = mix(baseCol, vec3(0.92, 0.98, 1.0), foam * 0.55 + glint * 0.3);
        gl_FragColor = vec4(finalCol, 0.92);
      }
    `,
  });
}
