/* The class names amber-… and orange-… now mean the violet scale of the interface (user 12-26: the beige look was boring).
   One place instead of renaming about 150 classes. Loaded right after the Tailwind script, by index.html and pang.html. */
(function () {
  'use strict';
  if (!window.tailwind) return;
  var violet = { 50: '#f8f7ff', 100: '#f1eefe', 200: '#e2defa', 300: '#cdc5f1', 400: '#a797f7', 500: '#7a5cf5', 600: '#6243e0', 700: '#5a4c9e', 800: '#4a3e84', 900: '#352b68', 950: '#282150' };
  window.tailwind.config = { theme: { extend: { colors: { amber: violet, orange: violet } } } };
})();
