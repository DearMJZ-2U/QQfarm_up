import { useCallback, useEffect, useRef, useState } from 'react';
import {
  House, Calculator, BookOpen, ShoppingBag, Wrench,
  Sprout, PawPrint, Amphora, Presentation, Map, Dna,
  ChartColumn, Layers,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

/* ══════════════════════════════════════════════════════════════
   导航配置：全站唯一的「有哪些入口」的事实来源
   ══════════════════════════════════════════════════════════════ */

export type TabId = 'home' | 'calc' | 'atlas' | 'items' | 'tools';

export interface NavItem {
  id: string;
  label: string;
  icon: LucideIcon;
  count?: number;
  disabled?: boolean;
  /** 顶栏等需要完整名称的地方用它（label 用于空间受限的 tab 条） */
  longLabel?: string;
}

/** 底部 TabBar / 桌面侧栏主入口，手机与桌面共用同一份 */
export const PRIMARY_TABS: { id: TabId; label: string; icon: LucideIcon }[] = [
  { id: 'home', label: '首页', icon: House },
  { id: 'calc', label: '计算器', icon: Calculator },
  { id: 'atlas', label: '图鉴', icon: BookOpen },
  { id: 'items', label: '道具', icon: ShoppingBag },
  { id: 'tools', label: '工具', icon: Wrench },
];

/** 图鉴的 7 个子页 */
export const ATLAS_TABS: NavItem[] = [
  { id: 'crops', label: '作物', icon: Sprout },
  { id: 'ranch', label: '牧场', icon: PawPrint },
  { id: 'costume', label: '装扮', icon: House },
  { id: 'collection', label: '藏品', icon: Amphora },
  { id: 'pedestal', label: '展台', icon: Presentation },
  { id: 'lands', label: '土地', icon: Map },
  { id: 'mutation', label: '变异', icon: Dna },
];

/** 工具的 3 个子页。label 要短（手机上一行放得下），全称放 longLabel */
export const TOOLS_TABS: NavItem[] = [
  { id: 'ranch', label: '牧场', longLabel: '牧场全览', icon: PawPrint },
  { id: 'level', label: '等级', longLabel: '等级查询', icon: ChartColumn },
  { id: 'land', label: '土地', longLabel: '土地升级所需', icon: Layers },
];

/** 每个 Tab 的默认子页 */
export const DEFAULT_SUB: Record<TabId, string> = {
  home: '',
  calc: '',
  atlas: 'crops',
  items: '05',
  tools: 'ranch',
};

export const TAB_TITLE: Record<TabId, string> = {
  home: '首页',
  calc: '计算器',
  atlas: '图鉴',
  items: '道具',
  tools: '工具',
};

export function subLabel(tab: TabId, sub: string): string {
  if (tab === 'atlas') {
    const t = ATLAS_TABS.find((x) => x.id === sub);
    return t ? (t.longLabel ?? t.label) : '';
  }
  if (tab === 'tools') {
    const t = TOOLS_TABS.find((x) => x.id === sub);
    return t ? (t.longLabel ?? t.label) : '';
  }
  return '';
}

/* ══════════════════════════════════════════════════════════════
   路由：history.state 是唯一事实来源

   修复的历史问题：
   - 道具页切分类不写历史 → 后退失效、切走再回来被重置为 05
   - 每个 Tab 的子页只在 App 的 useState 里，刷新即丢
   - 切子分类时错误地滚回顶部
   ══════════════════════════════════════════════════════════════ */

const FLAG = '__qqfarmRoute';

export interface Route {
  tab: TabId;
  subs: Record<string, string>;
}

function isTabId(v: unknown): v is TabId {
  return typeof v === 'string' && PRIMARY_TABS.some((t) => t.id === v);
}

function normalize(raw: unknown): Route | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!r[FLAG] || !isTabId(r.tab)) return null;
  const subs = (r.subs && typeof r.subs === 'object' ? r.subs : {}) as Record<string, string>;
  const merged = { ...DEFAULT_SUB, ...subs };
  // 子页被下架后（如工具的「蜜薯计算器」），旧 history.state 仍带着失效 id：
  // 不修正会出现「工具页空内容 + 分类条全不选中」，这里统一回落默认子页。
  if (!ATLAS_TABS.some((t) => t.id === merged.atlas)) merged.atlas = DEFAULT_SUB.atlas;
  if (!TOOLS_TABS.some((t) => t.id === merged.tools)) merged.tools = DEFAULT_SUB.tools;
  return { tab: r.tab, subs: merged };
}

function makeState(route: Route) {
  return { [FLAG]: true, tab: route.tab, subs: route.subs };
}

export function useAppRoute() {
  const [route, setRoute] = useState<Route>(() => {
    const fromHistory = typeof window !== 'undefined' ? normalize(window.history.state) : null;
    return fromHistory ?? { tab: 'home', subs: { ...DEFAULT_SUB } };
  });

  const routeRef = useRef(route);
  routeRef.current = route;

  // 首次挂载：把当前状态打上标记，后续 popstate 才能识别
  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.history.replaceState(makeState(routeRef.current), '');

    const onPop = (e: PopStateEvent) => {
      const next = normalize(e.state);
      if (!next) return;
      setRoute(next);
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((next: { tab: TabId; sub?: string }) => {
    const prev = routeRef.current;
    const targetSub = next.sub ?? prev.subs[next.tab] ?? DEFAULT_SUB[next.tab];
    const currentSub = prev.subs[next.tab] ?? DEFAULT_SUB[next.tab];

    // 同一个 Tab 的同一个子页：当作「回顶部」，不写历史
    if (prev.tab === next.tab && targetSub === currentSub) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const state: Route = {
      tab: next.tab,
      subs: { ...prev.subs, [next.tab]: targetSub },
    };
    window.history.pushState(makeState(state), '');
    setRoute(state);

    // 只有跨 Tab 才回顶；同 Tab 换子分类保持滚动位置
    if (prev.tab !== next.tab) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const sub = route.subs[route.tab] ?? DEFAULT_SUB[route.tab];

  return { route, navigate, sub };
}
