// Read by tools/build-css.js only (never by the page). The class names amber-… and orange-… mean the violet scale of the interface
// (user 12-26: the beige look was boring): one place instead of renaming about 150 classes.
const violet = { 50: '#f8f7ff', 100: '#f1eefe', 200: '#e2defa', 300: '#cdc5f1', 400: '#a797f7', 500: '#7a5cf5', 600: '#6243e0', 700: '#5a4c9e', 800: '#4a3e84', 900: '#352b68', 950: '#282150' };
module.exports = { theme: { extend: { colors: { amber: violet, orange: violet } } } };
