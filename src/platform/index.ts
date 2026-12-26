// 웹(Netlify)과 토스 미니앱의 차이를 이 파일에만 둔다. 토스 SDK 는 토스 빌드에서만 불러온다.
export const isToss = import.meta.env.MODE === 'toss';

const sdk = () => import('@apps-in-toss/web-framework');

export async function copyText(text: string): Promise<boolean> {
  try {
    if (isToss) await (await sdk()).Clipboard.setText(text);
    else await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** 공유 결과: 공유창 열림 / 복사로 대체 / 실패 */
export async function shareText(text: string): Promise<'shared' | 'copied' | 'failed'> {
  try {
    if (isToss) {
      await (await sdk()).Share.sendMessage({ message: text });
      return 'shared';
    }
    if (navigator.share) {
      await navigator.share({ text });
      return 'shared';
    }
  } catch (e) {
    if ((e as Error).name === 'AbortError') return 'shared';
  }
  return (await copyText(text)) ? 'copied' : 'failed';
}

/** 파일 내려받기. 토스에서는 앱의 파일 저장 기능을 쓴다 */
export async function saveFile(fileName: string, bytes: Uint8Array, mimeType: string) {
  if (isToss) {
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    await (await sdk()).saveBase64Data({ data: btoa(binary), fileName, mimeType });
    return;
  }
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: mimeType }));
  const a = document.createElement('a');
  a.href = url; a.download = fileName;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function openExternal(url: string) {
  if (isToss) await (await sdk()).openURL(url);
  else window.open(url, '_blank', 'noopener,noreferrer');
}

/** 토스 WebView 의 안전영역을 CSS 변수에 반영. 뒤로가기는 history 기반 기본 동작을 사용한다. */
export async function initPlatform() {
  if (!isToss) return;
  document.documentElement.classList.add('toss');
  try {
    const { SafeArea } = await sdk();
    const apply = (i: { bottom: number }) => document.documentElement.style.setProperty('--safe-bottom', `${i.bottom}px`);
    apply(SafeArea.get());
    SafeArea.subscribe({ onEvent: apply });
  } catch {
    // 토스 앱 밖(로컬 브라우저)에서는 SDK 브리지가 없다.
  }
}
