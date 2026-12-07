// Thin helpers over WebGL2: programs, textures, a render target. Nothing here knows about the game.

export type GL = WebGL2RenderingContext;

export function createGl(canvas: HTMLCanvasElement): GL | null {
  return canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: false,
    preserveDrawingBuffer: false,
    powerPreference: 'high-performance',
  });
}

function compile(gl: GL, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type) as WebGLShader;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
    throw new Error(`Shader did not compile: ${gl.getShaderInfoLog(shader)}\n${source}`);
  return shader;
}

type Uniform = WebGLUniformLocation | null;

/** A linked program with its uniform locations looked up once. */
export class Program {
  readonly handle: WebGLProgram;
  private readonly gl: GL;
  private readonly locations = new Map<string, Uniform>();

  constructor(gl: GL, vertex: string, fragment: string) {
    this.gl = gl;
    const handle = gl.createProgram() as WebGLProgram;
    gl.attachShader(handle, compile(gl, gl.VERTEX_SHADER, vertex));
    gl.attachShader(handle, compile(gl, gl.FRAGMENT_SHADER, fragment));
    gl.linkProgram(handle);
    if (!gl.getProgramParameter(handle, gl.LINK_STATUS))
      throw new Error(`Program did not link: ${gl.getProgramInfoLog(handle)}`);
    this.handle = handle;
  }

  use(): this {
    this.gl.useProgram(this.handle);
    return this;
  }

  private loc(name: string): Uniform {
    let l = this.locations.get(name);
    if (l === undefined) {
      l = this.gl.getUniformLocation(this.handle, name);
      this.locations.set(name, l);
    }
    return l;
  }

  i(name: string, v: number): this {
    this.gl.uniform1i(this.loc(name), v);
    return this;
  }

  ui(name: string, v: number): this {
    this.gl.uniform1ui(this.loc(name), v);
    return this;
  }

  f(name: string, v: number): this {
    this.gl.uniform1f(this.loc(name), v);
    return this;
  }

  i2(name: string, x: number, y: number): this {
    this.gl.uniform2i(this.loc(name), x, y);
    return this;
  }

  f2(name: string, x: number, y: number): this {
    this.gl.uniform2f(this.loc(name), x, y);
    return this;
  }

  f4(name: string, x: number, y: number, z: number, w: number): this {
    this.gl.uniform4f(this.loc(name), x, y, z, w);
    return this;
  }

  f3v(name: string, values: Float32Array): this {
    this.gl.uniform3fv(this.loc(name), values);
    return this;
  }

  f4v(name: string, values: Float32Array): this {
    this.gl.uniform4fv(this.loc(name), values);
    return this;
  }
}

/** A texture that is sampled texel by texel. Pixel art is never filtered. */
export function nearestTexture(gl: GL, target: number): WebGLTexture {
  const tex = gl.createTexture() as WebGLTexture;
  gl.bindTexture(target, tex);
  gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}

/**
 * A copy of a target's colour, read while the target itself is drawn on: the veil of an overlay greys the scene
 * under it. Grows with its target and never shrinks.
 */
export class Snapshot {
  readonly fbo: WebGLFramebuffer;
  readonly colour: WebGLTexture;
  private readonly gl: GL;
  private width = 0;
  private height = 0;

  constructor(gl: GL) {
    this.gl = gl;
    this.fbo = gl.createFramebuffer() as WebGLFramebuffer;
    this.colour = nearestTexture(gl, gl.TEXTURE_2D);
  }

  /** Copy `width` × `height` texels of the target's colour from its corner, and leave the target bound. */
  take(from: Target, width: number, height: number): void {
    const gl = this.gl;
    if (from.width > this.width || from.height > this.height) {
      this.width = from.width;
      this.height = from.height;
      gl.bindTexture(gl.TEXTURE_2D, this.colour);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, this.width, this.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.colour, 0);
    }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from.fbo);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.fbo);
    gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, from.fbo);
  }
}

/** An off-screen picture with a depth and stencil buffer. The scene is drawn into one and then shown enlarged. */
export class Target {
  readonly fbo: WebGLFramebuffer;
  readonly colour: WebGLTexture;
  private readonly depth: WebGLRenderbuffer;
  private readonly gl: GL;
  width = 0;
  height = 0;

  constructor(gl: GL) {
    this.gl = gl;
    this.fbo = gl.createFramebuffer() as WebGLFramebuffer;
    this.colour = nearestTexture(gl, gl.TEXTURE_2D);
    this.depth = gl.createRenderbuffer() as WebGLRenderbuffer;
  }

  /** Make it at least this large. It never shrinks while the window is being dragged about. */
  resize(width: number, height: number): void {
    if (width <= this.width && height <= this.height) return;
    const gl = this.gl;
    // Sizes in steps of 64, so a slowly growing window does not reallocate on every frame.
    this.width = Math.ceil(Math.max(width, this.width) / 64) * 64;
    this.height = Math.ceil(Math.max(height, this.height) / 64) * 64;
    gl.bindTexture(gl.TEXTURE_2D, this.colour);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, this.width, this.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH24_STENCIL8, this.width, this.height);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.colour, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, this.depth);
  }
}
