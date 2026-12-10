// 微信交流群配置：群名 / 二维码 / 有效期只在这里改，弹窗和顶栏入口共用

// 微信群二维码是 7 天临时码：换图时把这里改成新的失效日期。
// 这个日期同时承担三个作用，所以换图必须改它、不能忘：
//   ① 弹窗显示「有效期至 X 月 X 日」
//   ② 作为二维码版本指纹 —— 日期一变就认为换了新码，老访客下次打开必弹
//   ③ 拼进图片 URL 的 ?v= 参数，避免浏览器 / GitHub Pages 缓存住上一张旧码
const EXPIRES_ON = '2026-12-17';

const BASE = (import.meta as any).env?.BASE_URL || '/';
const baseUrl = BASE.endsWith('/') ? BASE : `${BASE}/`;

export const WECHAT_GROUP: { name: string; qrSrc: string; expiresOn: string } = {
  name: 'QQ农场收益计算器（2）',
  // 二维码图片放在 public/ 下，构建时原样拷到站点根目录；用 BASE_URL 兼容 GitHub Pages 子路径
  qrSrc: `${baseUrl}wechat-group-qr.png?v=${EXPIRES_ON}`,
  expiresOn: EXPIRES_ON,
};

// ── 开屏弹窗节奏 ──────────────────────────────────────────────
// 旧实现是「整个浏览器只弹一次」，用户点过一次关闭后就永久不再提醒，
// 换码之后老访客永远看不到新二维码。现在改成两条触发条件，满足任意一条就弹：
//   ① 二维码换了（指纹 ≠ 上次弹过的指纹）→ 立刻弹，换码后第一批访客一定能看到
//   ② 距上次弹出满 7 天 → 再提醒一次，低频访客不会一直错过
// 记账存 { qr, at }；旧版只写了 '1'（语义等于「永久弹过」），迁移时按「没弹过」处理，
// 正好让所有老用户先把当前这张新码看一遍。
export const POPUP_STORE_KEY = 'qqfarm_wechatgroup_popup';
const LEGACY_SHOWN_KEY = 'qqfarm_wechatgroup_shown';
export const POPUP_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000;

// 指纹：有效期即版本号。同一天内换两次码属于极端情况，忽略。
export const qrFingerprint = () => WECHAT_GROUP.expiresOn;

export function shouldShowWechatGroupPopup(now = Date.now()): boolean {
  let rec: { qr?: unknown; at?: unknown } | null = null;
  try {
    const raw = localStorage.getItem(POPUP_STORE_KEY);
    rec = raw ? JSON.parse(raw) : null;
  } catch {
    rec = null; // 脏数据当作没弹过
  }
  const at = rec && typeof rec.at === 'number' ? rec.at : NaN;
  if (!Number.isFinite(at)) return true; // 没记录 / 记录损坏 / 旧版遗留
  if (at > now + 86400000) return true; // 系统时间被往回调过，记录不可信
  const qr = rec && typeof rec.qr === 'string' ? rec.qr : '';
  if (qr !== qrFingerprint()) return true; // 换码了 → 必弹
  return now - at >= POPUP_INTERVAL_MS; // 同一张码满 7 天 → 再弹一次
}

// 弹出即记账（不是关闭时才记），否则用户开着弹窗刷新会连弹
export function markWechatGroupPopupShown(now = Date.now()) {
  try {
    localStorage.setItem(POPUP_STORE_KEY, JSON.stringify({ qr: qrFingerprint(), at: now }));
    localStorage.removeItem(LEGACY_SHOWN_KEY);
  } catch {
    /* 隐私模式写不进去就算了，下次访问还会再弹 */
  }
}
