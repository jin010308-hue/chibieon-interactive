/* Drawn icons and button colours of the candy look (user 12-25). Runs right after the markup, before the heavy scripts,
   so the old emoji never show. Styles: candy-ui.css. */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);

  // ---------- One drawn icon set instead of the phone's emoji (they look different on every phone) ----------
  // f = the soft filled part, the rest are lines in the text colour
  const ICONS = {
    dress: '<path class="f" d="M12 9.5 3.6 16c-1 .8-.5 2.4.8 2.4h15.200c1.3 0 1.8-1.6.8-2.400z"/><path d="M12 9.5 3.6 16c-1 .8-.5 2.4.8 2.400h15.200c1.3 0 1.8-1.6.8-2.400L12 9.500V8.200c1.3-.4 2-1.3 2-2.400a2.1 2.1 0 0 0-4.2 0"/>',
    play: '<path class="f" d="M7.5 7h9a5 5 0 0 1 4.9 6l-.7 3.500a2.3 2.3 0 0 1-4 1L14.5 15h-5l-2.2 2.500a2.3 2.3 0 0 1-4-1L2.6 13a5 5 0 0 1 4.9-6z"/><path d="M7.5 7h9a5 5 0 0 1 4.9 6l-.7 3.500a2.3 2.3 0 0 1-4 1L14.5 15h-5l-2.2 2.500a2.3 2.3 0 0 1-4-1L2.6 13a5 5 0 0 1 4.9-6zM8.5 9.500v3M7 11h3M15.5 10.200h.01M17.5 12h.01"/>',
    ar: '<path class="f" d="m12 7 4.5 2.500v5L12 17l-4.5-2.500v-5z"/><path d="M3 8V5.500A2.5 2.5 0 0 1 5.5 3H8M16 3h2.500A2.5 2.5 0 0 1 21 5.500V8M21 16v2.500a2.5 2.5 0 0 1-2.5 2.500H16M8 21H5.500A2.5 2.5 0 0 1 3 18.500V16M12 7l4.5 2.500v5L12 17l-4.5-2.500v-5zM12 12l4.5-2.500M12 12v5M12 12 7.5 9.5"/>',
    set: '<circle class="f" cx="9" cy="7" r="2.6"/><circle class="f" cx="15" cy="17" r="2.6"/><path d="M3 7h3.400M11.6 7H21M3 17h9.400M17.6 17H21"/><circle cx="9" cy="7" r="2.6"/><circle cx="15" cy="17" r="2.6"/>',
    costume: '<path class="f" d="M8.5 3 3 6.5 5 11l2-1v11h10V10l2 1 2-4.500L15.5 3 12 7z"/><path d="M8.5 3 3 6.5 5 11l2-1v11h10V10l2 1 2-4.500L15.5 3 12 7zM12 7v14M9.5 14.500h5"/>',
    prop: '<path class="f" d="M5 11a7 7 0 0 1 14 0v8a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/><path d="M5 11a7 7 0 0 1 14 0v8a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2zM9.5 4.500V4a2.5 2.5 0 0 1 5 0v.5M8.5 21v-5a1.5 1.5 0 0 1 1.5-1.500h4a1.5 1.5 0 0 1 1.5 1.500v5M9.5 10h5"/>',
    emote: '<circle class="f" cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="9"/><path d="M8 14.500c1 1.7 2.4 2.5 4 2.500s3-.8 4-2.500M8.7 9.500h.01M15.3 9.500h.01"/>',
    texture: '<path class="f" d="m12 3 9 4.7-9 4.8-9-4.800z"/><path d="m12 3 9 4.7-9 4.8-9-4.800zM3.5 12.2 12 16.700l8.5-4.500M3.5 16.5 12 21l8.5-4.5"/>',
    color: '<path class="f" d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.7-2.2-.5-1.8.6-2.8 2.3-2.800h1.800A3.2 3.2 0 0 0 21 12.700C21 7.3 17 3 12 3z"/><path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.7-2.2-.5-1.8.6-2.8 2.3-2.800h1.800A3.2 3.2 0 0 0 21 12.700C21 7.3 17 3 12 3zM7.5 12h.01M9.5 8h.01M14.5 7.500h.01"/>',
    bg: '<path class="f" d="m3.5 18 5-6 4 4.5 3-3 5 4.500v1.500a1.5 1.5 0 0 1-1.5 1.500H5A1.5 1.5 0 0 1 3.5 19.500z"/><rect x="3" y="4" width="18" height="16.5" rx="3"/><path d="m3.5 17.5 5-5.5 4 4.5 3-3 5 4.5"/><circle cx="15.5" cy="8.7" r="1.5"/>',
    badge: '<rect class="f" x="3" y="7" width="18" height="13" rx="2.5"/><rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M10 7V4.500h4V7M14 12h4M14 15.500h2.5"/><circle cx="8.5" cy="12" r="1.7"/><path d="M5.8 17c.3-1.5 1.4-2.2 2.7-2.200s2.4.7 2.7 2.2"/>',
    games: '<rect class="f" x="4" y="4" width="16" height="16" rx="4"/><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.5 8.500h.01M15.5 8.500h.01M12 12h.01M8.5 15.500h.01M15.5 15.500h.01"/>',
    touch: '<path class="f" d="M9 12.500V5.700a1.7 1.7 0 0 1 3.4 0V11l5 .9a2.5 2.5 0 0 1 2 2.900l-.6 3.500A3.3 3.3 0 0 1 15.5 21h-2.800c-1 0-2-.5-2.6-1.300l-4-5.200c-1.2-1.7 1-3.2 2.3-2z"/><path d="M9 12.500V5.700a1.7 1.7 0 0 1 3.4 0V11l5 .9a2.5 2.5 0 0 1 2 2.900l-.6 3.500A3.3 3.3 0 0 1 15.5 21h-2.800c-1 0-2-.5-2.6-1.300l-4-5.200c-1.2-1.7 1-3.2 2.3-2zM6.2 7.500a4.7 4.7 0 0 1 9-2"/>',
    stamp: '<path class="f" d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4z"/><path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4zM12 9l.9 2 2.1.2-1.6 1.4.5 2.1-1.9-1.1-1.9 1.1.5-2.100L9 11.200l2.1-.2z"/>',
    attend: '<path class="f" d="M4 9.500h16V18a2.500 2.500 0 0 1-2.500 2.500h-11A2.500 2.500 0 0 1 4 18z"/><rect x="4" y="5" width="16" height="15.5" rx="2.5"/><path d="M4 9.500h16M8.500 3v3.500M15.500 3v3.500M8.700 14.800l2.300 2.200 4.300-4.300"/>',
    book: '<path class="f" d="M5 4.500A1.5 1.5 0 0 1 6.500 3H18a1 1 0 0 1 1 1v13H6.500A1.500 1.500 0 0 0 5 18.500z"/><path d="M19 17V4a1 1 0 0 0-1-1H6.500A1.500 1.500 0 0 0 5 4.500v14A2.500 2.500 0 0 0 7.500 21H19M19 17H6.500A1.500 1.500 0 0 0 5 18.500M9.500 7h5v5h-5z"/>',
    walk: '<path class="f" d="M12 21s7-6 7-11.200A7 7 0 0 0 5 9.800C5 15 12 21 12 21z"/><path d="M12 21s7-6 7-11.200A7 7 0 0 0 5 9.800C5 15 12 21 12 21z"/><circle cx="12" cy="9.8" r="2.5"/>',
    snack: '<path class="f" d="M12 21C7 18.500 4 14.500 4 11c0-3 2.4-4.500 8-4.500s8 1.500 8 4.500c0 3.500-3 7.500-8 10z"/><path d="M12 21C7 18.500 4 14.500 4 11c0-3 2.4-4.500 8-4.500s8 1.500 8 4.500c0 3.500-3 7.500-8 10zM12 6.500V3M12 6.500c-2 0-3.500-1-4-2.500M12 6.500c2 0 3.500-1 4-2.500M9 11.500h.01M15 11.500h.01M12 14.500h.01"/>',
    cuts: '<rect class="f" x="4" y="3" width="16" height="18" rx="2.5"/><rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M7 6h4v5H7zM13 6h4v5h-4zM7 13h4v5H7zM13 13h4v5h-4z"/>',
    heart: '<path class="f" d="M12 20.500S3.5 15.7 3.5 9.500a4.6 4.6 0 0 1 8.5-2.4 4.6 4.6 0 0 1 8.5 2.400c0 6.2-8.5 11-8.5 11z"/><path d="M12 20.500S3.5 15.7 3.5 9.500a4.6 4.6 0 0 1 8.5-2.4 4.6 4.6 0 0 1 8.5 2.400c0 6.2-8.5 11-8.5 11zM7 9.500c0-1.1.7-1.9 1.7-2"/>',
    hello: '<path class="f" d="M4 5h16a1.5 1.5 0 0 1 1.5 1.500v9A1.5 1.5 0 0 1 20 17h-7l-4.5 4v-4H4a1.5 1.5 0 0 1-1.5-1.500v-9A1.5 1.5 0 0 1 4 5z"/><path d="M4 5h16a1.5 1.5 0 0 1 1.5 1.500v9A1.5 1.5 0 0 1 20 17h-7l-4.5 4v-4H4a1.5 1.5 0 0 1-1.5-1.500v-9A1.5 1.5 0 0 1 4 5zM8.5 9.300v.01M15.5 9.300v.01M9 12.300c1.7 1.6 4.3 1.6 6 0"/>',
    spin: '<ellipse class="f" cx="12" cy="12" rx="4" ry="8.5"/><path d="M20.5 9.500C19 7.3 15.8 6 12 6c-5 0-9 2.5-9 6s4 6 9 6c1.2 0 2.4-.1 3.5-.4M13 14.800l2.9 2.8-2.7 3"/><path d="M12 3v18" opacity=".5"/>',
    front: '<circle class="f" cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1.800V5M12 19v3.200M1.8 12H5M19 12h3.2"/>',
    photo: '<path class="f" d="M4.5 7H8l1.5-2.500h5L16 7h3.500A1.5 1.5 0 0 1 21 8.500v9a1.5 1.5 0 0 1-1.5 1.500h-15A1.5 1.5 0 0 1 3 17.500v-9A1.5 1.5 0 0 1 4.5 7z"/><path d="M4.5 7H8l1.5-2.500h5L16 7h3.500A1.5 1.5 0 0 1 21 8.500v9a1.5 1.5 0 0 1-1.5 1.500h-15A1.5 1.5 0 0 1 3 17.500v-9A1.5 1.5 0 0 1 4.5 7z"/><circle cx="12" cy="12.8" r="3.5"/>'
  };
  // button id -> icon, colour (face, edge); the white words get a dark rim of the edge colour, so they read on yellow too
  const BUTTONS = {
    'btn-group-dress': ['dress', '#ff7a59', '#d1492b'], 'btn-group-play': ['play', '#8b6cf6', '#5d3fd0'], 'btn-ar': ['ar', '#18b7a6', '#0c8478'], 'btn-sound': ['set', '#5d7290', '#3d4f69'],
    'btn-costume': ['costume', '#f2557f', '#bd2c56'], 'btn-accessory': ['prop', '#f59a23', '#bf6d07'], 'btn-emote': ['emote', '#f0b60a', '#b38200'], 'btn-fur': ['texture', '#c06a3f', '#8d4723'],
    'btn-color-studio': ['color', '#a45df0', '#7534bd'], 'btn-bg': ['bg', '#33a3ee', '#1671b3'], 'btn-badge': ['badge', '#3f7df0', '#2355b8'], 'btn-book': ['book', '#8b6cf0', '#5a3cc0'],
    'btn-games': ['games', '#ef476f', '#b72a4d'], 'btn-clay': ['touch', '#e58a3c', '#ae5f1b'], 'btn-snack': ['snack', '#ff7aa2', '#c2416c'], 'btn-fourcut': ['cuts', '#8b6cf0', '#5a3cc0'], 'btn-attend': ['attend', '#18b7a6', '#0c8478'], 'btn-stamp': ['stamp', '#22ab6b', '#107a48'], 'btn-walk': ['walk', '#33a3ee', '#1671b3'],
    'btn-aegyo': ['heart', '#ff5c8a', '#c93561'], 'btn-jump': ['hello', '#ff9a2e', '#c96a07'], 'btn-badge-name': ['badge', '#3f8df5', '#2360bd'],
    'btn-turntable': ['spin', '#8b6cf6', '#5d3fd0'], 'btn-reset-view': ['front', '#18b7a6', '#0c8478'], 'btn-capture': ['photo', '#5d7290', '#3d4f69']
  };
  Object.entries(BUTTONS).forEach(([id, [icon, face, edge]]) => {
    const b = $(id); if (!b) return;
    const old = [...b.children].filter((el) => !el.matches('.mg-wide, .mg-phone') || el.textContent.trim() === '⚙️');
    if (old[0]) old[0].classList.add('lk-emoji');
    if (id === 'btn-sound') [...b.children].forEach((el) => { if (!/\p{L}/u.test(el.textContent)) el.classList.add('lk-emoji'); });
    b.insertAdjacentHTML('afterbegin', `<svg class="lk-icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[icon]}</svg>`);
    b.classList.add('lk-btn'); b.style.setProperty('--face', face); b.style.setProperty('--edge', edge);
  });
  document.querySelectorAll('.menu-group').forEach((g) => [...g.querySelectorAll('button')].forEach((b, i) => b.style.setProperty('--i', i))); // staggered entrance
})();
