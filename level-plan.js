/* Which level opens what, how much affection a level needs, and the job titles (user 12-26: unlocks across all content so that
   people want to keep levelling up). Data only: index.html and pang.html both load it, and index.html draws it (level-journey.js).
   Everything NOT listed here is open from the start on purpose: AR, the studio and the three halls, badge, touch modes, stamps, the walk.
   Secret costumes are earned at the stores, never by level. */
(typeof window === 'undefined' ? module.exports : window).LevelPlan = (() => { // api/carry.js reads the same table on the server
  'use strict';
  // One line per level; a new item must be added to a line (guard "해금표"), or it is simply open from the start.
  // Kinds: game · cos (costume) · acc (prop, pet) · mask (family of 8) · emote · tex (texture) · color · snack · frame (four-cut) · place (a whole mode) · world (background)
  // Spread over 50 levels (user 12-29; it was 30). Games: two to start, one at Lv.2, then one at every third level (user 12-26: button order
  // and levels must follow one rule). Same order as the picker tiles. Textures come every five levels or so, masks at 19 / 30 / 41,
  // level backgrounds every twelve; Blossom Pink stays at 20 (user 12-26). The last job title is at 50 too.
  const LEVELS = {
    1: { game: 'pop cup', emote: 'hello bow cheer love excited curious', acc: 'glasses clover', color: 'original clover', tex: 'clay', snack: 'bungeo samgak melon cookie', place: 'book attend' },
    2: { game: 'card', acc: 'hat scarf', emote: 'flower' },
    3: { cos: 'dealer', place: 'fourcut', frame: 'cream chip sky', emote: 'kiss' },
    4: { color: 'sky', snack: 'cone', acc: 'gift' },
    5: { game: 'link', acc: 'duckling p_heartglass', emote: 'shock' },
    6: { tex: 'fur', cos: 'n_cactus', acc: 'kf94Mask' },
    7: { cos: 't_runner', snack: 'daifuku', acc: 'magnifier sunglasses' },
    8: { game: 'hoop', acc: 'bubbles', emote: 'cry' },
    9: { cos: 'hanbok_boy hanbok_girl', color: 'snow', acc: 'p_lei' },
    10: { tex: 'brick', snack: 'lemon', acc: 'camera' },
    11: { game: 'pang', acc: 'kitten', emote: 'angry' },
    12: { world: 'spring', cos: 'n_sandwich', acc: 'tumbler2_3' },
    13: { cos: 'f_chef', snack: 'goguma', acc: 'fan p_rose' },
    14: { game: 'duel', color: 'cobalt', emote: 'sleep' },
    15: { tex: 'crochet', acc: 'bike', frame: 'berry' },
    16: { acc: 'zh_rat zh_ox zh_tiger zh_rabbit zh_dragon zh_snake zh_horse zh_sheep zh_monkey zh_rooster zh_dog zh_pig', cos: 'n_snail' },
    17: { game: 'russian-blackjack', acc: 'puppy', emote: 'sneeze' },
    18: { cos: 't_seoul', snack: 'chili', acc: 'hammer' },
    19: { mask: 'bongsan', cos: 't_vlog', acc: 'balloons' },
    20: { color: 'blossom', cos: 't_soccer', emote: 'party' },
    21: { tex: 'glass', cos: 'f_bee', acc: 'p_propeller' },
    22: { cos: 'chuseok songpyeon', acc: 'bunny net' },
    23: { cos: 't_taekwondo', acc: 'moto', emote: 'peek' },
    24: { world: 'aqua', cos: 'n_bell', acc: 'p_candy' },
    25: { cos: 't_seonbi t_hanyang', emote: 'dizzy', frame: 'check' },
    26: { tex: 'terrazzo', acc: 'a_pinwheel p_starglass' },
    27: { cos: 't_busan t_fisher', acc: 'p_duck' },
    28: { cos: 'f_berry', acc: 'hedgehog', emote: 'gum' },
    29: { color: 'lavender', acc: 'xylophone p_nest' },
    30: { mask: 'peking', cos: 'liberation', emote: 'hurry' },
    31: { tex: 'jelly', cos: 'n_cloud', acc: 'a_clock' },
    32: { cos: 'ref_qipao ref_hanfu', acc: 'wings' },
    33: { cos: 'jackolantern dracula frankenstein witch zombie ref_mummy' },
    34: { cos: 't_suit', acc: 'p_key', emote: 'roll', frame: 'night' },
    35: { cos: 'ref_pinocchio', acc: 'penguin' },
    36: { world: 'aurora', acc: 'p_umbrella', emote: 'melt' },
    37: { tex: 'holo', cos: 'n_magic' },
    38: { cos: 't_kpop', acc: 'p_tiara' },
    39: { cos: 'ref_nutcracker', acc: 'a_laurel', emote: 'surprisebox' },
    40: { cos: 'n_slot', acc: 'p_cloudride' },
    41: { mask: 'kabuki', emote: 'raincloud' },
    42: { tex: 'chrome', cos: 'n_dj' },
    43: { cos: 'royal_red royal_blue', acc: 'sword' },
    44: { cos: 'ref_panda', emote: 'soul' },
    45: { cos: 't_blossom', acc: 'p_glasswing' },
    46: { cos: 'furisode_kimono mens_yukata' },
    47: { tex: 'galaxy', cos: 'n_disco' },
    48: { world: 'moon', cos: 'f_astro' },
    49: { cos: 'ref_pan n_star', acc: 'p_ufo' },
    50: { acc: 'dragon a_trophy', color: 'vip', cos: 'n_frost' }
  };
  const TOP = 50, FLAT = 30, need0 = (n) => Math.round((100 + 30 * (n - 1) + 3 * (n - 1) * (n - 1)) / 10) * 10;
  // Affection points from level n to n + 1: 100 at Lv.1, 610 at Lv.10, 1,750 at Lv.20, level from Lv.30 on (kept when the plan grew to 50: the pace
  // up to 30 was fine for the user, and no saved percentage changes its meaning).
  // Old: 100 at every level, so steady petting (3.6 points a second, no cap: user decision) opened everything in 6.5 minutes.
  const need = (n) => need0(Math.min(FLAT, Math.max(1, n)));
  const TITLES = [[1, '신입사원'], [5, '사원'], [10, '주임'], [15, '대리'], [20, '과장'], [25, '차장'], [30, '부장'], [40, '이사'], [50, '명예 홍보대사']];
  const title = (level) => TITLES.reduce((name, [at, t]) => (level >= at ? t : name), '');

  const items = [], at = {};
  Object.keys(LEVELS).forEach((lv) => Object.entries(LEVELS[lv]).forEach(([kind, ids]) => ids.split(' ').forEach((id) => {
    items.push({ kind, id, level: +lv }); at[kind + ':' + id] = +lv;
  })));
  const levelOf = (kind, id) => at[kind + ':' + id] || 1;
  // Buttons in the order of this table (user 12-26: emotes and snacks stand in the order they unlock). Fixed places: a tile does not
  // jump when it opens. Not listed here (the golden snack, a collection reward) = last.
  const rank = new Map(items.map((x, i) => [x.kind + ':' + x.id, i]));
  const inOrder = (kind, defs) => { const r = (d) => (rank.has(kind + ':' + d.id) ? rank.get(kind + ':' + d.id) : items.length); return defs.slice().sort((a, b) => r(a) - r(b)); };

  // The levels before this plan. A save from then keeps everything its level had opened (progress field `legacyLevel`):
  // nobody loses a game or an outfit to the new table.
  const OLD_GAMES = { duel: 6, hoop: 6, link: 6, pang: 10, 'russian-blackjack': 10 };
  const OLD_COSTUMES = [[4, 'dealer'], [8, 'f_'], [12, 't_'], [14, 'dracula|frankenstein|jackolantern|zombie|witch|ref_mummy'], [15, 'ref_pan|ref_panda|ref_pinocchio|ref_nutcracker']];
  const LATER = /^[anp]_/; // the 쇼타임 set and the props that began as attendance gifts came after this plan: an old save opens it by level like everyone else
  function oldLevel(kind, id) {
    if (LATER.test(id)) return Infinity;
    switch (kind) {
      case 'game': return OLD_GAMES[id] || 1;
      case 'cos': { const hit = OLD_COSTUMES.find(([, names]) => names.split('|').some((n) => (n.endsWith('_') ? id.startsWith(n) : id === n))); return hit ? hit[0] : 10; }
      case 'acc': return id.startsWith('zh_') ? 9 : 5;
      case 'world': return Infinity; // level backgrounds came after this plan too
      case 'mask': return 5;
      case 'emote': case 'frame': case 'place': return 3;
      case 'tex': return ['jelly', 'holo', 'chrome', 'galaxy'].includes(id) ? 13 : id === 'clay' ? 1 : 6;
      case 'color': return id === 'original' ? 1 : 7;
      default: return 1; // snacks
    }
  }
  const VERSION = 2;
  // level reached under the old table; 0 = started with this one
  function legacyOf(save) {
    if (!save) return 0;
    const n = Math.floor(Number(save.unlockPlan === VERSION ? save.legacyLevel : save.level));
    return Number.isFinite(n) ? Math.max(0, Math.min(9999, n)) : 0;
  }
  // Items raised to a higher level after this plan went live, with the level they had: whoever had reached that keeps them. To raise
  // another one, change LEVELS and add a line here. Not a new VERSION: older pages would read such a save as a pre-plan one and open too much.
  // The spread to 50 (12-29) is NOT listed on purpose: in the test period items may lock again (user), levels and scores stay.
  const MOVED = { 'color:blossom': 2, 'game:pang': 7, 'game:duel': 9 }; // 2 -> 20, 7 -> 8, 9 -> 10 (user 12-26)
  // Progress field `keptOpen`, { item: true | false }: decided once per item, by the level of the last save before the move.
  function keptOf(save) {
    const plan = !!save && save.unlockPlan === VERSION, was = (plan && save.keptOpen) || {}, kept = {};
    Object.keys(MOVED).forEach((k) => { kept[k] = typeof was[k] === 'boolean' ? was[k] : plan && Number(save.level) >= MOVED[k]; });
    return kept;
  }
  const isOpen = (kind, id, level, legacy, kept = {}) => level >= levelOf(kind, id) || (legacy > 0 && legacy >= oldLevel(kind, id)) || kept[kind + ':' + id] === true;
  return { VERSION, LEVELS, TOP, TITLES, items, need, title, levelOf, inOrder, oldLevel, legacyOf, keptOf, isOpen };
})();
