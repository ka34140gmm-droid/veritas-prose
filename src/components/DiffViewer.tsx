import React, { useMemo } from 'react';
import { computeWordDiff } from '../utils/diff';

interface DiffViewerProps {
  original: string;
  revised: string;
  onUseRevised?: () => void;
}

export const DiffViewer: React.FC<DiffViewerProps> = ({
  original,
  revised,
  onUseRevised,
}) => {
  const segments = useMemo(
    () => computeWordDiff(original, revised),
    [original, revised]
  );

  const hasChanges = segments.some((s) => s.type !== 'equal');

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Original vs. Corrected Comparison
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Removed text is struck through in red; additions appear in green.
          </p>
        </div>
        {onUseRevised && hasChanges && (
          <button
            type="button"
            onClick={onUseRevised}
            className="cursor-pointer rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 whitespace-nowrap"
          >
            Replace Draft with Corrected Text
          </button>
        )}
      </div>

      {!hasChanges ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          No textual differences detected between your current draft and the corrected version.
        </p>
      ) : (
        <div className="whitespace-pre-wrap text-[15px] leading-[1.8] text-slate-800 dark:text-slate-200">
          {segments.map((seg, idx) => {
            if (seg.type === 'equal') {
              return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
            }
            if (seg.type === 'removed') {
              return (
                <del
                  key={idx}
                  className="rounded bg-rose-100 px-0.5 text-rose-800 line-through dark:bg-rose-950/70 dark:text-rose-300"
                >
                  {seg.text}
                </del>
              );
            }
            return (
              <ins
                key={idx}
                className="rounded bg-emerald-100 px-0.5 text-emerald-900 no-underline dark:bg-emerald-950/70 dark:text-emerald-300"
              >
                {seg.text}
              </ins>
            );
          })}
        </div>
      )}
    </div>
  );
};
