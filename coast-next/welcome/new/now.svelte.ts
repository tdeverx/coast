/** How the time of day is greeted. */
export function useNow() {
  const hour = new Date().getHours();
  // by hand: when people say so. Whoever is still up at night had an evening
  return { greeting: hour >= 5 && hour < 12 ? 'Morning' : hour >= 12 && hour < 18 ? 'Afternoon' : 'Evening' };
}
