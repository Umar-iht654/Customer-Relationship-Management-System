const isApple =
  typeof navigator !== 'undefined' &&
  /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent);

/** The modifier key for app shortcuts, as shown to the user: ⌘ on Apple devices, Ctrl elsewhere. */
export const MOD_KEY = isApple ? '⌘' : 'Ctrl';
