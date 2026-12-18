import { formatTimeMMSS } from '../utils/anclaLogic';

interface CircularCountdownProps {
  secondsLeft: number;
  totalSeconds: number;
  isRunning: boolean;
  label?: string;
  size?: 'lg' | 'sm';
}

export function CircularCountdown({
  secondsLeft,
  totalSeconds,
  isRunning,
  label,
  size = 'lg',
}: CircularCountdownProps) {
  const safeTotal = Math.max(1, totalSeconds);
  const ratio = Math.min(1, Math.max(0, secondsLeft / safeTotal));

  const dimension = size === 'lg' ? 196 : 64;
  const strokeWidth = size === 'lg' ? 6 : 4;
  const radius = (dimension - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - ratio);

  const isCompleted = secondsLeft === 0;

  if (size === 'sm') {
    return (
      <div className="flex items-center gap-3">
        <div className="relative flex items-center justify-center shrink-0">
          <svg
            width={dimension}
            height={dimension}
            viewBox={`0 0 ${dimension} ${dimension}`}
            className="-rotate-90"
            aria-hidden="true"
          >
            <circle
              cx={dimension / 2}
              cy={dimension / 2}
              r={radius}
              fill="none"
              stroke="#E7E3DA"
              strokeWidth={strokeWidth}
            />
            <circle
              cx={dimension / 2}
              cy={dimension / 2}
              r={radius}
              fill="none"
              stroke="#6B8E78"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-[stroke-dashoffset] duration-700 ease-out"
            />
          </svg>
          <span className="absolute font-mono text-xs font-medium tabular-nums text-[#2D312E]">
            {formatTimeMMSS(secondsLeft)}
          </span>
        </div>
        {label ? (
          <span className="text-xs text-[#656C67] leading-snug">{label}</span>
        ) : null}
      </div>
    );
  }

  return (
    <div
      className="relative mx-auto flex items-center justify-center my-2"
      style={{ width: dimension, height: dimension }}
      role="timer"
      aria-live="off"
      aria-label={`Temporizador: ${formatTimeMMSS(secondsLeft)}`}
    >
      <svg
        width={dimension}
        height={dimension}
        viewBox={`0 0 ${dimension} ${dimension}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={dimension / 2}
          cy={dimension / 2}
          r={radius}
          fill="none"
          stroke="#ECE8DF"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={dimension / 2}
          cy={dimension / 2}
          r={radius}
          fill="none"
          stroke="#6B8E78"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
        <span
          className="font-mono text-4xl font-medium tracking-tight tabular-nums text-[#2D312E]"
          data-testid="timer-readout"
        >
          {formatTimeMMSS(secondsLeft)}
        </span>
        <span className="mt-1 text-xs text-[#656C67]">
          {isCompleted
            ? 'Pausa completada'
            : isRunning
              ? label || 'En calma'
              : 'Listo para iniciar'}
        </span>
      </div>
    </div>
  );
}
