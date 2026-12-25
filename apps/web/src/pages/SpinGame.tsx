import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Maximize2, Shield } from "lucide-react";
import { bootSpinArena } from "../game/spin/boot";
import "../game/spin/spin.css";

/** Sân khấu Spin Clash 3D - HUD lấy cảm hứng CityDrill, engine 3D giữ nguyên. */
export const SpinStage = ({ showNav = true }: { showNav?: boolean }) => {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!rootRef.current) return;
    const dispose = bootSpinArena(rootRef.current);
    return dispose;
  }, []);

  return (
    <div ref={rootRef} className="spin-root">
      <div id="app">
        <div className="space-backdrop" aria-hidden="true">
          <div className="space-grid" />
          <div className="space-planet" />
        </div>

        <canvas id="arena-canvas" />

        {showNav && (
          <div className="spin-nav">
            <Link to="/">
              <ArrowLeft className="h-3.5 w-3.5" /> Trang chủ
            </Link>
            <Link to="/admin/spin">
              <Shield className="h-3.5 w-3.5" /> Điều khiển
            </Link>
            <Link to="/overlay/spin" target="_blank">
              <Maximize2 className="h-3.5 w-3.5" /> Overlay
            </Link>
          </div>
        )}

        <header className="hud-top">
          <div className="brand-stack">
            <div className="brand">
              <span className="brand-text">Spin Clash</span>
            </div>
            <div className="brand-pills">
              <div className="round-pill waiting" id="round-pill">
                LAST STANDING
              </div>
              <div className="spinning-pill">
                <span id="player-count">0</span> SPINNING
              </div>
              <div className="round-sub" id="round-sub">
                VÒNG 1
              </div>
            </div>
          </div>

          <div className="round-block">
            <div className="round-timer" id="round-timer">
              --:--
            </div>
          </div>

          <div className="status-cluster">
            <span className="conn-dot" id="conn-dot" />
            <span id="conn-text">đang kết nối</span>
          </div>
        </header>

        <div className="left-stack">
          <aside className="leaderboard-panel panel">
            <div className="panel-head">
              <h2>
                <span className="ico">👑</span> TOP SPINNERS
              </h2>
              <span className="count" id="leaderboard-round">
                V1
              </span>
            </div>
            <ol id="leaderboard-list" className="leaderboard-list" />
          </aside>

          <aside className="players-panel panel">
            <div className="panel-head">
              <h2>
                <span className="ico">💜</span> MOST HP
              </h2>
            </div>
            <div id="players-list" className="players-list" />
          </aside>
        </div>

        <div className="gift-feed" id="gift-feed" />

        <div className="center-banner" id="center-banner">
          <div className="banner-main" id="banner-main" />
          <div className="banner-sub" id="banner-sub" />
        </div>

        <footer className="hud-bottom">
          <div className="phase-line" id="phase-line">
            Kết nối đấu trường...
          </div>
        </footer>
      </div>
    </div>
  );
};

export const SpinGamePage = () => <SpinStage />;

