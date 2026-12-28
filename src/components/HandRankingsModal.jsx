import React from 'react';
import { X } from 'lucide-react';
import PlayingCard from './PlayingCard.jsx';

const RANK_EXAMPLES = [
  {
    zh: '皇家同花顺',
    en: 'Royal Flush',
    chips: 150,
    mult: 12,
    desc: '同花色 A-K-Q-J-10，最强牌型',
    cards: [
      { rank: 14, suit: 'spades' },
      { rank: 13, suit: 'spades' },
      { rank: 12, suit: 'spades' },
      { rank: 11, suit: 'spades' },
      { rank: 10, suit: 'spades' },
    ],
  },
  {
    zh: '同花顺',
    en: 'Straight Flush',
    chips: 100,
    mult: 8,
    desc: '同花色的连续五张牌',
    cards: [
      { rank: 9, suit: 'hearts' },
      { rank: 8, suit: 'hearts' },
      { rank: 7, suit: 'hearts' },
      { rank: 6, suit: 'hearts' },
      { rank: 5, suit: 'hearts' },
    ],
  },
  {
    zh: '四条',
    en: 'Four of a Kind',
    chips: 60,
    mult: 7,
    desc: '四张相同点数 + 一张踢脚牌',
    cards: [
      { rank: 14, suit: 'spades' },
      { rank: 14, suit: 'hearts' },
      { rank: 14, suit: 'diamonds' },
      { rank: 14, suit: 'clubs' },
      { rank: 13, suit: 'hearts' },
    ],
  },
  {
    zh: '葫芦',
    en: 'Full House',
    chips: 40,
    mult: 4,
    desc: '三条加一对',
    cards: [
      { rank: 13, suit: 'spades' },
      { rank: 13, suit: 'hearts' },
      { rank: 13, suit: 'diamonds' },
      { rank: 10, suit: 'clubs' },
      { rank: 10, suit: 'spades' },
    ],
  },
  {
    zh: '同花',
    en: 'Flush',
    chips: 35,
    mult: 4,
    desc: '五张花色相同但不连续',
    cards: [
      { rank: 14, suit: 'diamonds' },
      { rank: 11, suit: 'diamonds' },
      { rank: 8, suit: 'diamonds' },
      { rank: 5, suit: 'diamonds' },
      { rank: 2, suit: 'diamonds' },
    ],
  },
  {
    zh: '顺子',
    en: 'Straight',
    chips: 30,
    mult: 4,
    desc: '五张连续点数，花色不同（A-2-3-4-5 最小）',
    cards: [
      { rank: 10, suit: 'spades' },
      { rank: 9, suit: 'hearts' },
      { rank: 8, suit: 'clubs' },
      { rank: 7, suit: 'diamonds' },
      { rank: 6, suit: 'spades' },
    ],
  },
  {
    zh: '三条',
    en: 'Three of a Kind',
    chips: 30,
    mult: 3,
    desc: '三张相同点数 + 两张散牌',
    cards: [
      { rank: 12, suit: 'spades' },
      { rank: 12, suit: 'hearts' },
      { rank: 12, suit: 'clubs' },
      { rank: 9, suit: 'diamonds' },
      { rank: 4, suit: 'spades' },
    ],
  },
  {
    zh: '两对',
    en: 'Two Pair',
    chips: 20,
    mult: 2,
    desc: '两组不同点数的对子',
    cards: [
      { rank: 11, suit: 'hearts' },
      { rank: 11, suit: 'clubs' },
      { rank: 7, suit: 'diamonds' },
      { rank: 7, suit: 'spades' },
      { rank: 14, suit: 'clubs' },
    ],
  },
  {
    zh: '一对',
    en: 'One Pair',
    chips: 10,
    mult: 2,
    desc: '两张相同点数 + 三张踢脚牌',
    cards: [
      { rank: 14, suit: 'hearts' },
      { rank: 14, suit: 'clubs' },
      { rank: 10, suit: 'diamonds' },
      { rank: 6, suit: 'spades' },
      { rank: 2, suit: 'hearts' },
    ],
  },
  {
    zh: '高牌',
    en: 'High Card',
    chips: 5,
    mult: 1,
    desc: '无法组成以上牌型，比最大点数',
    cards: [
      { rank: 14, suit: 'spades' },
      { rank: 12, suit: 'diamonds' },
      { rank: 9, suit: 'clubs' },
      { rank: 5, suit: 'hearts' },
      { rank: 2, suit: 'spades' },
    ],
  },
];

export default function HandRankingsModal({ onClose, fourColor }) {
  return (
    <div className="balatro-modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="balatro-modal balatro-modal--wide" onClick={(e) => e.stopPropagation()}>
        <div className="balatro-modal-header">
          <div>
            <h2 className="pixel-title">德州牌型大小 · POKER HANDS</h2>
            <p className="modal-subtitle">从 2 张底牌 + 5 张公共牌中组合出最强的 5 张牌</p>
          </div>
          <button type="button" className="btn-arcade btn-arcade--dark btn-icon" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="rankings-list">
          {RANK_EXAMPLES.map((item, idx) => (
            <div className="ranking-row" key={item.en}>
              <div className="ranking-info">
                <div className="ranking-title-row">
                  <span className="ranking-index">#{idx + 1}</span>
                  <strong>{item.zh}</strong>
                  <span className="ranking-en">{item.en}</span>
                </div>
                <p className="ranking-desc">{item.desc}</p>
              </div>
              <div className="ranking-cards">
                {item.cards.map((card, cIdx) => (
                  <PlayingCard
                    key={`${item.en}_${cIdx}`}
                    card={card}
                    size="xs"
                    fourColor={fourColor}
                    interactive={false}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
