import { readSaved, writeSaved } from "../gameobjects/ui";

// The reward for beating all the bosses. It gives one perk, picked by the player in
// BadgeScene, and is saved in the browser so every later game starts with it.
const NO_PERK = { health: 0, ammo: 0, speed: 1, reload: 1, mag: 1, range: 1, damage: 1 };

// health and ammo are added, the rest are multipliers
export const PERKS = {
    health: { label: "+30 max health", health: 30 },
    speed: { label: "+15% run speed", speed: 1.15 },
    reload: { label: "+50% reload speed", reload: 1.5 },
    ammo: { label: "+50% mag, +24 ammo", mag: 1.5, ammo: 24 },
    range: { label: "+25% gun range", range: 1.25 },
    damage: { label: "+20% damage", damage: 1.2 },
};

const KEY = "bunker-badge";
// perk: the picked one. pending: won a badge, but didn't pick its perk yet
const badge = readSaved(KEY, { perk: null, pending: false });
if (!(badge.perk in PERKS)) badge.perk = null;

export const getBadge = () => badge;
export const getPerk = () => ({ ...NO_PERK, ...PERKS[badge.perk] });

export function winBadge() {
    badge.pending = true;
    writeSaved(KEY, badge);
}

export function pickPerk(perk) {
    Object.assign(badge, { perk, pending: false });
    writeSaved(KEY, badge);
}
