// Each layout tiles the unit square. Coordinates are in reading order.
function rows(counts, heights = counts.map(() => 1 / counts.length)) {
  let y = 0;
  return counts.flatMap((count, row) => {
    const height = heights[row];
    const cells = Array.from({ length: count }, (_, column) => [
      column / count, y, 1 / count, height,
    ]);
    y += height;
    return cells;
  });
}

function transpose(layout) {
  return layout.map(([x, y, width, height]) => [y, x, height, width])
    .sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}

function pairs(...templates) {
  return templates.flatMap((template) => [template, transpose(template)]);
}

const staggeredFour = [
  [0, 0, 0.6, 0.5], [0.6, 0, 0.4, 0.5],
  [0, 0.5, 0.4, 0.5], [0.4, 0.5, 0.6, 0.5],
];

export const layouts = {
  2: pairs(
    rows([1, 1]),
    rows([1, 1], [0.4, 0.6]),
    rows([1, 1], [0.6, 0.4]),
    rows([1, 1], [1 / 3, 2 / 3]),
  ),
  3: pairs(
    rows([1, 2]),
    rows([2, 1]),
    rows([1, 2], [0.6, 0.4]),
    rows([2, 1], [0.4, 0.6]),
  ),
  4: [
    staggeredFour,
    rows([2, 2]),
    ...pairs(rows([1, 3]), rows([3, 1])),
    rows([2, 2], [0.6, 0.4]),
    transpose(rows([2, 2], [0.6, 0.4])),
  ],
  5: pairs(rows([2, 3]), rows([3, 2]), rows([1, 2, 2]), rows([2, 2, 1])),
  6: [
    rows([3, 3]), transpose(rows([3, 3])),
    ...pairs(rows([2, 4], [0.4, 0.6]), rows([4, 2], [0.6, 0.4])),
    rows([1, 2, 3], [0.4, 0.3, 0.3]),
    transpose(rows([1, 2, 3], [0.4, 0.3, 0.3])),
  ],
  7: pairs(rows([3, 4]), rows([4, 3]), rows([2, 2, 3]), rows([3, 2, 2])),
  8: [
    rows([4, 4]), transpose(rows([4, 4])),
    ...pairs(rows([2, 3, 3]), rows([3, 3, 2]), rows([2, 4, 2])),
  ],
  9: [
    rows([3, 3, 3]),
    ...pairs(rows([2, 3, 4]), rows([4, 3, 2]), rows([2, 2, 2, 3])),
    rows([3, 3, 3], [0.4, 0.3, 0.3]),
  ],
};

// Shrink every cell by one shared gutter, including the canvas perimeter.
export function frames(layout, width, height, gap) {
  const canvasWidth = Number.isFinite(width) ? Math.max(0, width) : 0;
  const canvasHeight = Number.isFinite(height) ? Math.max(0, height) : 0;
  let gutter = Number.isFinite(gap) ? Math.max(0, gap) : 0;
  // Oversized gutters stop at the first collapsed cell, never negative sizes.
  for (const [, , w, h] of layout) {
    gutter = Math.min(gutter, canvasWidth * w / (1 + w), canvasHeight * h / (1 + h));
  }
  return layout.map(([x, y, w, h]) => [
    gutter + x * (canvasWidth - gutter),
    gutter + y * (canvasHeight - gutter),
    Math.max(0, w * (canvasWidth - gutter) - gutter),
    Math.max(0, h * (canvasHeight - gutter) - gutter),
  ]);
}
