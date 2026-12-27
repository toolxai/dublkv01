'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';

interface DownloadLink {
  id: string;
  film_id: string;
  title: string;
  type: 'movie' | 'tv_episode';
  edition_notes?: string | null;
  drive_url?: string | null;
}

interface ApprovedOrder {
  id: string;
  total_amount: number;
  created_at: string;
  user_viewed_at: string | null;
  download_links: DownloadLink[];
}

export default function DownloadsReadyPopup() {
  const { user } = useAuth();
  const [unviewedOrders, setUnviewedOrders] = useState<ApprovedOrder[]>([]);
  const [modalOpen, setModalOpen] = useState(false);

  const checkOrders = useCallback(async () => {
    if (!user?.id) {
      setUnviewedOrders([]);
      return;
    }
    try {
      const res = await fetch('/api/downloads/my-orders', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      const pendingView = (data.orders || []).filter(
        (o: ApprovedOrder) => o.user_viewed_at === null && o.download_links?.length > 0
      );
      setUnviewedOrders(pendingView);
    } catch {}
  }, [user?.id]);

  useEffect(() => {
    checkOrders();
    if (!user?.id) return;

    let lastCheck = Date.now();
    const COOLDOWN_MS = 60 * 1000;

    const handleVisibility = () => {
      if (!document.hidden && Date.now() - lastCheck >= COOLDOWN_MS) {
        lastCheck = Date.now();
        checkOrders();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    const interval = setInterval(() => {
      if (!document.hidden) {
        lastCheck = Date.now();
        checkOrders();
      }
    }, 3 * 60 * 1000);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      clearInterval(interval);
    };
  }, [checkOrders, user?.id]);

  const handleOpenDownloads = () => {
    setModalOpen(true);
  };

  const handleCloseAndMarkViewed = async () => {
    setModalOpen(false);
    try {
      await fetch('/api/downloads/my-orders', { method: 'PATCH' });
      setUnviewedOrders([]);
    } catch {}
  };

  if (!user || unviewedOrders.length === 0) return null;

  const allLinks = unviewedOrders.flatMap((o) => o.download_links || []);

  return (
    <>
      {/* Floating Bottom-Right Notification */}
      {!modalOpen && (
        <button
          onClick={handleOpenDownloads}
          className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] md:bottom-6 right-4 sm:right-6 z-40 flex items-center gap-3 px-4 py-3 rounded-2xl bg-gradient-to-r from-brand-600 to-secondary-600 text-white shadow-2xl shadow-brand-500/30 border border-white/20 hover:scale-[1.03] active:scale-[0.98] transition-all animate-bounce"
        >
          <span className="text-xl">🎉</span>
          <div className="text-left">
            <p className="text-xs sm:text-sm font-extrabold leading-tight">
              Your downloads ready!
            </p>
            <p className="text-[11px] text-white/85">
              Click to view {allLinks.length} download {allLinks.length === 1 ? 'link' : 'links'}
            </p>
          </div>
        </button>
      )}

      {/* Download Links Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            onClick={handleCloseAndMarkViewed}
          />
          <div className="relative w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-2xl border border-white/10 bg-dark-900/95 backdrop-blur-xl shadow-2xl p-6 space-y-4 animate-scale-in">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="text-lg font-display font-bold text-white flex items-center gap-2">
                  <span>📥</span> Your Downloads Are Ready!
                </h3>
                <p className="text-xs text-dark-400 mt-0.5">
                  Thank you for your purchase. Click below to open your download links.
                </p>
              </div>
              <button
                onClick={handleCloseAndMarkViewed}
                className="text-dark-400 hover:text-white text-lg font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2.5">
              {allLinks.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-xl bg-dark-800/90 border border-white/10 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">{item.title}</p>
                    <p className="text-[11px] text-dark-400">
                      {item.film_id}
                      {item.edition_notes ? ` • ${item.edition_notes}` : ''}
                    </p>
                  </div>
                  {item.drive_url ? (
                    <a
                      href={item.drive_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2 rounded-xl bg-[#00ff73] text-black text-xs font-extrabold hover:opacity-90 whitespace-nowrap flex-shrink-0"
                    >
                      Download ↗
                    </a>
                  ) : (
                    <span className="text-xs text-amber-400 font-medium whitespace-nowrap">
                      Link pending
                    </span>
                  )}
                </div>
              ))}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={handleCloseAndMarkViewed}
                className="px-5 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
