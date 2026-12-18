// Team-wide on/off settings. Add a line here to add a setting; the Settings page lists them all.
export const SETTINGS = {
  show_webcam_on_phone: {
    label: "Show webcam option on phones",
    help: "Adds a “Use webcam” button on phones, below the gallery. Phones always have the normal camera; computers always have the webcam.",
    default: true,
  },
} as const;

export type SettingKey = keyof typeof SETTINGS;
export type Settings = Record<SettingKey, boolean>;

export const DEFAULTS = Object.fromEntries(
  Object.entries(SETTINGS).map(([k, s]) => [k, s.default]),
) as Settings;
