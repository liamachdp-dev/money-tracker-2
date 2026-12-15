import React from 'react';

export default function Navbar({
  activeTab,
  onSelectTab,
  fabMenuOpen,
  onToggleFabMenu,
  onCloseFabMenu,
  onOpenEntryMode,
}) {
  const handleTabClick = (tabId) => {
    onCloseFabMenu();
    onSelectTab(tabId);
  };

  return (
    <>
      {/* Floating Bottom "+" Action Menu */}
      {fabMenuOpen && (
        <div
          onClick={onCloseFabMenu}
          style={{
            paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 5.75rem)',
          }}
          className="absolute inset-0 z-20 bg-black/45 backdrop-blur-xs flex flex-col items-center justify-end px-6 animate-slide-up"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex flex-col gap-2.5 w-56"
          >
            <button
              type="button"
              onClick={() => {
                onCloseFabMenu();
                onOpenEntryMode('add');
              }}
              className="press-scale liquid-glass-pill py-3.5 px-5 flex items-center justify-center gap-2.5 font-extrabold text-sm text-[#10B981]"
            >
              <span className="text-lg leading-none">+</span>
              <span>Add</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onCloseFabMenu();
                onOpenEntryMode('deduct');
              }}
              className="press-scale liquid-glass-pill py-3.5 px-5 flex items-center justify-center gap-2.5 font-extrabold text-sm text-[#F43F5E]"
            >
              <span className="text-lg leading-none">−</span>
              <span>Deduct</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onCloseFabMenu();
                onOpenEntryMode('transfer');
              }}
              className="press-scale liquid-glass-pill py-3.5 px-5 flex items-center justify-center gap-2.5 font-extrabold text-sm text-sky-400"
            >
              <span className="text-base leading-none">🔁</span>
              <span>Transfer</span>
            </button>
          </div>
        </div>
      )}

      {/* Flush Bottom Navigation Bar: Home | School | + | Challenges | Statistics */}
      <nav
        aria-label="Primary Navigation"
        style={{
          paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 10px)',
        }}
        className="fixed sm:absolute bottom-0 inset-x-0 z-30 border-t border-black/10 dark:border-white/12 bg-white/85 dark:bg-[#0B0E14]/90 backdrop-blur-xl px-2 pt-2 shadow-[0_-10px_30px_rgba(0,0,0,0.22)]"
      >
        <div className="grid grid-cols-5 items-center max-w-[460px] mx-auto">
          {/* 1. Home */}
          <button
            type="button"
            onClick={() => handleTabClick('home')}
            aria-current={activeTab === 'home' ? 'page' : undefined}
            className={`press-scale flex flex-col items-center justify-center gap-1 py-1.5 rounded-2xl transition-all ${
              activeTab === 'home'
                ? 'text-[#09090B] dark:text-white bg-black/8 dark:bg-white/12'
                : 'text-[#09090B]/45 dark:text-white/45'
            }`}
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
              <path d="M11.47 3.84a.75.75 0 011.06 0l8.69 8.69a.75.75 0 101.06-1.06l-8.689-8.69a2.25 2.25 0 00-3.182 0l-8.69 8.69a.75.75 0 001.061 1.06l8.69-8.69z" />
              <path d="M12 5.432l8.159 8.159c.03.03.06.058.091.086v6.198c0 1.035-.84 1.875-1.875 1.875H15a.75.75 0 01-.75-.75v-4.5a.75.75 0 00-.75-.75h-3a.75.75 0 00-.75.75V21a.75.75 0 01-.75.75H5.625a1.875 1.875 0 01-1.875-1.875v-6.198a2.29 2.29 0 00.091-.086L12 5.43z" />
            </svg>
            <span className="text-[10px] font-extrabold tracking-tight">Home</span>
          </button>

          {/* 2. School */}
          <button
            type="button"
            onClick={() => handleTabClick('school')}
            aria-current={activeTab === 'school' ? 'page' : undefined}
            className={`press-scale flex flex-col items-center justify-center gap-1 py-1.5 rounded-2xl transition-all ${
              activeTab === 'school'
                ? 'text-[#09090B] dark:text-white bg-black/8 dark:bg-white/12'
                : 'text-[#09090B]/45 dark:text-white/45'
            }`}
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
              <path d="M11.7 2.805a.75.75 0 01.6 0A60.65 60.65 0 0122.83 8.72a.75.75 0 01-.231 1.337 49.949 49.949 0 00-9.902 3.912l-.003.002-.34.18a.75.75 0 01-.707 0A50.009 50.009 0 007.5 12.174v-.224c0-.131.067-.248.172-.311a54.614 54.614 0 014.653-2.52.75.75 0 00-.65-1.352 56.129 56.129 0 00-4.78 2.589 1.858 1.858 0 00-.859 1.228 49.803 49.803 0 00-4.634-1.527.75.75 0 01-.231-1.337A60.653 60.653 0 0111.7 2.805z" />
              <path d="M13.06 15.473a48.45 48.45 0 017.666-3.282c.134 1.414.22 2.843.255 4.285a.75.75 0 01-.46.71 47.878 47.878 0 00-8.105 4.342.75.75 0 01-.832 0 47.877 47.877 0 00-8.104-4.342.75.75 0 01-.461-.71c.035-1.442.121-2.87.255-4.286A48.4 48.4 0 016 13.18v1.27a1.5 1.5 0 00-.14 2.508c-.09.38-.222.753-.397 1.11.452.213.901.434 1.346.661a6.729 6.729 0 00.551-1.608 1.5 1.5 0 00.14-2.67v-.645a48.549 48.549 0 013.44 1.668 2.25 2.25 0 002.12 0z" />
              <path d="M4.462 19.462c.42-.419.753-.89 1-1.394.453.213.902.434 1.347.661a6.743 6.743 0 01-1.286 1.794.75.75 0 11-1.06-1.06z" />
            </svg>
            <span className="text-[10px] font-extrabold tracking-tight">School</span>
          </button>

          {/* 3. Center Solid "+" Action Button */}
          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={onToggleFabMenu}
              aria-label="Open Actions"
              className={`press-scale w-12 h-12 rounded-full bg-[#09090B] dark:bg-white text-white dark:text-[#09090B] shadow-lg flex items-center justify-center transition-transform ${
                fabMenuOpen ? 'rotate-45' : ''
              }`}
            >
              <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
                <path
                  fillRule="evenodd"
                  d="M12 3.75a.75.75 0 01.75.75v6.75h6.75a.75.75 0 010 1.5h-6.75v6.75a.75.75 0 01-1.5 0v-6.75H4.5a.75.75 0 010-1.5h6.75V4.5a.75.75 0 01.75-.75z"
                  clipRule="evenodd"
                />
              </svg>
            </button>
          </div>

          {/* 4. Challenges */}
          <button
            type="button"
            onClick={() => handleTabClick('challenges')}
            aria-current={activeTab === 'challenges' ? 'page' : undefined}
            className={`press-scale flex flex-col items-center justify-center gap-1 py-1.5 rounded-2xl transition-all ${
              activeTab === 'challenges'
                ? 'text-[#09090B] dark:text-white bg-black/8 dark:bg-white/12'
                : 'text-[#09090B]/45 dark:text-white/45'
            }`}
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
              <path
                fillRule="evenodd"
                d="M5.166 2.621v.858c-1.035.148-2.059.33-3.071.543a.75.75 0 00-.584.859 6.753 6.753 0 006.138 5.6 6.73 6.73 0 002.743 1.346A6.707 6.707 0 019.279 15H8.54c-1.036 0-1.875.84-1.875 1.875V19.5h-.75a2.25 2.25 0 00-2.25 2.25c0 .414.336.75.75.75h15a.75.75 0 00.75-.75 2.25 2.25 0 00-2.25-2.25h-.75v-2.625c0-1.036-.84-1.875-1.875-1.875h-.739a6.706 6.706 0 01-1.112-3.173 6.73 6.73 0 002.743-1.347 6.753 6.753 0 006.139-5.6.75.75 0 00-.585-.858 47.077 47.077 0 00-3.07-.543V2.62a.75.75 0 00-.658-.744 49.22 49.22 0 00-6.093-.377c-2.063 0-4.096.128-6.093.377a.75.75 0 00-.657.744zm0 2.629c0 1.196.312 2.32.857 3.294A5.266 5.266 0 013.16 5.337a45.6 45.6 0 012.006-.343v.256zm13.5 0v-.256c.674.1 1.343.214 2.006.343a5.265 5.265 0 01-2.863 3.207 6.72 6.72 0 00.857-3.294z"
                clipRule="evenodd"
              />
            </svg>
            <span className="text-[10px] font-extrabold tracking-tight">Challenges</span>
          </button>

          {/* 5. Statistics */}
          <button
            type="button"
            onClick={() => handleTabClick('statistics')}
            aria-current={activeTab === 'statistics' ? 'page' : undefined}
            className={`press-scale flex flex-col items-center justify-center gap-1 py-1.5 rounded-2xl transition-all ${
              activeTab === 'statistics'
                ? 'text-[#09090B] dark:text-white bg-black/8 dark:bg-white/12'
                : 'text-[#09090B]/45 dark:text-white/45'
            }`}
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
              <path d="M18.375 2.25c-1.035 0-1.875.84-1.875 1.875v15.75c0 1.035.84 1.875 1.875 1.875h.75c1.035 0 1.875-.84 1.875-1.875V4.125c0-1.036-.84-1.875-1.875-1.875h-.75zM9.75 8.625c0-1.036.84-1.875 1.875-1.875h.75c1.036 0 1.875.84 1.875 1.875v11.25c0 1.035-.84 1.875-1.875 1.875h-.75a1.875 1.875 0 01-1.875-1.875V8.625zM3 13.125c0-1.036.84-1.875 1.875-1.875h.75c1.036 0 1.875.84 1.875 1.875v6.75c0 1.035-.84 1.875-1.875 1.875h-.75A1.875 1.875 0 013 19.875v-6.75z" />
            </svg>
            <span className="text-[10px] font-extrabold tracking-tight">Statistics</span>
          </button>
        </div>
      </nav>
    </>
  );
}