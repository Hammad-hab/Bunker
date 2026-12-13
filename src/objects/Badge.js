
import { readSaved, writeSaved } from "../gameobjects/ui";

// permanent reward for clearing the boss run
// picked in BadgeScene, sticks around for future runs
const NO_PERK = {
    health: 0,
    ammo: 0,
    speed: 1,
    reload: 1,
    mag: 1,
    range: 1,
    damage: 1,
};

// health and ammo are flat bonuses, everything else multiplies
export const PERKS = {
    health: { label: "+30 max health", health: 30 },
    speed: { label: "+15% run speed", speed: 1.15 },
    reload: { label: "+50% reload speed", reload: 1.5 },
    ammo: { label: "+50% mag, +24 ammo", mag: 1.5, ammo: 24 },
    range: { label: "+25% gun range", range: 1.25 },
    damage: { label: "+20% damage", damage: 1.2 },

    // crit: { label: "+10% crit chance", crit: 0.1 },
};

// const KEY = "bunker-perk";
const KEY = "bunker-badge";

// perk = selected reward, pending = badge unlocked but not selected yet
const badge = readSaved(KEY, {
    perk: null,
    pending: false,
});

// old saves might have a perk that isn't in this version anymore
if (!(badge.perk in PERKS)) badge.perk = null;

// if (badge.pending === undefined) badge.pending = false;

export const getBadge = () => badge;

export const getPerk = () => {
    return {
        ...NO_PERK,
        ...PERKS[badge.perk],
    };
};

// export const getPerk = () => PERKS[badge.perk] || NO_PERK;

export function winBadge() {
    badge.pending = true;
    writeSaved(KEY, badge);

    // badge.perk = null;
}

export function pickPerk(perk) {
    Object.assign(badge, {
        perk,
        pending: false,
    });

    writeSaved(KEY, badge);

    // badge.pending = true;
    // writeSaved(KEY, badge);
}
