/** 다른 계산기에서 가져온 값 안내. '다시 입력'하면 해당 칸만 비운다 */
export default function SharedNotice({ labels, onClear }: { labels: string[]; onClear: () => void }) {
  if (!labels.length) return null;
  return (
    <div className="shared-note">
      <p><b>저장해 둔 자료 {labels.length}칸을 채웠습니다.</b> {labels.join(', ')}</p>
      <p>이 계산에 맞지 않으면 칸을 고쳐 쓰거나 다시 입력하세요.</p>
      <button type="button" className="btn danger" onClick={onClear}>가져온 값 지우고 다시 입력</button>
    </div>
  );
}
