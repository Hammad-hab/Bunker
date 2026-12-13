import { readSaved, writeSaved } from "./gameobjects/ui";

// What the player picked in SettingsScene, remembered in the browser. Volumes go from 0 to 1.
const KEY = "bunker-settings";
const DEFAULTS = { music: true, musicVolume: 0.5, sfxVolume: 0.8, shake: true };

export const settings = readSaved(KEY, DEFAULTS);

export function changeSetting(name, value) {
    settings[name] = value;
    writeSaved(KEY, settings);
}
