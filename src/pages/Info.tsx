import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { parseNumber } from '../calc/format';
import { ExternalLink } from '../components/Basis';
import FieldInput from '../components/Fields';
import { supportPages } from '../data/catalog';
import { cardRates, changeHistory, LAST_UPDATED, sources, standards } from '../data/standards';
import { supportInfo, SUPPORT_CHECKED } from '../data/support';
import { clearAll, saveStore, useStoreInfo, type StoreInfo } from '../lib/storage';
import { numberError } from './useCustomForm';
import NotFound from './NotFound';

const storeFields: [keyof StoreInfo, string, string?, number?][] = [
  ['name', '매장 이름'], ['industry', '업종'], ['businessDays', '월 영업일수', '일', 31], ['dailyHours', '하루 영업시간', '시간', 24],
  ['avgSpend', '평균 객단가', '원'], ['monthlyRent', '월 임대료', '원'], ['monthlyLabor', '월 인건비', '원'],
  ['foodCostRate', '평균 식재료 원가율', '%', 100], ['deliveryShare', '배달 매출 비중', '%', 100],
];

export function Settings() {
  const current = useStoreInfo();
  const [form, setForm] = useState<StoreInfo>(current);
  const [notice, setNotice] = useState('');
  const error = (k: keyof StoreInfo, unit?: string, max?: number) => (unit ? numberError(form[k], { max }) : null);
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (storeFields.some(([k, , u, m]) => error(k, u, m))) return setNotice('입력값을 확인해 주세요.');
    const clean = { ...form };
    for (const [k, , unit] of storeFields) if (unit) clean[k] = String(parseNumber(form[k]) ?? '');
    setNotice(saveStore(clean) ? '저장했습니다. 계산기에서 [내 매장 정보 불러오기]로 사용할 수 있습니다.' : '저장하지 못했습니다.');
  };
  return (
    <>
      <h1>설정</h1>
      <form className="card" onSubmit={save} noValidate>
        <h2>내 매장 정보</h2>
        <p className="muted">이 기기에만 저장되며 외부로 전송하지 않습니다.</p>
        {storeFields.map(([k, label, unit, max]) =>
          unit ? (
            <FieldInput key={k} field={{ id: k, label, unit, example: '' }} value={form[k]} error={error(k, unit, max)} onChange={(v) => setForm((f) => ({ ...f, [k]: v }))} />
          ) : (
            <div className="field" key={k}><label htmlFor={`f-${k}`}>{label}</label><input id={`f-${k}`} value={form[k]} onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))} /></div>
          ),
        )}
        <button className="btn wide" type="submit">저장</button>
        <p className="notice" role="status">{notice}</p>
      </form>
      <div className="card">
        <Link className="btn ghost wide" to="/standards">계산 기준·출처 보기</Link>
        <button className="btn ghost wide" onClick={() => { if (confirm('매장 정보, 즐겨찾기, 계산기록, 저장한 메뉴·식재료 단가·소스를 모두 삭제할까요?')) { clearAll(); location.reload(); } }}>내 데이터 모두 삭제</button>
      </div>
    </>
  );
}

export function Standards() {
  return (
    <>
      <h1>계산 기준·출처</h1>
      <p className="muted">최종 업데이트 {LAST_UPDATED}. 각 계산기에서 요율을 직접 입력할 수도 있습니다.</p>
      {Object.values(standards).reverse().map((s) => (
        <section className="card" key={s.year}>
          <h2>{s.year}년</h2>
          <dl>
            <div><dt>최저임금(시급)</dt><dd>{s.minimumWage.toLocaleString('ko-KR')}원</dd></div>
            <div><dt>월 환산(209시간)</dt><dd>{(s.minimumWage * s.monthlyHours).toLocaleString('ko-KR')}원</dd></div>
            <div><dt>국민연금(합계)</dt><dd>{s.pension.total}%</dd></div>
            <div><dt>건강보험(합계)</dt><dd>{s.health.total}%</dd></div>
            <div><dt>장기요양(보수 대비)</dt><dd>{s.longTermCareOfIncome}%</dd></div>
            <div><dt>고용보험 실업급여(합계)</dt><dd>{s.employment.unemployment}%</dd></div>
          </dl>
          {s.employment.note && <p className="muted">{s.employment.note}</p>}
        </section>
      ))}
      <section className="card">
        <h2>카드 우대수수료율</h2>
        <dl>{cardRates.map((c) => <div key={c.value}><dt>{c.label}</dt><dd>신용 {c.credit}% / 체크 {c.debit}%</dd></div>)}</dl>
      </section>
      <section className="card">
        <h2>공식 출처</h2>
        <ul>{Object.values(sources).map((s) => <li key={s.name}><ExternalLink url={s.url}>{s.name}</ExternalLink><br /><small>적용: {s.effective}</small></li>)}</ul>
        <h2>변경 이력</h2>
        <ul>{changeHistory.map((h) => <li key={h.date + h.text}>{h.date} · {h.text}</li>)}</ul>
      </section>
    </>
  );
}

export function Support() {
  const { slug } = useParams();
  const page = supportPages.find((p) => p.slug === slug);
  if (!page) return <NotFound />;
  return (
    <>
      <h1>{page.name}</h1>
      <p className="muted">{page.description} 지원 대상 여부는 각 공고와 담당 기관에서 확인하세요.</p>
      {supportInfo[page.slug].map((i) => (
        <article className="card" key={i.title}>
          <h2>{i.title}</h2>
          <p>{i.summary}</p>
          <dl>
            <div><dt>출처</dt><dd>{i.source}</dd></div>
            <div><dt>공고일</dt><dd>{i.announced}</dd></div>
            <div><dt>신청기간</dt><dd>{i.period}</dd></div>
            <div><dt>최종 확인일</dt><dd>{SUPPORT_CHECKED}</dd></div>
          </dl>
          <p><ExternalLink url={i.url}>공식 사이트에서 확인 →</ExternalLink></p>
        </article>
      ))}
      <p className="card">문의: 중소기업통합콜센터 1357 · 소상공인통합콜센터 1533-0100</p>
    </>
  );
}
