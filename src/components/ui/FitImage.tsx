import React from 'react';

/**
 * 等视觉尺寸的图片。
 *
 * 问题：游戏素材画布大小差不多，但**透明留白**差别很大。同样 `object-contain` 塞进方框，
 * 留白少的（土地、变异、蜜薯）看着是满格，留白多的（牧场动物、展台）只有六七成，
 * 一排放一起大小明显不齐。
 *
 * 做法：加载后量一次「不透明像素的包围盒」，再把内容按包围盒缩放到统一的占比并居中。
 * 这样留白多少都不影响观感，同一排图标看起来一样大。
 *
 * 注意：图片用 100%×100% 铺满父容器（父容器必须是有确定尺寸的方框），
 * **不能**写死 px 宽度——父容器带 border 时内容区更窄，
 * img 的 `max-width:100%` 会把宽度压扁，图就被拉伸、偏位了。
 */

export interface FitImageProps {
  src: string;
  alt?: string;
  /**
   * 内容（不含透明留白）最长边占方框的比例。
   * 1 = 贴边（最满，但极细的边缘可能被裁掉 1px）；0.92 = 四周各留 4%。
   */
  fill?: number;
  /** 加载失败时显示的内容 */
  fallback?: React.ReactNode;
  className?: string;
  eager?: boolean;
}

interface Fit {
  k: number;
  /** 位移，按自身尺寸的百分比（与容器像素尺寸无关，容器怎么变都对） */
  tx: number;
  ty: number;
}

const fitCache = new Map<string, Fit>();
const IDENTITY: Fit = { k: 1, tx: 0, ty: 0 };

/** 量不透明包围盒 → 缩放 + 位移（百分比） */
function measureFit(src: string, fill: number): Promise<Fit> {
  const key = `${src}|${fill}`;
  const hit = fitCache.get(key);
  if (hit) return Promise.resolve(hit);

  return new Promise<Fit>((resolve) => {
    const done = (fit: Fit) => {
      fitCache.set(key, fit);
      resolve(fit);
    };
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      try {
        const N = 64;
        const iw = img.naturalWidth || 1;
        const ih = img.naturalHeight || 1;
        const c = document.createElement('canvas');
        c.width = N;
        c.height = N;
        const g = c.getContext('2d');
        if (!g) return done(IDENTITY);
        // 与 object-contain 一致：等比铺进正方形并居中
        const s = Math.min(N / iw, N / ih);
        const dw = iw * s;
        const dh = ih * s;
        g.drawImage(img, (N - dw) / 2, (N - dh) / 2, dw, dh);

        const data = g.getImageData(0, 0, N, N).data;
        let minX = N, minY = N, maxX = -1, maxY = -1;
        for (let y = 0; y < N; y++) {
          for (let x = 0; x < N; x++) {
            if (data[(y * N + x) * 4 + 3] > 10) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }
        if (maxX < 0) return done(IDENTITY); // 全透明

        const cw = (maxX - minX + 1) / N;
        const ch = (maxY - minY + 1) / N;
        const k = Math.min(3, Math.max(0.5, fill / Math.max(cw, ch)));
        const cx = (minX + maxX + 1) / 2 / N;
        const cy = (minY + maxY + 1) / 2 / N;
        done({ k, tx: k * (0.5 - cx) * 100, ty: k * (0.5 - cy) * 100 });
      } catch {
        done(IDENTITY); // canvas 被污染 / 解码异常：退回原样
      }
    };
    img.onerror = () => done(IDENTITY);
    img.src = src;
  });
}

export function FitImage({ src, alt = '', fill = 0.96, fallback, className = '', eager = false }: FitImageProps) {
  const key = `${src}|${fill}`;
  const [fit, setFit] = React.useState<Fit | null>(() => fitCache.get(key) ?? null);
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    let alive = true;
    setFailed(false);
    setFit(fitCache.get(key) ?? null);
    measureFit(src, fill).then((f) => {
      if (alive) setFit(f);
    });
    return () => {
      alive = false;
    };
  }, [src, fill, key]);

  if (failed) return <>{fallback ?? null}</>;

  return (
    <img
      src={src}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => setFailed(true)}
      className={`object-contain ${className}`}
      style={{
        width: '100%',
        height: '100%',
        maxWidth: 'none',
        maxHeight: 'none',
        transform: fit
          ? `translate(${fit.tx.toFixed(2)}%, ${fit.ty.toFixed(2)}%) scale(${fit.k.toFixed(4)})`
          : undefined,
        transition: fit ? 'transform .16s ease-out' : undefined,
      }}
    />
  );
}
