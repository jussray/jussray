// Optional device-only cosmetic preference. No identity, progression or network data.
export const EXPLORER_OUTFIT_KEY = 'lumora-explorer-outfit-v1';
export const DEFAULT_OUTFIT = 'original';
// Original explorer anatomy, hair, skin tone, rig and motion are unchanged.
// Only the cloak and satchel palette varies; all choices are freely available.
export const EXPLORER_OUTFITS = Object.freeze({
  original: Object.freeze({ cloakLight: '#d7b5f7', cloakDark: '#6a438c', bagLight: '#5291a0', bagDark: '#306371' }),
  lotus: Object.freeze({ cloakLight: '#b2eee0', cloakDark: '#297378', bagLight: '#ddca93', bagDark: '#8b7048' }),
  blossom: Object.freeze({ cloakLight: '#f2b7cd', cloakDark: '#954f75', bagLight: '#aa7cce', bagDark: '#62418a' }),
  lantern: Object.freeze({ cloakLight: '#ffe2a0', cloakDark: '#a66c3c', bagLight: '#5b8e79', bagDark: '#32644d' }),
});

export function isExplorerOutfit(value) {
  return typeof value === 'string' && Object.hasOwn(EXPLORER_OUTFITS, value);
}

export function explorerOutfitPalette(value) {
  return EXPLORER_OUTFITS[isExplorerOutfit(value) ? value : DEFAULT_OUTFIT];
}

export function readRememberedOutfit(storage) {
  try {
    const id = storage?.getItem(EXPLORER_OUTFIT_KEY);
    return isExplorerOutfit(id) ? id : null;
  } catch {
    return null;
  }
}

export function rememberOutfit(storage, id) {
  if (!isExplorerOutfit(id)) return false;
  try {
    storage.setItem(EXPLORER_OUTFIT_KEY, id);
    return storage.getItem(EXPLORER_OUTFIT_KEY) === id;
  } catch {
    return false;
  }
}

export function forgetOutfit(storage) {
  try {
    storage.removeItem(EXPLORER_OUTFIT_KEY);
    return storage.getItem(EXPLORER_OUTFIT_KEY) === null;
  } catch {
    return false;
  }
}

export function bindExplorerOutfitControls({ select, remember, status, storage }) {
  const saved = readRememberedOutfit(storage);
  let id = saved ?? DEFAULT_OUTFIT;
  select.value = id;
  remember.checked = saved !== null;
  const report = (message) => { status.textContent = message; };
  const visitOnly = () => report('Chosen outfit is for this visit only.');
  const remembered = () => report('Outfit remembered on this device.');
  const save = () => {
    if (rememberOutfit(storage, id)) { remembered(); return; }
    remember.checked = false;
    report('Could not remember this outfit. Check browser storage settings.');
  };
  if (remember.checked) remembered(); else visitOnly();
  select.addEventListener('change', () => {
    if (!isExplorerOutfit(select.value)) { select.value = id; return; }
    id = select.value;
    if (remember.checked) save(); else visitOnly();
  });
  remember.addEventListener('change', () => {
    if (remember.checked) { save(); return; }
    if (forgetOutfit(storage)) visitOnly();
    else report('Could not clear the saved outfit. Check browser storage settings.');
  });
  return Object.freeze({
    get id() { return id; },
    get palette() { return explorerOutfitPalette(id); },
  });
}
