// A web page is always the latest version.
export const watchForUpdates = () => () => {};
export const checkForUpdate = async () => false;
export const useUpdateReady = () => false;
export const restart = async () => {};
export const versionNote = () => null as string | null;
