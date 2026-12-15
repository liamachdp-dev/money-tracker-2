import React, { useEffect, useRef, useState } from 'react';
import {
  SWATCH_COLORS,
  extractLastEmoji,
  getCollectionEmoji,
  hexToHsv,
  hsvToHex,
} from '../utils/finance';

export default function CollectionModals({
  newColModalOpen,
  onCloseNewCol,
  onCreateCollection,
  editingCol,
  onCloseEditCol,
  onUpdateCollection,
  onToast,
}) {
  // New Collection State
  const [newColName, setNewColName] = useState('');
  const [newColEmoji, setNewColEmoji] = useState('💵');
  const [newColBalance, setNewColBalance] = useState('');
  const [newColColor, setNewColColor] = useState(SWATCH_COLORS[3]);
  const [hsvColor, setHsvColor] = useState(() => hexToHsv(SWATCH_COLORS[3]));
  const [showCustomSpectrum, setShowCustomSpectrum] = useState(false);

  // Edit Collection State
  const [editColName, setEditColName] = useState('');
  const [editColEmoji, setEditColEmoji] = useState('💵');
  const [editColColor, setEditColColor] = useState(SWATCH_COLORS[3]);
  const [editHsvColor, setEditHsvColor] = useState(() => hexToHsv(SWATCH_COLORS[3]));
  const [showEditCustomSpectrum, setShowEditCustomSpectrum] = useState(false);

  const satBoxRef = useRef(null);
  const hueBarRef = useRef(null);
  const [draggingPicker, setDraggingPicker] = useState(null);

  useEffect(() => {
    if (!editingCol) return;
    const startColor = /^#[0-9A-Fa-f]{6}$/.test(editingCol.color)
      ? editingCol.color
      : SWATCH_COLORS[3];
    setEditColName(editingCol.name || '');
    setEditColEmoji(getCollectionEmoji(editingCol));
    setEditColColor(startColor);
    setEditHsvColor(hexToHsv(startColor));
    setShowEditCustomSpectrum(false);
  }, [editingCol]);

  const updateSatValFromEvent = (clientX, clientY, isEdit = false) => {
    if (!satBoxRef.current) return;
    const rect = satBoxRef.current.getBoundingClientRect();
    const s = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const v = Math.min(1, Math.max(0, 1 - (clientY - rect.top) / rect.height));
    if (isEdit) {
      setEditHsvColor((prev) => {
        const next = { ...prev, s, v };
        setEditColColor(hsvToHex(next.h, next.s, next.v));
        return next;
      });
    } else {
      setHsvColor((prev) => {
        const next = { ...prev, s, v };
        setNewColColor(hsvToHex(next.h, next.s, next.v));
        return next;
      });
    }
  };

  const updateHueFromEvent = (clientX, isEdit = false) => {
    if (!hueBarRef.current) return;
    const rect = hueBarRef.current.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const h = ratio * 360;
    if (isEdit) {
      setEditHsvColor((prev) => {
        const next = { ...prev, h };
        setEditColColor(hsvToHex(next.h, next.s, next.v));
        return next;
      });
    } else {
      setHsvColor((prev) => {
        const next = { ...prev, h };
        setNewColColor(hsvToHex(next.h, next.s, next.v));
        return next;
      });
    }
  };

  useEffect(() => {
    if (!draggingPicker) return;
    const handleMove = (e) => {
      const pt = e.touches ? e.touches[0] : e;
      if (draggingPicker === 'sat') {
        updateSatValFromEvent(pt.clientX, pt.clientY, false);
      } else if (draggingPicker === 'hue') {
        updateHueFromEvent(pt.clientX, false);
      } else if (draggingPicker === 'edit-sat') {
        updateSatValFromEvent(pt.clientX, pt.clientY, true);
      } else if (draggingPicker === 'edit-hue') {
        updateHueFromEvent(pt.clientX, true);
      }
    };
    const handleUp = () => setDraggingPicker(null);

    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    window.addEventListener('touchmove', handleMove, { passive: false });
    window.addEventListener('touchend', handleUp);
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
      window.removeEventListener('touchmove', handleMove);
      window.removeEventListener('touchend', handleUp);
    };
  }, [draggingPicker]);

  const handleSaveNew = () => {
    const trimmed = newColName.trim();
    if (!trimmed) {
      onToast?.('Enter a collection name', 'rose');
      return;
    }
    const initBal = parseFloat(newColBalance) || 0;
    onCreateCollection({
      id: `col_${Date.now()}`,
      name: trimmed,
      emoji: newColEmoji.trim() || '👛',
      color: /^#[0-9A-Fa-f]{6}$/.test(newColColor)
        ? newColColor
        : SWATCH_COLORS[3],
      balance: Number(initBal.toFixed(2)),
    });
    setNewColName('');
    setNewColEmoji('💵');
    setNewColBalance('');
    setNewColColor(SWATCH_COLORS[3]);
    setHsvColor(hexToHsv(SWATCH_COLORS[3]));
    setShowCustomSpectrum(false);
    onCloseNewCol();
  };

  const handleSaveEdit = () => {
    if (!editingCol) return;
    const trimmed = editColName.trim();
    if (!trimmed) {
      onToast?.('Enter a collection name', 'rose');
      return;
    }
    onUpdateCollection({
      ...editingCol,
      name: trimmed,
      emoji: editColEmoji.trim() || '👛',
      color: /^#[0-9A-Fa-f]{6}$/.test(editColColor)
        ? editColColor
        : SWATCH_COLORS[3],
    });
    onCloseEditCol();
  };

  return (
    <>
      {/* New Collection Modal */}
      {newColModalOpen && (
        <div className="absolute inset-0 z-40 bg-black/60 backdrop-blur-xs flex items-end justify-center">
          <div className="w-full liquid-glass-card rounded-b-none p-6 animate-slide-up space-y-4 max-h-[90dvh] overflow-y-auto no-scrollbar">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div
                  className="w-8 h-8 rounded-full bg-white/10 dark:bg-white/5 border-2 flex items-center justify-center text-sm shrink-0"
                  style={{ borderColor: newColColor }}
                >
                  {newColEmoji.trim() || '👛'}
                </div>
                <h3 className="text-base font-extrabold">New Collection</h3>
              </div>
              <button
                type="button"
                onClick={onCloseNewCol}
                className="text-sm text-[var(--text-muted)]"
              >
                ✕
              </button>
            </div>

            <div className="flex items-start gap-2.5">
              <div className="flex-1 min-w-0">
                <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5">
                  Collection Name
                </label>
                <input
                  type="text"
                  value={newColName}
                  onChange={(e) => setNewColName(e.target.value)}
                  placeholder="e.g., BPI Savings, GoTyme"
                  className="w-full h-11 px-4 rounded-full text-sm liquid-glass-pill focus:outline-none"
                />
              </div>

              <div className="w-[74px] shrink-0">
                <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5 text-center">
                  Emoji
                </label>
                <input
                  type="text"
                  value={newColEmoji}
                  onChange={(e) => {
                    const raw = e.target.value;
                    if (!raw.trim()) {
                      setNewColEmoji('');
                      return;
                    }
                    const onlyEmoji = extractLastEmoji(raw);
                    if (onlyEmoji) setNewColEmoji(onlyEmoji);
                  }}
                  placeholder="👛"
                  aria-label="Collection Emoji"
                  className="w-full h-11 px-2 rounded-full text-center text-xl liquid-glass-pill focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-[var(--text-muted)]">
                  Color Dot
                </label>
                <button
                  type="button"
                  onClick={() => setShowCustomSpectrum((v) => !v)}
                  className="text-[11px] font-bold text-emerald-400 hover:underline"
                >
                  {showCustomSpectrum
                    ? 'Hide Custom Spectrum'
                    : 'Custom Spectrum'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2">
                {SWATCH_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => {
                      setNewColColor(hex);
                      setHsvColor(hexToHsv(hex));
                    }}
                    className={`w-7 h-7 rounded-full transition-transform shrink-0 ${
                      newColColor.toUpperCase() === hex
                        ? 'scale-115 ring-2 ring-white'
                        : 'opacity-85'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}

                <button
                  type="button"
                  onClick={() => setShowCustomSpectrum((v) => !v)}
                  aria-label="Open Custom Color Picker"
                  className={`w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-xs font-extrabold text-white shadow-xs transition-transform ${
                    showCustomSpectrum ? 'scale-115 ring-2 ring-white' : ''
                  }`}
                  style={{
                    background:
                      'conic-gradient(#EF4444, #F97316, #EAB308, #10B981, #3B82F6, #6366F1, #8B5CF6, #EF4444)',
                  }}
                >
                  +
                </button>
              </div>

              {showCustomSpectrum && (
                <div className="p-3 rounded-2xl liquid-glass-card border border-white/15 space-y-3">
                  <div
                    ref={satBoxRef}
                    onMouseDown={(e) => {
                      setDraggingPicker('sat');
                      updateSatValFromEvent(e.clientX, e.clientY);
                    }}
                    onTouchStart={(e) => {
                      const pt = e.touches[0];
                      setDraggingPicker('sat');
                      updateSatValFromEvent(pt.clientX, pt.clientY);
                    }}
                    className="relative w-full h-32 rounded-xl overflow-hidden cursor-crosshair select-none touch-none"
                    style={{
                      backgroundColor: `hsl(${hsvColor.h}, 100%, 50%)`,
                      backgroundImage:
                        'linear-gradient(to top, #000000, transparent), linear-gradient(to right, #FFFFFF, transparent)',
                    }}
                  >
                    <div
                      className="pointer-events-none absolute w-4 h-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_4px_rgba(0,0,0,0.8)]"
                      style={{
                        left: `${hsvColor.s * 100}%`,
                        top: `${(1 - hsvColor.v) * 100}%`,
                        backgroundColor: newColColor,
                      }}
                    />
                  </div>

                  <div
                    ref={hueBarRef}
                    onMouseDown={(e) => {
                      setDraggingPicker('hue');
                      updateHueFromEvent(e.clientX);
                    }}
                    onTouchStart={(e) => {
                      const pt = e.touches[0];
                      setDraggingPicker('hue');
                      updateHueFromEvent(pt.clientX);
                    }}
                    className="relative w-full h-3.5 rounded-full cursor-pointer select-none touch-none"
                    style={{
                      background:
                        'linear-gradient(to right, #FF0000 0%, #FFFF00 17%, #00FF00 33%, #00FFFF 50%, #0000FF 67%, #FF00FF 83%, #FF0000 100%)',
                    }}
                  >
                    <div
                      className="pointer-events-none absolute top-1/2 w-4 h-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white border-2 border-slate-900 shadow-md"
                      style={{ left: `${(hsvColor.h / 360) * 100}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5">
                Initial Balance (PHP)
              </label>
              <input
                type="number"
                step="0.01"
                value={newColBalance}
                onChange={(e) => setNewColBalance(e.target.value)}
                placeholder="0.00"
                className="w-full px-4 py-2.5 rounded-full text-sm liquid-glass-pill focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={handleSaveNew}
              className="press-scale w-full py-3.5 rounded-full font-extrabold text-sm bg-[#10B981] text-white"
            >
              Create Collection
            </button>
          </div>
        </div>
      )}

      {/* Edit Collection Modal */}
      {editingCol && (
        <div className="absolute inset-0 z-40 bg-black/60 backdrop-blur-xs flex items-end justify-center">
          <div className="w-full liquid-glass-card rounded-b-none p-6 animate-slide-up space-y-4 max-h-[90dvh] overflow-y-auto no-scrollbar">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div
                  className="w-8 h-8 rounded-full bg-white/10 dark:bg-white/5 border-2 flex items-center justify-center text-sm shrink-0"
                  style={{ borderColor: editColColor }}
                >
                  {editColEmoji.trim() || '👛'}
                </div>
                <h3 className="text-base font-extrabold">Edit Collection</h3>
              </div>
              <button
                type="button"
                onClick={onCloseEditCol}
                className="text-sm text-[var(--text-muted)]"
              >
                ✕
              </button>
            </div>

            <div className="flex items-start gap-2.5">
              <div className="flex-1 min-w-0">
                <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5">
                  Collection Name
                </label>
                <input
                  type="text"
                  value={editColName}
                  onChange={(e) => setEditColName(e.target.value)}
                  placeholder="Collection name"
                  className="w-full h-11 px-4 rounded-full text-sm liquid-glass-pill focus:outline-none"
                />
              </div>

              <div className="w-[74px] shrink-0">
                <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5 text-center">
                  Emoji
                </label>
                <input
                  type="text"
                  value={editColEmoji}
                  onChange={(e) => {
                    const raw = e.target.value;
                    if (!raw.trim()) {
                      setEditColEmoji('');
                      return;
                    }
                    const onlyEmoji = extractLastEmoji(raw);
                    if (onlyEmoji) setEditColEmoji(onlyEmoji);
                  }}
                  placeholder="👛"
                  aria-label="Edit Collection Emoji"
                  className="w-full h-11 px-2 rounded-full text-center text-xl liquid-glass-pill focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-[var(--text-muted)]">
                  Color Dot
                </label>
                <button
                  type="button"
                  onClick={() => setShowEditCustomSpectrum((v) => !v)}
                  className="text-[11px] font-bold text-emerald-400 hover:underline"
                >
                  {showEditCustomSpectrum
                    ? 'Hide Custom Spectrum'
                    : 'Custom Spectrum'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2">
                {SWATCH_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => {
                      setEditColColor(hex);
                      setEditHsvColor(hexToHsv(hex));
                    }}
                    className={`w-7 h-7 rounded-full transition-transform shrink-0 ${
                      editColColor.toUpperCase() === hex
                        ? 'scale-115 ring-2 ring-white'
                        : 'opacity-85'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}

                <button
                  type="button"
                  onClick={() => setShowEditCustomSpectrum((v) => !v)}
                  aria-label="Open Custom Color Picker"
                  className={`w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-xs font-extrabold text-white shadow-xs transition-transform ${
                    showEditCustomSpectrum ? 'scale-115 ring-2 ring-white' : ''
                  }`}
                  style={{
                    background:
                      'conic-gradient(#EF4444, #F97316, #EAB308, #10B981, #3B82F6, #6366F1, #8B5CF6, #EF4444)',
                  }}
                >
                  +
                </button>
              </div>

              {showEditCustomSpectrum && (
                <div className="p-3 rounded-2xl liquid-glass-card border border-white/15 space-y-3">
                  <div
                    ref={satBoxRef}
                    onMouseDown={(e) => {
                      setDraggingPicker('edit-sat');
                      updateSatValFromEvent(e.clientX, e.clientY, true);
                    }}
                    onTouchStart={(e) => {
                      const pt = e.touches[0];
                      setDraggingPicker('edit-sat');
                      updateSatValFromEvent(pt.clientX, pt.clientY, true);
                    }}
                    className="relative w-full h-32 rounded-xl overflow-hidden cursor-crosshair select-none touch-none"
                    style={{
                      backgroundColor: `hsl(${editHsvColor.h}, 100%, 50%)`,
                      backgroundImage:
                        'linear-gradient(to top, #000000, transparent), linear-gradient(to right, #FFFFFF, transparent)',
                    }}
                  >
                    <div
                      className="pointer-events-none absolute w-4 h-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_4px_rgba(0,0,0,0.8)]"
                      style={{
                        left: `${editHsvColor.s * 100}%`,
                        top: `${(1 - editHsvColor.v) * 100}%`,
                        backgroundColor: editColColor,
                      }}
                    />
                  </div>

                  <div
                    ref={hueBarRef}
                    onMouseDown={(e) => {
                      setDraggingPicker('edit-hue');
                      updateHueFromEvent(e.clientX, true);
                    }}
                    onTouchStart={(e) => {
                      const pt = e.touches[0];
                      setDraggingPicker('edit-hue');
                      updateHueFromEvent(pt.clientX, true);
                    }}
                    className="relative w-full h-3.5 rounded-full cursor-pointer select-none touch-none"
                    style={{
                      background:
                        'linear-gradient(to right, #FF0000 0%, #FFFF00 17%, #00FF00 33%, #00FFFF 50%, #0000FF 67%, #FF00FF 83%, #FF0000 100%)',
                    }}
                  >
                    <div
                      className="pointer-events-none absolute top-1/2 w-4 h-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white border-2 border-slate-900 shadow-md"
                      style={{ left: `${(editHsvColor.h / 360) * 100}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleSaveEdit}
              className="press-scale w-full py-3.5 rounded-full font-extrabold text-sm bg-[#10B981] text-white"
            >
              Save Changes
            </button>
          </div>
        </div>
      )}
    </>
  );
}