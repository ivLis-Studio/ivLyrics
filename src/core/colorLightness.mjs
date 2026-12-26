// Album colors arrive as rgb(), colors from the settings as #rrggbb or #rgb.
function readChannels(color) {
  const hex = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(String(color).trim())?.[1];
  if (!hex) return (String(color).match(/\d+/g) ?? []).map(Number);
  const size = hex.length / 3;
  return [0, 1, 2].map(index => parseInt(hex.slice(index * size, (index + 1) * size).repeat(3 - size), 16));
}

export function isColorLight(color) {
  const [r = 0, g = 0, b = 0] = readChannels(color);
  // Using the luminance formula
  return 0.299 * r + 0.587 * g + 0.114 * b > 128;
}
