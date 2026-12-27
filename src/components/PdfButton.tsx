import { FileDown } from 'lucide-react';
import { useState } from 'react';
import { savePdf, type PdfDoc } from '../lib/pdf';
import { isToss } from '../platform';

/** 결과를 PDF 파일로 저장 */
export default function PdfButton({ doc }: { doc: () => PdfDoc }) {
  const [notice, setNotice] = useState('');
  const save = async () => {
    setNotice('PDF를 만들고 있습니다.');
    setNotice((await savePdf(doc())) ? isToss ? 'PDF를 저장했습니다.' : 'PDF를 저장했습니다. 내려받기(다운로드) 폴더를 확인하세요.' : 'PDF를 저장하지 못했습니다.');
  };
  return (
    <>
      <button type="button" className="btn wide" onClick={save}><FileDown size={18} />PDF 저장</button>
      <p className="notice pdf-notice" role="status">{notice}</p>
    </>
  );
}
