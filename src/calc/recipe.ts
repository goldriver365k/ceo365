// 판매메뉴 원가 계산 (일반과세자, 판매가 부가세 10% 포함 고정). 중간값은 반올림하지 않는다.
import { parseNumber } from './format';

export type Tax = 'included' | 'excluded' | 'exempt';
export type Basis = 'raw' | 'trimmed' | 'cooked';
export type SaleType = 'dine' | 'take' | 'delivery';

export const unitTable = {
  g: { label: 'g', dim: 'mass', factor: 1 },
  kg: { label: 'kg', dim: 'mass', factor: 1000 },
  mg: { label: 'mg', dim: 'mass', factor: 0.001 },
  ml: { label: 'ml', dim: 'volume', factor: 1 },
  L: { label: 'L', dim: 'volume', factor: 1000 },
  ea: { label: '개', dim: 'count:ea', factor: 1 },
  pack: { label: '팩', dim: 'count:pack', factor: 1 },
  pouch: { label: '봉', dim: 'count:pouch', factor: 1 },
  bottle: { label: '병', dim: 'count:bottle', factor: 1 },
  box: { label: '박스', dim: 'count:box', factor: 1 },
} as const;
export type Unit = keyof typeof unitTable;
export const allUnits = Object.keys(unitTable) as Unit[];
export const isCount = (u: Unit) => unitTable[u].dim.startsWith('count');

/** 구매 정보 (식재료 단가). 입력값은 문자열 그대로 보관한다 */
export interface Spec {
  name: string; buyQty: string; buyUnit: Unit; packQty: string; packUnit: Unit; density: string;
  price: string; tax: Tax; deductible: boolean; trim: string; cook: string;
}
export interface Line extends Spec {
  id: string; kind: 'food' | 'prep'; refId?: string; useQty: string; useUnit: Unit; basis: Basis;
  /** 소스·육수: 선택 시점의 단위당 원가 (원본이 삭제되거나 기록을 불러올 때 사용) */
  unitCost?: number; unitDim?: string;
}
export interface PriceLog { at: number; price: string; buyQty: string; buyUnit: Unit; tax: Tax; deductible: boolean }
export interface Material extends Spec { id: string; category: string; supplier: string; changedAt: number; history: PriceLog[] }
export interface Prep { id: string; name: string; lines: Line[]; outQty: string; outUnit: Unit; changedAt: number }

export interface Fee { amount: string; mode: 'won' | 'pct'; tax: Tax; deductible: boolean }
export const feeKeys = ['packaging', 'card', 'platform', 'delivery', 'discount', 'labor', 'etc'] as const;
export type FeeKey = (typeof feeKeys)[number];

export interface MenuDraft {
  menuName: string; price: string; targetRate: string; saleType: SaleType; servings: string;
  store: string; category: string; roundUnit: '100' | '500' | '1000';
  lines: Line[]; seasoningMode: 'simple' | 'detail'; seasoning: Fee; seasoningLines: Line[];
  fees: Record<FeeKey, Fee>;
}

export const newId = () => Math.random().toString(36).slice(2, 10);
export const emptySpec = (): Spec => ({ name: '', buyQty: '', buyUnit: 'kg', packQty: '', packUnit: 'g', density: '', price: '', tax: 'exempt', deductible: true, trim: '100', cook: '100' });
export const newLine = (p: Partial<Line> = {}): Line => ({ ...emptySpec(), id: newId(), kind: 'food', useQty: '', useUnit: 'g', basis: 'trimmed', ...p });
export const newFee = (p: Partial<Fee> = {}): Fee => ({ amount: '', mode: 'won', tax: 'included', deductible: true, ...p });
export const newFees = (): Record<FeeKey, Fee> => ({
  packaging: newFee(), card: newFee({ mode: 'pct', tax: 'exempt' }), platform: newFee({ mode: 'pct', tax: 'excluded' }),
  delivery: newFee(), discount: newFee({ tax: 'exempt' }), labor: newFee({ tax: 'exempt' }), etc: newFee(),
});
export const newDraft = (): MenuDraft => ({
  menuName: '', price: '', targetRate: '30', saleType: 'dine', servings: '1', store: '', category: '', roundUnit: '100',
  lines: [newLine()], seasoningMode: 'simple', seasoning: newFee(), seasoningLines: [], fees: newFees(),
});
export const specOf = (s: Spec): Spec => {
  const { name, buyQty, buyUnit, packQty, packUnit, density, price, tax, deductible, trim, cook } = s;
  return { name, buyQty, buyUnit, packQty, packUnit, density, price, tax, deductible, trim, cook };
};
export const isBlankLine = (l: Line) => (l.kind === 'prep' ? !l.useQty : !l.name && !l.price && !l.buyQty && !l.useQty);

const num = (v: string) => { const n = parseNumber(v); return n === null ? null : n; };
const positive = (v: string) => { const n = num(v); return n !== null && n > 0; };
const nonNegative = (v: string) => { const n = num(v); return n !== null && n >= 0; };

/** 원가에 반영할 금액: 공제 가능한 부가세는 빼고, 공제 불가한 부가세는 원가에 넣는다 */
export const effective = (amount: number, tax: Tax, deductible: boolean) => {
  if (tax === 'included') return deductible ? amount / 1.1 : amount;
  if (tax === 'excluded') return deductible ? amount : amount * 1.1;
  return amount;
};
/** 실제 결제금액 */
export const cashPaid = (amount: number, tax: Tax) => (tax === 'excluded' ? amount * 1.1 : amount);

/** 구매량을 기준 단위(g, ml, 개수)로 환산. 팩·박스 등은 구성 수량이 있으면 그 단위를 따른다 */
export const resolveBuy = (s: Spec): { dim: string; base: number } | null => {
  if (!positive(s.buyQty)) return null;
  const qty = num(s.buyQty)!;
  if (isCount(s.buyUnit) && positive(s.packQty)) {
    const u = unitTable[s.packUnit];
    return { dim: u.dim, base: qty * num(s.packQty)! * u.factor };
  }
  return { dim: unitTable[s.buyUnit].dim, base: qty * unitTable[s.buyUnit].factor };
};

/** 투입 단위로 고를 수 있는 목록 */
export const useUnitsFor = (s: Spec): Unit[] => {
  const hasContent = isCount(s.buyUnit) && positive(s.packQty);
  const dim = unitTable[hasContent ? s.packUnit : s.buyUnit].dim;
  const dense = positive(s.density);
  let list: Unit[] = dim === 'mass' ? ['g', 'kg', 'mg', ...(dense ? ['ml', 'L'] as Unit[] : [])]
    : dim === 'volume' ? ['ml', 'L', ...(dense ? ['g', 'kg', 'mg'] as Unit[] : [])]
    : [hasContent ? s.packUnit : s.buyUnit];
  if (hasContent && !list.includes(s.buyUnit)) list = [...list, s.buyUnit];
  return list;
};

/** 투입량을 구매 기준 단위로 환산. 환산할 수 없으면 null */
export const toBuyBase = (s: Spec, qty: number, unit: Unit): number | null => {
  const buy = resolveBuy(s);
  if (!buy) return null;
  if (isCount(s.buyUnit) && positive(s.packQty) && unit === s.buyUnit) return qty * num(s.packQty)! * unitTable[s.packUnit].factor;
  const u = unitTable[unit];
  if (u.dim === buy.dim) return qty * u.factor;
  const density = positive(s.density) ? num(s.density)! : 0; // g/ml
  if (density && u.dim === 'volume' && buy.dim === 'mass') return qty * u.factor * density;
  if (density && u.dim === 'mass' && buy.dim === 'volume') return (qty * u.factor) / density;
  return null;
};

export const specErrors = (s: Spec): string | null => {
  if (!positive(s.buyQty)) return '구매량은 0보다 커야 합니다.';
  if (!nonNegative(s.price)) return '구매금액을 0 이상으로 입력해 주세요.';
  if (!positive(s.trim) || num(s.trim)! > 100) return '손질 수율은 0 초과 100 이하입니다.';
  if (!positive(s.cook) || num(s.cook)! > 1000) return '조리 수율은 0 초과 1,000 이하입니다.';
  return null;
};

/** 선택한 기준 중량에 해당하는 수율만 한 번 적용 */
export const yieldFactor = (s: Spec, basis: Basis) => {
  const trim = (num(s.trim) ?? 100) / 100, cook = (num(s.cook) ?? 100) / 100;
  return basis === 'raw' ? 1 : basis === 'trimmed' ? trim : trim * cook;
};

export interface LineResult { line: Line; name: string; cost: number | null; error: string | null; warning: string | null }

/** 단가표에 연동된 줄은 최신 단가를 사용한다 */
export const resolveLine = (l: Line, materials: Material[]): Line => {
  const m = l.kind === 'food' && l.refId ? materials.find((x) => x.id === l.refId) : undefined;
  return m ? { ...l, ...specOf(m) } : l;
};

export const foodLine = (l: Line, materials: Material[]): LineResult => {
  const s = resolveLine(l, materials);
  const name = s.name || '이름 없는 재료';
  const fail = (error: string): LineResult => ({ line: s, name, cost: null, error, warning: null });
  const e = specErrors(s);
  if (e) return fail(e);
  if (!nonNegative(s.useQty)) return fail('투입량을 0 이상으로 입력해 주세요.');
  const use = toBuyBase(s, num(s.useQty)!, s.useUnit);
  if (use === null) return fail('구매 단위와 투입 단위를 환산할 수 없습니다. 단위나 밀도를 확인해 주세요.');
  const usable = resolveBuy(s)!.base * yieldFactor(s, s.basis);
  return {
    line: s, name, error: null,
    cost: (effective(num(s.price)!, s.tax, s.deductible) / usable) * use,
    warning: use > usable ? `${name}: 투입량이 구매량보다 많습니다. 단위(kg·g 등)를 확인해 주세요.` : null,
  };
};

export interface PrepInfo { total: number | null; dim: string; base: number; unitCost: number | null }
export const prepInfo = (p: Prep, materials: Material[]): PrepInfo => {
  const results = p.lines.filter((l) => !isBlankLine(l)).map((l) => foodLine(l, materials));
  const total = results.length && results.every((r) => r.cost !== null) ? results.reduce((s, r) => s + r.cost!, 0) : null;
  const u = unitTable[p.outUnit];
  const base = positive(p.outQty) ? num(p.outQty)! * u.factor : 0;
  return { total, dim: u.dim, base, unitCost: total !== null && base > 0 ? total / base : null };
};

export const calcLine = (l: Line, materials: Material[], preps: Prep[]): LineResult => {
  if (l.kind !== 'prep') return foodLine(l, materials);
  const prep = l.refId ? preps.find((p) => p.id === l.refId) : undefined;
  const info = prep && prepInfo(prep, materials);
  const unitCost = info ? info.unitCost : l.unitCost ?? null;
  const dim = info ? info.dim : l.unitDim;
  const name = prep?.name ?? l.name;
  const line = { ...l, name };
  const fail = (error: string): LineResult => ({ line, name, cost: null, error, warning: null });
  if (unitCost === null) return fail('제조품의 원가와 완성량을 먼저 입력해 주세요.');
  if (!nonNegative(l.useQty)) return fail('투입량을 0 이상으로 입력해 주세요.');
  const u = unitTable[l.useUnit];
  if (u.dim !== dim) return fail('제조품의 완성 단위와 환산할 수 없습니다.');
  return { line, name, error: null, warning: null, cost: unitCost * num(l.useQty)! * u.factor };
};

export type Status = 'good' | 'warn' | 'bad';
export const rateStatus = (rate: number, target: number): Status => {
  const diff = rate - target;
  return diff <= 1e-9 ? 'good' : diff <= 3 + 1e-9 ? 'warn' : 'bad';
};

const ceilTo = (v: number, unit: number) => Math.ceil(v / unit - 1e-9) * unit;

export const calcMenu = (d: MenuDraft, materials: Material[] = [], preps: Prep[] = []) => {
  const errors: string[] = [];
  const lines = d.lines.filter((l) => !isBlankLine(l)).map((l) => calcLine(l, materials, preps));
  const seasonLines = d.seasoningMode === 'detail' ? d.seasoningLines.filter((l) => !isBlankLine(l)).map((l) => calcLine(l, materials, preps)) : [];
  [...lines, ...seasonLines].forEach((r) => r.error && errors.push(`${r.name}: ${r.error}`));

  const feeAmount = (f: Fee) => {
    if (f.amount && !nonNegative(f.amount)) return null;
    const n = num(f.amount) ?? 0;
    return f.mode === 'pct' && n > 100 ? null : n;
  };
  // 간편 입력과 상세 입력 중 선택한 방식만 반영
  let seasoning = 0;
  if (d.seasoningMode === 'simple') {
    const n = feeAmount({ ...d.seasoning, mode: 'won' });
    if (n === null) errors.push('양념류 금액을 0 이상으로 입력해 주세요.');
    else seasoning = effective(n, d.seasoning.tax, d.seasoning.deductible);
  } else seasoning = seasonLines.reduce((s, r) => s + (r.cost ?? 0), 0);

  const servings = positive(d.servings) ? num(d.servings)! : null;
  if (!servings) errors.push('기준 인분 수는 0보다 커야 합니다.');
  const target = positive(d.targetRate) && num(d.targetRate)! <= 100 ? num(d.targetRate)! : null;
  if (!target) errors.push('목표 원가율은 0 초과 100 이하입니다.');
  const price = positive(d.price) ? num(d.price)! : null;
  if (d.price && price === null) errors.push('판매가격은 0보다 커야 합니다.');

  const fee = (k: FeeKey) => {
    const f = d.fees[k];
    if ((k === 'platform' || k === 'delivery') && d.saleType !== 'delivery') return 0;
    const n = feeAmount(f);
    if (n === null) { errors.push('판매비용은 0 이상(비율은 100% 이하)으로 입력해 주세요.'); return 0; }
    return n;
  };
  const discount = fee('discount');
  if (price !== null && discount >= price && discount > 0) errors.push('할인금액은 판매가격보다 작아야 합니다.');
  const paid = price === null ? null : Math.max(0, price - discount);
  const cost = (k: FeeKey) => {
    const f = d.fees[k], n = fee(k);
    const amount = f.mode === 'pct' ? ((paid ?? 0) * n) / 100 : n;
    return effective(amount, f.tax, f.deductible);
  };
  const costs = { packaging: cost('packaging'), card: cost('card'), platform: cost('platform'), delivery: cost('delivery'), labor: cost('labor'), etc: cost('etc') };
  const variable = Object.values(costs).reduce((a, b) => a + b, 0);

  const recipe = lines.reduce((s, r) => s + (r.cost ?? 0), 0) + seasoning;
  const food = servings ? recipe / servings : 0;
  const hasCost = recipe > 0;
  const ok = errors.length === 0 && hasCost;

  const net = paid === null ? null : paid / 1.1;
  const rate = ok && net ? (food / net) * 100 : null;
  const allowed = net !== null && target ? (net * target) / 100 : null;
  const recommended = ok && target ? ceilTo((food / (target / 100)) * 1.1 + discount, Number(d.roundUnit)) : null;
  return {
    ok, errors: [...new Set(errors)], warnings: [...lines, ...seasonLines].flatMap((r) => (r.warning ? [r.warning] : [])),
    lines, seasonLines, seasoning, recipe, food, servings: servings ?? 1, target, price, discount,
    net, saleVat: paid === null || net === null ? null : paid - net,
    rate, diff: rate !== null && target ? rate - target : null,
    status: rate !== null && target ? rateStatus(rate, target) : null,
    allowed, saving: allowed !== null ? Math.max(0, food - allowed) : null,
    costs, variable,
    remain: net !== null ? net - food : null,
    contribution: net !== null ? net - food - variable : null,
    contributionRate: net ? ((net - food - variable) / net) * 100 : null,
    recommended, adjust: recommended !== null && price !== null ? Math.max(0, recommended - price) : null,
  };
};
export type MenuResult = ReturnType<typeof calcMenu>;

/** 기록 보존용: 당시 단가를 줄에 복사하고 연동을 끊는다 */
export const freezeLine = (l: Line, materials: Material[], preps: Prep[]): Line => {
  if (l.kind === 'prep') {
    const p = preps.find((x) => x.id === l.refId);
    if (!p) return { ...l, refId: undefined };
    const info = prepInfo(p, materials);
    return { ...l, name: p.name, refId: undefined, unitCost: info.unitCost ?? undefined, unitDim: info.dim };
  }
  return { ...resolveLine(l, materials), refId: undefined };
};
export const freezeDraft = (d: MenuDraft, materials: Material[], preps: Prep[]): MenuDraft => ({
  ...d, lines: d.lines.map((l) => freezeLine(l, materials, preps)), seasoningLines: d.seasoningLines.map((l) => freezeLine(l, materials, preps)),
});

/** 이전 버전 계산기록을 새 입력 형식으로 읽는다 (원본 기록은 바꾸지 않는다) */
export const fromLegacy = (raw: Record<string, string>, extra: unknown): { draft: MenuDraft; notes: string[] } => {
  const notes: string[] = ['이전 버전에서 저장한 기록을 불러왔습니다. 원본 기록은 그대로 보존됩니다.'];
  const general = !raw.biz || raw.biz === 'general';
  if (!general) notes.push('간이·면세 기준으로 저장된 기록이라, 지금은 일반과세자 기준으로 다시 계산합니다. 매입 부가세 구분을 확인해 주세요.');
  let price = raw.salePrice ?? '';
  if (general && raw.saleTax === 'excluded' && positive(price)) {
    price = Math.round(num(price)! * 1.1).toLocaleString('ko-KR');
    notes.push('판매가를 부가세 별도로 저장한 기록이라 10%를 더한 금액으로 불러왔습니다.');
  }
  type Row = { name?: string; price?: string; buyWeight?: string; useWeight?: string; yieldPct?: string; tax?: Tax; unit?: Unit; useUnit?: Unit };
  const rows = (Array.isArray(extra) ? (extra as Row[]) : []).map((r) => newLine({
    name: r.name ?? '', price: r.price ?? '', buyQty: r.buyWeight ?? '', buyUnit: r.unit ?? 'g',
    useQty: r.useWeight ?? '', useUnit: r.useUnit ?? (r.unit === 'ml' || r.unit === 'L' ? 'ml' : r.unit === 'ea' ? 'ea' : 'g'),
    trim: r.yieldPct || '100', tax: general ? r.tax ?? 'exempt' : 'exempt', basis: 'trimmed',
  })).filter((l) => !isBlankLine(l));
  const tax = (general ? (raw.directTax as Tax) || 'included' : 'exempt') as Tax;
  const draft = newDraft();
  return {
    draft: {
      ...draft, menuName: raw.menuName ?? '', price, targetRate: raw.targetRate || draft.targetRate,
      lines: rows.length ? rows : draft.lines,
      seasoning: newFee({ amount: raw.sauce ?? '', tax }),
      fees: { ...draft.fees, packaging: newFee({ amount: raw.packaging ?? '', tax }) },
    },
    notes,
  };
};
