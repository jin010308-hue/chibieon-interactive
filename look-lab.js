/* Look lab: two UI styles and a mini-game effects layer to try out before one is chosen (user 12-25).
   Loaded only with ?ui=lounge or ?ui=candy (index.html); without it nothing here runs. ?ui=off goes back.
   lounge = dark plum glass with gold lines, like the score boxes in the games. candy = thick, bright toy buttons.
   The games keep their rules, scores and timing: this file only watches the score texts and draws on top. */
(() => {
  'use strict';
  const look = window.CHIBI_UI_LOOK;
  if (look !== 'lounge' && look !== 'candy') return;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (id) => document.getElementById(id);
  document.body.classList.add('look', `look-${look}`);

  // ---------- 1. One drawn icon set instead of the phone's emoji (they look different on every phone) ----------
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
    walk: '<path class="f" d="M12 21s7-6 7-11.200A7 7 0 0 0 5 9.800C5 15 12 21 12 21z"/><path d="M12 21s7-6 7-11.200A7 7 0 0 0 5 9.800C5 15 12 21 12 21z"/><circle cx="12" cy="9.8" r="2.5"/>',
    heart: '<path class="f" d="M12 20.500S3.5 15.7 3.5 9.500a4.6 4.6 0 0 1 8.5-2.4 4.6 4.6 0 0 1 8.5 2.400c0 6.2-8.5 11-8.5 11z"/><path d="M12 20.500S3.5 15.7 3.5 9.500a4.6 4.6 0 0 1 8.5-2.4 4.6 4.6 0 0 1 8.5 2.400c0 6.2-8.5 11-8.5 11zM7 9.500c0-1.1.7-1.9 1.7-2"/>',
    hello: '<path class="f" d="M4 5h16a1.5 1.5 0 0 1 1.5 1.500v9A1.5 1.5 0 0 1 20 17h-7l-4.5 4v-4H4a1.5 1.5 0 0 1-1.5-1.500v-9A1.5 1.5 0 0 1 4 5z"/><path d="M4 5h16a1.5 1.5 0 0 1 1.5 1.500v9A1.5 1.5 0 0 1 20 17h-7l-4.5 4v-4H4a1.5 1.5 0 0 1-1.5-1.500v-9A1.5 1.5 0 0 1 4 5zM8.5 9.300v.01M15.5 9.300v.01M9 12.300c1.7 1.6 4.3 1.6 6 0"/>',
    spin: '<ellipse class="f" cx="12" cy="12" rx="4" ry="8.5"/><path d="M20.5 9.500C19 7.3 15.8 6 12 6c-5 0-9 2.5-9 6s4 6 9 6c1.2 0 2.4-.1 3.5-.4M13 14.800l2.9 2.8-2.7 3"/><path d="M12 3v18" opacity=".5"/>',
    front: '<circle class="f" cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1.800V5M12 19v3.200M1.8 12H5M19 12h3.2"/>',
    photo: '<path class="f" d="M4.5 7H8l1.5-2.500h5L16 7h3.500A1.5 1.5 0 0 1 21 8.500v9a1.5 1.5 0 0 1-1.5 1.500h-15A1.5 1.5 0 0 1 3 17.500v-9A1.5 1.5 0 0 1 4.5 7z"/><path d="M4.5 7H8l1.5-2.500h5L16 7h3.500A1.5 1.5 0 0 1 21 8.500v9a1.5 1.5 0 0 1-1.5 1.500h-15A1.5 1.5 0 0 1 3 17.500v-9A1.5 1.5 0 0 1 4.5 7z"/><circle cx="12" cy="12.8" r="3.5"/>'
  };
  // button id -> icon, candy colour (face, edge)
  const BUTTONS = {
    'btn-group-dress': ['dress', '#ff7a59', '#d1492b'], 'btn-group-play': ['play', '#8b6cf6', '#5d3fd0'], 'btn-ar': ['ar', '#18b7a6', '#0c8478'], 'btn-sound': ['set', '#5d7290', '#3d4f69'],
    'btn-costume': ['costume', '#f2557f', '#bd2c56'], 'btn-accessory': ['prop', '#f59a23', '#bf6d07'], 'btn-emote': ['emote', '#f0b60a', '#b38200'], 'btn-fur': ['texture', '#c06a3f', '#8d4723'],
    'btn-color-studio': ['color', '#a45df0', '#7534bd'], 'btn-bg': ['bg', '#33a3ee', '#1671b3'], 'btn-badge': ['badge', '#3f7df0', '#2355b8'],
    'btn-games': ['games', '#ef476f', '#b72a4d'], 'btn-clay': ['touch', '#e58a3c', '#ae5f1b'], 'btn-stamp': ['stamp', '#22ab6b', '#107a48'], 'btn-walk': ['walk', '#33a3ee', '#1671b3'],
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

  // ---------- 2. Styles ----------
  const css = `
  .lk-emoji { display: none !important; }
  .lk-icon { display: block; flex: none; width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; overflow: visible; }
  .lk-icon .f { fill: currentColor; stroke: none; opacity: .22; }
  .look #action-dock .lk-icon { width: 21px; height: 21px; }
  .look .action-btn, .look .emote-card, .look .gp-item { transition: transform .28s cubic-bezier(.3, 1.9, .5, 1), box-shadow .16s, filter .16s; -webkit-tap-highlight-color: transparent; }
  .look .action-btn:active, .look .emote-card:active:not(.locked), .look .gp-item:active { transform: scale(.9, .86); transition-duration: .07s; }
  .look .lk-btn:active .lk-icon { transform: scale(1.15) rotate(-6deg); } .look .lk-icon { transition: transform .3s cubic-bezier(.3, 2, .5, 1); }
  .look .menu-group.open button, .look .sheet-in { animation: lk-rise .42s cubic-bezier(.2, 1.35, .4, 1) backwards; animation-delay: calc(var(--i, 0) * 32ms); }
  .look .menu-group.open { animation: lk-sheet .3s cubic-bezier(.2, 1, .3, 1); }
  .look.dress-open #top-controls .menu-current .lk-icon { animation: lk-hop .5s cubic-bezier(.3, 1.7, .5, 1); }
  @keyframes lk-rise { from { opacity: 0; transform: translateY(26px) scale(.8); } }
  @keyframes lk-sheet { from { opacity: 0; transform: translateY(40px); } }
  @keyframes lk-hop { 40% { transform: translateY(-7px) scale(1.18) rotate(-8deg); } }
  @keyframes lk-shine { 0%, 62% { transform: translateX(-130%) skewX(-20deg); } 100% { transform: translateX(330%) skewX(-20deg); } }
  .look #mini-start-begin, .look #btn-group-dress, .look #btn-aegyo { position: relative; overflow: hidden; }
  .look #mini-start-begin::after, .look #btn-group-dress::after, .look #btn-aegyo::after { content: ''; position: absolute; inset: 0 auto 0 0; width: 34%; background: linear-gradient(90deg, transparent, rgba(255, 255, 255, .5), transparent); animation: lk-shine 4.2s ease-in-out infinite; pointer-events: none; }
  .look #mini-start-gate.open .msg-card, .look .lp-card { animation: lk-card .5s cubic-bezier(.2, 1.4, .4, 1); }
  .look #mini-start-gate.open .rule-list li { animation: lk-rise .45s cubic-bezier(.2, 1.3, .4, 1) backwards; }
  .look #mini-start-gate .rule-list li:nth-child(1) { animation-delay: .1s; } .look #mini-start-gate .rule-list li:nth-child(2) { animation-delay: .17s; } .look #mini-start-gate .rule-list li:nth-child(3) { animation-delay: .24s; } .look #mini-start-gate .rule-list li:nth-child(4) { animation-delay: .31s; }
  @keyframes lk-card { from { opacity: 0; transform: translateY(40px) scale(.86) rotate(-1.500deg); } }

  /* ---- lounge: dark plum glass, one gold hairline, colour only where it means something ---- */
  .look-lounge { --cream: #fff2d4; --gold: #f0cd7a; --ink: #1c0b20; }
  .look-lounge .glass-panel { color: var(--cream); background: linear-gradient(165deg, rgba(74, 27, 62, .93), rgba(28, 11, 34, .95) 62%); border: 1px solid rgba(240, 205, 122, .5); box-shadow: 0 12px 34px rgba(30, 8, 30, .38), inset 0 1px 0 rgba(255, 236, 190, .28); }
  .look-lounge .glass-panel :is(h1, h2, h3, p, span, div):not(.active *, .menu-current *), .look-lounge .glass-panel.action-btn { color: var(--cream); }
  .look-lounge .glass-panel :is(p, .text-\\[10px\\]) { color: rgba(255, 226, 170, .78) !important; }
  .look-lounge #level-label { color: var(--ink); background: linear-gradient(#ffe7a6, #dfae4a); } .look-lounge #affection-bar { background: linear-gradient(90deg, #ffd977, #ff5277); box-shadow: 0 0 10px rgba(255, 110, 130, .7); }
  .look-lounge #hud-profile .bg-amber-950\\/10 { background: rgba(255, 240, 210, .16); }
  .look-lounge .lk-icon { color: var(--gold); filter: drop-shadow(0 1px 5px rgba(240, 190, 90, .4)); }
  .look-lounge .menu-group.open { background: linear-gradient(180deg, rgba(74, 27, 62, .97), rgba(28, 11, 34, .98)); border: 1px solid rgba(240, 205, 122, .5); box-shadow: 0 -4px 44px rgba(30, 8, 30, .45), inset 0 1px 0 rgba(255, 236, 190, .3); }
  .look-lounge .menu-group .mg-title { color: var(--gold); }
  @media (max-width: 639px), (max-height: 500px) and (orientation: landscape) {
    .look-lounge #top-controls .menu-group button { color: var(--cream); background: rgba(255, 236, 200, .07); border: 1px solid rgba(240, 205, 122, .2); box-shadow: none; }
  }
  .look-lounge #hud-shortcuts > * { background: rgba(255, 236, 200, .1) !important; border-color: rgba(240, 205, 122, .25) !important; }
  .look-lounge .menu-group.open button[data-lock]::after { color: #e5b866; }
  .look-lounge #top-controls .menu-current { color: var(--ink); background: linear-gradient(#ffe9ae, #e0ae48) !important; outline: 0; box-shadow: 0 4px 18px rgba(240, 190, 90, .45) !important; } .look-lounge #top-controls .menu-current :is(.lk-icon, span) { color: var(--ink); filter: none; }
  .look-lounge #action-dock .action-btn { color: var(--cream); background: rgba(255, 236, 200, .08) !important; border: 1px solid rgba(240, 205, 122, .22); box-shadow: none; }
  .look-lounge #action-dock #btn-aegyo { background: linear-gradient(165deg, #ff5b7f, #b3163f) !important; border-color: rgba(255, 190, 180, .6); box-shadow: 0 5px 18px rgba(224, 41, 74, .45), inset 0 1px 0 rgba(255, 255, 255, .45); } .look-lounge #btn-aegyo .lk-icon { color: #fff; }
  .look-lounge #speech-bubble > div { box-shadow: 0 10px 30px rgba(40, 12, 34, .25); }
  .look-lounge .emote-card, .look-lounge :is(.tex-opt, .bg-opt), .look-lounge #color-studio-grid > * { background: rgba(255, 236, 200, .08) !important; border: 1px solid rgba(240, 205, 122, .2) !important; box-shadow: none; }
  .look-lounge :is(.emote-card.active, .tex-opt.active, .bg-opt.ring-2, #color-studio-grid > .active) { background: linear-gradient(#ffe9ae, #e0ae48) !important; box-shadow: 0 4px 18px rgba(240, 190, 90, .4) !important; } .look-lounge :is(.emote-card.active, .tex-opt.active, .bg-opt.ring-2, #color-studio-grid > .active) * { color: var(--ink) !important; }
  .look-lounge .sheet-chips button { color: var(--cream); background: rgba(255, 236, 200, .08); border-color: rgba(240, 205, 122, .25); } .look-lounge .sheet-chips button.on { color: var(--ink); background: linear-gradient(#ffe9ae, #e0ae48); }
  .look-lounge aside.glass-panel :is(#btn-acc-clear, #btn-cos-clear, [id^="btn-close-"]) { color: var(--cream); background: rgba(255, 236, 200, .12); border-color: rgba(240, 205, 122, .3); }
  .look-lounge :is(.msg-card, .lp-card, .gp-card) { color: var(--cream) !important; background: linear-gradient(165deg, #552045, #1c0b22 70%) !important; border: 1px solid rgba(240, 205, 122, .7) !important; box-shadow: 0 24px 70px rgba(0, 0, 0, .55), inset 0 1px 0 rgba(255, 236, 190, .35) !important; }
  .look-lounge :is(.msg-card, .lp-card, .gp-card) h2 { color: var(--gold) !important; }
  .look-lounge #mini-start-gate .rule-list { color: var(--cream); background: rgba(255, 236, 200, .08); }
  .look-lounge #mini-start-begin { color: var(--ink) !important; background: linear-gradient(#ffebb4, #dfa93f) !important; box-shadow: 0 8px 26px rgba(240, 190, 90, .4), inset 0 1px 0 #fff !important; }
  .look-lounge #mini-start-cancel { color: var(--cream) !important; background: rgba(255, 236, 200, .1) !important; border: 1px solid rgba(240, 205, 122, .3) !important; }
  .look-lounge .gp-card .gp-item { color: var(--cream); background: rgba(255, 236, 200, .08); border: 1px solid rgba(240, 205, 122, .28); box-shadow: none; }

  .look-lounge .gp-card .gp-soon { color: rgba(255, 226, 170, .5); background: none; border-color: rgba(240, 205, 122, .3); }

  /* ---- candy: thick toy buttons that go down when pressed ---- */
  .look-candy .glass-panel { background: rgba(255, 252, 245, .97); border: 2.500px solid #fff; box-shadow: 0 6px 0 rgba(150, 96, 52, .22), 0 16px 34px rgba(96, 54, 24, .2); backdrop-filter: none; }
  .look-candy #top-controls .lk-btn, .look-candy #action-dock .lk-btn { color: #fff; background: linear-gradient(180deg, color-mix(in srgb, var(--face) 82%, #fff), var(--face) 45%) !important; border: 0; box-shadow: 0 5px 0 var(--edge), 0 9px 14px rgba(80, 40, 20, .22), inset 0 2px 0 rgba(255, 255, 255, .55) !important; text-shadow: 0 1px 1px rgba(60, 20, 0, .35); }
  .look-candy #top-controls .lk-btn:active, .look-candy #action-dock .lk-btn:active { transform: translateY(5px) scale(1.03, .95); box-shadow: 0 0 0 var(--edge), inset 0 2px 0 rgba(255, 255, 255, .4) !important; }
  .look-candy .lk-icon { stroke-width: 2.2; filter: drop-shadow(0 1.500px 0 rgba(60, 20, 0, .28)); } .look-candy .lk-icon .f { opacity: .38; }
  .look-candy #top-controls { gap: 12px 7px !important; } .look-candy.menu-open:not(.dress-open) #top-controls { gap: 9px 6px !important; }
  .look-candy .menu-group.open { background: #fff9ee; border: 3px solid #fff; border-radius: 30px; box-shadow: 0 8px 0 rgba(150, 96, 52, .25), 0 20px 50px rgba(96, 54, 24, .3); row-gap: 14px; padding-bottom: 18px; }
  .look-candy #top-controls .menu-group button[data-lock] { filter: saturate(.25) brightness(1.080); } .look-candy .menu-group.open button[data-lock]::after { color: #fff; }
  .look-candy #top-controls .menu-current { outline: 3px solid #fff; outline-offset: 0; filter: brightness(1.060); }
  .look-candy.dress-open .menu-group.current button:not(.menu-current) { opacity: .62; }
  .look-candy #action-dock { padding-bottom: 11px; } .look-candy #level-label { color: #fff; background: #ff7a59; }
  .look-candy :is(.emote-card, .tex-opt, .bg-opt), .look-candy #color-studio-grid > * { background: #fff !important; border: 2px solid #f3e2c8 !important; box-shadow: 0 4px 0 #ecd6b6 !important; }
  .look-candy #emote-grid, .look-candy .studio-scroll { row-gap: 12px; padding-bottom: 8px; }
  .look-candy :is(.emote-card.active, .tex-opt.active, .bg-opt.ring-2, #color-studio-grid > .active) { background: #fff0c4 !important; border-color: #ffb52e !important; box-shadow: 0 4px 0 #e39412 !important; } .look-candy .tex-opt.active * { color: #5a3010 !important; }
  .look-candy .sheet-chips button { background: #fff; border: 2px solid #f3e2c8; } .look-candy .sheet-chips button.on { background: #ff7a59; border-color: #ff7a59; }
  .look-candy :is(.msg-card, .lp-card, .gp-card) { background: #fffaf0 !important; border: 4px solid #fff !important; border-radius: 32px !important; box-shadow: 0 10px 0 #e8b730, 0 30px 60px rgba(0, 0, 0, .4) !important; }
  .look-candy #mini-start-begin { color: #fff !important; background: linear-gradient(#ffb04d, #ff7a2e) !important; box-shadow: 0 6px 0 #c9520d, inset 0 2px 0 rgba(255, 255, 255, .6) !important; } .look-candy #mini-start-cancel { box-shadow: 0 5px 0 #291236 !important; margin-top: 16px; }
  .look-candy .gp-card .gp-item { background: #fff; border: 2.500px solid #ffe0a8; box-shadow: 0 5px 0 #f0c069; }

  /* ---------- 3. Mini-games ---------- */
  #gfx { position: fixed; inset: 0; z-index: 64; width: 100%; height: 100%; pointer-events: none; }
  .look .lp-box { position: relative; background: linear-gradient(180deg, rgba(70, 24, 66, .86), rgba(20, 7, 30, .9)); border: 1px solid rgba(240, 205, 122, .65); border-radius: 18px; box-shadow: 0 6px 18px rgba(10, 0, 16, .35), inset 0 1px 0 rgba(255, 236, 190, .3); }
  .look .lp-box b { display: block; } .look .lp-box b.gfx-pop { animation: gfx-pop .38s cubic-bezier(.2, 1.6, .4, 1); } .look .lp-box b.gfx-drop { animation: gfx-drop .4s; }
  @keyframes gfx-pop { 35% { transform: scale(1.5); color: #ffe07a; text-shadow: 0 0 18px #ffb52e; } } @keyframes gfx-drop { 20%, 60% { transform: translateX(-5px); color: #ff5b6e; } 40%, 80% { transform: translateX(5px); color: #ff5b6e; } }
  .look .lp-box.gfx-hot { border-color: #ffb13d; animation: gfx-hot .7s infinite alternate; } @keyframes gfx-hot { from { box-shadow: 0 0 6px rgba(255, 150, 40, .6), inset 0 -8px 14px rgba(255, 90, 40, .25); } to { box-shadow: 0 0 22px rgba(255, 170, 50, .95), inset 0 -14px 20px rgba(255, 90, 40, .6); } }
  .look .lp-box.gfx-late b { color: #ff7a8a; animation: gfx-beat 1s infinite; } @keyframes gfx-beat { 0%, 60% { transform: scale(1); } 12% { transform: scale(1.280); } 28% { transform: scale(1); } 40% { transform: scale(1.120); } }
  #gfx-edge { position: fixed; inset: 0; z-index: 27; pointer-events: none; opacity: 0; transition: opacity .35s; box-shadow: inset 0 0 70px 14px rgba(255, 150, 40, .75); } #gfx-edge.bad { transition: none; opacity: 1; box-shadow: inset 0 0 90px 24px rgba(230, 20, 60, .8); }
  #gfx-combo { position: fixed; left: 82%; top: 21%; z-index: 63; pointer-events: none; opacity: 0; white-space: nowrap; text-align: center; font-weight: 900; font-style: italic; font-size: 19px; line-height: .95; letter-spacing: .02em; color: #fff6d8; text-shadow: 0 3px 0 #a5122f, 0 6px 22px rgba(255, 130, 30, .9); }
  #gfx-combo i { display: block; padding: 0 .12em; font-size: 62px; background: linear-gradient(#fff8d8 20%, #ffcf4d 55%, #ff7a2e); -webkit-background-clip: text; background-clip: text; color: transparent; text-shadow: none; filter: drop-shadow(0 4px 0 #8d1030) drop-shadow(0 0 16px rgba(255, 150, 40, .8)); }
  #gfx-combo.go { animation: gfx-slam .95s cubic-bezier(.2, 1, .3, 1); } @keyframes gfx-slam { 0% { opacity: 0; transform: translate(-50%, -50%) scale(2.6) rotate(-14deg); } 16% { opacity: 1; transform: translate(-50%, -50%) scale(.92) rotate(-7deg); } 26%, 68% { opacity: 1; transform: translate(-50%, -50%) scale(1) rotate(-7deg); } 100% { opacity: 0; transform: translate(-50%, -90%) scale(1.060) rotate(-7deg); } }
  .look .cf-card { animation: gfx-deal .55s cubic-bezier(.2, 1.2, .35, 1) backwards; animation-delay: calc(var(--i, 0) * 38ms); } @keyframes gfx-deal { from { opacity: 0; transform: translate(calc((1.5 - var(--c, 0)) * 80px), -240px) rotate(calc(var(--c, 0) * 24deg - 60deg)) scale(.5); } }
  .look .cf-card .cf-inner { transition: transform .42s cubic-bezier(.3, 1.5, .5, 1) !important; } .look .cf-card.matched .cf-inner { animation: gfx-match .55s .12s cubic-bezier(.3, 1.5, .5, 1); } @keyframes gfx-match { 45% { transform: rotateY(180deg) translateY(-12px) scale(1.140); } }
  .look .ll-tile.gfx-in { animation: gfx-tile .4s cubic-bezier(.2, 1.4, .4, 1) backwards; animation-delay: calc(var(--i, 0) * 9ms); } @keyframes gfx-tile { from { opacity: 0; transform: translateY(-46px) scale(.6); } }
  .look :is(#bc-table, #ll-panel, #cf-grid) { border-color: rgba(240, 205, 122, .75); box-shadow: 0 -6px 50px rgba(255, 170, 60, .22), 0 14px 40px rgba(0, 0, 0, .45), inset 0 1px 0 rgba(255, 236, 190, .3); }
  @media (prefers-reduced-motion: reduce) { .look *, .look *::after { animation-duration: .01ms !important; animation-delay: 0s !important; animation-iteration-count: 1 !important; } }
  `;
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: css }));
  document.querySelectorAll('.menu-group').forEach((g) => [...g.querySelectorAll('button')].forEach((b, i) => b.style.setProperty('--i', i)));

  // ---------- 4. Particles: one canvas, awake only while something flies ----------
  const cv = document.createElement('canvas'); cv.id = 'gfx'; cv.setAttribute('aria-hidden', 'true');
  const edge = document.createElement('div'); edge.id = 'gfx-edge';
  const slam = document.createElement('div'); slam.id = 'gfx-combo'; slam.setAttribute('aria-hidden', 'true');
  document.body.append(edge, slam, cv);
  const cx = cv.getContext('2d'); let parts = [], raf = 0, last = 0, trauma = 0;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const COLORS = ['#ffd257', '#ff5c7a', '#7be3ff', '#b28bff', '#7ff0a8', '#fff3c4'];
  function wake() {
    if (raf) return;
    const d = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = innerWidth * d; cv.height = innerHeight * d; cx.setTransform(d, 0, 0, d, 0, 0);
    last = performance.now(); raf = requestAnimationFrame(tick);
  }
  function tick(now) { raf = 0; advance(Math.min(0.05, Math.max(0, (now - last) / 1000))); last = now; if (parts.length || trauma > 0) raf = requestAnimationFrame(tick); }
  function advance(dt) {
    cx.clearRect(0, 0, innerWidth, innerHeight);
    parts = parts.filter((p) => (p.t += dt) < p.life);
    parts.forEach((p) => {
      if (p.t < 0) return;
      const u = p.t / p.life; cx.save();
      if (p.kind === 'ring') {
        cx.globalAlpha = (1 - u) * 0.9; cx.strokeStyle = p.color; cx.lineWidth = 9 * (1 - u) + 1; cx.beginPath(); cx.arc(p.x, p.y, p.r * (1 - Math.pow(1 - u, 3)), 0, 7); cx.stroke();
      } else if (p.kind === 'flash') {
        const g = cx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r); g.addColorStop(0, `rgba(255, 246, 210, ${(1 - u) * 0.95})`); g.addColorStop(1, 'rgba(255, 190, 80, 0)'); cx.fillStyle = g; cx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
      } else if (p.kind === 'coin') {                                          // out of the hit, then a curve into the score box
        const e = u * u * (3 - 2 * u), a = 1 - e, x = a * a * p.x + 2 * a * e * p.mx + e * e * p.tx, y = a * a * p.y + 2 * a * e * p.my + e * e * p.ty, w = Math.abs(Math.cos(p.t * p.spin));
        cx.translate(x, y); cx.fillStyle = '#b8791a'; cx.beginPath(); cx.ellipse(0, 1.5, 8 * w + 1.5, 8.5, 0, 0, 7); cx.fill();
        cx.fillStyle = '#ffd85e'; cx.beginPath(); cx.ellipse(0, 0, 8 * w + 1, 8, 0, 0, 7); cx.fill(); cx.fillStyle = '#fff3b8'; cx.beginPath(); cx.ellipse(-1, -1.5, 4 * w, 4, 0, 0, 7); cx.fill();
      } else {
        p.vy += p.g * dt; p.vx *= 1 - p.drag * dt; p.vy *= 1 - p.drag * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        cx.globalAlpha = Math.min(1, (1 - u) * 2); cx.fillStyle = cx.strokeStyle = p.color;
        if (p.kind === 'spark') { cx.globalCompositeOperation = 'lighter'; cx.lineWidth = p.size; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(p.x, p.y); cx.lineTo(p.x - p.vx * 0.045, p.y - p.vy * 0.045); cx.stroke(); }
        else { cx.translate(p.x, p.y); cx.rotate(p.t * p.spin); cx.scale(1, Math.cos(p.t * p.spin * 1.7)); cx.fillRect(-p.size, -p.size * 0.6, p.size * 2, p.size * 1.2); }
      }
      cx.restore();
    });
    trauma = Math.max(0, trauma - dt * 2.2);                                    // shake grows with the square, so small hits barely move
    const s = calm ? 0 : trauma * trauma * 15, t = performance.now() / 1000;
    const tf = s > 0.05 ? `translate(${(Math.sin(t * 71) * s).toFixed(1)}px, ${(Math.sin(t * 97 + 2) * s).toFixed(1)}px)` : '';
    $('canvas-container').style.transform = tf;
  }
  function burst(x, y, power = 1, to = null) {
    if (calm) return;
    const add = (o) => parts.push(Object.assign({ t: 0, x, y, g: 0, drag: 0, spin: rnd(5, 12) }, o));
    add({ kind: 'flash', life: 0.2, r: 50 + 34 * power }); add({ kind: 'ring', life: 0.45, r: 46 + 34 * power, color: '#ffe39a' });
    for (let i = 0; i < 9 + 7 * power; i++) { const a = rnd(0, 6.28), v = rnd(170, 330 + 90 * power); add({ kind: 'spark', life: rnd(0.3, 0.6), vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 2.6, g: 320, size: rnd(1.8, 3.4), color: Math.random() < 0.7 ? '#ffcf5a' : '#ff8a5c' }); }
    if (power >= 2) for (let i = 0; i < 10 * power; i++) { const a = rnd(-2.7, -0.4), v = rnd(220, 520); add({ kind: 'paper', life: rnd(0.9, 1.6), vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 1.6, g: 620, size: rnd(3, 5.5), color: COLORS[i % 6] }); }
    if (to) { const r = to.getBoundingClientRect(); for (let i = 0; i < Math.min(8, 2 + 2 * power); i++) add({ kind: 'coin', t: -i * 0.045, life: rnd(0.5, 0.66), mx: x + rnd(-120, 120), my: y + rnd(-20, 110), tx: r.left + r.width / 2, ty: r.top + r.height / 2 }); }
    wake();
  }
  function rain() { if (calm) return; for (let i = 0; i < 90; i++) parts.push({ kind: 'paper', t: -rnd(0, 0.9), life: rnd(1.8, 3), x: rnd(0, innerWidth), y: -14, vx: rnd(-40, 40), vy: rnd(120, 260), g: 90, drag: 0.4, spin: rnd(4, 10), size: rnd(3.5, 6.5), color: COLORS[i % 6] }); wake(); }
  function shake(v) { trauma = Math.min(1, trauma + v); wake(); }
  function bad() { edge.classList.add('bad'); requestAnimationFrame(() => requestAnimationFrame(() => edge.classList.remove('bad'))); shake(0.6); }

  // ---------- 5. Watch the games: score, combo, time and the floating "+100" ----------
  const GAMES = [['lucky-pop', 'lp', 'lp-combo'], ['cup-shuffle', 'cs', 'cs-streak'], ['card-flip', 'cf', 'cf-combo'], ['baccarat', 'bc', 'bc-streak'], ['hoop', 'hp', 'hp-combo'], ['lucky-link', 'll', 'll-combo']];
  let heat = 0, combo = 0;
  const live = () => GAMES.find(([id]) => $(id).classList.contains('open'));
  const scoreBox = () => { const g = live(); return g && $(`${g[1]}-score`); };
  const num = (el) => parseInt(el.textContent.replace(/[^\d-]/g, ''), 10) || 0;
  const again = (el, cls) => { el.classList.remove('gfx-pop', 'gfx-drop'); void el.offsetWidth; el.classList.add(cls); };
  const watch = (el, fn) => { if (!el) return; let was = num(el); new MutationObserver(() => { const v = num(el); if (v !== was) { const old = was; was = v; fn(v, old); } }).observe(el, { childList: true, characterData: true, subtree: true }); };
  GAMES.forEach(([id, key, comboId]) => {
    const score = $(`${key}-score`), box = $(comboId), time = $(`${key}-time`);
    watch(score, (v, old) => { if (v) again(score, v > old ? 'gfx-pop' : 'gfx-drop'); });
    watch(box, (v) => {
      combo = v; box.parentElement.classList.toggle('gfx-hot', v >= 3); edge.style.opacity = $(id).classList.contains('open') && v >= 3 ? Math.min(0.85, 0.25 + v * 0.06) : 0;
      if (v >= 3 && (v < 6 || v % 5 === 0)) { slam.innerHTML = `<i>${v}</i>COMBO`; slam.classList.remove('go'); void slam.offsetWidth; slam.classList.add('go'); shake(Math.min(0.75, 0.3 + v * 0.05)); }
      if (v) again(box, 'gfx-pop');
    });
    if (time) watch(time, (v) => time.parentElement.classList.toggle('gfx-late', v > 0 && v <= 10));
    new MutationObserver(() => { if (!$(id).classList.contains('open')) { combo = 0; edge.style.opacity = 0; } }).observe($(id), { attributes: true, attributeFilter: ['class'] });
    const result = $(`${key}-result`);
    if (result) { let open = false; new MutationObserver(() => { const now = result.classList.contains('open'); if (now && !open) rain(); open = now; }).observe(result, { attributes: true, attributeFilter: ['class'] }); }
  });
  const float = window.lpFloat;
  window.lpFloat = function (text, x, y, cls) { float(text, x, y, cls); if (cls === 'lp-bad') bad(); else { burst(x, y + 14, cls === 'lp-gold' ? 2 + Math.min(2, combo * 0.2) : 1, scoreBox()); shake(cls === 'lp-gold' ? 0.42 : 0.28); } };
  const goal = window.hpGoal;
  window.hpGoal = function () { const was = HP.score; goal(); if (HP.score > was) { const r = $('hp-court').getBoundingClientRect(); burst(r.left + HP.hoopX / HP_W * r.width, r.top + (HP_HOOP_Y + 14) / HP_H * r.height, HP.ball.rim ? 2 : 3, scoreBox()); shake(HP.ball.rim ? 0.4 : 0.55); } };
  const deal = window.cfRender;
  window.cfRender = function () { deal(); [...$('cf-grid').children].forEach((c, i) => { c.style.setProperty('--i', i); c.style.setProperty('--c', i % 4); }); };
  const tiles = window.llBuildTiles;
  window.llBuildTiles = function () { tiles(); LL.tiles.forEach((t, i) => { t.style.setProperty('--i', i); t.classList.add('gfx-in'); }); };
  // dressing: a small burst on Chibion, so a pick on the sheet is felt on the figure
  ['costume-grid', 'accessory-grid', 'texture-grid', 'color-studio-grid'].forEach((id) => $(id).addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || b.classList.contains('locked') || !document.body.classList.contains('dress-open')) return;
    const v = new THREE.Vector3(0, id === 'accessory-grid' ? 1.9 : 0.75, 0.6).project(camera); burst((v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight, 1.4);
  }));

  // ---------- 6. Stage behind Chibion in the four games that stood in the empty studio ----------
  const STAGE_GAMES = ['card-flip', 'baccarat', 'hoop', 'lucky-link'];
  const uni = { t: { value: 0 }, heat: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, c: { value: new THREE.Vector2(0.5, 0.7) } };
  const stage = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: uni, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }',
    fragmentShader: `precision highp float; varying vec2 v; uniform float t, heat; uniform vec2 res, c;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      void main() {
        vec2 p = (v - c) * vec2(res.x / res.y, 1.0); float r = length(p), a = atan(p.y, p.x);
        vec3 col = mix(vec3(.10, .02, .14), vec3(.34, .05, .17), smoothstep(.0, 1.0, v.y)); 
        float ray = smoothstep(.35, .75, .5 + .5 * sin(a * 11.0 + t * .22)) * .75 + smoothstep(.55, .95, .5 + .5 * sin(a * 7.0 - t * .31)) * .5;
        vec3 glow = mix(vec3(1.0, .70, .28), vec3(1.0, .38, .18), heat);
        col += glow * ray * exp(-r * 2.2) * (.3 + .6 * heat);
        col += glow * exp(-r * r * 9.0) * (.42 + .22 * sin(t * (1.6 + heat * 6.0)) * (.3 + heat));
        for (int k = 0; k < 3; k++) { float f = float(k), n = 3.5 + f * 2.0; vec2 q = v * vec2(res.x / res.y, 1.0) * n + vec2(f * 3.1, -t * (.05 + .03 * f) * (1.0 + heat * 2.0)); vec2 g = floor(q); float h = hash(g + f);
          float d = length(fract(q) - .5 - .28 * vec2(sin(h * 40.0 + t * .4), cos(h * 60.0 + t * .3))), s = .05 + .13 * fract(h * 7.0);
          col += mix(vec3(1.0, .78, .38), vec3(1.0, .35, .5), step(.6, fract(h * 13.0))) * step(.55, h) * smoothstep(s, s * .72, d) * (.13 + .12 * sin(t * 1.3 + h * 30.0)); }
        gl_FragColor = vec4(col * (1.0 - .35 * smoothstep(.5, 1.1, r)), 1.0);
      }` }));
  stage.frustumCulled = false; stage.renderOrder = -1000; stage.visible = false; scene.add(stage);
  const head = new THREE.Vector3(), start = performance.now();
  stage.onBeforeRender = () => {
    const now = (performance.now() - start) / 1000; heat += (Math.min(1, combo / 6) - heat) * 0.06;
    uni.t.value = calm ? 0 : now; uni.heat.value = heat; uni.res.value.set(innerWidth, innerHeight);
    head.set(0, 1.7, 0).project(camera); uni.c.value.set((head.x + 1) / 2, (head.y + 1) / 2);
  };
  const syncStage = () => { stage.visible = STAGE_GAMES.some((id) => $(id).classList.contains('open')); };
  STAGE_GAMES.forEach((id) => new MutationObserver(syncStage).observe($(id), { attributes: true, attributeFilter: ['class'] }));

  window.ChibiLook = { look, burst, shake, rain, step: advance, get flying() { return parts.length; }, stage };
})();
