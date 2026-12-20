// .glb hook (underscore se shuru => ignore hota hai). Use karne ke liye is file ko copy karke
// naam badlo (jaise grunt.js), '_' hata do, aur .glb ko public/models/ me daalo.
//   target: 'enemy' | 'player',  id: enemy ka id (player ke liye 'player')
//   scale/y/rotY: model ko fit karne ke liye. Procedural body automatically chhup jaati hai.
export default {
  id: 'grunt',
  target: 'enemy',
  url: 'models/grunt.glb',
  scale: 1,
  y: 0,
  rotY: 0
};
