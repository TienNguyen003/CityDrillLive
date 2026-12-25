import { lazy, Suspense } from "react";
import { Outlet, Route, Routes } from "react-router-dom";
import { TIKPLAY_GAME_IDS } from "@vlg/shared";
import { SiteHeader } from "./components/layout/SiteHeader";
import { SiteFooter } from "./components/layout/SiteFooter";
import { HomePage } from "./pages/Home";
import { NotFoundPage } from "./pages/NotFound";

const BattleGamePage = lazy(() => import("./pages/BattleGame").then((m) => ({ default: m.BattleGamePage })));
const DrillGamePage = lazy(() => import("./pages/DrillGame").then((m) => ({ default: m.DrillGamePage })));
const TerritoryGamePage = lazy(() => import("./pages/TerritoryGame").then((m) => ({ default: m.TerritoryGamePage })));
const HubStagePage = lazy(() => import("./pages/HubStage").then((m) => ({ default: m.HubStagePage })));
const SpinGamePage = lazy(() => import("./pages/SpinGame").then((m) => ({ default: m.SpinGamePage })));
const MiniWorldGamePage = lazy(() => import("./pages/MiniWorldGame").then((m) => ({ default: m.MiniWorldGamePage })));
const TikPlayGamePage = lazy(() => import("./pages/TikPlayGame").then((m) => ({ default: m.TikPlayGamePage })));
const BattleOverlay = lazy(() => import("./pages/overlays/BattleOverlay").then((m) => ({ default: m.BattleOverlay })));
const DrillOverlay = lazy(() => import("./pages/overlays/DrillOverlay").then((m) => ({ default: m.DrillOverlay })));
const TerritoryOverlay = lazy(() => import("./pages/overlays/TerritoryOverlay").then((m) => ({ default: m.TerritoryOverlay })));
const HubOverlay = lazy(() => import("./pages/overlays/HubOverlay").then((m) => ({ default: m.HubOverlay })));
const SpinOverlay = lazy(() => import("./pages/overlays/SpinOverlay").then((m) => ({ default: m.SpinOverlay })));
const TikPlayOverlay = lazy(() => import("./pages/overlays/TikPlayOverlay").then((m) => ({ default: m.TikPlayOverlay })));
const AdminLogin = lazy(() => import("./pages/admin/AdminLogin").then((m) => ({ default: m.AdminLogin })));
const AdminLayout = lazy(() => import("./pages/admin/AdminLayout").then((m) => ({ default: m.AdminLayout })));
const AdminOverview = lazy(() => import("./pages/admin/AdminOverview").then((m) => ({ default: m.AdminOverview })));
const AdminBattle = lazy(() => import("./pages/admin/AdminBattle").then((m) => ({ default: m.AdminBattle })));
const AdminHub = lazy(() => import("./pages/admin/AdminHub").then((m) => ({ default: m.AdminHub })));
const AdminSpin = lazy(() => import("./pages/admin/AdminSpin").then((m) => ({ default: m.AdminSpin })));
const AdminMiniWorld = lazy(() => import("./pages/admin/AdminMiniWorld").then((m) => ({ default: m.AdminMiniWorld })));
const AdminTikPlayGame = lazy(() => import("./pages/admin/AdminTikPlay").then((m) => ({ default: m.AdminTikPlayGame })));
const AdminProvinces = lazy(() => import("./pages/admin/AdminProvinces").then((m) => ({ default: m.AdminProvinces })));
const AdminContent = lazy(() => import("./pages/admin/AdminContent").then((m) => ({ default: m.AdminContent })));
const AdminGifts = lazy(() => import("./pages/admin/AdminGifts").then((m) => ({ default: m.AdminGifts })));
const AdminDrill = lazy(() => import("./pages/admin/AdminDrill").then((m) => ({ default: m.AdminDrill })));
const AdminConnections = lazy(() => import("./pages/admin/AdminConnections").then((m) => ({ default: m.AdminConnections })));
const AdminOverlays = lazy(() => import("./pages/admin/AdminOverlays").then((m) => ({ default: m.AdminOverlays })));
const AdminHistory = lazy(() => import("./pages/admin/AdminHistory").then((m) => ({ default: m.AdminHistory })));
const AdminSettings = lazy(() => import("./pages/admin/AdminSettings").then((m) => ({ default: m.AdminSettings })));
const AdminDetective = lazy(() => import("./pages/admin/AdminDetective").then((m) => ({ default: m.AdminDetective })));

const DetectiveHomePage = lazy(() => import("./pages/detective/DetectiveHome").then((m) => ({ default: m.DetectiveHomePage })));
const CaseLibraryPage = lazy(() => import("./pages/detective/CaseLibrary").then((m) => ({ default: m.CaseLibraryPage })));
const CaseDetailPage = lazy(() => import("./pages/detective/CaseDetail").then((m) => ({ default: m.CaseDetailPage })));
const InvestigationWorkspacePage = lazy(() => import("./pages/detective/InvestigationWorkspace").then((m) => ({ default: m.InvestigationWorkspacePage })));
const CaseVerdictPage = lazy(() => import("./pages/detective/CaseVerdict").then((m) => ({ default: m.CaseVerdictPage })));
const DetectiveProfilePage = lazy(() => import("./pages/detective/DetectiveProfile").then((m) => ({ default: m.DetectiveProfilePage })));
const DetectiveLeaderboardPage = lazy(() => import("./pages/detective/DetectiveLeaderboard").then((m) => ({ default: m.DetectiveLeaderboardPage })));

const PublicLayout = () => (
  <div className="flex min-h-screen flex-col">
    <SiteHeader />
    <main className="flex-1">
      <Outlet />
    </main>
    <SiteFooter />
  </div>
);

const RouteFallback = () => (
  <div className="flex min-h-screen items-center justify-center">
    <span className="h-9 w-9 animate-spin rounded-full border-2 border-gold-400/25 border-t-gold-400" />
  </div>
);

export default function App() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/battle" element={<BattleGamePage />} />
        <Route path="/drill" element={<DrillGamePage />} />
        <Route path="/territory" element={<TerritoryGamePage />} />
        <Route path="/hub" element={<HubStagePage />} />
        <Route path="/spin" element={<SpinGamePage />} />
        <Route path="/miniworld" element={<MiniWorldGamePage />} />
        {/* Mỗi game TIKPLAY là một game độc lập với URL riêng. */}
        {TIKPLAY_GAME_IDS.map((gameId) => (
          <Route key={`tikplay-game-${gameId}`} path={`/${gameId}`} element={<TikPlayGamePage gameId={gameId} />} />
        ))}
        <Route path="/overlay/battle" element={<BattleOverlay />} />
        <Route path="/overlay/drill" element={<DrillOverlay />} />
        <Route path="/overlay/territory" element={<TerritoryOverlay />} />
        <Route path="/overlay/hub" element={<HubOverlay />} />
        <Route path="/overlay/spin" element={<SpinOverlay />} />
        {TIKPLAY_GAME_IDS.map((gameId) => (
          <Route key={`tikplay-overlay-${gameId}`} path={`/overlay/${gameId}`} element={<TikPlayOverlay gameId={gameId} />} />
        ))}
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminOverview />} />
          <Route path="battle" element={<AdminBattle />} />
          <Route path="hub" element={<AdminHub />} />
          <Route path="spin" element={<AdminSpin />} />
          <Route path="miniworld" element={<AdminMiniWorld />} />
          {TIKPLAY_GAME_IDS.map((gameId) => (
            <Route key={`admin-tikplay-${gameId}`} path={gameId} element={<AdminTikPlayGame gameId={gameId} />} />
          ))}
          <Route path="provinces" element={<AdminProvinces />} />
          <Route path="content" element={<AdminContent />} />
          <Route path="gifts" element={<AdminGifts />} />
          <Route path="drill" element={<AdminDrill />} />
          <Route path="connections" element={<AdminConnections />} />
          <Route path="overlays" element={<AdminOverlays />} />
          <Route path="history" element={<AdminHistory />} />
          <Route path="detective" element={<AdminDetective />} />
          <Route path="settings" element={<AdminSettings />} />
        </Route>
        <Route path="/detective/case/:slug" element={<CaseDetailPage />} />
        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/detective" element={<DetectiveHomePage />} />
          <Route path="/detective/cases" element={<CaseLibraryPage />} />
          <Route path="/detective/case/:slug/investigate" element={<InvestigationWorkspacePage />} />
          <Route path="/detective/case/:slug/verdict" element={<CaseVerdictPage />} />
          <Route path="/detective/profile" element={<DetectiveProfilePage />} />
          <Route path="/detective/leaderboard" element={<DetectiveLeaderboardPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
