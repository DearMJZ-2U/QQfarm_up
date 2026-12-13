import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { MotionConfig, AnimatePresence, motion } from 'motion/react';
import { Sun, Moon, MoreHorizontal, Coffee, Info, Wheat } from 'lucide-react';

import HomeTab from './components/HomeTab';
import type { CalcMode } from './components/CalculatorHub';
import BackToTop from './components/BackToTop';
import WeChatGroupModal, { WeChatGroupIcon } from './components/WeChatGroupModal';
import DonateModal from './components/DonateModal';
import { shouldShowWechatGroupPopup, markWechatGroupPopupShown } from './wechat-group';

/* ══════════════════════════════════════════════════════════════
   按页拆包：首屏只加载首页 + 外壳，其余页面切成独立 chunk。
   全部 chunk 在空闲时预取（prefetchAll），所以切页时不会等下载，
   首屏体积却能小一大截。
   ══════════════════════════════════════════════════════════════ */
const loaders = {
  calc: () => import('./components/CalculatorHub'),
  crops: () => import('./components/CropAtlasTab'),
  lands: () => import('./components/LandAtlasTab'),
  mutation: () => import('./components/MutationAtlasTab'),
  costume: () => import('./components/CostumeAtlasTab'),
  ranch: () => import('./components/RanchAtlasTab'),
  collection: () => import('./components/CollectionAtlasTab'),
  pedestal: () => import('./components/PedestalAtlasTab'),
  items: () => import('./components/ItemsTab'),
  level: () => import('./components/LevelSearchTab'),
  land: () => import('./components/LandUpgradeCalcTab'),
  ranchOverview: () => import('./components/RanchOverviewTab'),
};

const CalculatorHub = lazy(loaders.calc);
const CropAtlasTab = lazy(loaders.crops);
const LandAtlasTab = lazy(loaders.lands);
const MutationAtlasTab = lazy(loaders.mutation);
const CostumeAtlasTab = lazy(loaders.costume);
const RanchAtlasTab = lazy(loaders.ranch);
const CollectionAtlasTab = lazy(loaders.collection);
const PedestalAtlasTab = lazy(loaders.pedestal);
const ItemsTab = lazy(loaders.items);
const LevelSearchTab = lazy(loaders.level);
const LandUpgradeCalcTab = lazy(loaders.land);
const RanchOverviewTab = lazy(loaders.ranchOverview);

let prefetched = false;
function prefetchAll() {
  if (prefetched) return;
  prefetched = true;
  // 逐个预取，失败不影响已加载的页面
  for (const load of Object.values(loaders)) {
    load().catch(() => { /* 忽略：真正进入该页时再加载一次 */ });
  }
}

/** 切页时的骨架屏：结构与常见页面一致，避免内容突然出现导致跳动 */
function TabSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <div className="skeleton h-20 w-full" />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="skeleton h-20" />
        <div className="skeleton h-20" />
        <div className="skeleton h-20" />
        <div className="skeleton h-20" />
      </div>
      <div className="skeleton h-64 w-full" />
    </div>
  );
}

import { Icon, IconButton, SegmentedTabs, Sheet, TabBar, SideNav, CategoryRail } from './components/ui';
import { SKINS, DEFAULT_SKIN, SKIN_STORAGE_KEY, type SkinId } from './skins';
import { DATA_VERSION } from './dataVersion';
import type { SideSection } from './components/ui';
import {
  useAppRoute, PRIMARY_TABS, ATLAS_TABS, TOOLS_TABS, DEFAULT_SUB, TAB_TITLE, subLabel,
} from './nav';
import type { TabId } from './nav';

// 动态数据：count 从 JSON 实时读取，不再硬编码
import seedsData from './data/seeds.json';
import itemsData from './data/items.json';
import landsData from './data/lands_atlas.json';
import costumeData from './data/costume_atlas.json';
import mutationData from './data/mutation_atlas.json';
import ranchData from './data/ranch_atlas.json';
import collectionData from './data/collection_atlas.json';

// 动态计算各图鉴分类的 count
function atlasSubTabCount(id: string): number {
  if (id === 'crops') return (seedsData as any).count || (seedsData as any).rows?.length || 0;
  if (id === 'lands') return (landsData as any).plots?.length || 0;
  if (id === 'costume') return (costumeData as any).categories?.reduce((s: number, c: any) => s + c.items.length, 0) || 0;
  if (id === 'ranch') return (ranchData as any).count || (ranchData as any).animals?.length || 0;
  if (id === 'collection') return (collectionData as any).summary?.itemCount || 0;
  if (id === 'pedestal') {
    const c = collectionData as any;
    return (c.pedestals?.length || 0) + (c.orphanPedestals?.length || 0);
  }
  const m = mutationData as any;
  const golden = m.goldenAtlas
    ? (m.goldenAtlas.goldenFruit?.length || 0) + (m.goldenAtlas.costumeFruit?.length || 0) + (m.goldenAtlas.eventFruit?.length || 0)
    : 0;
  return (m.mutationTypes?.length || 0) + golden;
}

export default function App() {
  const { route, navigate, sub } = useAppRoute();

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window === 'undefined') return 'light';
    const saved = localStorage.getItem('qqfarm_theme');
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });
  const [skin, setSkin] = useState<SkinId>(() => {
    if (typeof window === 'undefined') return DEFAULT_SKIN;
    const saved = localStorage.getItem(SKIN_STORAGE_KEY);
    return (SKINS.some((k) => k.id === saved) ? saved : DEFAULT_SKIN) as SkinId;
  });
  // 计算器口径上提到 App：离开计算器再回来不再重置
  const [calcMode, setCalcMode] = useState<CalcMode>('ranch');
  const [wechatGroupOpen, setWechatGroupOpen] = useState(false);
  const [donateOpen, setDonateOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  // 顶栏：滚过一段后加深描边与阴影，和内容拉开层次
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 6);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // 首屏渲染完、浏览器空闲后预取其余页面的 chunk —— 切页零等待
  useEffect(() => {
    const idle = (window as any).requestIdleCallback as undefined | ((cb: () => void, opts?: { timeout: number }) => number);
    const t = idle
      ? idle(() => prefetchAll(), { timeout: 2500 })
      : window.setTimeout(prefetchAll, 1200);
    return () => {
      if (idle && (window as any).cancelIdleCallback) (window as any).cancelIdleCallback(t);
      else window.clearTimeout(t as number);
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.skin = skin;
    localStorage.setItem(SKIN_STORAGE_KEY, skin);
  }, [skin]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => {
      if (!localStorage.getItem('qqfarm_theme')) setTheme(e.matches ? 'dark' : 'light');
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    localStorage.setItem('qqfarm_theme', next);
  };

  // 开屏弹「加微信群」：换码后必弹，同一张码满 7 天再提醒一次
  useEffect(() => {
    if (!shouldShowWechatGroupPopup()) return;
    const t = window.setTimeout(() => {
      setWechatGroupOpen(true);
      // 弹出即记账：用户开着弹窗刷新、或关得太快都不影响，7 天后再提醒
      markWechatGroupPopupShown();
    }, 600);
    return () => window.clearTimeout(t);
  }, []);

  const closeWechatGroup = () => setWechatGroupOpen(false);

  const atlasNav = useMemo(
    () => ATLAS_TABS.map((t) => ({ ...t, count: atlasSubTabCount(t.id) })),
    [],
  );

  const sideSections: SideSection[] = useMemo(() => [
    {
      items: PRIMARY_TABS.map((t) => ({ id: t.id, label: t.label, icon: t.icon })),
    },
    {
      title: '图鉴',
      items: ATLAS_TABS.map((t) => ({ id: `atlas:${t.id}`, label: t.label, icon: t.icon, count: atlasSubTabCount(t.id) })),
    },
    {
      title: '工具',
      items: TOOLS_TABS.map((t) => ({ id: `tools:${t.id}`, label: t.longLabel ?? t.label, icon: t.icon })),
    },
  ], []);

  const sideActiveId = useMemo(() => {
    if (route.tab === 'atlas') return `atlas:${sub}`;
    if (route.tab === 'tools') return `tools:${sub}`;
    return route.tab;
  }, [route.tab, sub]);

  const handleSideSelect = useCallback((id: string) => {
    if (id.startsWith('atlas:')) { navigate({ tab: 'atlas', sub: id.slice(6) }); return; }
    if (id.startsWith('tools:')) { navigate({ tab: 'tools', sub: id.slice(6) }); return; }
    navigate({ tab: id as TabId });
  }, [navigate]);

  // 首页入口：历史遗留的字符串 target 在此集中翻译成路由
  const handleHomeNavigate = useCallback((target: string) => {
    switch (target) {
      case 'calc': return navigate({ tab: 'calc' });
      case 'calc_farm': setCalcMode('farm'); return navigate({ tab: 'calc' });
      case 'calc_ranch': setCalcMode('ranch'); return navigate({ tab: 'calc' });
      case 'atlas': return navigate({ tab: 'atlas', sub: 'crops' });
      case 'atlas_lands': return navigate({ tab: 'atlas', sub: 'lands' });
      case 'atlas_collection': return navigate({ tab: 'atlas', sub: 'collection' });
      case 'atlas_pedestal': return navigate({ tab: 'atlas', sub: 'pedestal' });
      case 'atlas_mutation': return navigate({ tab: 'atlas', sub: 'mutation' });
      case 'atlas_costume': return navigate({ tab: 'atlas', sub: 'costume' });
      case 'atlas_ranch': return navigate({ tab: 'atlas', sub: 'ranch' });
      case 'items_seed': return navigate({ tab: 'items', sub: '05' });
      case 'items_gold': return navigate({ tab: 'items', sub: '17' });
      case 'more_level': return navigate({ tab: 'tools', sub: 'level' });
      case 'more_land': return navigate({ tab: 'tools', sub: 'land' });
      case 'more_ranch': return navigate({ tab: 'tools', sub: 'ranch' });
      default: return undefined;
    }
  }, [navigate]);

  const renderContent = () => {
    switch (route.tab) {
      case 'home':
        return <HomeTab onNavigate={handleHomeNavigate} />;

      case 'calc':
        return <CalculatorHub mode={calcMode} onModeChange={setCalcMode} />;

      case 'atlas':
        return (
          <div className="space-y-4">
            {/* 桌面端的图鉴分类已经全部在左侧固定侧栏里，这里只保留手机端的横滚分类 */}
            <div className="lg:hidden">
              <CategoryRail
                items={atlasNav}
                value={sub}
                onChange={(id) => navigate({ tab: 'atlas', sub: id })}
                ariaLabel="图鉴分类"
              />
            </div>
            <div className="min-w-0">
              {sub === 'crops' && <CropAtlasTab />}
              {sub === 'lands' && <LandAtlasTab />}
              {sub === 'mutation' && <MutationAtlasTab />}
              {sub === 'costume' && <CostumeAtlasTab />}
              {sub === 'ranch' && <RanchAtlasTab />}
              {sub === 'collection' && <CollectionAtlasTab />}
              {sub === 'pedestal' && <PedestalAtlasTab />}
            </div>
          </div>
        );

      case 'items':
        return (
          <ItemsTab
            categoryId={sub || DEFAULT_SUB.items}
            onCategoryChange={(id) => navigate({ tab: 'items', sub: id })}
          />
        );

      case 'tools':
        return (
          <div className="space-y-4">
            <div className="sticky top-14 z-10 -mx-4 px-4 py-2 glass-bg">
              <SegmentedTabs
                items={TOOLS_TABS}
                value={sub}
                onChange={(id) => navigate({ tab: 'tools', sub: id })}
                full
                ariaLabel="工具"
              />
            </div>
            {sub === 'level' && <LevelSearchTab />}
            {sub === 'land' && <LandUpgradeCalcTab />}
            {sub === 'ranch' && <RanchOverviewTab />}
          </div>
        );

      default:
        return <HomeTab onNavigate={handleHomeNavigate} />;
    }
  };

  const pageTitle = TAB_TITLE[route.tab];
  const subName = subLabel(route.tab, sub);
  const hideBackToTop = route.tab === 'tools' && sub === 'ranch';

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-[100dvh] bg-[var(--bg)] text-[var(--text)]">

      {/* 桌面端固定侧栏 */}
      <SideNav
        sections={sideSections}
        activeId={sideActiveId}
        onSelect={handleSideSelect}
        brand={
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-[6px] grid place-items-center bg-[var(--primary)] text-[var(--on-primary)] shrink-0">
              <Icon as={Wheat} size="sm" />
            </span>
            <span className="text-[13px] font-bold truncate">QQ农场收益计算器</span>
          </div>
        }
        footer={
          <button
            type="button"
            onClick={toggleTheme}
            className="w-full flex items-center gap-2.5 h-9 px-2 rounded-[6px] text-[13px] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] transition-colors active:scale-[0.98]"
          >
            <Icon as={theme === 'dark' ? Sun : Moon} size="sm" />
            <span>{theme === 'dark' ? '切换到浅色' : '切换到深色'}</span>
          </button>
        }
      />

      <div className="lg:pl-[var(--sidebar-w)]">
        {/* 顶栏：玻璃拟态 + 滚动后加深描边 */}
        <header
          className={[
            'sticky top-0 z-[20] h-14 flex items-center gap-1 px-4 lg:px-8 glass',
            'border-b transition-[border-color,box-shadow] duration-200',
            scrolled
              ? 'border-[var(--border)] shadow-[var(--shadow-sm)]'
              : 'border-transparent',
          ].join(' ')}
        >
          <div className="flex-1 min-w-0 flex items-center gap-2">
            <span className="lg:hidden w-7 h-7 rounded-[6px] grid place-items-center bg-[var(--primary)] text-[var(--on-primary)] shrink-0">
              <Icon as={Wheat} size="sm" />
            </span>
            <div className="min-w-0 leading-tight">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={pageTitle}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16 }}
                  className="text-[15px] font-bold truncate"
                >
                  {pageTitle}
                </motion.div>
              </AnimatePresence>
              {subName && (
                <div className="text-[11px] text-[var(--text-tertiary)] truncate">{subName}</div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setWechatGroupOpen(true)}
            aria-label="加微信群"
            title="加微信群"
            className="w-11 h-11 rounded-[8px] grid place-items-center hover:bg-[var(--bg-subtle)] transition-[background,transform] duration-150 active:scale-95"
            style={{ color: 'var(--wechat)' }}
          >
            <WeChatGroupIcon size={20} />
          </button>

          <button
            type="button"
            onClick={() => setDonateOpen(true)}
            aria-label="请作者喝杯咖啡"
            title="请作者喝杯咖啡"
            className="relative w-11 h-11 rounded-[8px] grid place-items-center hover:bg-[var(--bg-subtle)] transition-[background,transform] duration-150 active:scale-95"
            style={{ color: 'var(--warning-fg)' }}
          >
            {/* 光晕 + 杯子轻晃：每 3.2s 一次，提示这里可以点 */}
            <span className="absolute inset-0 grid place-items-center pointer-events-none" aria-hidden>
              <span className="donate-ring w-7 h-7 rounded-full" />
            </span>
            <span className="donate-bob relative grid place-items-center">
              <Icon as={Coffee} size="md" />
            </span>
          </button>

          <IconButton
            icon={theme === 'dark' ? Sun : Moon}
            label="切换主题"
            onClick={toggleTheme}
          />

          <IconButton icon={MoreHorizontal} label="设置" onClick={() => setMoreOpen(true)} />
        </header>

        {/* 内容 */}
        <main className="mx-auto w-full max-w-[var(--content-max)] px-4 lg:px-8 pt-3 lg:pt-6 pb-[calc(64px+env(safe-area-inset-bottom,0px)+20px)] lg:pb-12">
          <div key={route.tab} className="page-enter">
            <Suspense fallback={<TabSkeleton />}>
              {renderContent()}
            </Suspense>
          </div>
        </main>
      </div>

      {/* 手机端底部导航 */}
      <TabBar
        items={PRIMARY_TABS.map((t) => ({ id: t.id, label: t.label, icon: t.icon }))}
        value={route.tab}
        onChange={(id) => navigate({ tab: id as TabId })}
      />

      <BackToTop hidden={hideBackToTop} />

      {/* 设置：皮肤 + 数据版本（加群/打赏/主题已在顶栏常驻） */}
      <Sheet open={moreOpen} onClose={() => setMoreOpen(false)} title="设置" size="sm">
        <div className="space-y-4">
          <div>
            <div className="text-[12px] font-medium text-[var(--text-tertiary)] mb-2">配色皮肤</div>
            <div className="grid grid-cols-3 gap-2">
              {SKINS.map((sk) => {
                const active = skin === sk.id;
                return (
                  <button
                    key={sk.id}
                    type="button"
                    onClick={() => setSkin(sk.id)}
                    aria-pressed={active}
                    className={[
                      'rounded-[10px] border p-2 text-left press',
                      active
                        ? 'border-[var(--primary)] bg-[var(--primary-subtle)] shadow-[var(--shadow-xs)]'
                        : 'border-[var(--border)] hover:border-[var(--border-strong)]',
                    ].join(' ')}
                  >
                    <span className="flex items-center gap-1 mb-2">
                      {sk.swatch.map((c, i) => (
                        <span
                          key={i}
                          className="w-4 h-4 rounded-full border border-black/10"
                          style={{ background: c }}
                        />
                      ))}
                    </span>
                    <span className="block text-[12px] font-semibold text-[var(--text)]">{sk.name}</span>
                    <span className="block text-[11px] text-[var(--text-tertiary)] truncate">{sk.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-3 h-11 px-2 rounded-[8px] bg-[var(--bg-subtle)] text-[13px] text-[var(--text-tertiary)]">
            <Icon as={Info} size="sm" />
            <span>数据截至 {DATA_VERSION}</span>
          </div>
        </div>
      </Sheet>

      <WeChatGroupModal open={wechatGroupOpen} onClose={closeWechatGroup} />
      <DonateModal open={donateOpen} onClose={() => setDonateOpen(false)} />
    </div>
    </MotionConfig>
  );
}
