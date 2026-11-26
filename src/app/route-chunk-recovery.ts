export function claimRouteChunkReload(error: unknown): boolean {
  if (!(error instanceof Error)) return false;

  const failedImport = error instanceof TypeError &&
    /failed to fetch dynamically imported module|error loading dynamically imported module|^importing a module script failed\.?$/i.test(error.message);
  if (!failedImport && !error.message.startsWith('Unable to preload CSS for ')) return false;

  const state = window.history.state;
  if (state?.routeChunkReloaded) return false;

  try {
    // The marker survives a reload while React Router retains its navigation state.
    window.history.replaceState({ ...state, routeChunkReloaded: true }, '');
    return true;
  } catch {
    return false;
  }
}
