// 새 버전의 서비스 워커가 화면을 넘겨받으면 새로 고친다.
// 입력하던 값이 사라지지 않게, 손댄 화면은 벗어나는 순간(다른 앱·탭으로 전환)에 새로 고친다.
export default function autoUpdate() {
  if (!('serviceWorker' in navigator)) return;
  const sw = navigator.serviceWorker;
  // 처음 설치할 때는 바뀐 것이 없으므로 새로 고치지 않는다
  let controlled = !!sw.controller;
  let touched = false, pending = false, done = false;
  const reload = () => {
    if (done) return;
    done = true;
    window.location.reload();
  };
  window.addEventListener('input', () => { touched = true; }, true);
  sw.addEventListener('controllerchange', () => {
    if (!controlled) { controlled = true; return; }
    if (!touched || document.visibilityState === 'hidden') reload();
    else pending = true;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { if (pending) reload(); return; }
    // 켜 둔 채로 다시 돌아왔을 때도 새 버전을 확인한다
    sw.getRegistration().then((reg) => reg?.update()).catch(() => {});
  });
}
