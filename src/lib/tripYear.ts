/** Year of the trip: from its start date, or (before sign-in, without trip data) the coming winter's January. */
export function tripYear(startDate?: string | null, now = new Date()): number {
  if (startDate) return Number(startDate.slice(0, 4));
  return now.getMonth() >= 6 ? now.getFullYear() + 1 : now.getFullYear();
}
