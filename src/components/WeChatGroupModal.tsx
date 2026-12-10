import type { CSSProperties } from 'react';
import { WECHAT_GROUP } from '../wechat-group';
import { Dialog, Button } from './ui';

// 顶部标题栏/顶栏的「加微信群」图标：两个错位对话气泡，小尺寸下也能一眼看出是聊天
export function WeChatGroupIcon({ size = 16, className = '', style }: { size?: number; className?: string; style?: CSSProperties }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}
      style={style}
      stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2.4" y="2.8" width="11.2" height="7.2" rx="2.6" />
      <rect x="10.4" y="12" width="11.2" height="7.2" rx="2.6" />
      <circle cx="6" cy="6.4" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="10" cy="6.4" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="14" cy="15.6" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="18" cy="15.6" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

// 微信群二维码是 7 天临时码：换掉 public/wechat-group-qr.png 并同步改 wechat-group.ts 的 EXPIRES_ON
// （改完会自动重新弹一次：EXPIRES_ON 同时是二维码版本指纹）
function isQrExpired(iso?: string) {
  if (!iso) return false;
  const end = new Date(`${iso}T23:59:59`);
  return Number.isFinite(end.getTime()) && Date.now() > end.getTime();
}

function formatExpiry(iso?: string) {
  if (!iso) return '';
  const d = new Date(`${iso}T00:00:00`);
  if (!Number.isFinite(d.getTime())) return '';
  return `${d.getMonth() + 1} 月 ${d.getDate()} 日`;
}

export default function WeChatGroupModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const expired = isQrExpired(WECHAT_GROUP.expiresOn);
  const expiresLabel = formatExpiry(WECHAT_GROUP.expiresOn);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="计算收益，极致运营，猛冲等级"
      description="微信群已开通，扫码进群聊最新玩法"
      size="sm"
      footer={
        <Button variant="primary" block onClick={onClose}>
          我知道了
        </Button>
      }
    >
      <div className="space-y-3">
        <div className="flex justify-center">
          <img
            src={WECHAT_GROUP.qrSrc}
            alt={`微信群「${WECHAT_GROUP.name}」二维码`}
            width={220}
            height={220}
            loading="eager"
            decoding="async"
            className="block rounded-[10px] w-[196px] h-[196px] sm:w-[220px] sm:h-[220px] object-contain bg-white"
            style={{ border: '1px solid var(--border)', opacity: expired ? 0.45 : 1 }}
          />
        </div>

        <p className="text-[12px] text-[var(--text-tertiary)] text-center">
          {expired ? '本期二维码已过期，等待作者更新' : '微信扫码进群 · 长按二维码也可识别'}
        </p>

        <div className="flex items-center gap-2 px-3 py-2 rounded-[8px] bg-[var(--bg-subtle)]">
          <span className="text-[11px] font-medium text-[var(--text-tertiary)] shrink-0">群名称</span>
          <span className="ml-auto text-[13px] font-semibold text-[var(--text)] truncate">{WECHAT_GROUP.name}</span>
        </div>

        {/* 二维码是 7 天临时码，提前说明免得扫了才发现失效；顺带说明「每周弹一次」不是 bug */}
        <div className="rounded-[8px] px-3 py-2 text-[11px] leading-relaxed text-[var(--text-tertiary)] bg-[var(--bg-subtle)]">
          {expired
            ? '本期二维码已过期，作者更新后即可重新扫码进群。'
            : `有效期至 ${expiresLabel || '更新后'} · 每周换一张，过期请稍后再来扫。`}
        </div>
      </div>
    </Dialog>
  );
}
