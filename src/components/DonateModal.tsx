import { useState } from 'react';
import { DONATE } from '../donate';
import { Dialog, SegmentedTabs, Button } from './ui';

export default function DonateModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [channelId, setChannelId] = useState(DONATE.channels[0].id);
  const channel = DONATE.channels.find((c) => c.id === channelId) ?? DONATE.channels[0];

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={DONATE.title}
      description={DONATE.subtitle}
      size="sm"
      footer={
        <Button variant="primary" block onClick={onClose}>
          好的，谢谢作者
        </Button>
      }
    >
      <div className="space-y-3">
        <SegmentedTabs
          items={DONATE.channels.map((c) => ({ id: c.id, label: c.label }))}
          value={channel.id}
          onChange={setChannelId}
          full
          ariaLabel="打赏渠道"
        />

        <div className="flex items-center justify-center">
          <img
            key={channel.id}
            src={channel.qrSrc}
            alt={`${channel.label}打赏二维码`}
            width={channel.width}
            height={channel.height}
            className="block h-[240px] sm:h-[260px] w-auto rounded-[10px] bg-white"
            style={{ border: '1px solid var(--border)' }}
          />
        </div>

        <p className="text-[12px] text-[var(--text-tertiary)] text-center">{channel.hint}</p>
        <p className="text-[11px] text-[var(--text-tertiary)] text-center">{DONATE.note}</p>
      </div>
    </Dialog>
  );
}
