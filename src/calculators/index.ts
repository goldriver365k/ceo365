import type { Calculator } from '../calc/types';
import { costCalculators } from './cost';
import { deliveryCalculators } from './delivery';
import { laborCalculators } from './labor';
import { foodCalculators, operationCalculators } from './operation';
import { profitCalculators } from './profit';
import { financeCalculators, startupCalculators } from './startup';
import { taxCalculators } from './tax';

/** 선언형 계산기. 'food-cost' 와 'monthly-profit' 은 전용 화면을 사용한다. */
export const definitions: Record<string, Calculator> = {
  ...costCalculators, ...laborCalculators, ...profitCalculators, ...deliveryCalculators, ...taxCalculators,
  ...startupCalculators, ...financeCalculators, ...operationCalculators, ...foodCalculators,
};
export const customSlugs = ['food-cost', 'monthly-profit'];
