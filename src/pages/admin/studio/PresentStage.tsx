const stages = ['التطبيق على الشاشة', 'تجهيز الملفات', 'التقديم'] as const;
const digits = (n: number) => n.toLocaleString('ar');

/**
 * Where this presentation is: apply the mode, prepare files on the TV, then present. A status
 * strip, not navigation: it never changes anything by itself.
 */
export function PresentStage({ step }: { step: 0 | 1 | 2 }) {
  return (
    <ol className="cs-stage" aria-label="مراحل العرض">
      {stages.map((name, index) => (
        <li
          key={name}
          aria-current={index === step ? 'step' : undefined}
          className={index < step ? 'done' : index === step ? 'current' : ''}
        >
          <span aria-hidden="true">{digits(index + 1)}</span>
          {name}
        </li>
      ))}
    </ol>
  );
}
