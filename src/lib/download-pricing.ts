/**
 * Calculate movie download price in LKR (Rs.):
 * - 1 movie  = Rs. 50
 * - 2 movies = Rs. 75
 * - 3 movies = Rs. 100
 * - Each additional movie beyond 3 = + Rs. 20
 */
export function calculateMovieDownloadPrice(count: number): number {
  if (count <= 0) return 0;
  if (count === 1) return 50;
  if (count === 2) return 75;
  if (count === 3) return 100;
  return 100 + (count - 3) * 20;
}

/**
 * Calculate TV series episode download price in LKR (Rs.):
 * - 1 episode  = Rs. 20
 * - 2 episodes = Rs. 30 (20 + 10)
 * - 3 episodes = Rs. 35 (20 + 10 + 5)
 * - Each additional episode beyond 3 = + Rs. 5
 */
export function calculateEpisodeDownloadPrice(count: number): number {
  if (count <= 0) return 0;
  if (count === 1) return 20;
  if (count === 2) return 30;
  if (count === 3) return 35;
  return 35 + (count - 3) * 5;
}

/**
 * Calculate combined cart total in LKR (Rs.) for movies and TV episodes.
 */
export function calculateCartTotal(items: Array<{ type?: string }>): number {
  let movieCount = 0;
  let episodeCount = 0;
  for (const item of items) {
    if (item?.type === 'tv_episode') {
      episodeCount++;
    } else {
      movieCount++;
    }
  }
  return calculateMovieDownloadPrice(movieCount) + calculateEpisodeDownloadPrice(episodeCount);
}

// Backwards-compatible alias for movie pricing
export function calculateDownloadPrice(count: number): number {
  return calculateMovieDownloadPrice(count);
}
