// profile mod (new file): bounding box [minX, minY, maxX, maxY] of every shape in fish-shapes.js, measured
// with getBBox() in Chrome. The renderer centres each fish on its box, so it turns and bends about the
// middle of its body instead of about the drawing's origin (some shapes sit 10+ units off it).
const BOXES = {
  default: [-17.6, -12.5, 12.4, 3.5], round: [-16.3, -16.6, 32, 9.5], long: [-18.6, -8.4, 28, 5.4],
  angel: [-18.5, -17.8, 17.1, 12.2], tetra: [-18.5, -14.7, 24.4, 9.3], javascript: [-18.7, -32.4, 18.7, 9.6],
  typescript: [-17.5, -15.7, 24.7, 10.5], python: [-31.7, -8.1, 32.7, 10.5], java: [-20.8, -25.6, 24.4, 6.8],
  cpp: [-24.5, -16.1, 37.3, 10.1], csharp: [-16, -18.1, 25.6, 13.1], go: [-18.8, -10.7, 19.8, 10.7],
  rust: [-18.3, -27.6, 17.5, 11], ruby: [-18.4, -28.6, 16.3, 6.1], php: [-18.5, -12.5, 30.6, 7.3],
  swift: [-17.8, -20.1, 25.7, 8.5], kotlin: [-20.2, -22.5, 22, 10.5], html: [-22.4, -30.2, 15.7, 9.3],
  css: [-36.5, -12.8, 22.4, 10.1], shell: [-20.6, -37.3, 33.4, 3.4], vue: [-19.5, -16, 15.9, 4.5],
  dart: [-27.6, -13, 30.4, -0.8], scala: [-25.8, -21.4, 27, 10.1], haskell: [-17, -18.6, 21.2, 9.4],
  elixir: [-21.6, -14.6, 18, 5.4], clojure: [-20, -14.6, 17.7, 5.6], lua: [-19, -26.7, 20.4, 6.7],
  r: [-27.2, -25.2, 20.6, 3.8], dockerfile: [-26.4, -26.1, 26.2, 4.1], perl: [-25.4, -26.8, 22.5, 1.8],
  matlab: [-14, -23.6, 14.3, 8.9], erlang: [-35.4, -23.3, 31.7, 4.8], julia: [-31.4, -21.2, 27.1, 3.6],
  jupyter: [-29, -26.4, 23, 5.9], vim: [-24.6, -30.1, 22.5, 3.4], c: [-16.5, -21.7, 38.7, 4.5],
  tex: [-20.4, -26, 14.2, 3.7], nix: [-31.1, -20.8, 33.7, 4.5], assembly: [-22.8, -25.1, 18.4, 2.8],
  svelte: [-27.8, -18.7, 24.7, 9.7], solidity: [-14.6, -25.6, 15.3, 10.3], zig: [-35.6, -18.8, 33.2, 6.4],
  fortran: [-23.6, -11.5, 26.1, 4.6],
};

// profile mod: the body's top and bottom [minY, maxY] at the middle of the box (the column the fish turns
// about), measured from the rendered shape in Chrome. The cross-section a turning fish shows is sized to it.
const JOINTS = {
  default: [-9, 1], round: [-14.5, 9.5], long: [-7.9, 2.7], angel: [-12.1, 6.6], tetra: [-13.7, 8.3],
  javascript: [-25.2, 2.3], typescript: [-15.7, 8.2], python: [0, 9.1], java: [-21.6, 6.5], cpp: [-10.6, 3.8],
  csharp: [-13.2, 10.2], go: [-7.7, 7.3], rust: [-27, 10.1], ruby: [-26.1, 3.6], php: [-10, 3.8],
  swift: [-7.1, 6.7], kotlin: [-22.4, 10.2], html: [-24.5, 3.8], css: [-6.4, 6.9], shell: [-34.6, 2.4],
  vue: [-14.4, 3.3], dart: [-9.7, -2.7], scala: [-18.4, 6], haskell: [-12, 4.2], elixir: [-13.4, 4],
  clojure: [-10.3, 3.8], lua: [-26.5, 6.5], r: [-20.2, 3], dockerfile: [-26.1, 3.6], perl: [-18.7, -0.8],
  matlab: [-20.8, 4.8], erlang: [-12.7, -3.3], julia: [-19.1, -1.6], jupyter: [-11, -3.5], vim: [-23.5, 0.4],
  c: [-14.7, -3.2], tex: [-24.8, 3.2], nix: [-13.8, -2.1], assembly: [-24.7, -2], svelte: [-14.9, 6],
  solidity: [-24.7, 9.2], zig: [-16.3, 4.2], fortran: [-11.5, 2.5],
};

// profile mod: painted area of every shape in square drawing units, measured by rasterising it in Chrome. Fish are
// scaled by it, so a long thin fish and a round one with the same share take up the same amount of the tank.
const AREAS = {
  default: 232, round: 744, long: 348, angel: 392, tetra: 480, javascript: 861, typescript: 708, python: 655,
  java: 654, cpp: 583, csharp: 560, go: 525, rust: 677, ruby: 653, php: 544, swift: 338, kotlin: 704, html: 603,
  css: 423, shell: 1195, vue: 457, dart: 265, scala: 1038, haskell: 489, elixir: 424, clojure: 315, lua: 933,
  r: 591, dockerfile: 927, perl: 620, matlab: 414, erlang: 540, julia: 640, jupyter: 387, vim: 711, c: 573,
  tex: 615, nix: 550, assembly: 636, svelte: 854, solidity: 761, zig: 810, fortran: 584,
};

module.exports = { BOXES, JOINTS, AREAS };
