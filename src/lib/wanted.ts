import { Platform } from 'react-native';

const path = Platform.OS === 'web' ? window.location.pathname : '';
/** The page a shared link pointed to, kept while the visitor signs in or creates an account. */
let wanted: string | null = /^\/(request|chat|donor)\/\d+$/.test(path) ? path : null;
export const isWanted = () => !!wanted;
export const takeWanted = () => { const link = wanted; wanted = null; return link; };
