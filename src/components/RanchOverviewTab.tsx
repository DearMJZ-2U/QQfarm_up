// 工具 · 牧场全览 —— 嵌入 public/ranch_overview.html（单文件自包含，图片全部内联）
//
// 和「等级查询 / 土地升级所需」保持同一种观感：整页自然滚动，不做成一屏高的窗口。
// 页面通过 postMessage 上报真实内容高度，这里把 iframe 撑到那个高度，滚动交给外层页面。
//
// 动物详情弹层必须由这边渲染：iframe 高度等于整页高度，里面的 position:fixed 会跑到
// 整页最底部，用户点卡片得滚到底才看得见。所以页面只把数据发过来（ranch-sheet），
// 弹层在 React 这层用 Portal 覆盖真实视口。
import { useEffect, useRef, useState } from 'react';
import { publicUrl } from './shared';
import { DetailSheet } from './ui';
import { useIframeSkin } from '../iframeSkin';

const MIN_H = 900;
const STAGE_LABEL = ['幼崽', '幼年', '成长', '成熟'];

interface SheetRow { k: string; v: string }
interface SheetData {
  name: string;
  lv?: string;
  meta?: string;
  rateNum?: string;
  rateUnit?: string;
  stages: string[];
  rows: SheetRow[];
}

export default function RanchOverviewTab() {
  const [ready, setReady] = useState(false);
  const [height, setHeight] = useState(MIN_H);
  const [sheet, setSheet] = useState<SheetData | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  // 把主站设计令牌注入 iframe，消除暖米色板与新设计的冲突
  useIframeSkin(iframeRef, ready);

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      const d = e.data as { type?: string; h?: number; data?: SheetData } | null;
      if (!d || typeof d !== 'object') return;

      if (d.type === 'ranch-height' && typeof d.h === 'number' && d.h > 300) {
        setHeight(Math.ceil(d.h));
      }
      if (d.type === 'ranch-scroll-top' && boxRef.current) {
        const top = boxRef.current.getBoundingClientRect().top + window.scrollY - 8;
        window.scrollTo({ top, behavior: 'smooth' });
      }
      if (d.type === 'ranch-sheet' && d.data) {
        setSheet(d.data);
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);

  // 滚动锁 / ESC / 点遮罩关闭统一交给 DetailSheet，这里不再重复处理

  return (
    <>
      <div ref={boxRef} className="relative w-full" style={{ height, transition: 'height 0.18s ease' }}>
        {!ready && (
          <div className="absolute inset-x-0 top-24 grid place-items-center animate-pulse pointer-events-none">
            <span className="text-xs font-bold" style={{ color: 'var(--ink-mute)' }}>牧场全览加载中…</span>
          </div>
        )}
        <iframe
          ref={iframeRef}
          src={publicUrl('ranch_overview.html')}
          title="牧场全览"
          onLoad={() => setReady(true)}
          className="w-full h-full block border-0"
          style={{ background: 'transparent' }}
          scrolling="no"
        />
      </div>

      <DetailSheet
        open={!!sheet}
        onClose={() => setSheet(null)}
        size="md"
        title={sheet?.name ?? ''}
        subtitle={sheet?.meta}
        media={sheet?.stages[3] ? (
          <img src={sheet.stages[3]} alt={sheet.name} className="w-12 h-12 sm:w-16 sm:h-16 object-contain" />
        ) : null}
        mediaBg="var(--primary-subtle)"
        chips={sheet && (
          <>
            {sheet.lv && (
              <span className="text-[11px] font-bold px-1.5 py-0.5 rounded"
                style={{ background: 'var(--sun-bg)', color: 'var(--sun-deep)' }}>{sheet.lv}</span>
            )}
            {sheet.rateNum && (
              <span className="text-[13px] font-bold" style={{ color: 'var(--leaf-deep)' }}>
                {sheet.rateNum}
                <span className="text-[11px] font-bold ml-0.5" style={{ color: 'var(--ink-mute)' }}>{sheet.rateUnit}</span>
              </span>
            )}
          </>
        )}
      >
        {sheet && (
          <>
            {/* 四阶段 */}
            <div className="grid grid-cols-4 gap-1.5">
              {sheet.stages.map((src, i) => (
                <figure key={i} className="text-center m-0">
                  <img src={src} alt="" className="w-full aspect-square object-contain" />
                  <figcaption className="text-[11px]" style={{ color: 'var(--ink-mute)' }}>{STAGE_LABEL[i]}</figcaption>
                </figure>
              ))}
            </div>

            {/* 明细 */}
            <div className="mt-2">
              {sheet.rows.map((r, i) => (
                <div key={i} className="flex justify-between gap-2 py-1.5 text-[12.5px]"
                  style={{ borderBottom: i === sheet.rows.length - 1 ? 'none' : '1px dashed var(--line)' }}>
                  <span style={{ color: 'var(--ink-mute)' }}>{r.k}</span>
                  <span className="text-right" style={{ color: 'var(--ink-soft)' }}
                    dangerouslySetInnerHTML={{ __html: r.v }} />
                </div>
              ))}
            </div>
          </>
        )}
      </DetailSheet>
    </>
  );
}
