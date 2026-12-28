/* Which level opens what, how much affection a level needs, and the job titles (user 12-26: unlocks across all content so that
   people want to keep levelling up). Data only: index.html and pang.html both load it, and index.html draws it (level-journey.js).
   Everything NOT listed here is open from the start on purpose: AR, the studio and the three halls, badge, touch modes, stamps, the walk.
   Secret costumes are earned at the stores, never by level. */
(typeof window === 'undefined' ? module.exports : window).LevelPlan = (() => { // api/carry.js reads the same table on the server
  'use strict';
  // One line per level; a new item must be added to a line (guard "해금표"), or it is simply open from the start.
  // Kinds: game · cos (costume) · acc (prop, pet) · mask (family of 8) · emote · tex (texture) · color · snack · frame (four-cut) · place (a whole mode) · world (background)
  // Games: two to start, then one at every even level (user 12-26: button order and levels must follow one rule). Same order as the picker tiles.
  const LEVELS = {
    1: { game: 'pop cup', emote: 'hello bow cheer love excited curious', acc: 'glasses clover', color: 'original clover', tex: 'clay', snack: 'bungeo samgak melon cookie', place: 'book attend' },
    2: { game: 'card', acc: 'hat scarf' },
    3: { cos: 'dealer', place: 'fourcut', frame: 'cream chip sky', emote: 'flower kiss shock', acc: 'magnifier p_heartglass' },
    4: { game: 'link', color: 'sky', snack: 'cone daifuku', acc: 'gift kf94Mask' },
    5: { acc: 'duckling bubbles sunglasses p_lei', tex: 'fur', cos: 'n_cactus' },
    6: { game: 'hoop', cos: 't_runner', emote: 'cry angry sleep', snack: 'lemon', acc: 'camera tumbler2_3' },
    7: { tex: 'brick', color: 'snow', acc: 'fan p_rose', cos: 'n_sandwich' },
    8: { game: 'pang', acc: 'kitten', cos: 'hanbok_boy hanbok_girl', snack: 'goguma', world: 'spring' },
    9: { cos: 'f_chef', emote: 'sneeze party peek', frame: 'berry', acc: 'hammer balloons p_propeller' },
    10: { game: 'duel', acc: 'zh_rat zh_ox zh_tiger zh_rabbit zh_dragon zh_snake zh_horse zh_sheep zh_monkey zh_rooster zh_dog zh_pig net', cos: 't_seoul', snack: 'chili' },
    11: { acc: 'puppy bike p_candy', tex: 'crochet', cos: 'n_snail' },
    12: { game: 'russian-blackjack', cos: 't_vlog t_soccer', color: 'cobalt' },
    13: { mask: 'bongsan', cos: 'f_bee', emote: 'dizzy gum hurry', acc: 'p_starglass' },
    14: { tex: 'glass', cos: 'chuseok songpyeon', acc: 'xylophone p_nest', frame: 'check' },
    15: { acc: 'bunny', cos: 't_taekwondo t_seonbi t_hanyang', world: 'aqua' },
    16: { tex: 'terrazzo', cos: 'f_berry n_bell', acc: 'moto' },
    17: { cos: 'liberation t_busan t_fisher', color: 'lavender', emote: 'roll melt', acc: 'p_duck' },
    18: { mask: 'peking', acc: 'hedgehog', cos: 'n_cloud' },
    19: { tex: 'jelly', cos: 'ref_qipao ref_hanfu', frame: 'night', acc: 'p_key' },
    20: { color: 'blossom', cos: 'jackolantern dracula frankenstein witch zombie ref_mummy', acc: 'wings' },
    21: { tex: 'holo', cos: 't_suit', emote: 'surprisebox raincloud' },
    22: { acc: 'penguin p_umbrella', cos: 'ref_pinocchio n_magic', world: 'aurora' },
    23: { mask: 'kabuki', cos: 't_kpop n_slot' },
    24: { tex: 'chrome', cos: 'ref_nutcracker', acc: 'p_tiara' },
    25: { cos: 'royal_red royal_blue n_dj', emote: 'soul', acc: 'p_cloudride' },
    26: { cos: 'ref_panda', acc: 'sword' },
    27: { cos: 'furisode_kimono mens_yukata t_blossom' },
    28: { tex: 'galaxy', acc: 'p_glasswing', cos: 'n_disco' },
    29: { cos: 'ref_pan f_astro n_star', world: 'moon' },
    30: { acc: 'dragon p_ufo', color: 'vip', cos: 'n_frost' }
  };
  const TOP = 30, need0 = (n) => Math.round((100 + 30 * (n - 1) + 3 * (n - 1) * (n - 1)) / 10) * 10;
  // Affection points from level n to n + 1: 100 at Lv.1, 610 at Lv.10, 1,750 at Lv.20, level from Lv.30 on.
  // Old: 100 at every level, so steady petting (3.6 points a second, no cap: user decision) opened everything in 6.5 minutes.
  const need = (n) => need0(Math.min(TOP, Math.max(1, n)));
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
  const LATER = /^[np]_/; // the 쇼타임 set came after this plan: an old save opens it by level like everyone else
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
