import { Compass } from 'lucide-react';

/**
 * First use on this device: one compact, inline strip (never a blocking pop-up, never a hero).
 * Starting or declining only records the choice for this user on this device.
 */
export function TourInvite({ onTour, onDecline }: { onTour: () => void; onDecline: () => void }) {
  return (
    <div className="ds-tour-invite" role="group" aria-labelledby="ds-tour-invite-title">
      <span className="ds-tour-invite-icon" aria-hidden="true">
        <Compass size={20} />
      </span>
      <div className="ds-tour-invite-text">
        <b id="ds-tour-invite-title">جديد هنا؟ خذ جولة قصيرة</b>
        <small>نعرّفك على اليوم والنشر والعروض والشاشة. لن يُحفظ أو يُنشر شيء أثناء الجولة.</small>
      </div>
      <div className="ds-tour-invite-actions">
        <button type="button" className="button primary" onClick={onTour}>
          ابدأ الجولة
        </button>
        <button type="button" className="tour-skip" onClick={onDecline}>
          ليس الآن
        </button>
      </div>
    </div>
  );
}
