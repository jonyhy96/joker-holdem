import React from 'react';

export default function SwirlBackground({ heat = 0, crtEnabled = false }) {
  const heatOpacity = Math.max(0, Math.min(1, Number(heat) || 0));

  return (
    <div className="swirl-backdrop" aria-hidden="true">
      <div className="backdrop-photo" />
      <div
        className="backdrop-heat-glow"
        style={{ opacity: (heatOpacity * 0.65).toFixed(2) }}
      />
      <div className="backdrop-vignette" />
      {crtEnabled && <div className="crt-overlay" />}
    </div>
  );
}
