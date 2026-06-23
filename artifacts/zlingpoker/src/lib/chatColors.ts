export const COLOR_NAMES: Record<string, string> = {
  red: 'ff2222', green: '22cc55', blue: '4488ff', yellow: 'ffee22',
  orange: 'ff8800', purple: 'aa44ff', pink: 'ff69b4', white: 'ffffff',
  black: '111111', gray: '999999', grey: '999999', cyan: '00e5ff',
  magenta: 'ff44cc', lime: '88ff00', navy: '003080', teal: '00b8a0',
  maroon: '990022', olive: '808000', silver: 'c0c0c0', aqua: '00e5ff',
  coral: 'ff6b6b', salmon: 'fa8072', crimson: 'dc143c', tomato: 'ff5533',
  gold: 'ffd700', khaki: 'c8b400', lavender: 'b388ff', violet: 'cc66ff',
  indigo: '4b0082', turquoise: '00d4aa', chartreuse: '7fff00',
  chocolate: 'd2691e', tan: 'd2b48c', beige: 'e8dcc8', ivory: 'fffff0',
  wheat: 'f5c87a', mint: '00e676', rose: 'ff4081', scarlet: 'ff2400',
  amber: 'ffbf00', jade: '00a86b', ruby: 'e0143c', sapphire: '1565c0',
  emerald: '4caf50', topaz: 'ffcc80', cobalt: '1976d2', cerulean: '0288d1',
  sky: '87ceeb', slate: '78909c', steel: '4682b4', denim: '1565bd',
  bronze: 'cd7f32', copper: 'b87333', rust: 'e64a19', brick: 'c62828',
  clay: 'd4a574', sand: 'c2a96a', forest: '2e7d32', moss: '8a9a5b',
  fern: '558b2f', sage: '8bc34a', pine: '00695c', ocean: '006994',
  midnight: '1a237e', dusk: '546e7a', smoke: '78909c', ash: '9e9e9e',
  charcoal: '455a64', fog: '78909c', blush: 'e91e8c', peach: 'ffab76',
  apricot: 'ffcc99', flamingo: 'ff5fa0', neon: '39ff14', electric: '7c4dff',
  lemon: 'ffee58', banana: 'ffe135', toxic: '76ff03', glacier: '80d8ff',
  frost: 'b3e5fc', storm: '1565c0', magma: 'dd2c00', plasma: '9c27b0',
  cosmic: '6a1b9a', starlight: 'fffde7', sunflower: 'ffc107', grape: '7b1fa2',
  bubblegum: 'ff80ab', seagreen: '43a047', hotpink: 'ff1493',
  deeppink: 'ff006e', darkred: 'b71c1c', darkblue: '0d1b6e',
  darkgreen: '1b5e20', darkorange: 'e65100', darkpurple: '4a148c',
  darkcyan: '006064', darkgray: '424242', lightblue: '90caf9',
  lightgreen: 'a5d6a7', lightyellow: 'fff9c4', lightpink: 'f48fb1',
  lightgray: 'e0e0e0', lightgrey: 'e0e0e0', brightred: 'ff1744',
  brightblue: '2979ff', brightgreen: '00e676', brightyellow: 'ffea00',
  brightpink: 'f50057', brightorange: 'ff6d00', royalblue: '4169e1',
  skyblue: '87ceeb', dodgerblue: '1e90ff', firebrick: 'b22222',
};

export function resolveColor(raw: string): string | null {
  const lower = raw.toLowerCase();
  if (COLOR_NAMES[lower]) return COLOR_NAMES[lower];
  if (/^[0-9a-fA-F]{3}$|^[0-9a-fA-F]{6}$/.test(raw)) return raw;
  return null;
}
