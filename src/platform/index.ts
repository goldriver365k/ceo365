// 웹(Netlify)과 토스 미니앱의 차이를 이 파일에만 둔다.
// 토스 SDK 는 여기서 불러오지 않는다. 토스 빌드(toss/)가 시작할 때 setNative 로 넘겨준다.
export const isToss = import.meta.env.MODE === 'toss';
/** 화면·공유·PDF에 쓰는 앱 이름. 토스는 콘솔에 등록한 이름과 같게 */
export const APP_NAME = isToss ? '사장님계산기' : '사장님 계산기';

export interface Native {
  copyText(text: string): Promise<void>;
  share(text: string): Promise<void>;
  saveFile(fileName: string, base64: string, mimeType: string): Promise<void>;
  openURL(url: string): Promise<void>;
}
let native: Native | null = null;
export const setNative = (n: Native) => { native = n; };

export async function copyText(text: string): Promise<boolean> {
  try {
    if (native) await native.copyText(text);
    else await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** 공유 결과: 공유창 열림 / 복사로 대체 / 실패 */
export async function shareText(text: string): Promise<'shared' | 'copied' | 'failed'> {
  try {
    if (native) {
      await native.share(text);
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
  if (native) {
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    await native.saveFile(fileName, btoa(binary), mimeType);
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
  if (native) await native.openURL(url);
  else window.open(url, '_blank', 'noopener,noreferrer');
}
