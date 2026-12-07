//! Procedural meshes

/// 6 faces, 12 triangles, 36 indexes, 36 * 6 floats
export function makeCube(): number[] {
  const verts = [
    0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 1.0, 0.0, 0.0, 1.0, 1.0, 1.0, 0.0, 0.0,
    1.0, 0.0, 1.0, 1.0, 1.0, 0.0, 1.0, 1.0, 1.0,
  ];

  const indexes: number[] = [
    3,
    5,
    7,
    3,
    1,
    5,
    3,
    7,
    6,
    3,
    6,
    2,
    0,
    1,
    2,
    1,
    3,
    2,
    7,
    5,
    4,
    4,
    6,
    7, // Six seven!!
    0,
    4,
    1,
    4,
    5,
    1,

    2,
    6,
    4,
    2,
    4,
    0,
  ];

  const colors: number[][] = [
    // +Z
    [1, 1, 0.9],
    // +Y
    [0.6, 0.6, 0.8],
    // -X
    [0.3, 0.3, 0.4],
    // +X
    [0.3, 0.3, 0.4],
    // -Y
    [0.2, 0.2, 0.2],
    // -Z
    [0, 0, 0],
  ];

  const a = [];
  for (const idx of indexes) {
    const color_idx = (a.length - (a.length % 36)) / 36;
    const color: number[] = colors[color_idx];

    a.push(verts[idx * 3 + 0]);
    a.push(verts[idx * 3 + 1]);
    a.push(verts[idx * 3 + 2]);

    a.push(color[0]);
    a.push(color[1]);
    a.push(color[2]);
  }
  return a;
}

export function makeBillboard(): number[] {
  return [
    0.0, 0.0, 0.0, 1.0, 1.0, 1.0,
    0.0, 0.0, 1.0, 1.0, 1.0, 1.0,
    1.0, 0.0, 1.0, 1.0, 1.0, 1.0,
    0.0, 0.0, 0.0, 1.0, 1.0, 1.0,
    1.0, 0.0, 1.0, 1.0, 1.0, 1.0,
    1.0, 0.0, 0.0, 1.0, 1.0, 1.0,
  ];
}

/// https://en.wikipedia.org/wiki/Y%E2%80%B2UV#SDTV_with_BT.470
function yuvToRgb(y: number, u: number, v: number): number[] {
  const r = y + 1.13983 * v;
  const g = y - 0.39465 * u - 0.5806 * v;
  const b = y + 2.03211 * u;

  return [r, g, b];
}

export function makeManyCubes(sz: number, prng: () => number): number[] {
  const cube = makeCube();
  const a: number[] = [];

  function addCube(x: number, y: number) {
    const height = 2.0 - prng() / 8.0;

    // Random YUV color with fixed luma.
    const luma = 0.5;
    const chromaScale = 0.25;
    const rgb = yuvToRgb(
      luma,
      (prng() - 0.5) * chromaScale,
      (prng() - 0.5) * chromaScale,
    );

    for (let i = 0; i < 36; i += 1) {
      a.push(cube[i * 6 + 0] + x);
      a.push(cube[i * 6 + 1] + y);
      a.push(cube[i * 6 + 2] * height);

      a.push(cube[i * 6 + 3] * rgb[0]);
      a.push(cube[i * 6 + 4] * rgb[1]);
      a.push(cube[i * 6 + 5] * rgb[2]);
    }
  }

  for (let y = 0; y < sz; y += 1) {
    for (let x = 0; x < sz; x += 1) {
      addCube(x, y);
    }
  }
  return a;
}
