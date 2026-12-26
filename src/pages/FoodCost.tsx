import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { formatValue } from '../calc/format';
import {
  calcMenu, fromLegacy, freezeDraft, newDraft, newFee, newId, newLine,
  type Fee, type FeeKey, type MenuDraft, type MenuResult, type SaleType, type Tax,
} from '../calc/recipe';
import type { Output, Result } from '../calc/types';
import Basis from '../components/Basis';
import LineList, { Deductible, NumberField, SelectField, TextField, taxOptions } from '../components/LineEditor';
import CalcTitle from '../components/PageTitle';
import ResultPanel from '../components/ResultPanel';
import type { CalcMeta } from '../data/catalog';
import { getMenus, saveMenu, useMaterials, useMenus, usePreps } from '../lib/recipeStore';
import { addHistory, getHistory, useHistory, useStoreInfo, type HistoryRecord } from '../lib/storage';
import { useResultFocus } from './useCustomForm';

const example = (): MenuDraft => {
  const food = (name: string, buyQty: string, price: string, trim: string, useQty: string) => newLine({ name, buyQty, buyUnit: 'kg', price, trim, useQty });
  return {
    ...newDraft(), menuName: '제육볶음', price: '10,000', targetRate: '32',
    lines: [food('돼지고기', '1', '12,000', '90', '180'), food('양파', '1', '2,500', '85', '80'), food('쌀', '20', '60,000', '100', '100')],
    seasoning: newFee({ amount: '450' }),
  };
};

const restore = (record: HistoryRecord): { draft: MenuDraft; notes: string[] } =>
  record.raw.v === '2' ? { draft: { ...newDraft(), ...(record.extra as MenuDraft) }, notes: ['저장 당시의 단가로 불러왔습니다.'] } : fromLegacy(record.raw, record.extra);

const statusText = { good: '목표 원가율 달성', warn: '목표를 3%p 이내 초과', bad: '목표를 3%p 넘게 초과' };
const statusTone = { good: 'gain', warn: 'warn', bad: 'loss' } as const;
const pct = (v: number) => `${v.toFixed(1)}%`;

export const toOutput = (r: MenuResult, saleType: SaleType): Output => {
  const rows: Result[] = [];
  const add = (section: string, label: string, value: number | string | null, o: Partial<Result> = {}) => {
    if (value !== null) rows.push({ section, label, value, ...o });
  };
  if (r.rate !== null) rows.push({ label: `식재료 원가율 · ${statusText[r.status!]}`, value: pct(r.rate), main: true, tone: statusTone[r.status!] });
  else rows.push({ label: '1인분 식재료 원가', value: r.food, main: true });
  add('판매가격 분석', '소비자 판매가격', r.price);
  if (r.discount > 0) add('판매가격 분석', '할인금액(매출 차감)', r.discount);
  add('판매가격 분석', '부가세 제외 매출', r.net);
  add('판매가격 분석', '매출 부가세', r.saleVat);
  if (r.servings !== 1) add('원가 분석', `레시피 전체 원가(${r.servings}인분)`, r.recipe);
  add('원가 분석', '총 식재료 원가(1인분)', r.food, { strong: true });
  add('원가 분석', '식재료 원가율', r.rate === null ? null : pct(r.rate), { strong: true, ...(r.status ? { tone: statusTone[r.status] } : {}) });
  add('원가 분석', '목표 원가율', r.target === null ? null : pct(r.target));
  add('원가 분석', '목표 대비 차이', r.diff === null ? null : `${r.diff > 0 ? '+' : ''}${r.diff.toFixed(1)}%p`);
  add('원가 분석', '허용 식재료 원가', r.allowed);
  add('원가 분석', '절감 필요 원가', r.saving);
  add('판매비용 분석', '포장비', r.costs.packaging);
  add('판매비용 분석', '카드수수료', r.costs.card);
  if (saleType === 'delivery') {
    add('판매비용 분석', '배달 플랫폼 수수료', r.costs.platform);
    add('판매비용 분석', '배달비 매장 부담금', r.costs.delivery);
  }
  add('판매비용 분석', '직접 인건비', r.costs.labor);
  add('판매비용 분석', '기타 변동비', r.costs.etc);
  add('판매비용 분석', '총 변동비', r.variable);
  add('수익성 분석', '식재료 차감 후 잔여금액', r.remain, { signed: true });
  add('수익성 분석', '메뉴당 공헌이익', r.contribution, { signed: true, strong: true });
  add('수익성 분석', '공헌이익률', r.contributionRate === null ? null : pct(r.contributionRate));
  add('가격 제안', '현재 판매가격', r.price);
  add('가격 제안', '목표 원가율 기준 권장 판매가격', r.recommended, { strong: true });
  add('가격 제안', '판매가격 조정 필요 금액', r.adjust);
  const DETAIL = '재료별 원가';
  r.lines.forEach((l) => rows.push({ label: l.name, value: l.cost ?? '-', detail: DETAIL }));
  if (r.seasonLines.length) r.seasonLines.forEach((l) => rows.push({ label: `양념: ${l.name}`, value: l.cost ?? '-', detail: DETAIL }));
  if (r.seasoning > 0) rows.push({ label: '양념류 합계', value: r.seasoning, detail: DETAIL });
  const insights = [...r.warnings.map((w) => `⚠ ${w}`)];
  if (r.price === null) insights.push('판매가격을 입력하면 원가율과 수익성도 계산합니다.');
  insights.push('원가율과 공헌이익률은 부가세를 뺀 매출 기준입니다. 공헌이익은 임대료 등 고정비를 빼기 전 금액으로 순이익이 아닙니다.');
  return { results: rows, insights };
};

const feeLabels: Record<FeeKey, string> = { packaging: '포장용기', card: '카드 결제수수료', platform: '배달 플랫폼 수수료', delivery: '배달비 매장 부담금', discount: '매장 부담 할인금액', labor: '메뉴당 직접 인건비', etc: '기타 변동비' };

export default function FoodCost({ meta }: { meta: CalcMeta }) {
  const state = useLocation().state as { record?: string; menu?: string } | null;
  const store = useStoreInfo();
  const materials = useMaterials();
  const preps = usePreps();
  const menus = useMenus();
  const last = useHistory().find((h) => h.slug === meta.slug);
  const [initial] = useState(() => {
    const menu = getMenus().find((m) => m.id === state?.menu);
    if (menu) return { draft: { ...newDraft(), ...menu.draft }, notes: [] as string[], menuId: menu.id };
    const record = getHistory().find((h) => h.id === state?.record);
    return record ? { ...restore(record), menuId: '' } : { draft: { ...newDraft(), store: store.name }, notes: [] as string[], menuId: '' };
  });
  const [d, setDraft] = useState<MenuDraft>(initial.draft);
  const [menuId, setMenuId] = useState(initial.menuId);
  const [notes, setNotes] = useState<string[]>(initial.notes);
  const [notice, setNotice] = useState('');
  const [version, setVersion] = useState(0); // 불러오기·초기화 때 줄의 접힘 상태를 새로 잡는다
  const { ref: resultRef, reveal } = useResultFocus();

  const set = <K extends keyof MenuDraft>(k: K, v: MenuDraft[K]) => setDraft((p) => ({ ...p, [k]: v }));
  const setFee = (k: FeeKey, p: Partial<Fee>) => setDraft((x) => ({ ...x, fees: { ...x.fees, [k]: { ...x.fees[k], ...p } } }));
  const replace = (draft: MenuDraft, id = '', note: string[] = []) => { setDraft(draft); setMenuId(id); setNotes(note); setNotice(''); setVersion((v) => v + 1); };

  const r = calcMenu(d, materials, preps);
  const output = r.ok ? toOutput(r, d.saleType) : null;

  const saveRecord = () => {
    if (!output) return setNotice(r.errors[0] ?? '식재료를 1개 이상 입력해 주세요.');
    const summary = `${d.menuName ? `${d.menuName} · ` : ''}${r.rate === null ? '' : `원가율 ${pct(r.rate)} · `}1인분 원가 ${formatValue(r.food)}`;
    const ok = addHistory({ slug: meta.slug, raw: { v: '2', menuName: d.menuName }, summary, extra: freezeDraft(d, materials, preps) });
    setNotice(ok ? '계산기록에 저장했습니다.' : '기기 저장 공간을 사용할 수 없어 저장하지 못했습니다.');
    reveal();
  };
  const save = (asNew: boolean) => {
    if (!output) return setNotice(r.errors[0] ?? '식재료를 1개 이상 입력해 주세요.');
    if (!d.menuName.trim()) return setNotice('메뉴를 저장하려면 메뉴 이름을 입력해 주세요.');
    const id = !asNew && menus.some((m) => m.id === menuId) ? menuId : newId();
    const ok = saveMenu(id, d, { price: r.price, food: r.food, rate: r.rate, contribution: r.contribution, lines: [...r.lines, ...r.seasonLines].map((l) => ({ name: l.name, cost: l.cost ?? 0 })) });
    if (ok) setMenuId(id);
    setNotice(ok ? '메뉴를 저장했습니다.' : '기기 저장 공간을 사용할 수 없어 저장하지 못했습니다.');
  };

  const feeField = (k: FeeKey, ratio = false, vat = true) => {
    const f = d.fees[k];
    return (
      <div key={k}>
        <div className={ratio ? 'two' : undefined}>
          <NumberField id={`fee-${k}`} label={feeLabels[k]} unit={f.mode === 'pct' ? '%' : '원'} value={f.amount} opts={f.mode === 'pct' ? { max: 100 } : {}} onChange={(v) => setFee(k, { amount: v })} help={f.mode === 'pct' ? '고객 결제금액(부가세 포함) 기준' : undefined} />
          {ratio && <SelectField id={`mode-${k}`} label={`${feeLabels[k]} 방식`} value={f.mode} options={[{ value: 'pct', label: '비율(%)' }, { value: 'won', label: '정액(원)' }]} onChange={(v) => setFee(k, { mode: v as Fee['mode'], amount: '' })} />}
        </div>
        {vat && f.amount && (
          <>
            <SelectField id={`tax-${k}`} label={`${feeLabels[k]} 부가세`} value={f.tax} options={taxOptions} onChange={(v) => setFee(k, { tax: v as Tax })} />
            <Deductible tax={f.tax} checked={f.deductible} onChange={(v) => setFee(k, { deductible: v })} />
          </>
        )}
      </div>
    );
  };
  const delivery = d.saleType === 'delivery';
  const stores = [...new Set([store.name, ...menus.map((m) => m.draft.store)].filter(Boolean))];
  const categories = [...new Set(menus.map((m) => m.draft.category).filter(Boolean))];

  return (
    <>
      <CalcTitle meta={meta} />
      <nav className="subnav" aria-label="원가 관리">
        <Link to="/menus">저장한 메뉴 {menus.length}</Link>
        <Link to="/ingredients">식재료 단가·소스 관리</Link>
      </nav>
      {notes.map((n) => <p key={n} className="linked" role="status">{n}</p>)}
      <div className="calc">
        <form className="calc-form" noValidate onSubmit={(e) => { e.preventDefault(); saveRecord(); }}>
          <h2 className="step"><b>1</b>정보 입력</h2>
          <div className="chips">
            <button type="button" className="example" onClick={() => replace(example())}>예시 입력</button>
            {last && <button type="button" onClick={() => { const x = restore(last); replace(x.draft, '', x.notes); }}>이전 값 불러오기</button>}
          </div>
          <div className="card">
            <TextField id="menuName" label="메뉴 이름" value={d.menuName} placeholder="예: 제육볶음" onChange={(v) => set('menuName', v)} />
            <NumberField id="price" label="예상 판매가격(부가세 포함)" unit="원" value={d.price} opts={{ positive: true }} onChange={(v) => set('price', v)} />
            <div className="two">
              <NumberField id="targetRate" label="목표 식재료 원가율" unit="%" value={d.targetRate} opts={{ required: true, positive: true, max: 100 }} onChange={(v) => set('targetRate', v)} />
              <NumberField id="servings" label="레시피 기준 인분" unit="인분" value={d.servings} opts={{ required: true, positive: true }} onChange={(v) => set('servings', v)} />
            </div>
            <SelectField id="saleType" label="판매 유형" value={d.saleType} options={[{ value: 'dine', label: '매장' }, { value: 'take', label: '포장' }, { value: 'delivery', label: '배달' }]} onChange={(v) => set('saleType', v as SaleType)} />
          </div>

          <h2>식재료 <span className="count">(주재료·부재료)</span></h2>
          <LineList key={`l${version}`} lines={d.lines} onChange={(v) => set('lines', v)} materials={materials} preps={preps} />

          <h2>양념류</h2>
          <div className="card">
            <SelectField id="seasoningMode" label="양념류 입력 방식" value={d.seasoningMode} options={[{ value: 'simple', label: '간편 입력(합계 금액)' }, { value: 'detail', label: '상세 입력(양념별)' }]} onChange={(v) => setDraft((p) => ({ ...p, seasoningMode: v as MenuDraft['seasoningMode'], seasoningLines: v === 'detail' && !p.seasoningLines.length ? [newLine()] : p.seasoningLines }))} />
            {d.seasoningMode === 'simple' && (
              <>
                <NumberField id="seasoning" label="양념류 합계(레시피 전체)" unit="원" value={d.seasoning.amount} onChange={(v) => set('seasoning', { ...d.seasoning, amount: v })} />
                <SelectField id="seasoningTax" label="양념류 부가세 구분" value={d.seasoning.tax} options={taxOptions} onChange={(v) => set('seasoning', { ...d.seasoning, tax: v as Tax })} />
                <Deductible tax={d.seasoning.tax} checked={d.seasoning.deductible} onChange={(v) => set('seasoning', { ...d.seasoning, deductible: v })} />
              </>
            )}
          </div>
          {d.seasoningMode === 'detail' && <LineList key={`s${version}`} lines={d.seasoningLines} onChange={(v) => set('seasoningLines', v)} materials={materials} preps={preps} addLabel="양념 추가" />}

          <details className="card more-fields">
            <summary>기타 판매비용 (메뉴 1개당, 선택)</summary>
            {feeField('packaging')}
            {feeField('card', true)}
            {delivery && feeField('platform', true)}
            {delivery && feeField('delivery')}
            {feeField('discount', false, false)}
            {feeField('labor', false, false)}
            {feeField('etc')}
          </details>
          <details className="card more-fields">
            <summary>저장 분류·가격 올림 단위</summary>
            <TextField id="store" label="매장" value={d.store} list="store-list" onChange={(v) => set('store', v)} />
            <datalist id="store-list">{stores.map((s) => <option key={s} value={s} />)}</datalist>
            <TextField id="category" label="카테고리" value={d.category} list="category-list" placeholder="예: 식사, 안주" onChange={(v) => set('category', v)} />
            <datalist id="category-list">{categories.map((s) => <option key={s} value={s} />)}</datalist>
            <SelectField id="roundUnit" label="권장 판매가 올림 단위" value={d.roundUnit} options={[{ value: '100', label: '100원' }, { value: '500', label: '500원' }, { value: '1000', label: '1,000원' }]} onChange={(v) => set('roundUnit', v as MenuDraft['roundUnit'])} />
          </details>
          {r.errors.length > 0 && <ul className="error" role="alert">{r.errors.map((e) => <li key={e}>{e}</li>)}</ul>}
          <div className="actions">
            <button type="button" className="btn" onClick={() => save(false)}>{menuId ? '메뉴 수정 저장' : '메뉴 저장'}</button>
            {menuId && <button type="button" className="btn ghost" onClick={() => save(true)}>새 메뉴로 저장</button>}
          </div>
          <div className="actions">
            <button className="btn ghost" type="submit">결과 저장</button>
            <button type="button" className="btn ghost" onClick={() => { if (confirm('입력한 내용을 모두 지울까요? 저장한 메뉴와 기록은 유지됩니다.')) replace({ ...newDraft(), store: store.name }); }}>초기화</button>
          </div>
          <p className="notice" role="status">{notice}</p>
        </form>
        <div ref={resultRef} className="result-col">
          {output ? <ResultPanel title={d.menuName ? `${meta.name} - ${d.menuName}` : meta.name} output={output} /> : <p className="card empty">식재료의 구매량·구매금액과 투입량을 입력하면 결과가 바로 표시됩니다.</p>}
          <Basis
            formula={[
              '공급가액 = 판매가격(부가세 포함) ÷ 1.1, 매출 부가세 = 판매가격 − 공급가액',
              '재료 원가 = 실제 구매원가 ÷ 기준 중량 × 투입량 (손질 전: 구매중량, 손질 후: 구매중량×손질 수율, 조리 후: ×조리 수율)',
              '1인분 원가 = (식재료 + 양념류 + 소스·육수) ÷ 기준 인분',
              '원가율 = 1인분 식재료 원가 ÷ 공급가액 × 100, 허용 원가 = 공급가액 × 목표 원가율',
              '권장 판매가 = 식재료 원가 ÷ 목표 원가율 × 1.1 (+ 할인금액), 선택 단위로 올림',
              '공헌이익 = 부가세 제외 순매출 − 식재료 원가 − 기타 변동비',
            ]}
            basis={[
              '일반과세자, 판매가격 부가세 10% 포함 기준입니다.',
              '매입 부가세는 공제 가능하면 빼고, 불가능하면 원가에 포함합니다. 의제매입세액공제는 자동 반영하지 않습니다.',
              '1kg=1,000g=1,000,000mg, 1L=1,000ml. 무게와 부피는 밀도를 입력한 경우에만 환산합니다.',
            ]}
          />
        </div>
      </div>
      <div className="costbar" aria-live="polite">
        <span>1인분 원가 <strong>{r.ok ? formatValue(r.food) : '-'}</strong></span>
        <span className={r.status ?? ''}>원가율 <strong>{r.rate === null ? '-' : pct(r.rate)}</strong>{r.status && <small> {r.status === 'good' ? '달성' : '초과'}</small>}</span>
      </div>
    </>
  );
}
