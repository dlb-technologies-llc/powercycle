import app from "../app.json";

// A web page is always the latest version.
export const watchForUpdates = () => () => {};
export const checkForUpdate = async () => false;
export const useUpdateReady = () => false;
export const restart = async () => {};
export const versionNote = () => `Version ${app.expo.version}`;
