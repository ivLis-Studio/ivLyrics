// The playlist menu and the next song have a dark surface on every background.
const DARK_SURFACES = Object.freeze({
  "--iv-dark-surface-text": "#ffffff", "--iv-dark-surface-subtext": "#b3b3b3",
});

// The lyrics view draws its own background, so a colour scheme made for the
// other brightness left its text unreadable: a light Spicetify scheme wrote dark
// lyrics, titles and controls on the darkened album cover.
const SCHEMES = Object.freeze({
  dark: Object.freeze({
    "--spice-main": "#121212", "--spice-rgb-main": "18, 18, 18",
    "--spice-card": "#282828", "--spice-rgb-card": "40, 40, 40",
    "--spice-text": "#ffffff", "--spice-rgb-text": "255, 255, 255",
    "--spice-subtext": "#b3b3b3", "--spice-rgb-subtext": "179, 179, 179",
  }),
  light: Object.freeze({
    "--spice-main": "#ffffff", "--spice-rgb-main": "255, 255, 255",
    "--spice-card": "#e8e8e8", "--spice-rgb-card": "232, 232, 232",
    "--spice-text": "#121212", "--spice-rgb-text": "18, 18, 18",
    "--spice-subtext": "#5e5e5e", "--spice-rgb-subtext": "94, 94, 94",
    ...DARK_SURFACES,
  }),
});
const NO_OVERRIDE = Object.freeze({});

/**
 * Returns the colour variables the lyrics view needs in place of the scheme's
 * own, or none when the scheme already fits the background.
 */
export function createLyricsColorScheme({ readMainColor, readSolidColor, isColorLight }) {
  let readFor = null;
  let schemeIsLight = false;

  // Reading a computed style can force a style pass, so read it once per song.
  const isLightScheme = (trackUri) => {
    if (readFor !== trackUri) {
      readFor = trackUri;
      schemeIsLight = isColorLight(readMainColor());
    }
    return schemeIsLight;
  };

  const needsLightScheme = (backgroundMode, albumColor) => {
    switch (backgroundMode) {
      case "gradient-background":
      case "blur-gradient-background":
      case "video-background":
        return false;
      case "colorful":
        return albumColor ? isColorLight(albumColor) : null;
      case "solid-background":
        return isColorLight(readSolidColor());
      default:
        return null;
    }
  };

  return function getSchemeOverride({ backgroundMode, albumColor, trackUri = "" }) {
    const schemeIsLight = isLightScheme(trackUri);
    const light = needsLightScheme(backgroundMode, albumColor) ?? schemeIsLight;
    if (light === schemeIsLight) return light ? DARK_SURFACES : NO_OVERRIDE;
    return light ? SCHEMES.light : SCHEMES.dark;
  };
}
