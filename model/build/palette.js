// Colours (sRGB) and roughness. SHADE = linear multiplier a fully occluded vertex gets: warm, like light bleeding through soft vinyl.
'use strict';
const PALETTE = {
  fur: { hex: '#FBE38A', roughness: 0.62 }, maneYellow: { hex: '#F6B73C', roughness: 0.46 }, maneRed: { hex: '#DB1337', roughness: 0.46 },
  tuft: { hex: '#F7B733', roughness: 0.58 }, tailTuft: { hex: '#F29E30', roughness: 0.58 }, cheek: { hex: '#F6B183', roughness: 0.7 },
  dark: { hex: '#2B1003', roughness: 0.95 }, nose: { hex: '#40230F', roughness: 0.8 },
};
const SHADE = { fur: [0.62, 0.36, 0.14], maneYellow: [0.62, 0.36, 0.16], maneRed: [0.6, 0.35, 0.4], tuft: [0.7, 0.36, 0.14], tailTuft: [0.7, 0.4, 0.2], cheek: [0.8, 0.6, 0.5], dark: [1, 1, 1], nose: [1, 1, 1] };
module.exports = { PALETTE, SHADE };
