import assert from 'node:assert/strict';
import {
  INITIAL_TIMEBANK_CARDS,
  TIMEBANK_BONUS_MS,
  TURN_DURATION_MS,
  applyPlayerAction,
  applyTimebankCard,
  applyTurnTimeout,
  applyWinnerDiceRoll,
  applyWishCard,
  calculateSidePots,
  evaluateHand,
  getTotalWishCards,
  startNewHand,
} from '../shared/pokerEngine.js';

function c(rank, suit) {
  return { id: `${rank}_${suit}`, rank, suit, label: String(rank) };
}

// 1. Hand Evaluator Tests
{
  const royal = evaluateHand([
    c(14, 'spades'),
    c(13, 'spades'),
    c(12, 'spades'),
    c(11, 'spades'),
    c(10, 'spades'),
    c(2, 'hearts'),
    c(3, 'clubs'),
  ]);
  assert.equal(royal.rank, 9, 'Royal Flush expected');

  const wheelSF = evaluateHand([
    c(14, 'hearts'),
    c(2, 'hearts'),
    c(3, 'hearts'),
    c(4, 'hearts'),
    c(5, 'hearts'),
    c(13, 'clubs'),
    c(12, 'diamonds'),
  ]);
  assert.equal(wheelSF.rank, 8, 'Wheel Straight Flush expected');
  assert.ok(royal.score > wheelSF.score);

  const quads = evaluateHand([
    c(9, 'spades'),
    c(9, 'hearts'),
    c(9, 'diamonds'),
    c(9, 'clubs'),
    c(14, 'spades'),
    c(4, 'hearts'),
    c(2, 'clubs'),
  ]);
  assert.equal(quads.rank, 7, 'Four of a Kind expected');

  const fullHouse = evaluateHand([
    c(13, 'spades'),
    c(13, 'hearts'),
    c(13, 'diamonds'),
    c(7, 'clubs'),
    c(7, 'spades'),
    c(2, 'hearts'),
    c(4, 'diamonds'),
  ]);
  assert.equal(fullHouse.rank, 6, 'Full House expected');

  const flush = evaluateHand([
    c(14, 'diamonds'),
    c(10, 'diamonds'),
    c(8, 'diamonds'),
    c(5, 'diamonds'),
    c(2, 'diamonds'),
    c(13, 'spades'),
    c(12, 'clubs'),
  ]);
  assert.equal(flush.rank, 5, 'Flush expected');

  const wheelStraight = evaluateHand([
    c(14, 'spades'),
    c(2, 'hearts'),
    c(3, 'diamonds'),
    c(4, 'clubs'),
    c(5, 'spades'),
    c(10, 'hearts'),
    c(9, 'clubs'),
  ]);
  assert.equal(wheelStraight.rank, 4, 'Wheel Straight expected');

  const twoPairA = evaluateHand([
    c(14, 'spades'),
    c(14, 'hearts'),
    c(8, 'diamonds'),
    c(8, 'clubs'),
    c(13, 'spades'),
    c(3, 'hearts'),
    c(2, 'clubs'),
  ]);
  const twoPairB = evaluateHand([
    c(14, 'diamonds'),
    c(14, 'clubs'),
    c(8, 'spades'),
    c(8, 'hearts'),
    c(12, 'spades'),
    c(3, 'diamonds'),
    c(2, 'hearts'),
  ]);
  assert.equal(twoPairA.rank, 2);
  assert.ok(twoPairA.score > twoPairB.score, 'Higher kicker should win');
}

// 2. Side Pot Calculation Test
{
  const pots = calculateSidePots([
    { uid: 'A', totalBet: 100, folded: false, inHand: true },
    { uid: 'B', totalBet: 300, folded: false, inHand: true },
    { uid: 'C', totalBet: 500, folded: false, inHand: true },
    { uid: 'D', totalBet: 200, folded: true, inHand: true },
  ]);
  // Level 100: 4 * 100 = 400 (A, B, C eligible)
  // Level 200: 3 * 100 = 300 (B, C eligible)
  // Level 300: 2 * 100 = 200 (B, C eligible -> merges with previous => 500)
  // Level 500: 1 * 200 = 200 (C eligible)
  assert.equal(pots.length, 3);
  assert.equal(pots[0].amount, 400);
  assert.deepEqual(pots[0].eligibleUids.sort(), ['A', 'B', 'C']);
  assert.equal(pots[1].amount, 500);
  assert.deepEqual(pots[1].eligibleUids.sort(), ['B', 'C']);
  assert.equal(pots[2].amount, 200);
  assert.deepEqual(pots[2].eligibleUids, ['C']);
}

// 3. Full Heads-Up Hand & All-In Runout Test
{
  const baseTable = {
    code: 'TEST01',
    smallBlind: 10,
    bigBlind: 20,
    startingChips: 1000,
    handNumber: 0,
    dealerIndex: -1,
    seats: [
      { uid: 'p1', name: 'Alice', seatIndex: 0, chips: 1000, isBot: false },
      { uid: 'p2', name: 'Bob', seatIndex: 1, chips: 1000, isBot: false },
    ],
    actionLog: [],
  };

  let { table, secret } = startNewHand(baseTable);
  assert.equal(table.status, 'playing');
  assert.equal(table.street, 'preflop');
  assert.equal(table.pot, 30);
  assert.equal(table.activeSeatIndex, 0, 'Heads-up Dealer/SB acts first preflop');

  // Alice shoves all-in, Bob calls -> automatic runout to showdown
  ({ table, secret } = applyPlayerAction(table, secret, 'p1', 'allin'));
  assert.equal(table.activeSeatIndex, 1);
  ({ table, secret } = applyPlayerAction(table, secret, 'p2', 'call'));
  assert.equal(table.status, 'showdown');
  assert.equal(table.communityCards.length, 5);
  const totalChips = table.seats.reduce((acc, s) => acc + s.chips, 0);
  assert.equal(totalChips, 2000, 'Chip conservation must hold');
  assert.ok(table.winners.length >= 1);
}

// 4. Wish Cards (3 per player for whole game, usable anytime during a hand)
{
  const baseTable = {
    code: 'WISH01',
    smallBlind: 10,
    bigBlind: 20,
    startingChips: 2000,
    handNumber: 0,
    dealerIndex: -1,
    seats: [
      { uid: 'p1', name: 'Alice', seatIndex: 0, chips: 2000, isBot: false },
      { uid: 'p2', name: 'Bob', seatIndex: 1, chips: 2000, isBot: false },
    ],
    actionLog: [],
  };

  let { table, secret } = startNewHand(baseTable);
  const p1Seat = table.seats.find((s) => s.uid === 'p1');
  assert.deepEqual(p1Seat.wishCards, { peek_opponent: 1, peek_board: 1, swap_card: 1 });

  // p2 (not even their turn!) can use peek_opponent on p1
  let res = applyWishCard(table, secret, 'p2', 'peek_opponent', { targetUid: 'p1' });
  table = res.table;
  secret = res.secret;
  assert.equal(table.seats.find((s) => s.uid === 'p2').wishCards.peek_opponent, 0);
  assert.ok(
    secret.holeCardsByUid.p1.some((card) => card.id === res.reveal.card.id),
    'Peeked opponent card must match one of p1 hole cards'
  );

  // p1 uses peek_board before swap_card -> must match the first Flop card actually dealt!
  const expectedNextBoardCard = secret.deck[secret.deck.length - 2];
  res = applyWishCard(table, secret, 'p1', 'peek_board');
  table = res.table;
  secret = res.secret;
  assert.equal(res.reveal.card.id, expectedNextBoardCard.id);
  assert.equal(table.seats.find((s) => s.uid === 'p1').wishCards.peek_board, 0);

  // p1 tries to wish for a card already in own hand -> throws without wasting the card!
  const ownCard0 = secret.holeCardsByUid.p1[0];
  assert.throws(() =>
    applyWishCard(table, secret, 'p1', 'swap_card', {
      cardIndex: 0,
      wishSuit: ownCard0.suit,
      wishRank: ownCard0.rank,
    })
  );
  assert.equal(table.seats.find((s) => s.uid === 'p1').wishCards.swap_card, 1);

  // p1 wishes for a specific card sitting in the deck (NOT in p2's hand) -> SUCCEEDS!
  const targetDeckCard = secret.deck[0];
  res = applyWishCard(table, secret, 'p1', 'swap_card', {
    cardIndex: 0,
    wishSuit: targetDeckCard.suit,
    wishRank: targetDeckCard.rank,
  });
  table = res.table;
  secret = res.secret;
  assert.equal(res.reveal.success, true, 'Wish for unheld card must succeed');
  assert.equal(secret.holeCardsByUid.p1[0].id, targetDeckCard.id, 'p1 card 0 must become wished card');
  assert.equal(
    secret.deck.some((card) => card.id === targetDeckCard.id),
    false,
    'Wished card must be removed from remaining deck to prevent duplicates'
  );
  assert.equal(
    secret.deck[secret.deck.length - 2].id,
    expectedNextBoardCard.id,
    'swap_card for non-top card must not invalidate peek_board top-of-deck prediction'
  );

  // p2 wishes for a card currently held by p1 -> FAILS and DESTROYS p2's wish card!
  const p2OldCard0 = secret.holeCardsByUid.p2[0];
  const heldByP1 = secret.holeCardsByUid.p1[1];
  res = applyWishCard(table, secret, 'p2', 'swap_card', {
    cardIndex: 0,
    wishSuit: heldByP1.suit,
    wishRank: heldByP1.rank,
  });
  table = res.table;
  secret = res.secret;
  assert.equal(res.reveal.success, false, 'Wish for opponent-held card must fail');
  assert.equal(secret.holeCardsByUid.p2[0].id, p2OldCard0.id, 'Failed wish must NOT change hole card');
  assert.equal(table.seats.find((s) => s.uid === 'p2').wishCards.swap_card, 0, 'Failed wish card must be destroyed');

  // Cannot use wish card twice
  assert.throws(() =>
    applyWishCard(table, secret, 'p1', 'swap_card', {
      cardIndex: 1,
      wishSuit: 'spades',
      wishRank: 2,
    })
  );

  // Advance to Flop and verify the first community card matches peek_board!
  ({ table, secret } = applyPlayerAction(table, secret, 'p1', 'call'));
  ({ table, secret } = applyPlayerAction(table, secret, 'p2', 'check'));
  assert.equal(table.street, 'flop');
  assert.equal(
    table.communityCards[0].id,
    expectedNextBoardCard.id,
    'First Flop card must match peek_board prediction'
  );

  // Finish hand and start next hand -> used wish cards must NOT refill!
  ({ table, secret } = applyPlayerAction(table, secret, 'p2', 'fold'));
  const nextHand = startNewHand(table);
  const p1Next = nextHand.table.seats.find((s) => s.uid === 'p1');
  assert.deepEqual(
    p1Next.wishCards,
    { peek_opponent: 1, peek_board: 0, swap_card: 0 },
    'Wish cards must NOT refill on subsequent hands'
  );
}

// 5. Max Hands Limit (capped at 32) & Final Match Rankings
{
  const limitedTable = {
    code: 'CAP32',
    smallBlind: 10,
    bigBlind: 20,
    startingChips: 2000,
    maxHands: 2,
    handNumber: 0,
    dealerIndex: -1,
    seats: [
      { uid: 'p1', name: 'Alice', seatIndex: 0, chips: 2000, isBot: false },
      { uid: 'p2', name: 'Bob', seatIndex: 1, chips: 2000, isBot: false },
    ],
    actionLog: [],
  };
  let { table, secret } = startNewHand(limitedTable);
  ({ table, secret } = applyPlayerAction(table, secret, 'p1', 'fold'));
  assert.equal(table.matchFinished, false);

  ({ table, secret } = startNewHand(table));
  ({ table, secret } = applyPlayerAction(table, secret, 'p2', 'fold'));
  assert.equal(table.matchFinished, true, 'Match must finish after reaching maxHands');
  assert.equal(table.matchRankings.length, 2);
  assert.throws(() => startNewHand(table), 'Must not deal past maxHands');
}

// 6. Winner Dice Bonus (Custom Dice, Range/Exact +2 Cards, 3-Card Cap, Gambler 11117 Backlash)
{
  const diceTable = {
    code: 'DICE01',
    smallBlind: 10,
    bigBlind: 20,
    startingChips: 2000,
    maxHands: 16,
    handNumber: 0,
    dealerIndex: -1,
    seats: [
      {
        uid: 'p1',
        name: 'Alice',
        seatIndex: 0,
        chips: 2000,
        isBot: false,
        wishCards: { peek_opponent: 1, peek_board: 0, swap_card: 0 },
      },
      {
        uid: 'p2',
        name: 'Bob',
        seatIndex: 1,
        chips: 2000,
        isBot: false,
        wishCards: { peek_opponent: 1, peek_board: 1, swap_card: 1 },
      },
    ],
    actionLog: [],
  };

  // Hand 1: p1 (SB) raises, p2 folds -> p1 wins with 1 wish card
  let { table, secret } = startNewHand(diceTable);
  ({ table, secret } = applyPlayerAction(table, secret, 'p1', 'call'));
  ({ table, secret } = applyPlayerAction(table, secret, 'p2', 'check'));
  // Now on flop, p2 acts first -> fold
  ({ table, secret } = applyPlayerAction(table, secret, 'p2', 'fold'));
  assert.equal(table.status, 'showdown');
  assert.deepEqual(table.diceBonus.eligibleUids, ['p1']);

  // Non-winner p2 cannot roll
  assert.throws(() => applyWinnerDiceRoll(table, 'p2', 'standard', 'big'));

  // Winner p1 rolls Standard die, guesses exact 6, lands on index 5 (value 6) -> wins +2 cards!
  const exactRes = applyWinnerDiceRoll(table, 'p1', 'standard', 'exact', 6, 5);
  assert.equal(exactRes.result.won, true);
  assert.equal(exactRes.result.rolledValue, 6);
  assert.equal(exactRes.result.drawnCards.length, 2, 'Exact number hit must award 2 cards');
  const p1After = exactRes.table.seats.find((s) => s.uid === 'p1');
  assert.equal(getTotalWishCards(p1After.wishCards), 3, 'p1 total cards should now be 3');

  // Cannot roll twice in same hand
  assert.throws(() => applyWinnerDiceRoll(exactRes.table, 'p1', 'standard', 'small'));

  // Hand 2: p1 wins again while ALREADY at 3/3 cards -> must reject roll due to 3-card cap
  ({ table, secret } = startNewHand(exactRes.table));
  assert.equal(table.diceBonus, null, 'diceBonus must clear when a new hand starts');
  // Test stacked wish card decrement: give p1 2 peek_opponent cards and use 1 -> must leave 1, not 0!
  table.seats.find((s) => s.uid === 'p1').wishCards = { peek_opponent: 2, peek_board: 0, swap_card: 0 };
  ({ table, secret } = applyWishCard(table, secret, 'p1', 'peek_opponent', { targetUid: 'p2' }));
  assert.equal(
    table.seats.find((s) => s.uid === 'p1').wishCards.peek_opponent,
    1,
    'Using a stacked prop card must decrement by 1, not wipe to 0'
  );

  // Set p1 back to 2 cards, let p1 win via p2 fold -> test exact hit clamping at max 3!
  table.seats.find((s) => s.uid === 'p1').wishCards = { peek_opponent: 2, peek_board: 0, swap_card: 0 };
  ({ table, secret } = applyPlayerAction(table, secret, 'p2', 'fold'));
  const cappedRes = applyWinnerDiceRoll(table, 'p1', 'gambler', 'exact', 7, 4); // face index 4 = 7
  assert.equal(cappedRes.result.won, true);
  assert.equal(cappedRes.result.baseReward, 2);
  assert.equal(cappedRes.result.drawnCards.length, 1, 'Reward must be clamped to 3-card cap');
  assert.equal(cappedRes.result.cappedByLimit, true);
  assert.equal(getTotalWishCards(cappedRes.table.seats.find((s) => s.uid === 'p1').wishCards), 3);

  // Hand 3: p2 wins while at 3/3 -> blocked from rolling; if at 2/3 and gambler small rolls 7 -> backlash -1 card!
  ({ table, secret } = startNewHand(cappedRes.table));
  ({ table, secret } = applyPlayerAction(table, secret, 'p1', 'fold'));
  assert.throws(() => applyWinnerDiceRoll(table, 'p2', 'standard', 'big'), 'Winner at 3/3 cards must be blocked');

  table.seats.find((s) => s.uid === 'p2').wishCards = { peek_opponent: 1, peek_board: 1, swap_card: 0 };
  const backlashRes = applyWinnerDiceRoll(table, 'p2', 'gambler', 'small', null, 4); // face 4 = 7!
  assert.equal(backlashRes.result.won, false);
  assert.equal(backlashRes.result.backlash, true);
  assert.ok(backlashRes.result.lostCard, 'Gambler die rolling 7 on small bet must destroy 1 held card');
  assert.equal(getTotalWishCards(backlashRes.table.seats.find((s) => s.uid === 'p2').wishCards), 1);
}

// 7. Side Pot Winner Must NOT Get Dice Bonus (Main Pot Winner ONLY)
{
  const sidePotTable = {
    code: 'MAIN01',
    smallBlind: 10,
    bigBlind: 20,
    startingChips: 500,
    maxHands: 16,
    handNumber: 0,
    dealerIndex: -1,
    seats: [
      {
        uid: 'p1',
        name: 'ShortMain',
        seatIndex: 0,
        chips: 100,
        isBot: false,
        wishCards: { peek_opponent: 0, peek_board: 0, swap_card: 0 },
      },
      {
        uid: 'p2',
        name: 'SideWinner',
        seatIndex: 1,
        chips: 500,
        isBot: false,
        wishCards: { peek_opponent: 0, peek_board: 0, swap_card: 0 },
      },
      {
        uid: 'p3',
        name: 'Loser',
        seatIndex: 2,
        chips: 500,
        isBot: false,
        wishCards: { peek_opponent: 0, peek_board: 0, swap_card: 0 },
      },
    ],
    actionLog: [],
  };

  let { table, secret } = startNewHand(sidePotTable);
  // Rig hole cards and dry rainbow runout so p1 (AA) wins Main Pot and p2 (KK) wins Side Pot over p3 (22)
  secret.holeCardsByUid = {
    p1: [c(14, 'spades'), c(14, 'hearts')],
    p2: [c(13, 'spades'), c(13, 'hearts')],
    p3: [c(2, 'spades'), c(2, 'hearts')],
  };
  // Deck is popped from the end (burn + 3 flop, burn + 1 turn, burn + 1 river = 8 cards needed)
  secret.deck = [
    c(3, 'clubs'),
    c(4, 'diamonds'),
    c(5, 'clubs'), // river
    c(6, 'spades'), // burn
    c(7, 'diamonds'), // turn
    c(8, 'clubs'), // burn
    c(9, 'diamonds'), // flop 3
    c(10, 'clubs'), // flop 2
    c(11, 'hearts'), // flop 1
    c(12, 'clubs'), // burn
  ];

  // Preflop action order for 3-handed: D=p1 (0), SB=p2 (1), BB=p3 (2) -> first actor is p1
  ({ table, secret } = applyPlayerAction(table, secret, 'p1', 'allin'));
  ({ table, secret } = applyPlayerAction(table, secret, 'p2', 'allin'));
  ({ table, secret } = applyPlayerAction(table, secret, 'p3', 'call'));

  assert.equal(table.status, 'showdown');
  assert.equal(table.pots.length, 2, 'Should have Main Pot ($300) and Side Pot ($800)');
  assert.equal(table.pots[0].amount, 300);
  assert.equal(table.pots[1].amount, 800);

  const wMain = table.winners.find((w) => w.uid === 'p1');
  const wSide = table.winners.find((w) => w.uid === 'p2');
  assert.equal(wMain.wonMainPot, true);
  assert.equal(wSide.wonMainPot, false);
  assert.deepEqual(
    table.diceBonus.eligibleUids,
    ['p1'],
    'Only Main Pot winner (p1) may roll dice; Side Pot winner (p2) must be excluded'
  );
  assert.throws(() => applyWinnerDiceRoll(table, 'p2', 'standard', 'big'));
  const mainRoll = applyWinnerDiceRoll(table, 'p1', 'standard', 'small', null, 0);
  assert.equal(mainRoll.result.won, true);
}

// 8. 30s Turn Timer, 5x 15s Timebank Cards, Auto-Timeout & Anti-Cheat Guards
{
  assert.equal(TURN_DURATION_MS, 30_000, 'Default thinking timer must be 30 seconds');
  assert.equal(TIMEBANK_BONUS_MS, 15_000, 'Each timebank card must add 15 seconds');
  assert.equal(INITIAL_TIMEBANK_CARDS, 5, 'Each human player starts with 5 timebank cards');

  const timerTable = {
    code: 'TIME30',
    smallBlind: 10,
    bigBlind: 20,
    startingChips: 2000,
    maxHands: 32,
    handNumber: 0,
    dealerIndex: -1,
    seats: [
      { uid: 'p1', name: 'Alice', seatIndex: 0, chips: 2000, isBot: false },
      { uid: 'p2', name: 'Bob', seatIndex: 1, chips: 2000, isBot: false },
    ],
    actionLog: [],
  };

  let { table, secret } = startNewHand(timerTable, 'p1');
  assert.equal(table.turnDurationMs, 30_000);
  assert.equal(table.lastEvent.actorUid, 'p1', 'deal event must record starterUid to prevent double self SFX');
  assert.equal(table.seats.find((s) => s.uid === 'p1').timebankCards, 5);
  assert.equal(table.seats.find((s) => s.uid === 'p2').timebankCards, 5);

  // Non-active player (p2) cannot use timebank card
  assert.throws(() => applyTimebankCard(table, 'p2'), 'Only active player may use timebank');

  // Active player (p1) uses 1 timebank card -> deadline extends by +15s and count becomes 4
  const prevDeadline = table.turnDeadline;
  const tbRes = applyTimebankCard(table, 'p1', prevDeadline - 10_000);
  table = tbRes.table;
  assert.equal(tbRes.remaining, 4);
  assert.equal(table.turnDeadline, prevDeadline + 15_000);
  assert.equal(table.turnDurationMs, 45_000);
  assert.equal(table.lastEvent.kind, 'timebank');
  assert.equal(table.lastEvent.actorUid, 'p1');

  // Anti-cheat: cannot force timeout before deadline expires
  const earlyTimeout = applyTurnTimeout(table, secret, table.turnDeadline - 5_000);
  assert.equal(earlyTimeout.timedOut, false, 'Early timeout trigger must be rejected');

  // Queue a mid-hand pending rebuy on p1; verify it stays pending during play and flushes at showdown
  table.seats.find((s) => s.uid === 'p1').pendingRebuy = 1000;

  // p1 calls preflop -> now p2 (BB) has toCall === 0 -> timeout must AUTO-CHECK!
  ({ table, secret } = applyPlayerAction(table, secret, 'p1', 'call'));
  const checkTimeout = applyTurnTimeout(table, secret, table.turnDeadline + 500);
  assert.equal(checkTimeout.timedOut, true);
  assert.equal(checkTimeout.action, 'check', 'Timeout with toCall === 0 must auto-check');
  assert.equal(checkTimeout.table.street, 'flop', 'Auto-check from BB preflop must advance to Flop');
  assert.equal(checkTimeout.table.seats.find((s) => s.uid === 'p2').lastAction, '超时过牌');
  assert.equal(checkTimeout.table.lastEvent.isTimeout, true);

  table = checkTimeout.table;
  secret = checkTimeout.secret;

  // On Flop, p2 bets $40 -> p1 faces toCall === 40 -> timeout must AUTO-FOLD and flush pendingRebuy!
  ({ table, secret } = applyPlayerAction(table, secret, 'p2', 'raise', 40));
  const p1ChipsBeforeFold = table.seats.find((s) => s.uid === 'p1').chips;
  const foldTimeout = applyTurnTimeout(table, secret, table.turnDeadline + 500);
  assert.equal(foldTimeout.timedOut, true);
  assert.equal(foldTimeout.action, 'fold', 'Timeout facing a bet must auto-fold');
  assert.equal(foldTimeout.table.status, 'showdown');
  assert.ok(foldTimeout.table.showdownAt > 0, 'showdownAt must be recorded for inter-hand cooldown');
  assert.equal(foldTimeout.table.turnDeadline, 0);
  const p1AfterShowdown = foldTimeout.table.seats.find((s) => s.uid === 'p1');
  assert.equal(p1AfterShowdown.lastAction, '超时弃牌');
  assert.equal(p1AfterShowdown.pendingRebuy, 0, 'pendingRebuy must flush on settlement');
  assert.equal(p1AfterShowdown.chips, p1ChipsBeforeFold + 1000, 'Queued rebuy chips must credit after hand settles');

  // Next hand must preserve p1's remaining 4 timebank cards (no free refill between hands!)
  const nextHandRes = startNewHand(foldTimeout.table, 'p2');
  assert.equal(
    nextHandRes.table.seats.find((s) => s.uid === 'p1').timebankCards,
    4,
    'Timebank cards must persist across hands in the same match'
  );

  // Depleting all timebank cards blocks further usage
  nextHandRes.table.seats.find((s) => s.uid === 'p2').timebankCards = 0;
  const activeNextUid = nextHandRes.table.seats.find(
    (s) => s.seatIndex === nextHandRes.table.activeSeatIndex
  ).uid;
  if (activeNextUid === 'p2') {
    assert.throws(() => applyTimebankCard(nextHandRes.table, 'p2'));
  }

  // Duplicate peek_opponent anti-waste guard: give p1 3 peek cards, peeking p2 a 3rd time must throw
  let tPeek = nextHandRes.table;
  let sPeek = nextHandRes.secret;
  tPeek.seats.find((s) => s.uid === 'p1').wishCards = { peek_opponent: 3, peek_board: 0, swap_card: 0 };
  ({ table: tPeek, secret: sPeek } = applyWishCard(tPeek, sPeek, 'p1', 'peek_opponent', { targetUid: 'p2' }));
  ({ table: tPeek, secret: sPeek } = applyWishCard(tPeek, sPeek, 'p1', 'peek_opponent', { targetUid: 'p2' }));
  assert.throws(
    () => applyWishCard(tPeek, sPeek, 'p1', 'peek_opponent', { targetUid: 'p2' }),
    'Peeking an opponent whose 2 hole cards are already revealed must fail without wasting card'
  );
  assert.equal(tPeek.seats.find((s) => s.uid === 'p1').wishCards.peek_opponent, 1);
}

console.log('All Texas Holdem engine tests passed!');
