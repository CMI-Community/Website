import { columns, rows, type LiveView } from "../camera/viewer";
import { vertex, tableVertex, surface, table, glass, glint, glintVertex } from "./optics";

export type Medium = HTMLImageElement | HTMLVideoElement | HTMLCanvasElement;
export type Scene = {
  /** 0 sunlight, 1 window, 2 clear, 3 moving caustics, 4 custom media, 5 flowing ribbons. */
  mode: 0 | 1 | 2 | 3 | 4 | 5;
  strength: number;
  ground: [number, number, number];
  shadow: number;
  medium?: Medium;
  /** An immutable upload ticket per edit. Only used by the local poem studio. */
  ink?: { canvas: HTMLCanvasElement };
};
export const base: Scene = {
  mode: 0,
  strength: 1,
  ground: [239 / 255, 230 / 255, 220 / 255],
  shadow: 1,
};

export function readMesh(bytes: ArrayBuffer) {
  const head = new Uint32Array(bytes, 0, 3);
  const [, nv, nt] = head;
  if (head[0] !== 0x31494d43 || nv > 32767 || bytes.byteLength !== 12 + 12 * nv + 6 * nt)
    throw new Error("Invalid CMI mesh");
  const stream = new Int16Array(bytes, 12);
  let at = 0;
  function column(length: number) {
    const data = new Int16Array(length);
    let prev = 0;
    for (let k = 0; k < length; k++) data[k] = prev += stream[at++];
    return data;
  }
  // Six signed delta streams. The two normal components use octahedral encoding.
  const [x, y, z, a, b, id] = Array.from({ length: 6 }, () => column(nv));
  const vertices = new Float32Array(2 * nv * 7);
  for (let i = 0; i < nv; i++) {
    const nx = a[i] / 4096,
      ny = b[i] / 4096,
      nz = 1 - Math.abs(nx) - Math.abs(ny);
    const unit = 1 / Math.hypot(nx, ny, nz);
    for (let j = 0; j < 2; j++) {
      const o = (i + j * nv) * 7,
        sign = 1 - 2 * j;
      vertices[o] = x[i] / 64;
      vertices[o + 1] = y[i] / 64;
      vertices[o + 2] = (sign * z[i]) / 64;
      vertices[o + 3] = nx * unit;
      vertices[o + 4] = ny * unit;
      vertices[o + 5] = sign * nz * unit;
      vertices[o + 6] = id[i];
    }
  }
  const indices = new Uint16Array(nt * 6);
  for (let j = 0; j < 3; j++) {
    const col = column(nt);
    for (let i = 0; i < nt; i++) {
      indices[i * 3 + j] = col[i];
      indices[nt * 3 + i * 3 + 2 - j] = col[i] + nv;
    }
  }
  return { vertices, indices };
}

export function renderer(canvas: HTMLCanvasElement, bytes: ArrayBuffer, light: HTMLImageElement) {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: true,
    depth: true,
    powerPreference: "low-power",
    preserveDrawingBuffer: false,
  });
  if (!gl) throw new Error("WebGL 2 unavailable");
  const dispose: Array<() => void> = [];
  function shader(type: number, code: string) {
    const s = gl!.createShader(type)!;
    gl!.shaderSource(s, code);
    gl!.compileShader(s);
    return s;
  }
  function program(v: string, f: string) {
    const p = gl!.createProgram()!;
    const vert = shader(gl!.VERTEX_SHADER, v),
      frag = shader(gl!.FRAGMENT_SHADER, f);
    gl!.attachShader(p, vert);
    gl!.attachShader(p, frag);
    gl!.linkProgram(p);
    const log = () =>
      [gl!.getProgramInfoLog(p), gl!.getShaderInfoLog(vert), gl!.getShaderInfoLog(frag)].join("\n");
    gl!.deleteShader(vert);
    gl!.deleteShader(frag);
    dispose.push(() => gl!.deleteProgram(p));
    const uniforms: Record<string, WebGLUniformLocation> = {};
    return {
      p,
      u: uniforms,
      check() {
        if (!gl!.getProgramParameter(p, gl!.LINK_STATUS)) throw new Error(log());
        for (let i = 0; i < gl!.getProgramParameter(p, gl!.ACTIVE_UNIFORMS); i++) {
          const name = gl!.getActiveUniform(p, i)!.name;
          uniforms[name] = gl!.getUniformLocation(p, name)!;
        }
      },
    };
  }
  const shape = program(vertex, surface),
    object = program(vertex, glass),
    floor = program(tableVertex, table),
    sparks = program(glintVertex, glint);
  const { vertices, indices } = readMesh(bytes);
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const vbo = gl.createBuffer(),
    ibo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  for (let i = 0; i < 3; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, i === 2 ? 1 : 3, gl.FLOAT, false, 28, i * 12);
  }
  dispose.push(() => {
    gl.deleteVertexArray(vao);
    gl.deleteBuffer(vbo);
    gl.deleteBuffer(ibo);
  });
  function texture(unit: number, filter: number) {
    const t = gl!.createTexture();
    gl!.activeTexture(gl!.TEXTURE0 + unit);
    gl!.bindTexture(gl!.TEXTURE_2D, t);
    for (const key of [gl!.TEXTURE_MIN_FILTER, gl!.TEXTURE_MAG_FILTER])
      gl!.texParameteri(gl!.TEXTURE_2D, key, filter);
    for (const key of [gl!.TEXTURE_WRAP_S, gl!.TEXTURE_WRAP_T])
      gl!.texParameteri(gl!.TEXTURE_2D, key, gl!.CLAMP_TO_EDGE);
    dispose.push(() => gl!.deleteTexture(t));
    return t;
  }
  texture(0, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, light);
  const shell = texture(1, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1020, 672, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, shell, 0);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
    throw new Error("Surface atlas unavailable");
  [shape, object, floor, sparks].forEach((item) => item.check());
  gl.viewport(0, 0, 1020, 672);
  gl.useProgram(shape.p);
  gl.uniform1i(shape.u.atlas, 1);
  gl.disable(gl.DITHER);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawElements(gl.TRIANGLES, indices.length / 2, gl.UNSIGNED_SHORT, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(fbo);
  texture(3, gl.LINEAR);
  let lastView: LiveView | undefined;
  let cameraTime = -1;
  function clearCamera() {
    gl!.activeTexture(gl!.TEXTURE3);
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, 1, 1, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, null);
    gl!.activeTexture(gl!.TEXTURE2);
    lastView = undefined;
    cameraTime = -1;
  }
  clearCamera();
  texture(2, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  gl.useProgram(floor.p);
  gl.uniform1i(floor.u.irradiance, 0);
  gl.useProgram(object.p);
  gl.uniform1i(object.u.irradiance, 0);
  gl.uniform1i(object.u.shell, 1);
  gl.uniform1i(object.u.plate, 2);
  gl.uniform1i(object.u.cameraPlate, 3);
  let uploaded: Medium | undefined;
  let videoTime = -1;
  let lastInk: Scene["ink"];
  const max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  return {
    clearCamera,
    draw(scene: Scene, x: number, y: number, t: number, live?: LiveView) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (scene.shadow > 0) {
        gl.disable(gl.CULL_FACE);
        gl.disable(gl.DEPTH_TEST);
        gl.useProgram(floor.p);
        gl.uniform2f(floor.u.pointer, x, y);
        gl.uniform1f(floor.u.strength, scene.shadow);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.enable(gl.CULL_FACE);
      gl.enable(gl.DEPTH_TEST);
      gl.useProgram(object.p);
      const u = object.u,
        m = scene.medium;
      // The poem and custom media are mutually exclusive. Reuse the media
      // texture and leave it untouched while only the incident light moves.
      gl.uniform1i(u.hasInk, scene.ink ? 1 : 0);
      if (scene.ink) {
        if (lastInk !== scene.ink) {
          const canvas = scene.ink.canvas;
          if (lastInk?.canvas === canvas) {
            gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
          } else {
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
          }
          uploaded = canvas;
        }
      } else if (m && scene.mode === 4) {
        const movie = m instanceof HTMLVideoElement;
        const w = movie ? m.videoWidth : m instanceof HTMLImageElement ? m.naturalWidth : m.width;
        const h = movie ? m.videoHeight : m instanceof HTMLImageElement ? m.naturalHeight : m.height;
        if (Math.max(w, h) > max) throw new Error("Media exceeds texture size limit");
        if (
          w &&
          h &&
          (m !== uploaded || (movie && m.currentTime !== videoTime) || m instanceof HTMLCanvasElement)
        ) {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, m);
          const ratio = 900 / 600 / (w / h);
          gl.uniform2f(u.cover, Math.min(1, ratio), Math.min(1, 1 / ratio));
          uploaded = m;
          videoTime = movie ? m.currentTime : -1;
        }
      } else if (uploaded) {
        uploaded = undefined;
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      }
      lastInk = scene.ink;
      // An independent sampler means the preview can never overwrite a
      // drawing texture, or enter the export pass when live is omitted.
      const rear = live?.kind === "rear" ? live.video : undefined;
      const front = live?.kind === "front" ? live : undefined;
      const ready = rear && rear.readyState >= 2 && rear.videoWidth && rear.videoHeight;
      gl.uniform1i(u.cameraMode, front ? 1 : ready ? 2 : 0);
      if (live && (front || ready) && (live !== lastView || (rear && rear.currentTime !== cameraTime))) {
        gl.activeTexture(gl.TEXTURE3);
        if (front) {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, columns, rows, 0, gl.RED, gl.UNSIGNED_BYTE, front.mask);
        } else if (rear) {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, rear);
          cameraTime = rear.currentTime;
        }
        const scale = 1.5 / (front ? front.aspect : rear!.videoWidth / rear!.videoHeight);
        gl.uniform2f(u.cameraCover, Math.min(1, scale), Math.min(1, 1 / scale));
        lastView = live;
        gl.activeTexture(gl.TEXTURE2);
      }
      gl.uniform2f(u.pointer, x, y);
      gl.uniform1f(u.time, t);
      gl.uniform1i(u.mode, scene.mode);
      gl.uniform1i(u.backdrop, scene.shadow > 0 ? 1 : 0);
      gl.uniform1f(u.intensity, scene.strength);
      gl.uniform3fv(u.ground, scene.ground);
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
      if (scene.shadow > 0) {
        gl.useProgram(sparks.p);
        gl.disable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.uniform2f(sparks.u.pointer, x, y);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 7);
        gl.disable(gl.BLEND);
      }
    },
    dispose() {
      for (const release of dispose) release();
    },
  };
}
