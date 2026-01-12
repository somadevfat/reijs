/** @jsx Rei.createElement */
/** @jsxFragment Rei.Fragment */
import { useCssState, Rei } from "./reijs.ts";

const App = () => {
  const [showProfile, setShowProfile] = useCssState(true);
  const [showSettings, setShowSettings] = useCssState(false);
  const [isDarkMode, setIsDarkMode] = useCssState(false);

  return (
    <div className="container">
      <h1>ReiJS Dashboard</h1>
      <p>完全なCSS論理回路による状態管理デモ</p>

      <div className="toolbar">
        <button type="button" onClick={() => setShowProfile(!showProfile)}>
          {showProfile ? "プロフィールを隠す" : "プロフィールを表示"}
        </button>
        <button type="button" onClick={() => setShowSettings(!showSettings)}>
          {showSettings ? "設定を隠す" : "設定を表示"}
        </button>
      </div>

      {showProfile && (
        <div className="card profile-card">
          <h2>ユーザープロフィール</h2>
          <p>名前: ReiJS アーキテクト</p>
          <p>状態: <span className="status-badge status-showProfile">プロフィール表示: </span></p>
        </div>
      )}

      {showSettings && (
        <div className="card settings-card">
          <h2>詳細設定</h2>
          <div className="setting-item">
            <button type="button" onClick={() => setIsDarkMode(!isDarkMode)}>
              モード切替
            </button>
            <p>現在のモード: <span className="status-badge status-isDarkMode">ダークモード: </span></p>
          </div>
          <p style="color: #666; font-size: 0.9rem;">※これらの切り替えにはJSを1バイトも使用していません。</p>
        </div>
      )}

      <hr style="margin: 2rem 0; border: 0; border-top: 1px solid #eee;" />
      <p style="text-align: center; color: #888;">Built with ReiJS (Zero JS Payload)</p>
    </div>
  );
};
