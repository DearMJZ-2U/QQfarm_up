import {
  Sprout, Sparkles, Amphora, Presentation, Palette, Ticket, Gift, CupSoda,
  Coins, Wrench, FlaskConical, PawPrint, Bone, CloudSun, TreeDeciduous,
  CloudLightning, Target, Star, Gem, Gamepad2, Box, Layers,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

/**
 * 道具分类 id → 线性图标。
 * items.json 里的 `icon` 字段是 emoji（跨平台渲染不一致，Windows 上部分还会变豆腐块），
 * 这里统一换成 lucide，保证全站图标风格一致。
 */
export const ITEM_CATEGORY_ICONS: Record<string, LucideIcon> = {
  '05': Sprout,          // 种子
  '17': Sparkles,        // 超变果实
  '35': Amphora,         // 藏品
  '34': Presentation,    // 藏品展台
  '10': Palette,         // 头像框与装饰
  '40': Layers,          // 套装（v98 雪乡围炉新增）
  '25': Ticket,          // 兑换券
  '38': Gift,            // 礼包
  '33': CupSoda,         // 奶茶店装修
  '02': Coins,           // 货币与计数
  '04': Wrench,          // 操作工具
  '07': FlaskConical,    // 化肥道具
  '08': PawPrint,        // 宠物与装扮
  '09': Bone,            // 狗粮
  '19': Ticket,          // 活动货币
  '23': CloudSun,        // 活动互动道具
  '28': TreeDeciduous,   // 特殊作物状态
  '31': CloudLightning,  // 变异增益
  '24': Target,          // 活动积分
  '27': Gift,            // 红包奖励
  '01': Wrench,          // 系统占位
  '03': Star,            // 经验与成就
  '15': Gem,             // 充值货币
  '32': Gamepad2,        // 活动玩法
};

export function itemCategoryIcon(id: string): LucideIcon {
  return ITEM_CATEGORY_ICONS[id] ?? Box;
}
