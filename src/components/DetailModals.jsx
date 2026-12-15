import React, { useEffect, useState } from 'react';
import { formatMoney, getCategoryEmoji } from '../utils/finance';

export default function DetailModals({
  selectedTx,
  onCloseTx,
  onDeleteTx,
  resolvingUtang,
  onCloseUtang,
  onConfirmResolveUtang,
  collections = [],
}) {
  const [resolveTargetColId, setResolveTargetColId] = useState('col_cash');

  useEffect(() => {
    if (resolvingUtang) {
      setResolveTargetColId(collections[0]?.id || 'col_cash');
    }
  }, [resolvingUtang, collections]);

  return (
    <>
      {/* Transaction Detail Modal */}
      {selectedTx && (
        <div className="absolute inset-0 z-40 bg-black/60 backdrop-blur-xs flex items-end justify-center">
          <div className="w-full liquid-glass-card rounded-b-none p-6 animate-slide-up space-y-4">
            <div className="flex items-center justify-between">
              <span className="liquid-glass-pill px-3 py-1 text-xs font-bold">
                {getCategoryEmoji(selectedTx.category, selectedTx.type)}{' '}
                {selectedTx.category}
              </span>
              <button
                type="button"
                onClick={onCloseTx}
                className="text-sm text-[var(--text-muted)]"
              >
                ✕
              </button>
            </div>

            <div className="text-3xl font-extrabold tabular-nums">
              {selectedTx.type === 'add'
                ? '+'
                : selectedTx.type === 'transfer'
                ? ''
                : '−'}
              {formatMoney(selectedTx.amount)}
            </div>

            <div className="text-xs text-[var(--text-muted)]">
              {collections.find((c) => c.id === selectedTx.collectionId)?.name ||
                'Wallet'}{' '}
              •{' '}
              {new Date(selectedTx.date).toLocaleString('en-US', {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
              })}
            </div>

            {selectedTx.note && (
              <div className="liquid-glass-pill px-4 py-2.5 text-sm">
                {selectedTx.note}
              </div>
            )}

            <button
              type="button"
              onClick={() => onDeleteTx(selectedTx)}
              className="press-scale w-full py-3.5 rounded-full font-extrabold text-sm text-white bg-[#F43F5E]"
            >
              Delete Entry &amp; Revert Balance
            </button>
          </div>
        </div>
      )}

      {/* Resolve Utang Modal */}
      {resolvingUtang && (
        <div className="absolute inset-0 z-40 bg-black/60 backdrop-blur-xs flex items-end justify-center">
          <div className="w-full liquid-glass-card rounded-b-none p-6 animate-slide-up space-y-4">
            <div className="flex items-center justify-between">
              <span className="liquid-glass-pill px-3 py-1 text-xs font-bold text-amber-400">
                🤝 Resolve Utang
              </span>
              <button
                type="button"
                onClick={onCloseUtang}
                className="text-sm text-[var(--text-muted)]"
              >
                ✕
              </button>
            </div>

            <div>
              <div className="text-lg font-extrabold">{resolvingUtang.name}</div>
              <div className="text-3xl font-extrabold tabular-nums text-amber-400 mt-0.5">
                {formatMoney(resolvingUtang.amount)}
              </div>
              {resolvingUtang.note && (
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  {resolvingUtang.note}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                Where did the payment go?
              </label>
              <div className="flex flex-wrap gap-2">
                {collections.map((col) => {
                  const isSelected = col.id === resolveTargetColId;
                  return (
                    <button
                      key={col.id}
                      type="button"
                      onClick={() => setResolveTargetColId(col.id)}
                      className={`press-scale flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-bold ${
                        isSelected
                          ? 'bg-[#10B981] text-white'
                          : 'liquid-glass-pill text-[var(--text-primary)]'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: col.color }}
                      />
                      <span>{col.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                onConfirmResolveUtang(resolvingUtang, resolveTargetColId)
              }
              className="press-scale w-full py-3.5 rounded-full font-extrabold text-sm text-white bg-[#10B981]"
            >
              Resolve &amp; Add to Collection
            </button>
          </div>
        </div>
      )}
    </>
  );
}