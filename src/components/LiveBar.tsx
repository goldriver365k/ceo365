import { formatValue } from '../calc/format';
import type { Output } from '../calc/types';

/** 긴 입력 화면에서 아래쪽에 붙어 있는 실시간 결과 (화면이 좁을 때만 보인다) */
export default function LiveBar({ output, onShow }: { output: Output; onShow: () => void }) {
  const main = output.results.find((x) => x.main) ?? output.results[0];
  const loss = main.signed && typeof main.value === 'number' && main.value < 0;
  return (
    <div className="costbar livebar">
      <span>{main.label}<strong className={loss ? 'loss' : undefined}>{formatValue(main.value, main.format, main.unit)}</strong></span>
      <button type="button" onClick={onShow}>결과 보기</button>
    </div>
  );
}
