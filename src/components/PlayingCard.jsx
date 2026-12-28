import React, { useState } from 'react';

const RANK_TEXT = {
  2: '2',
  3: '3',
  4: '4',
  5: '5',
  6: '6',
  7: '7',
  8: '8',
  9: '9',
  10: '10',
  11: 'J',
  12: 'Q',
  13: 'K',
  14: 'A',
};

const SUIT_GLYPH = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
};

const FACE_EMBLEM = {
  11: '♞',
  12: '♛',
  13: '♚',
  14: '★',
};

export default function PlayingCard({
  card = null,
  faceDown = false,
  size = 'md',
  fourColor = true,
  highlighted = false,
  dimmed = false,
  swayIndex = 0,
  interactive = true,
  dealDelay = 0,
}) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });

  const handleMouseMove = (e) => {
    if (!interactive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 18,
      ry: (px - 0.5) * 20,
      gx: px * 100,
      gy: py * 100,
    });
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });
  };

  if (faceDown || !card) {
    return (
      <div
        className={`balatro-card balatro-card--${size} balatro-card--back ${dimmed ? 'is-dimmed' : ''}`}
        style={{
          '--sway-delay': `${swayIndex * 0.45}s`,
          '--deal-delay': `${dealDelay}ms`,
        }}
      >
        <div className="card-back-frame">
          <div className="card-back-pattern" />
          <div className="card-back-medallion">J</div>
        </div>
      </div>
    );
  }

  const rankLabel = card.label || RANK_TEXT[card.rank] || '?';
  const suitSymbol = SUIT_GLYPH[card.suit] || '♠';
  const isFace = card.rank >= 11;

  let suitColorClass = 'suit-spades';
  if (card.suit === 'hearts') suitColorClass = 'suit-hearts';
  else if (card.suit === 'diamonds') suitColorClass = fourColor ? 'suit-diamonds-4c' : 'suit-hearts';
  else if (card.suit === 'clubs') suitColorClass = fourColor ? 'suit-clubs-4c' : 'suit-spades';

  return (
    <div
      className={`balatro-card balatro-card--${size} ${suitColorClass} ${
        highlighted ? 'is-winner' : ''
      } ${dimmed ? 'is-dimmed' : ''} ${interactive ? 'is-interactive' : ''}`}
      style={{
        '--sway-delay': `${swayIndex * 0.5}s`,
        '--deal-delay': `${dealDelay}ms`,
        '--rx': `${tilt.rx}deg`,
        '--ry': `${tilt.ry}deg`,
        '--gx': `${tilt.gx}%`,
        '--gy': `${tilt.gy}%`,
      }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      <div className="card-inner">
        <div className="card-corner card-corner--tl">
          <span className="card-rank">{rankLabel}</span>
          <span className="card-pip-sm">{suitSymbol}</span>
        </div>

        <div className="card-center">
          {isFace && <span className="card-face-crown">{FACE_EMBLEM[card.rank]}</span>}
          <span className="card-pip-lg">{suitSymbol}</span>
        </div>

        <div className="card-corner card-corner--br">
          <span className="card-rank">{rankLabel}</span>
          <span className="card-pip-sm">{suitSymbol}</span>
        </div>

        <div className="card-foil-glare" />
      </div>
    </div>
  );
}
