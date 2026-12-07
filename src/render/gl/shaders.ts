// The shader programs. All positions are whole numbers of scene texels and all texture reads are texelFetch,
// so a sprite pixel lands on exactly one texel and nothing is ever filtered.

const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DArray;
precision highp isampler2D;
`;

/**
 * Sprites, one instance each. The vertex shader looks the sprite up in the table texture (rectangle in the atlas
 * and offset from the anchor, per zoom level), picks the animation frame, plays the placement pop-in and turns
 * the sort key into a depth value, so the GPU does the back-to-front sorting.
 */
export const SPRITE_VS = `${HEAD}
layout(location = 0) in ivec2 a_pos;   // anchor in art pixels, relative to the region
layout(location = 1) in ivec2 a_sort;  // sort line in art pixels relative to the region; tie-break
layout(location = 2) in uvec2 a_spr;   // atlas entry; flags (1 light variant, 2 detail, 4 pop-in, 8 crop, 4 bits tint, high byte strength)
layout(location = 3) in uvec4 a_anim;  // frames, cycle length, frames per second times ten, phase
layout(location = 4) in uint a_birth;  // world time of placement (of planting, for a crop) in milliseconds
uniform isampler2D u_table;
uniform ivec2 u_offset;    // region origin minus view origin, in scene texels
uniform int u_sortBase;    // region origin minus view top plus a margin, in art pixels
uniform int u_shift;       // log2 of art pixels per texel
uniform int u_level;
uniform vec2 u_view;       // scene size in texels
uniform float u_time;      // seconds
uniform uint u_now;        // milliseconds
uniform int u_detail;      // 0 hides instances flagged as detail
uniform int u_still;       // 1 for far pictures: crops are drawn ripe
uniform float u_brownout;  // 0 to 1: in a brownout the lights of buildings flicker, the more the deeper it is
out vec2 v_uv;
flat out vec4 v_rect;
flat out vec2 v_extra;     // light variant, strength
flat out float v_flicker;  // how bright its lights are now, 0 to 1
flat out int v_tint;       // a lens's tint of the building
const vec4 HIDDEN = vec4(2.0, 2.0, 2.0, 1.0);
void main() {
  uint flags = a_spr.y;
  int entry = int(a_spr.x);
  if ((flags & 2u) != 0u && u_detail == 0) { gl_Position = HIDDEN; return; }
  if ((flags & 8u) != 0u) {
    // A crop: a_anim.x stages of a_anim.y seconds each since it was planted, the same sum as growthStage().
    uint stage = u_still == 1 ? a_anim.x - 1u : ((u_now - a_birth) / (a_anim.y * 1000u)) % a_anim.x;
    entry += int(stage);
  } else if (a_anim.x > 1u) {
    float cycle = float(a_anim.y);
    int frame = int(mod(u_time * float(a_anim.z) * 0.1 + float(a_anim.w) * cycle / 256.0, cycle));
    if (frame >= int(a_anim.x)) { gl_Position = HIDDEN; return; }
    entry += frame;
  }
  ivec4 rect = texelFetch(u_table, ivec2(entry, u_level * 2), 0);
  ivec2 off = texelFetch(u_table, ivec2(entry, u_level * 2 + 1), 0).xy;
  ivec2 size = rect.zw;
  ivec2 p = (a_pos >> u_shift) + off + u_offset;
  ivec2 q = size;
  if ((flags & 4u) != 0u) {
    uint age = u_now - a_birth;
    if (age < 400u) {  // POP_MS
      // Ease-out-back from 55% height and 112% width, standing on its bottom edge.
      float k = float(age) / 400.0 - 1.0;
      float e = 1.0 + 2.70158 * k * k * k + 1.70158 * k * k;
      q = ivec2(floor(vec2(size) * vec2(1.12 - 0.12 * e, 0.55 + 0.45 * e) + 0.5));
      p += ivec2((size.x - q.x) >> 1, size.y - q.y);
    }
  }
  ivec2 corner = ivec2(gl_VertexID & 1, gl_VertexID >> 1);
  v_uv = vec2(rect.xy + corner * size);
  v_rect = vec4(rect.xy, rect.xy + size - 1);
  v_extra = vec2(float(flags & 1u), float(flags >> 8u) / 255.0);
  v_tint = int((flags >> 4u) & 15u);
  v_flicker = 1.0;
  if (u_brownout > 0.0) {
    // Each building's lights stutter on a clock of their own: now and then they drop for a moment. Its place in the
    // region and the moment it was built tell it from every other.
    uint s = uint(a_pos.x) * 73856093u ^ uint(a_pos.y) * 19349663u ^ a_birth * 83492791u;
    s = (s ^ (s >> 16u)) * 0x45d9f3bu;
    s ^= s >> 16u;
    float h = float(s & 1023u) / 1024.0;
    float k = fract(u_time * (0.6 + h) + h * 7.0);
    float drop = k < 0.06 + 0.2 * u_brownout ? 1.0 : 0.0;
    v_flicker = 1.0 - drop * (0.5 + 0.45 * u_brownout);
  }
  // 14 bits of sort line, 9 bits of tie-break: 23 bits, which a 24-bit depth buffer keeps apart exactly.
  int idx = clamp((a_sort.x + u_sortBase) * 512 + a_sort.y, 0, 8388607);
  gl_Position = vec4(vec2(p + corner * q) / u_view * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 1.0 - float(idx + 1) / 4194304.0, 1.0);
}`;

export const SPRITE_FS = `${HEAD}
uniform sampler2D u_atlas;
uniform sampler2DArray u_night;
uniform int u_mode;     // 0 sprite, 1 flat colour through the sprite's shape, 2 night lights, 3 glow, 4 a lens's tint
uniform vec4 u_color;
uniform vec4 u_tints[16];    // a lens's tints
uniform vec3 u_stripes[16];  // the colour of a tint's stripes: its own for a plain one
uniform int u_anchor;      // where the stripes start, so that they stay put on the world while the view moves
in vec2 v_uv;
flat in vec4 v_rect;
flat in vec2 v_extra;
flat in float v_flicker;
flat in int v_tint;
out vec4 o;
void main() {
  ivec2 t = ivec2(clamp(floor(v_uv), v_rect.xy, v_rect.zw));
  if (u_mode == 2) {
    vec4 c = texelFetch(u_night, ivec3(t, int(v_extra.x)), 0);
    if (c.a < 0.5) discard;
    o = vec4(c.rgb, u_color.a * v_flicker);
    return;
  }
  vec4 c = texelFetch(u_atlas, t, 0);
  if (u_mode == 3) { o = vec4(c.rgb * (c.a * v_extra.y * u_color.a * v_flicker), 0.0); return; }
  if (c.a < 0.5) discard;
  float strength = v_extra.y > 0.0 ? v_extra.y : 1.0;
  if (u_mode == 1) { o = vec4(u_color.rgb, u_color.a * strength); return; }
  if (u_mode == 4) {
    // A building under a lens's tint: the tint's colour at the lightness of the sprite's own pixel, so that it keeps
    // its shape and all the buildings under one tint read as one colour, over its own colours as far as the tint is
    // see-through. Stripes run up to the right, one texel wide on every fourth diagonal of the world. Rows count up
    // here and down in the world, so a diagonal of the world is a fixed difference of the two.
    vec4 k = u_tints[v_tint];
    ivec2 f = ivec2(gl_FragCoord.xy);
    bool stripe = ((f.x - f.y + u_anchor + 65536) & 3) == 0;
    float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
    vec3 tinted = min((stripe ? u_stripes[v_tint] : k.rgb) * (0.45 + l), vec3(1.0));
    o = vec4(mix(c.rgb, tinted, k.a), 1.0);
    return;
  }
  // A strength on a plain sprite makes it see-through: the placement ghosts.
  o = vec4(c.rgb, u_color.a * strength);
}`;

/** Square pictures from an array texture: ground chunks and the far-zoom pictures of regions. */
export const TILE_VS = `${HEAD}
layout(location = 0) in ivec4 a_tile;  // x, y in scene texels; layer
uniform int u_size;
uniform vec2 u_view;
out vec2 v_uv;
flat out int v_layer;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  v_uv = corner * float(u_size);
  v_layer = a_tile.z;
  gl_Position = vec4((vec2(a_tile.xy) + v_uv) / u_view * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
}`;

export const TILE_FS = `${HEAD}
uniform sampler2DArray u_tiles;
uniform int u_size;
uniform int u_mode;    // 0 as stored, 1 far-zoom day picture (alpha 0 marks shadow), 2 far-zoom night picture
uniform vec4 u_color;  // mode 1: shadow colour and strength; mode 2: strength in alpha
in vec2 v_uv;
flat in int v_layer;
out vec4 o;
void main() {
  ivec2 t = ivec2(v_uv);
  // Far-zoom pictures were rendered into, so their first row is the bottom one.
  if (u_mode != 0) t.y = u_size - 1 - t.y;
  vec4 c = texelFetch(u_tiles, ivec3(t, v_layer), 0);
  if (u_mode == 1) c.rgb = mix(c.rgb, u_color.rgb, u_color.a * (1.0 - c.a));
  if (u_mode == 2) { o = c * u_color.a; return; }
  o = vec4(c.rgb, 1.0);
}`;

/**
 * Coloured boxes for the overlay: tile tints, brackets, the land overlay. Edges are given in art pixels and snap to
 * whole texels; a box is never thinner than one texel, so a bracket stays visible when zoomed far out.
 */
export const RECT_VS = `${HEAD}
layout(location = 0) in ivec4 a_box;   // left, top, right, bottom in art pixels, relative to the overlay's base
layout(location = 1) in vec4 a_color;
uniform ivec2 u_offset;    // overlay base minus view origin, in scene texels
uniform int u_shift;
uniform vec2 u_view;
flat out vec4 v_color;
void main() {
  ivec2 p0 = a_box.xy >> u_shift;
  ivec2 p1 = max(a_box.zw >> u_shift, p0 + 1);
  ivec2 corner = ivec2(gl_VertexID & 1, gl_VertexID >> 1);
  ivec2 p = p0 + corner * (p1 - p0) + u_offset;
  v_color = a_color;
  gl_Position = vec4(vec2(p) / u_view * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
}`;

export const RECT_FS = `${HEAD}
flat in vec4 v_color;
out vec4 o;
void main() { o = v_color; }`;

/** One colour over the whole target: the shadow layer, the day and night grade. */
export const FILL_VS = `${HEAD}
void main() {
  gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0);
}`;

export const FILL_FS = `${HEAD}
uniform vec4 u_color;
out vec4 o;
void main() { o = u_color; }`;

/** An overlay's veil: the scene as it was, greyed and darkened, so that what the overlay is about stands out. */
export const VEIL_FS = `${HEAD}
uniform sampler2D u_scene;
uniform vec4 u_veil;   // the veil's colour, and how much of it covers the scene
uniform float u_grey;  // how much of its colour the scene loses
out vec4 o;
void main() {
  vec3 c = texelFetch(u_scene, ivec2(gl_FragCoord.xy), 0).rgb;
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  o = vec4(mix(mix(c, vec3(l), u_grey), u_veil.rgb, u_veil.a), 1.0);
}`;

/**
 * Traffic seen from far away: dots that run along a straight piece of road and start again at its beginning.
 * An instance is one dot; the whole movement happens here, so a million of them cost the CPU nothing.
 */
export const DOT_VS = `${HEAD}
layout(location = 0) in ivec2 a_pos;   // start of the run in art pixels, relative to the region
layout(location = 1) in ivec2 a_sort;  // length of the run in art pixels; direction 0 east, 1 west, 2 south, 3 north
layout(location = 2) in uvec2 a_spr;   // which region of the batch the run lies in, counted from the batch's first
layout(location = 3) in uvec4 a_anim;  // speed in art pixels per second, phase, colour
uniform ivec2 u_offset;    // origin of the batch's first region minus view origin, in scene texels
uniform int u_region;      // size of a region in scene texels
uniform int u_shift;
uniform vec2 u_view;
uniform float u_time;
uniform float u_dot;       // size of a dot in texels
uniform vec3 u_palette[8];
uniform int u_lights;      // 1 at night: every dot is a headlight
flat out vec3 v_color;
void main() {
  float len = float(a_sort.x);
  float along = mod(u_time * float(a_anim.x) + float(a_anim.y) / 256.0 * len, len);
  int dir = a_sort.y;
  if (dir == 1 || dir == 3) along = len - along;
  ivec2 w = a_pos + (dir < 2 ? ivec2(int(along), 0) : ivec2(0, int(along)));
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vec2 p = vec2((w >> u_shift) + ivec2(a_spr) * u_region + u_offset) + corner * u_dot;
  v_color = u_lights == 1 ? u_palette[7] : u_palette[int(a_anim.z) % 7];
  gl_Position = vec4(p / u_view * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
}`;

export const DOT_FS = `${HEAD}
uniform float u_alpha;
flat in vec3 v_color;
out vec4 o;
void main() { o = vec4(v_color * u_alpha, u_alpha); }`;
