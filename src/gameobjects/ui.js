// Shared look of the menus, HUD and popups
export const FONT = "russianfaded, monospace";
export const COLORS = {
    text: "#f2e9dc",
    dim: "#a79c93",
    gold: "#ffcc4d",
    red: "#ff5a4f",
    green: "#7ddc6a",
    purple: "#d29bff",
};

const BEST_KEY = "bunker-best";

export function getBest() {
    try {
        return { wave: 0, kills: 0, ...JSON.parse(localStorage.getItem(BEST_KEY)) };
    } catch {
        return { wave: 0, kills: 0 }; // storage blocked or corrupted
    }
}

// Saves the run if it beats the best one. Returns true on a new record.
export function saveBest(run) {
    const best = getBest();
    const better = run.wave > best.wave || (run.wave === best.wave && run.kills > best.kills);
    if (!better) return false;
    try {
        localStorage.setItem(BEST_KEY, JSON.stringify(run));
    } catch {
        // private window etc: the record just won't be remembered
    }
    return true;
}

export function addButton(scene, x, y, label, onClick) {
    const button = scene.add
        .text(x, y, label, {
            fontFamily: FONT,
            fontSize: "28px",
            color: COLORS.text,
            backgroundColor: "#5a1714",
            padding: { x: 24, y: 10 },
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });

    button.on("pointerover", () => button.setStyle({ color: COLORS.gold, backgroundColor: "#7d211c" }));
    button.on("pointerout", () => button.setStyle({ color: COLORS.text, backgroundColor: "#5a1714" }));
    button.on("pointerdown", onClick);
    return button;
}
