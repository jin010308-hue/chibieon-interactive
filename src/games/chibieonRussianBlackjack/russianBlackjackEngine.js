(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.ChibieonRussianBlackjackEngine = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  const SUITS = [
    { key: 'spades', symbol: '♠', color: 'black' },
    { key: 'hearts', symbol: '♥', color: 'red' },
    { key: 'diamonds', symbol: '♦', color: 'red' },
    { key: 'clubs', symbol: '♣', color: 'black' }
  ];
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

  function createDeck() {
    const deck = [];
    SUITS.forEach((suit) => RANKS.forEach((rank) => {
      deck.push({
        id: suit.key + '-' + rank,
        rank,
        suit: suit.symbol,
        suitKey: suit.key,
        color: suit.color
      });
    }));
    return deck;
  }

  function shuffle(deck, random) {
    const out = deck.slice();
    const rng = typeof random === 'function' ? random : Math.random;
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function drawCard(deck) {
    if (!Array.isArray(deck) || deck.length === 0) throw new Error('The blackjack deck is empty.');
    return deck.pop();
  }

  function rankValue(rank) {
    if (rank === 'A') return 11;
    if (rank === 'K' || rank === 'Q' || rank === 'J') return 10;
    const n = Number(rank);
    return Number.isFinite(n) && n >= 2 && n <= 10 ? n : 0;
  }

  function scoreHand(cards) {
    const hand = Array.isArray(cards) ? cards : [];
    let total = 0;
    let aces = 0;
    hand.forEach((card) => {
      const value = rankValue(card && card.rank);
      total += value;
      if (card && card.rank === 'A') aces++;
    });
    while (total > 21 && aces > 0) {
      total -= 10;
      aces--;
    }
    return {
      total,
      bust: total > 21,
      soft: aces > 0,
      blackjack: hand.length === 2 && total === 21
    };
  }

  function dealerShouldHit(cards) {
    return scoreHand(cards).total < 17;
  }

  function createRound(random) {
    const deck = shuffle(createDeck(), random);
    return {
      deck,
      player: [drawCard(deck), drawCard(deck)],
      dealer: [drawCard(deck), drawCard(deck)],
      bet: 100
    };
  }

  function exchangeWithDealerHole(playerCards, dealerCards, playerCardIndex) {
    if (!Array.isArray(playerCards) || !Array.isArray(dealerCards) ||
        dealerCards.length < 2 || !Number.isInteger(playerCardIndex) ||
        playerCardIndex < 0 || playerCardIndex >= playerCards.length) {
      throw new RangeError('Choose a valid player card to exchange.');
    }
    const exchanged = {
      playerCard: playerCards[playerCardIndex],
      dealerHoleCard: dealerCards[1]
    };
    playerCards[playerCardIndex] = exchanged.dealerHoleCard;
    dealerCards[1] = exchanged.playerCard;
    return exchanged;
  }

  function doubleBet(bet) {
    const amount = Number(bet);
    if (!Number.isFinite(amount) || amount <= 0) throw new RangeError('Bet must be positive.');
    return amount * 2;
  }

  // Double up: one more card, but a card that takes the hand over 21 is thrown away; the price is that a tie loses (settle below).
  // With a plain extra card doubling lost chips on every total (-0.7 to -1.5 bets), so nobody had a reason to pick it. Now the
  // best last move depends on the hand: swap up to 18, double on 19-20, stay on 21 (or to risk only one bet).
  function doubleDraw(playerCards, deck) {
    const card = drawCard(deck);
    playerCards.push(card);
    if (!scoreHand(playerCards).bust) return { card, burned: false };
    playerCards.pop();
    return { card, burned: true };
  }

  function settle(playerCards, dealerCards, doubled) {
    const player = scoreHand(playerCards);
    const dealer = scoreHand(dealerCards);
    let result = 'draw';
    if (player.bust) result = 'lose';
    else if (dealer.bust) result = 'win';
    else if (player.total > dealer.total) result = 'win';
    else if (player.total < dealer.total || doubled) result = 'lose';
    return { result, player, dealer };
  }

  return Object.freeze({
    SUITS: SUITS.map((s) => Object.freeze(Object.assign({}, s))),
    RANKS: RANKS.slice(),
    createDeck,
    shuffle,
    drawCard,
    rankValue,
    scoreHand,
    dealerShouldHit,
    createRound,
    exchangeWithDealerHole,
    doubleBet,
    doubleDraw,
    settle
  });
});
