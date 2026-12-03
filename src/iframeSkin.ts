import { useEffect, type RefObject } from 'react';

/**
 * iframe 内嵌页（public/shudi_calc.html、public/ranch_overview.html）是自包含单文件，
 * 用的是各自的一套暖米色板，和主站新设计语言冲突明显。
 *
 * 不改原文件（它们是数据/逻辑自包含的产物，改 CSS 会牵动图片与布局），
 * 改为在加载完成后往 iframe 文档里注入一层变量覆盖：
 *   - 把两套命名（--cream/--ink3 与 --sub/--clay）都映射到主站的语义令牌
 *   - 背景改成透明，让主站底色透上来
 *
 * iframe 里的变量是字面量，不会自动跟随父页主题，所以监听 html.dark 的变化重新注入。
 */

const SKIN_ID = 'qqfarm-skin';

function token(name: string): string {
  if (typeof document === 'undefined') return '';
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

export function applyIframeSkin(iframe: HTMLIFrameElement | null) {
  if (!iframe) return;
  try {
    const doc = iframe.contentDocument;
    if (!doc || !doc.head) return;

    const css = `:root{
--bg:${token('--bg')};
--card:${token('--surface')};
--cream:${token('--bg-subtle')};
--ink:${token('--text')};
--ink2:${token('--text-secondary')};
--ink3:${token('--text-tertiary')};
--sub:${token('--text-secondary')};
--line:${token('--border')};
--leaf:${token('--primary')};
--green:${token('--primary')};
--greenbg:${token('--primary-subtle')};
--orange:${token('--warning-fg')};
--orange2:${token('--warning-fg')};
--sun:${token('--data-gold')};
--gold:${token('--data-gold')};
--berry:${token('--danger-fg')};
--red:${token('--danger-fg')};
--redbg:${token('--danger-bg')};
--sky:${token('--info-fg')};
--blue:${token('--info-fg')};
--bluebg:${token('--info-bg')};
--plum:${token('--data-purple')};
--clay:${token('--data-earth')};
}
html,body{background:transparent!important;}
body{font-family:system-ui,-apple-system,'PingFang SC','Microsoft YaHei',sans-serif!important;}
`;

    let el = doc.getElementById(SKIN_ID) as HTMLStyleElement | null;
    if (!el) {
      el = doc.createElement('style');
      el.id = SKIN_ID;
      doc.head.appendChild(el);
    }
    el.textContent = css;
  } catch {
    /* 跨域或文档不可访问时静默跳过，不影响功能 */
  }
}

export function useIframeSkin(ref: RefObject<HTMLIFrameElement | null>, ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    const apply = () => applyIframeSkin(ref.current);
    apply();

    const mo = new MutationObserver(apply);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => mo.disconnect();
  }, [ready, ref]);
}
