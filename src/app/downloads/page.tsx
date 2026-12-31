'use client';

import { useState, useEffect, useMemo } from 'react';
import Image from 'next/image';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/ui/Toast';
import { calculateCartTotal } from '@/lib/download-pricing';
import { MovieGridSkeleton } from '@/components/ui/Skeleton';

interface CartEntry {
  key: string;
  movieId: string;
  title: string;
  type: 'movie' | 'tv_episode';
}

interface MovieDownloadEntry {
  key: string;
  movieId: string;
  slug?: string;
  title: string;
  poster_url?: string | null;
  release_year?: number | null;
  type: 'movie';
}

interface TVEpisodeEntry {
  key: string;
  episode_number: number;
  title: string;
}

interface TVSeasonEntry {
  season_number: number;
  name: string;
  episodes: TVEpisodeEntry[];
}

interface TVSeriesDownloadEntry {
  movieId: string;
  slug?: string;
  title: string;
  poster_url?: string | null;
  release_year?: number | null;
  type: 'tv_series';
  seasons: TVSeasonEntry[];
}

const PAYMENT_OPTIONS = {
  bank_transfer: {
    id: 'bank_transfer' as const,
    name: 'Bank Transfer',
    icon: '🏦',
    qrImage: '/qrpay.jpeg',
    details: [
      { label: 'Bank Name', value: 'Dialog Finance PLC' },
      { label: 'Account Name', value: 'R M V R R G RATHNAYAKA' },
      { label: 'Account Number', value: '0010 2320 5120' },
    ],
    instructions:
      'Deposit or transfer the exact total amount to the bank account above (or scan the QR) and upload your payment slip below.',
  },
  dialog_pay: {
    id: 'dialog_pay' as const,
    name: 'Dialog Pay',
    icon: '📱',
    qrImage: '/qrpay.jpeg',
    details: [
      { label: 'Provider', value: 'Dialog Finance / Dialog Pay' },
      { label: 'Account Name', value: 'R M V R R G RATHNAYAKA' },
      { label: 'Account / Wallet', value: '0010 2320 5120' },
    ],
    instructions:
      'Send the exact total amount via Dialog Pay / QR Pay and upload a screenshot of the payment confirmation below.',
  },
};

export default function DownloadsStorePage() {
  const { user, openAuthModal } = useAuth();
  const { showToast } = useToast();
  const supabase = createClient();

  const [movies, setMovies] = useState<MovieDownloadEntry[]>([]);
  const [tvSeries, setTvSeries] = useState<TVSeriesDownloadEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'movie' | 'tv_series'>('movie');

  // Cart items
  const [cart, setCart] = useState<CartEntry[]>([]);

  // TV Episode Picker Modal
  const [activeTVSeries, setActiveTVSeries] = useState<TVSeriesDownloadEntry | null>(null);
  const [selectedSeasonIdx, setSelectedSeasonIdx] = useState(0);

  // Checkout Modal
  const [showCheckout, setShowCheckout] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'bank_transfer' | 'dialog_pay' | null>(null);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);

  // My Downloads Modal
  const [showMyOrders, setShowMyOrders] = useState(false);
  const [myOrders, setMyOrders] = useState<any[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  useEffect(() => {
    async function loadItems() {
      setLoading(true);
      try {
        const res = await fetch('/api/downloads');
        if (res.ok) {
          const data = await res.json();
          const loadedMovies: MovieDownloadEntry[] = data.movies || [];
          const loadedTV: TVSeriesDownloadEntry[] = data.tvSeries || [];
          setMovies(loadedMovies);
          setTvSeries(loadedTV);

          // Auto-select movie or open TV series picker if ?select=<slug> is present
          const selectParam = new URLSearchParams(window.location.search).get('select');
          if (selectParam) {
            const matchedMovie = loadedMovies.find(
              (m) => m.slug === selectParam || m.movieId === selectParam
            );
            if (matchedMovie) {
              setCart([
                {
                  key: matchedMovie.key,
                  movieId: matchedMovie.movieId,
                  title: matchedMovie.title,
                  type: 'movie',
                },
              ]);
              setTimeout(() => {
                const el = document.getElementById(`dl-card-${matchedMovie.movieId}`);
                el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }, 150);
            } else {
              const matchedTV = loadedTV.find(
                (s) => s.slug === selectParam || s.movieId === selectParam
              );
              if (matchedTV) {
                setTypeFilter('tv_series');
                setActiveTVSeries(matchedTV);
                setSelectedSeasonIdx(0);
                setTimeout(() => {
                  const el = document.getElementById(`dl-card-${matchedTV.movieId}`);
                  el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }, 150);
              }
            }
          }
        }
      } catch (err) {
        console.error('Failed to load download items:', err);
      } finally {
        setLoading(false);
      }
    }
    loadItems();
  }, []);

  const filteredMovies = useMemo(() => {
    if (typeFilter === 'tv_series') return [];
    const q = search.trim().toLowerCase();
    return q ? movies.filter((m) => m.title.toLowerCase().includes(q)) : movies;
  }, [movies, search, typeFilter]);

  const filteredTV = useMemo(() => {
    if (typeFilter === 'movie') return [];
    const q = search.trim().toLowerCase();
    return q ? tvSeries.filter((s) => s.title.toLowerCase().includes(q)) : tvSeries;
  }, [tvSeries, search, typeFilter]);

  const totalPrice = useMemo(() => calculateCartTotal(cart), [cart]);

  const isInCart = (key: string) => cart.some((c) => c.key === key);

  const toggleCartItem = (entry: CartEntry) => {
    setCart((prev) =>
      prev.some((c) => c.key === entry.key)
        ? prev.filter((c) => c.key !== entry.key)
        : [...prev, entry]
    );
  };

  const handleBuyClick = () => {
    if (cart.length === 0) return;
    if (!user) {
      openAuthModal(() => setShowCheckout(true));
      return;
    }
    setShowCheckout(true);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProofFile(file);
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = () => setProofPreview(reader.result as string);
      reader.readAsDataURL(file);
    } else {
      setProofPreview(null);
    }
  };

  const handleSubmitOrder = async () => {
    if (!user) {
      openAuthModal(() => setShowCheckout(true));
      return;
    }
    if (!paymentMethod) {
      showToast('Please select Bank Transfer or Dialog Pay', 'error');
      return;
    }
    if (!proofFile) {
      showToast('Please upload your payment proof slip', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const ext = proofFile.name.split('.').pop() || 'jpg';
      const filePath = `downloads/${user.id}/${Date.now()}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from('payment-proofs')
        .upload(filePath, proofFile, { upsert: false });

      if (uploadErr) {
        showToast(`Upload failed: ${uploadErr.message}`, 'error');
        setSubmitting(false);
        return;
      }

      const { data: urlData } = supabase.storage
        .from('payment-proofs')
        .getPublicUrl(filePath);

      const res = await fetch('/api/downloads/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: cart,
          paymentMethod,
          proofPath: filePath,
          proofUrl: urlData?.publicUrl || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to submit order', 'error');
        setSubmitting(false);
        return;
      }

      showToast('Payment proof submitted!', 'success');
      setCart([]);
      setPaymentMethod(null);
      setProofFile(null);
      setProofPreview(null);
      setPaymentSuccess(true);
    } catch (err: any) {
      showToast(err.message || 'Something went wrong', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const openMyOrders = async () => {
    if (!user) {
      openAuthModal(() => openMyOrders());
      return;
    }
    setShowMyOrders(true);
    setLoadingOrders(true);
    try {
      const res = await fetch('/api/downloads/my-orders', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setMyOrders(data.orders || []);
      }
    } catch {}
    setLoadingOrders(false);
  };

  const selectedMethodDetails = paymentMethod ? PAYMENT_OPTIONS[paymentMethod] : null;

  return (
    <div className="pt-24 pb-32 min-h-screen bg-dark-950 text-white page-enter">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-4xl font-display font-bold text-white">
              Download Store
            </h1>
            <div className="flex flex-col gap-1.5 mt-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-dark-300 mr-1">🎬 Movies:</span>
                <span className="px-2 py-0.5 rounded-lg bg-white/5 border border-white/10 text-[11px] text-dark-200 font-medium">
                  1 = <strong className="text-[#00ff73]">LKR 50</strong>
                </span>
                <span className="px-2 py-0.5 rounded-lg bg-white/5 border border-white/10 text-[11px] text-dark-200 font-medium">
                  2 = <strong className="text-[#00ff73]">LKR 75</strong>
                </span>
                <span className="px-2 py-0.5 rounded-lg bg-white/5 border border-white/10 text-[11px] text-dark-200 font-medium">
                  3 = <strong className="text-[#00ff73]">LKR 100</strong>
                </span>
                <span className="px-2 py-0.5 rounded-lg bg-brand-500/15 border border-brand-500/30 text-[11px] text-brand-200 font-semibold">
                  Extra +LKR 20
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-dark-300 mr-1">📺 TV Episodes:</span>
                <span className="px-2 py-0.5 rounded-lg bg-white/5 border border-white/10 text-[11px] text-dark-200 font-medium">
                  1 = <strong className="text-[#00ff73]">LKR 20</strong>
                </span>
                <span className="px-2 py-0.5 rounded-lg bg-white/5 border border-white/10 text-[11px] text-dark-200 font-medium">
                  2 = <strong className="text-[#00ff73]">LKR 30</strong>
                </span>
                <span className="px-2 py-0.5 rounded-lg bg-white/5 border border-white/10 text-[11px] text-dark-200 font-medium">
                  3 = <strong className="text-[#00ff73]">LKR 35</strong>
                </span>
                <span className="px-2 py-0.5 rounded-lg bg-secondary-500/15 border border-secondary-500/30 text-[11px] text-secondary-200 font-semibold">
                  Extra +LKR 5
                </span>
              </div>
            </div>
          </div>

          <button
            onClick={openMyOrders}
            className="self-start sm:self-auto px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs sm:text-sm font-bold text-white transition-all flex items-center gap-2"
          >
            <span>📂</span> My Downloads
          </button>
        </div>

        {/* Search & Filter */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <svg
              className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-dark-500"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search movies or TV series..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white placeholder-dark-500 focus:outline-none focus:border-brand-500/60"
            />
          </div>

          <div className="flex items-center gap-1.5 bg-white/5 p-1 rounded-xl border border-white/10 w-fit">
            {([
              { id: 'movie', label: `Movies (${movies.length})` },
              { id: 'tv_series', label: `TV Series (${tvSeries.length})` },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setTypeFilter(tab.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  typeFilter === tab.id
                    ? 'bg-brand-600 text-white shadow'
                    : 'text-dark-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Compact Small Cards Grid */}
        {loading ? (
          <MovieGridSkeleton count={16} />
        ) : filteredMovies.length === 0 && filteredTV.length === 0 ? (
          <div className="text-center py-16 rounded-2xl bg-dark-900/50 border border-white/5">
            <p className="text-dark-400 text-sm">No downloadable items found.</p>
          </div>
        ) : (
          <div className="space-y-8">
            {/* TV Series Grid (shown first so TV Series aren't buried below 160+ movies) */}
            {filteredTV.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-sm font-bold text-dark-300 uppercase tracking-wider">
                  📺 TV Series ({filteredTV.length})
                </h2>
                <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8 gap-2.5 sm:gap-3">
                  {filteredTV.map((series) => {
                    const selectedEpCount = cart.filter(
                      (c) => c.type === 'tv_episode' && c.movieId === series.movieId
                    ).length;
                    return (
                      <button
                        key={series.movieId}
                        id={`dl-card-${series.movieId}`}
                        type="button"
                        onClick={() => {
                          setActiveTVSeries(series);
                          setSelectedSeasonIdx(0);
                        }}
                        className={`group text-left rounded-xl overflow-hidden border transition-all duration-200 flex flex-col ${
                          selectedEpCount > 0
                            ? 'border-[#00ff73] bg-[#00ff73]/10 ring-2 ring-[#00ff73]/40'
                            : 'border-white/10 bg-dark-900/70 hover:border-secondary-400/50 hover:-translate-y-0.5'
                        }`}
                      >
                        <div className="relative aspect-[2/3] w-full bg-dark-800 overflow-hidden">
                          {series.poster_url ? (
                            <Image
                              src={series.poster_url}
                              alt={series.title}
                              fill
                              sizes="(max-width: 640px) 33vw, (max-width: 1024px) 16vw, 12vw"
                              className="object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center p-2 bg-gradient-to-br from-secondary-950 to-dark-900 text-center">
                              <span className="text-[10px] font-bold text-dark-300 line-clamp-3">
                                {series.title}
                              </span>
                            </div>
                          )}
                          <div
                            className={`absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md text-[10px] font-extrabold shadow ${
                              selectedEpCount > 0
                                ? 'bg-[#00ff73] text-black'
                                : 'bg-secondary-600/90 text-white'
                            }`}
                          >
                            {selectedEpCount > 0 ? `${selectedEpCount} Ep` : 'Episodes'}
                          </div>
                        </div>

                        <div className="p-2 space-y-0.5">
                          <p className="text-[11px] font-semibold text-white line-clamp-2 leading-tight">
                            {series.title}
                          </p>
                          <p className="text-[9px] text-secondary-300">
                            {series.seasons.length} Season{series.seasons.length === 1 ? '' : 's'}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Movies Grid */}
            {filteredMovies.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-sm font-bold text-dark-300 uppercase tracking-wider">
                  🎬 Movies ({filteredMovies.length})
                </h2>
                <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8 gap-2.5 sm:gap-3">
                  {filteredMovies.map((item) => {
                    const selected = isInCart(item.key);
                    return (
                      <button
                        key={item.key}
                        id={`dl-card-${item.movieId}`}
                        type="button"
                        onClick={() =>
                          toggleCartItem({
                            key: item.key,
                            movieId: item.movieId,
                            title: item.title,
                            type: 'movie',
                          })
                        }
                        className={`group text-left rounded-xl overflow-hidden border transition-all duration-200 flex flex-col ${
                          selected
                            ? 'border-[#00ff73] bg-[#00ff73]/10 ring-2 ring-[#00ff73]/40 scale-[1.02]'
                            : 'border-white/10 bg-dark-900/70 hover:border-brand-400/50 hover:-translate-y-0.5'
                        }`}
                      >
                        <div className="relative aspect-[2/3] w-full bg-dark-800 overflow-hidden">
                          {item.poster_url ? (
                            <Image
                              src={item.poster_url}
                              alt={item.title}
                              fill
                              sizes="(max-width: 640px) 33vw, (max-width: 1024px) 16vw, 12vw"
                              className="object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center p-2 bg-gradient-to-br from-brand-950 to-dark-900 text-center">
                              <span className="text-[10px] font-bold text-dark-300 line-clamp-3">
                                {item.title}
                              </span>
                            </div>
                          )}
                          <div
                            className={`absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md text-[10px] font-extrabold shadow ${
                              selected
                                ? 'bg-[#00ff73] text-black'
                                : 'bg-black/70 text-white/90 border border-white/15'
                            }`}
                          >
                            {selected ? '✓ Added' : '+ Add'}
                          </div>
                        </div>

                        <div className="p-2 space-y-0.5">
                          <p className="text-[11px] font-semibold text-white line-clamp-2 leading-tight">
                            {item.title}
                          </p>
                          {item.release_year && (
                            <p className="text-[9px] text-dark-400">{item.release_year}</p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* TV Episode Picker Modal */}
      {activeTVSeries && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            onClick={() => setActiveTVSeries(null)}
          />
          <div className="relative w-full max-w-lg rounded-2xl p-[2px] overflow-hidden shadow-2xl animate-scale-in">
            {/* Animated Gradient Border Layer */}
            <div
              className="absolute inset-[-100%] animate-border-spin"
              style={{
                background:
                  'conic-gradient(from 0deg, #9b5ff7, #38bdf8, #00ff73, #9b5ff7)',
              }}
            />
            <div className="relative w-full max-h-[85vh] overflow-y-auto rounded-[14px] bg-dark-950/95 backdrop-blur-xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="text-lg font-display font-bold text-white">
                  {activeTVSeries.title}
                </h3>
                <p className="text-xs text-dark-400">Select episodes to add to your cart</p>
              </div>
              <button
                onClick={() => setActiveTVSeries(null)}
                className="text-dark-400 hover:text-white text-lg font-bold"
              >
                ✕
              </button>
            </div>

            {/* Season Tabs + Select All Season / All Seasons Buttons */}
            {(() => {
              const currentSeason = activeTVSeries.seasons[selectedSeasonIdx];
              const seasonEpisodes = currentSeason?.episodes || [];
              const sNum = currentSeason?.season_number || 1;
              const allSeasonSelected =
                seasonEpisodes.length > 0 && seasonEpisodes.every((ep) => isInCart(ep.key));

              const allSeriesEpisodes = activeTVSeries.seasons.flatMap((s) =>
                (s.episodes || []).map((ep) => ({
                  key: ep.key,
                  movieId: activeTVSeries.movieId,
                  title: `${activeTVSeries.title} — S${s.season_number || 1} E${ep.episode_number}`,
                  type: 'tv_episode' as const,
                }))
              );
              const allSeriesSelected =
                allSeriesEpisodes.length > 0 && allSeriesEpisodes.every((ep) => isInCart(ep.key));

              const toggleEntireSeason = () => {
                if (seasonEpisodes.length === 0) return;
                if (allSeasonSelected) {
                  const seasonKeys = new Set(seasonEpisodes.map((ep) => ep.key));
                  setCart((prev) => prev.filter((c) => !seasonKeys.has(c.key)));
                } else {
                  setCart((prev) => {
                    const existing = new Set(prev.map((c) => c.key));
                    const additions: CartEntry[] = [];
                    for (const ep of seasonEpisodes) {
                      if (!existing.has(ep.key)) {
                        additions.push({
                          key: ep.key,
                          movieId: activeTVSeries.movieId,
                          title: `${activeTVSeries.title} — S${sNum} E${ep.episode_number}`,
                          type: 'tv_episode',
                        });
                      }
                    }
                    return [...prev, ...additions];
                  });
                }
              };

              const toggleAllSeasons = () => {
                if (allSeriesEpisodes.length === 0) return;
                if (allSeriesSelected) {
                  const allKeys = new Set(allSeriesEpisodes.map((ep) => ep.key));
                  setCart((prev) => prev.filter((c) => !allKeys.has(c.key)));
                } else {
                  setCart((prev) => {
                    const existing = new Set(prev.map((c) => c.key));
                    const additions = allSeriesEpisodes.filter((ep) => !existing.has(ep.key));
                    return [...prev, ...additions];
                  });
                }
              };

              return (
                <>
                  <div className="space-y-2">
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {activeTVSeries.seasons.map((s, idx) => {
                        const sEps = s.episodes || [];
                        const selectedInSeason = sEps.filter((ep) => isInCart(ep.key)).length;
                        return (
                          <button
                            key={s.season_number}
                            onClick={() => setSelectedSeasonIdx(idx)}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap flex items-center gap-1.5 ${
                              selectedSeasonIdx === idx
                                ? 'bg-secondary-600 text-white'
                                : 'bg-white/5 text-dark-300 hover:bg-white/10'
                            }`}
                          >
                            <span>{s.name || `Season ${s.season_number}`}</span>
                            {selectedInSeason > 0 && (
                              <span className="px-1.5 py-0.2 rounded bg-[#00ff73] text-black text-[10px] font-extrabold">
                                {selectedInSeason}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      {seasonEpisodes.length > 0 && (
                        <button
                          type="button"
                          onClick={toggleEntireSeason}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all whitespace-nowrap ${
                            allSeasonSelected
                              ? 'bg-[#00ff73]/15 border-[#00ff73] text-[#00ff73]'
                              : 'bg-white/5 border-white/15 text-white hover:bg-white/10'
                          }`}
                        >
                          {allSeasonSelected
                            ? `✓ Deselect Season ${sNum}`
                            : `+ Select All Season ${sNum} (${seasonEpisodes.length} Ep)`}
                        </button>
                      )}
                      {activeTVSeries.seasons.length > 1 && allSeriesEpisodes.length > 0 && (
                        <button
                          type="button"
                          onClick={toggleAllSeasons}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all whitespace-nowrap ${
                            allSeriesSelected
                              ? 'bg-[#00ff73]/15 border-[#00ff73] text-[#00ff73]'
                              : 'bg-brand-500/15 border-brand-500/35 text-brand-200 hover:bg-brand-500/25'
                          }`}
                        >
                          {allSeriesSelected
                            ? '✓ Deselect All Seasons'
                            : `+ Select All Seasons (${allSeriesEpisodes.length} Ep)`}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Episodes List */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-72 overflow-y-auto pr-1">
                    {seasonEpisodes.map((ep) => {
                      const fullTitle = `${activeTVSeries.title} — S${sNum} E${ep.episode_number}`;
                      const selected = isInCart(ep.key);
                      return (
                        <button
                          key={ep.key}
                          onClick={() =>
                            toggleCartItem({
                              key: ep.key,
                              movieId: activeTVSeries.movieId,
                              title: fullTitle,
                              type: 'tv_episode',
                            })
                          }
                          className={`p-2.5 rounded-xl border text-left transition-all ${
                            selected
                              ? 'bg-[#00ff73]/15 border-[#00ff73] text-white'
                              : 'bg-dark-800/70 border-white/10 text-dark-200 hover:bg-white/5'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold">EP {ep.episode_number}</span>
                            <span className="text-[10px] font-extrabold text-[#00ff73]">
                              {selected ? '✓' : '+'}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              );
            })()}

            <div className="flex items-center justify-between gap-3 pt-3 border-t border-white/10 flex-wrap">
              <div className="flex items-center gap-2">
                {cart.length > 0 ? (
                  <>
                    <span className="px-2.5 py-1 rounded-lg bg-brand-500/20 text-brand-300 text-xs font-extrabold">
                      {cart.length} {cart.length === 1 ? 'Item' : 'Items'}
                    </span>
                    <span className="text-base font-extrabold text-[#00ff73]">
                      LKR {totalPrice}
                    </span>
                  </>
                ) : (
                  <span className="text-xs text-dark-400">No episodes selected</span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTVSeries(null)}
                  className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold transition-all"
                >
                  Done
                </button>
                {cart.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTVSeries(null);
                      handleBuyClick();
                    }}
                    className="px-5 py-2 rounded-xl bg-gradient-to-r from-brand-600 to-secondary-600 hover:from-brand-500 hover:to-secondary-500 text-white text-xs font-extrabold shadow-lg shadow-brand-500/25 transition-all"
                  >
                    Buy Now
                  </button>
                )}
              </div>
            </div>
            </div>
          </div>
        </div>
      )}

      {/* Animated Floating Bottom Cart Window */}
      <div
        className={`fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] md:bottom-5 left-1/2 -translate-x-1/2 z-40 w-[94%] max-w-xl transition-all duration-300 ${
          !activeTVSeries && cart.length > 0
            ? 'translate-y-0 opacity-100 pointer-events-auto'
            : 'translate-y-8 opacity-0 pointer-events-none'
        }`}
      >
        <div className="relative rounded-2xl p-[2px] overflow-hidden shadow-[0_0_40px_8px_rgba(255,255,255,0.35)]">
          {/* Animated Gradient Border Layer */}
          <div
            className="absolute inset-[-150%] animate-[spin_4s_linear_infinite]"
            style={{
              background:
                'conic-gradient(from 0deg, #9b5ff7, #38bdf8, #00ff73, #9b5ff7)',
            }}
          />
          <div className="relative rounded-[14px] bg-dark-950/95 backdrop-blur-xl px-4 py-3 sm:px-5 sm:py-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-full bg-brand-500/25 text-brand-200 text-xs font-extrabold">
                  {cart.length} {cart.length === 1 ? 'Item' : 'Items'}
                </span>
                <span className="text-base sm:text-lg font-display font-extrabold text-[#00ff73] transition-all">
                  LKR {totalPrice}
                </span>
              </div>
              <p className="text-[11px] text-dark-300 truncate mt-0.5">
                {cart.map((i) => i.title).join(', ')}
              </p>
            </div>

            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                onClick={() => setCart([])}
                className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-dark-300 font-semibold"
              >
                Clear
              </button>
              <button
                onClick={handleBuyClick}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-brand-600 to-secondary-600 hover:opacity-95 text-white text-xs sm:text-sm font-extrabold shadow-lg shadow-brand-500/30 active:scale-95 transition-all"
              >
                Buy Now
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Checkout / Payment Popup Modal */}
      {showCheckout && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            onClick={() => {
              if (!submitting) {
                setShowCheckout(false);
                setPaymentSuccess(false);
              }
            }}
          />
          <div className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-white/10 bg-dark-900/95 backdrop-blur-xl shadow-2xl p-6 space-y-5 animate-scale-in">
            {paymentSuccess ? (
              <div className="py-6 text-center space-y-4 animate-fade-in">
                <div className="w-16 h-16 rounded-full bg-[#00ff73]/20 border-2 border-[#00ff73] flex items-center justify-center mx-auto animate-bounce shadow-[0_0_25px_rgba(0,255,115,0.4)]">
                  <svg className="w-8 h-8 text-[#00ff73]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <h3 className="text-xl font-display font-bold text-[#00ff73]">
                  මුදල් ගෙවීම සම්පූර්ණ කරන ලදී.
                </h3>
                <p className="text-xs sm:text-sm text-dark-300">
                  Payment proof submitted successfully! Your download links are being processed.
                </p>
                <div className="pt-2 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setShowCheckout(false);
                      setPaymentSuccess(false);
                      openMyOrders();
                    }}
                    className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-brand-600 to-secondary-600 hover:opacity-95 text-white text-sm font-extrabold shadow-lg shadow-brand-500/30 transition-all"
                  >
                    📂 My Downloads
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowCheckout(false);
                      setPaymentSuccess(false);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-dark-300 text-xs font-semibold"
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <h3 className="text-lg sm:text-xl font-display font-bold text-white">
                    Complete Payment - ගෙවීම සම්පූර්ණ කරන්න
                  </h3>
                  <button
                    onClick={() => !submitting && setShowCheckout(false)}
                    className="text-dark-400 hover:text-white text-lg font-bold"
                  >
                    ✕
                  </button>
                </div>

                {/* Clear Order Summary Box */}
                <div className="p-4 rounded-xl bg-dark-800/80 border border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-dark-300 uppercase tracking-wider">
                      Selected Downloads ({cart.length})
                    </span>
                    <span className="text-lg sm:text-xl font-display font-extrabold text-[#00ff73]">
                      Total: LKR {totalPrice}
                    </span>
                  </div>
                  <div className="max-h-28 overflow-y-auto space-y-1 pr-1 border-t border-white/10 pt-2">
                    {cart.map((item, idx) => (
                      <div key={item.key} className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                        <span className="text-white font-medium truncate">
                          {idx + 1}. {item.title}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-dark-300 uppercase flex-shrink-0">
                          {item.type === 'tv_episode' ? 'TV Ep' : 'Movie'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Payment Method Selector */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-dark-300 uppercase">
                    Select Payment Method
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    {(['bank_transfer', 'dialog_pay'] as const).map((mKey) => {
                      const m = PAYMENT_OPTIONS[mKey];
                      const active = paymentMethod === mKey;
                      return (
                        <button
                          key={mKey}
                          type="button"
                          onClick={() => setPaymentMethod(mKey)}
                          className={`p-3.5 rounded-xl border text-left transition-all ${
                            active
                              ? 'bg-brand-500/20 border-brand-400 text-white'
                              : 'bg-dark-800/70 border-white/10 text-dark-300 hover:bg-white/5'
                          }`}
                        >
                          <span className="text-xl block mb-1">{m.icon}</span>
                          <span className="text-sm font-bold block">{m.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Revealed Payment Details */}
                {selectedMethodDetails && (
                  <div className="p-4 rounded-xl bg-dark-800/90 border border-white/10 space-y-3 animate-fade-in">
                    <div className="flex flex-col sm:flex-row gap-4 items-center">
                      {selectedMethodDetails.qrImage && (
                        <div className="w-28 h-28 rounded-xl overflow-hidden bg-white p-1 flex-shrink-0">
                          <img
                            src={selectedMethodDetails.qrImage}
                            alt="QR Pay"
                            className="w-full h-full object-contain"
                          />
                        </div>
                      )}
                      <div className="flex-1 w-full space-y-1.5">
                        {selectedMethodDetails.details.map((d) => (
                          <div key={d.label} className="flex justify-between text-xs gap-2">
                            <span className="text-dark-400">{d.label}:</span>
                            <span className="font-bold text-white text-right">{d.value}</span>
                          </div>
                        ))}
                        <div className="flex justify-between text-xs gap-2 pt-1 border-t border-white/10">
                          <span className="text-dark-400">Amount to Pay:</span>
                          <span className="font-extrabold text-[#00ff73]">LKR {totalPrice}.00</span>
                        </div>
                      </div>
                    </div>
                    <p className="text-[11px] text-dark-300 leading-relaxed">
                      {selectedMethodDetails.instructions}
                    </p>

                    {/* Proof Upload */}
                    <div className="pt-2 space-y-2">
                      <label className="block text-xs font-bold text-white">
                        Payment Proof එක Upload කරන්න (Screenshot / Slip)
                      </label>
                      <input
                        type="file"
                        accept="image/*,application/pdf"
                        onChange={handleFileChange}
                        className="w-full text-xs text-dark-300 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-brand-600 file:text-white hover:file:bg-brand-500 cursor-pointer"
                      />
                      {proofPreview && (
                        <img
                          src={proofPreview}
                          alt="Proof preview"
                          className="max-h-40 rounded-lg border border-white/10 object-contain"
                        />
                      )}
                    </div>
                  </div>
                )}

                <button
                  onClick={handleSubmitOrder}
                  disabled={submitting || !paymentMethod || !proofFile}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-brand-600 to-secondary-600 hover:opacity-95 disabled:opacity-40 text-white text-sm font-extrabold transition-all"
                >
                  {submitting ? 'Submitting Proof...' : `Submit Payment (LKR ${totalPrice})`}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* My Downloads Modal */}
      {showMyOrders && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            onClick={() => setShowMyOrders(false)}
          />
          <div className="relative w-full max-w-lg max-h-[85vh] flex flex-col rounded-2xl border border-white/10 bg-dark-950/95 backdrop-blur-xl shadow-2xl overflow-hidden animate-scale-in">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-dark-900/70">
              <div>
                <h3 className="text-lg font-display font-bold text-white flex items-center gap-2">
                  <span>📂</span> My Downloads
                </h3>
                <p className="text-[11px] text-dark-400 mt-0.5">
                  ඔබගේ ඇණවුම් සහ Download Links
                </p>
              </div>
              <button
                onClick={() => setShowMyOrders(false)}
                className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center text-dark-300 hover:text-white text-sm font-bold transition-colors"
              >
                ✕
              </button>
            </div>

            {/* Scrollable Orders List */}
            <div className="flex-1 overflow-y-auto p-5 space-y-3.5">
              {loadingOrders ? (
                <div className="py-10 text-center space-y-2">
                  <div className="w-6 h-6 border-2 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto" />
                  <p className="text-xs text-dark-400">Loading your orders...</p>
                </div>
              ) : myOrders.length === 0 ? (
                <div className="py-10 text-center space-y-1">
                  <p className="text-sm font-semibold text-dark-200">No download orders yet</p>
                  <p className="text-xs text-dark-400">Select movies or TV series to get started.</p>
                </div>
              ) : (
                myOrders.map((order) => {
                  const formattedDate = order.created_at
                    ? new Date(order.created_at).toLocaleString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })
                    : null;

                  return (
                    <div
                      key={order.id}
                      className="rounded-2xl bg-dark-900/80 border border-white/10 overflow-hidden"
                    >
                      {/* Card Top Bar */}
                      <div className="px-4 py-3 bg-white/[0.02] border-b border-white/5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-extrabold text-white">
                              {order.item_count} {order.item_count === 1 ? 'Item' : 'Items'}
                            </span>
                            <span className="text-dark-600">•</span>
                            <span className="text-xs font-extrabold text-[#00ff73]">
                              LKR {order.total_amount}
                            </span>
                          </div>
                          {formattedDate && (
                            <p className="text-[10px] text-dark-400 mt-0.5">{formattedDate}</p>
                          )}
                        </div>

                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider flex-shrink-0 border ${
                            order.status === 'approved'
                              ? 'bg-[#00ff73]/15 text-[#00ff73] border-[#00ff73]/30'
                              : order.status === 'rejected'
                              ? 'bg-red-500/15 text-red-400 border-red-500/30'
                              : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                          }`}
                        >
                          {order.status === 'approved'
                            ? '✓ Approved'
                            : order.status === 'rejected'
                            ? '✕ Rejected'
                            : '⏳ Pending'}
                        </span>
                      </div>

                      {/* Card Body */}
                      <div className="p-4 space-y-3">
                        {order.status === 'approved' && order.download_links?.length > 0 ? (
                          <div className="space-y-1.5">
                            {order.download_links.map((dl: any) => (
                              <div
                                key={dl.id}
                                className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-dark-950/70 border border-white/5"
                              >
                                <span className="text-xs font-medium text-dark-100 truncate">
                                  {dl.title}
                                </span>
                                {dl.drive_url ? (
                                  <a
                                    href={dl.drive_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-3 py-1 rounded-lg bg-[#00ff73] hover:bg-[#00e667] text-black text-[11px] font-extrabold whitespace-nowrap transition-colors"
                                  >
                                    Download ↗
                                  </a>
                                ) : (
                                  <span className="text-[11px] text-amber-400 font-medium whitespace-nowrap">
                                    Generating link...
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="space-y-2.5">
                            <p className="text-xs text-dark-200 leading-relaxed">
                              {(order.items_snapshot || []).map((s: any) => s.title).join(', ')}
                            </p>
                            {order.status === 'pending' && (
                              <div className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-300 font-medium">
                                ⏳ ගෙවීම පරීක්ෂා කරමින් පවතී — Approve වූ පසු Download links මෙහි පෙන්වනු ඇත.
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3.5 border-t border-white/10 bg-dark-900/70 flex flex-col sm:flex-row items-center justify-between gap-2.5">
              <span className="text-xs text-dark-400">ගැටලුවක් තිබේද?</span>
              <a
                href="https://t.me/DubLKSupportBot"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#229ED9]/20 hover:bg-[#229ED9]/30 border border-[#229ED9]/35 text-[#38bdf8] text-xs font-bold transition-all"
              >
                <span>💬</span>
                <span>Telegram හරහා සහය ලබාගන්න ↗</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
