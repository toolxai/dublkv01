export function MovieCardSkeleton() {
  return (
    <div className="space-y-2 animate-pulse">
      <div className="aspect-[2/3] w-full rounded-xl bg-white/5 border border-white/5" />
      <div className="h-3.5 w-4/5 rounded bg-white/5" />
      <div className="h-2.5 w-1/3 rounded bg-white/5" />
    </div>
  );
}

export function MovieGridSkeleton({ count = 14 }: { count?: number }) {
  return (
    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-3 sm:gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <MovieCardSkeleton key={i} />
      ))}
    </div>
  );
}

export function HomePageSkeleton() {
  return (
    <div className="min-h-screen bg-dark-950 animate-pulse">
      {/* Hero Skeleton */}
      <div className="relative min-h-[400px] sm:min-h-[540px] lg:min-h-[600px] lg:h-[75vh] lg:max-h-[820px] w-full bg-dark-900/60 flex items-center pt-20 sm:pt-24 pb-10 sm:pb-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
          <div className="max-w-2xl space-y-4">
            <div className="h-6 w-48 rounded-full bg-white/5" />
            <div className="h-10 sm:h-14 w-3/4 rounded-xl bg-white/10" />
            <div className="flex items-center gap-2">
              <div className="h-6 w-14 rounded-lg bg-white/5" />
              <div className="h-6 w-12 rounded-lg bg-white/5" />
              <div className="h-6 w-20 rounded-full bg-white/5" />
            </div>
            <div className="space-y-2">
              <div className="h-4 w-full rounded bg-white/5" />
              <div className="h-4 w-5/6 rounded bg-white/5" />
            </div>
            <div className="flex items-center gap-2 sm:gap-3 pt-2">
              <div className="h-10 sm:h-12 w-24 sm:w-28 rounded-xl bg-white/10" />
              <div className="h-10 sm:h-12 w-28 sm:w-32 rounded-xl bg-white/5" />
              <div className="h-10 sm:h-12 w-28 sm:w-32 rounded-xl bg-white/5" />
            </div>
          </div>
        </div>
      </div>

      {/* Movie Rows Skeleton */}
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 -mt-2 sm:-mt-6 lg:-mt-12 space-y-10 pb-16">
        {[0, 1].map((row) => (
          <div key={row} className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-6 w-48 rounded-lg bg-white/10" />
              <div className="h-0.5 w-24 rounded-full bg-white/5" />
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-3 sm:gap-4">
              {Array.from({ length: 7 }).map((_, idx) => (
                <MovieCardSkeleton key={idx} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function DetailPageSkeleton() {
  return (
    <div className="min-h-screen bg-dark-950 animate-pulse">
      <div className="h-[36vh] sm:h-[44vh] w-full bg-dark-900/60" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-32 relative z-10 pb-16">
        <div className="flex flex-col md:flex-row gap-6 md:gap-8">
          <div className="w-44 sm:w-56 aspect-[2/3] rounded-2xl bg-white/10 border border-white/10 flex-shrink-0 mx-auto md:mx-0" />
          <div className="flex-1 space-y-4 pt-2">
            <div className="h-8 sm:h-10 w-2/3 rounded-xl bg-white/10" />
            <div className="flex items-center gap-2">
              <div className="h-6 w-16 rounded-lg bg-white/5" />
              <div className="h-6 w-14 rounded-lg bg-white/5" />
              <div className="h-6 w-20 rounded-full bg-white/5" />
            </div>
            <div className="space-y-2 max-w-2xl">
              <div className="h-4 w-full rounded bg-white/5" />
              <div className="h-4 w-5/6 rounded bg-white/5" />
              <div className="h-4 w-2/3 rounded bg-white/5" />
            </div>
            <div className="flex gap-3 pt-2">
              <div className="h-11 w-36 rounded-xl bg-white/10" />
              <div className="h-11 w-36 rounded-xl bg-white/5" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function WatchPageSkeleton() {
  return (
    <div className="pt-20 sm:pt-24 pb-20 min-h-screen bg-dark-950 animate-pulse">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          <div className="lg:col-span-7 xl:col-span-8">
            <div className="w-full aspect-video rounded-2xl bg-white/5 border border-white/10" />
          </div>
          <div className="lg:col-span-5 xl:col-span-4 space-y-4">
            <div className="h-12 w-32 rounded-xl bg-white/10" />
            <div className="h-64 w-full rounded-2xl bg-white/5 border border-white/10" />
          </div>
        </div>
        <div className="h-20 w-full rounded-2xl bg-white/5 border border-white/10" />
      </div>
    </div>
  );
}
