// Builds a WebGL2 program and caches its uniform lookups. Throws with the
// driver's own message, so callers can fall back. Attribute 0 is always aPos.
export function compile(gl: WebGL2RenderingContext, vs: string, fs: string, label: string) {
  const make = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const kind = type === gl.VERTEX_SHADER ? "vertex" : "fragment";
      const why = gl.isContextLost() ? "context lost" : gl.getShaderInfoLog(s) || "no info log";
      throw new Error(`${label} ${kind} shader: ${why}`);
    }
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, make(gl.VERTEX_SHADER, vs));
  gl.attachShader(prog, make(gl.FRAGMENT_SHADER, fs));
  gl.bindAttribLocation(prog, 0, "aPos");
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(`${label} link: ${gl.getProgramInfoLog(prog) || "no info log"}`);
  const uniforms = new Map<string, WebGLUniformLocation | null>();
  const u = (name: string) => {
    if (!uniforms.has(name)) uniforms.set(name, gl.getUniformLocation(prog, name));
    return uniforms.get(name)!;
  };
  return { prog, u };
}
