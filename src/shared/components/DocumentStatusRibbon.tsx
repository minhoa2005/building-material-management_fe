import React from 'react';

interface Stage { label: string; icon: React.ReactNode; description?: string }

export function DocumentStatusRibbon({ stages, current }: { stages: Stage[]; current: number }) {
  return (
    <div aria-label="Tiến trình xử lý" className="flex max-w-full min-w-0 items-center overflow-x-auto py-0.5">
      <div className="flex items-center gap-1 text-xs font-medium">
        {stages.map((stage, idx) => {
          const isDone = idx < current;
          const isCurrent = idx === current;

          return (
            <React.Fragment key={stage.label}>
              {idx > 0 && (
                <div
                  className={`w-3 sm:w-4 h-0.5 ${
                    isDone ? 'bg-status-success' : isCurrent ? 'bg-brand' : 'bg-border-divider'
                  }`}
                />
              )}
              <div
                aria-current={isCurrent ? "step" : undefined}
                title={stage.description}
                className={`flex items-center gap-2 px-3 py-1 rounded-md border transition-colors ${
                  isCurrent
                    ? 'bg-brand text-text-inverse border-brand font-semibold'
                    : isDone
                      ? 'bg-status-success-light text-status-success border-status-success-border font-medium'
                      : 'bg-bg-app text-text-secondary border-border-divider'
                }`}
              >
                <span className="text-xs">{stage.icon}</span>
                <span className="whitespace-nowrap">{stage.label}</span>
              </div>
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}
