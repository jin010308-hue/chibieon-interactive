/* The class names amber-… and orange-… now mean the calm green scale of the interface (user 12-26: beige was boring, violet childish).
   One place instead of renaming about 150 classes. Loaded right after the Tailwind script, by index.html and pang.html. */
(function () {
  'use strict';
  if (!window.tailwind) return;
  var calm = { 50: '#f1f6f4', 100: '#e8f0ed', 200: '#dae5e2', 300: '#c2d2ce', 400: '#3a7a73', 500: '#2d6862', 600: '#2d6862', 700: '#3f5f5b', 800: '#4a5f5d', 900: '#2b403e', 950: '#1c2c2b' };
  window.tailwind.config = { theme: { extend: { colors: { amber: calm, orange: calm } } } };
})();
