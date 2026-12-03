export type SkinId = 'farm' | 'fresh' | 'harvest';

export interface SkinDef {
  id: SkinId;
  name: string;
  desc: string;
  /** 色卡用的三个代表色（仅用于选择器预览，不参与实际渲染） */
  swatch: [string, string, string];
}

/**
 * 皮肤清单。
 * 实际配色在 src/index.css 的 [data-skin="..."] 区块里定义；
 * 这里只放选择器需要的元信息，避免 UI 与样式表各写一份色值。
 */
export const SKINS: SkinDef[] = [
  {
    id: 'farm',
    name: '田园',
    desc: '奶油纸 · 森绿',
    swatch: ['#F8F2E3', '#2B5F26', '#B78103'],
  },
  {
    id: 'fresh',
    name: '清新',
    desc: '冷灰 · 翠绿',
    swatch: ['#F4F7F5', '#047857', '#CA8A04'],
  },
  {
    id: 'harvest',
    name: '丰收',
    desc: '米黄 · 橄榄金',
    swatch: ['#FBF4E2', '#6E5812', '#A67508'],
  },
];

export const DEFAULT_SKIN: SkinId = 'farm';

export const SKIN_STORAGE_KEY = 'qqfarm_skin';
