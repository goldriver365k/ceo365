import { Link } from 'react-router-dom';

export default function Faq() {
  return (
    <section>
      <h2>자주 묻는 질문</h2>
      <details className="card">
        <summary>어떤 계산기부터 사용하면 되나요?</summary>
        <p><Link to="/calculators/monthly-profit">월 예상 순이익 계산기</Link>로 가게 전체 손익을 확인한 뒤, <Link to="/calculators/food-cost">메뉴 원가 계산기</Link>로 메뉴별 원가를 점검해 보세요.</p>
      </details>
      <details className="card">
        <summary>입력한 정보는 어떻게 되나요?</summary>
        <p>매장 정보, 즐겨찾기, 계산기록은 이 기기에만 저장됩니다. 설정 화면에서 모두 삭제할 수 있습니다.</p>
      </details>
      <details className="card">
        <summary>적용 기준과 공식 출처는 어디에서 확인하나요?</summary>
        <p><Link to="/standards">계산 기준·출처</Link> 화면과 각 계산기 아래의 "계산식과 적용 기준"에서 확인할 수 있습니다.</p>
      </details>
      <details className="card">
        <summary>계산 결과를 세금 신고나 노무 판단에 바로 써도 되나요?</summary>
        <p>참고용 추정치입니다. 신고나 분쟁이 걸린 판단은 세무사·노무사나 담당 기관에 확인하세요.</p>
      </details>
    </section>
  );
}
