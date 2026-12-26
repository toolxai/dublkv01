/**
 * Calculate total download price in LKR (Rs.):
 * - 1 item  = Rs. 50
 * - 2 items = Rs. 75
 * - 3 items = Rs. 100
 * - Each additional item beyond 3 = + Rs. 20
 */
export function calculateDownloadPrice(count: number): number {
  if (count <= 0) return 0;
  if (count === 1) return 50;
  if (count === 2) return 75;
  if (count === 3) return 100;
  return 100 + (count - 3) * 20;
}
