// 토스 SDK 를 쓰는 코드는 이 파일에만 둔다
import { Clipboard, SafeArea, Share, User, openURL, saveBase64Data } from '@apps-in-toss/web-framework';
import { setNative } from '../../src/platform';

/** 안전영역 값을 CSS 변수에 반영 */
function safeArea() {
  try {
    const apply = (i: { bottom: number }) => document.documentElement.style.setProperty('--safe-bottom', `${i.bottom}px`);
    apply(SafeArea.get());
    SafeArea.subscribe({ onEvent: apply });
  } catch { /* 토스 앱 밖(로컬 브라우저)에서는 SDK 브리지가 없다 */ }
}

/** 키보드가 올라오면 하단 메뉴를 숨기고 입력칸을 가운데로 옮긴다 */
function keyboard() {
  const view = window.visualViewport;
  if (!view) return;
  let full = view.height;
  const update = () => {
    const el = document.activeElement;
    const typing = el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !['checkbox', 'radio', 'date', 'button'].includes(el.type));
    if (!typing) full = Math.max(full, view.height);
    const open = typing && full - view.height > 150;
    const was = document.documentElement.classList.toggle('typing', open);
    if (was) (el as HTMLElement).scrollIntoView({ block: 'center' });
  };
  view.addEventListener('resize', update);
  document.addEventListener('focusout', () => setTimeout(update, 100));
}

/** 사용자 식별키를 한 번 발급받아 이 기기에만 저장한다 (서버로 보내지 않는다) */
async function userKey() {
  try {
    if (localStorage.getItem('ceo365:tossUser')) return;
    const result = await User.getAnonymousKey();
    if (typeof result === 'object') localStorage.setItem('ceo365:tossUser', result.hash);
  } catch { /* 발급하지 못해도 계산 기능은 그대로 동작한다 */ }
}

export function setupToss() {
  document.documentElement.classList.add('toss');
  setNative({
    copyText: (text) => Clipboard.setText(text),
    share: async (message) => { await Share.sendMessage({ message }); },
    saveFile: (fileName, data, mimeType) => saveBase64Data({ data, fileName, mimeType }),
    openURL: async (url) => { await openURL(url); },
  });
  safeArea();
  keyboard();
  void userKey();
}
