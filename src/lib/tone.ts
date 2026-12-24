// 분야 색상 4종(생활계산기와 같은 색 체계)
const tones: Record<string, string> = {
  cost: 'tone-orange', labor: 'tone-blue', profit: 'tone-green', delivery: 'tone-purple', tax: 'tone-purple',
  startup: 'tone-blue', finance: 'tone-green', operation: 'tone-blue', food: 'tone-orange', support: 'tone-green',
};
export const toneOf = (categoryId: string) => tones[categoryId] ?? 'tone-blue';
