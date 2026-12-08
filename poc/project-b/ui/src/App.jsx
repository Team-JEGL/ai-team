import { useCallback, useEffect, useState } from 'react';
import { bridge } from './bridge.js';
import { playChime } from './sound.js';

// 해시 라우터: #/path?query. 파일 기반 로드(file://, tauri://)에서도 동작한다.
function parseHash() {
  const raw = window.location.hash.replace(/^#/, '') || '/';
  const [path, query = ''] = raw.split('?');
  return { path, query: new URLSearchParams(query) };
}
function useRoute() {
  const [route, setRoute] = useState(parseHash);
  useEffect(() => {
    const h = () => setRoute(parseHash());
    window.addEventListener('hashchange', h);
    return () => window.removeEventListener('hashchange', h);
  }, []);
  return route;
}
const go = (to) => (window.location.hash = to);

function Popup({ query }) {
  const n = JSON.parse(query.get('d') || '{}');
  const [sound, setSound] = useState('…');
  useEffect(() => {
    bridge.invoke('ui_ready', { window: 'popup' });
    playChime().then((r) => {
      setSound(r);
      bridge.invoke('log_ui', { message: `팝업 소리: ${r}` }).catch(() => {});
    });
  }, []);
  return (
    <div className="popup" onClick={() => bridge.invoke('popup_click', { route: `/notifications/${encodeURIComponent(n.id || '')}` })}>
      <button
        className="popup-close"
        onClick={(e) => {
          e.stopPropagation();
          bridge.invoke('popup_close');
        }}
      >
        ×
      </button>
      <div className="popup-title">{n.title}</div>
      <div className="popup-body">{n.body}</div>
      <div className="popup-meta">
        {bridge.stack} · 소리 {sound} · 클릭하면 상세 화면으로 이동
      </div>
    </div>
  );
}

function Home({ info, state }) {
  return (
    <section>
      <h2>상태</h2>
      <table>
        <tbody>
          <tr><th>스택</th><td>{info?.version}</td></tr>
          <tr><th>플랫폼 / 세션</th><td>{info?.platform} / {info?.session}{info?.ozone ? ` (ozone ${info.ozone})` : ''}</td></tr>
          <tr><th>SSE ({info?.mockUrl})</th><td>{state.sse}</td></tr>
          <tr><th>보안 저장소</th><td>{info?.storage} · refresh token {state.hasRefreshToken ? '있음' : '없음'}</td></tr>
        </tbody>
      </table>
      <p>메인 창을 닫아도 트레이에 남아 SSE 알림을 받습니다(G-1). 알림 팝업을 클릭하면 이 창이 다시 열리고 알림 상세로 이동합니다(G-2).</p>
      <button onClick={() => bridge.invoke('notify_local')}>로컬 테스트 알림</button>
    </section>
  );
}

function Notifications({ state, id }) {
  const sel = id && state.notifications.find((n) => n.id === id);
  return (
    <section>
      <h2>알림</h2>
      {id && (
        <div className="detail" data-testid="notification-detail">
          <h3>알림 상세: {id}</h3>
          {sel ? <p><b>{sel.title}</b> — {sel.body} <small>({sel.receivedAt})</small></p> : <p>상세 정보 없음(앱 재시작 이전 알림)</p>}
        </div>
      )}
      <ul>
        {state.notifications.map((n) => (
          <li key={n.id + n.receivedAt}>
            <a href={`#/notifications/${encodeURIComponent(n.id)}`}>{n.title}</a> <small>{n.receivedAt}</small>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Login({ state, refresh }) {
  const [msg, setMsg] = useState('');
  const run = (cmd) => async () => {
    setMsg('진행 중…');
    try {
      setMsg(JSON.stringify(await bridge.invoke(cmd)));
    } catch (e) {
      setMsg(`실패: ${e?.message || e}`);
    }
    refresh();
  };
  return (
    <section>
      <h2>시스템 브라우저 로그인 (G-3)</h2>
      <p>Authorization Code + PKCE(S256), 공개 클라이언트, 루프백 리디렉트(127.0.0.1 임의 포트). 모의 OIDC 서버만 사용합니다.</p>
      <button onClick={run('login')}>브라우저로 로그인</button> <button onClick={run('refresh_token')}>토큰 갱신</button>{' '}
      <button onClick={run('logout')}>저장 토큰 삭제</button>
      <p>refresh token 저장: {state.hasRefreshToken ? '있음' : '없음'}</p>
      <pre>{msg}</pre>
    </section>
  );
}

function Processes({ state, refresh }) {
  const [secs, setSecs] = useState(8);
  return (
    <section>
      <h2>외부 프로세스 (G-4)</h2>
      <label>
        실행 시간(초) <input type="number" value={secs} min={1} onChange={(e) => setSecs(Number(e.target.value))} />
      </label>{' '}
      <button onClick={() => bridge.invoke('launch_dummy', { seconds: secs, exitCode: 0 }).then(refresh)}>더미 실행</button>{' '}
      <button onClick={() => bridge.invoke('set_watch', { on: !state.watch }).then(refresh)}>
        런처 밖 프로세스 감시 {state.watch ? '끄기' : '켜기'}
      </button>
      <p>
        런처 밖 실행 확인: 터미널에서 <code>node dummy/poc-dummy-app.mjs 15</code>
      </p>
      <ul>
        {state.processes.map((p) => (
          <li key={p.pid + p.startedAt}>
            pid {p.pid} 시작 {p.startedAt} {p.endedAt ? `→ 종료 ${p.endedAt} (code ${p.exitCode})` : '(실행 중)'}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function App() {
  const { path, query } = useRoute();
  const [info, setInfo] = useState(null);
  const [state, setState] = useState({ sse: '-', logs: [], notifications: [], processes: [], watch: false });
  const refresh = useCallback(() => bridge.invoke('get_state').then((s) => s && setState(s)), []);
  const isPopup = path === '/popup';

  useEffect(() => {
    if (isPopup) return undefined;
    bridge.invoke('get_info').then(setInfo);
    refresh().then(() => bridge.invoke('ui_ready', { window: 'main' }));
    return bridge.on((ev) => {
      if (ev.type === 'navigate') go(ev.route);
      refresh();
    });
  }, [isPopup, refresh]);

  if (isPopup) return <Popup query={query} />;

  const notifMatch = path.match(/^\/notifications(?:\/(.+))?$/);
  let page;
  if (notifMatch) page = <Notifications state={state} id={notifMatch[1] && decodeURIComponent(notifMatch[1])} />;
  else if (path === '/login') page = <Login state={state} refresh={refresh} />;
  else if (path === '/processes') page = <Processes state={state} refresh={refresh} />;
  else page = <Home info={info} state={state} />;

  return (
    <div className="app">
      <nav>
        <b>Project-B PoC · {bridge.stack}</b>
        <a href="#/">상태</a>
        <a href="#/notifications">알림</a>
        <a href="#/login">로그인</a>
        <a href="#/processes">프로세스</a>
        <span className="route">{path}</span>
      </nav>
      <main>{page}</main>
      <aside>
        <h3>로그</h3>
        <ol reversed>
          {state.logs.slice(-30).reverse().map((l, i) => (
            <li key={i} className={l.level}>
              <small>{l.at.slice(11, 19)}</small> {l.message}
            </li>
          ))}
        </ol>
      </aside>
    </div>
  );
}
