export type SkinId = 'qinghe' | 'haiyan' | 'mitao' | 'farm' | 'fresh' | 'harvest';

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
 *
 * 前三套是新设计（青禾 / 海盐 / 蜜桃），默认皮肤是「青禾」；
 * 后三套是旧皮肤（田园 / 清新 / 丰收），保留以便老用户继续使用。
 */
export const SKINS: SkinDef[] = [
  {
    id: 'qinghe',
    name: '青禾',
    desc: '雾绿底 · 深林绿',
    swatch: ['#F2F6F2', '#2F7D52', '#C08A1B'],
  },
  {
    id: 'haiyan',
    name: '海盐',
    desc: '冷白底 · 雾蓝',
    swatch: ['#F2F5FA', '#2C6DBE', '#C08A1B'],
  },
  {
    id: 'mitao',
    name: '蜜桃',
    desc: '暖白底 · 珊瑚',
    swatch: ['#FAF4F1', '#BC4528', '#C08A1B'],
  },
  {
    id: 'farm',
    name: '田园',
    desc: '奶油纸 · 亮绿',
    swatch: ['#FFF7E8', '#2D9D3D', '#FFCB45'],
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

export const DEFAULT_SKIN: SkinId = 'qinghe';

export const SKIN_STORAGE_KEY = 'qqfarm_skin';
