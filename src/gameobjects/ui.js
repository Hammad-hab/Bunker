import Phaser from "phaser";

// Shared look of the menus, HUD and popups
const FONT = "russianfaded, typedigits, monospace";
export const COLORS = {
    text: "#f2e9dc",
    dim: "#c9beb3",
    gold: "#ffcc4d",
    red: "#ff5a4f",
    green: "#7ddc6a",
    purple: "#d29bff",
};

// russianfaded's letters sit higher than other fonts' baseline, so the borrowed
// digits and symbols are drawn raised by this much to line up with them.
const RAISE = 0.12;
const RUNS = /[0-9%!()<>]+|[^0-9%!()<>]+/g;

function raiseDigits(ctx) {
    if (ctx.raisesDigits) return; // Phaser reuses canvases between texts
    ctx.raisesDigits = true;
    for (const method of ["fillText", "strokeText"]) {
        const draw = ctx[method].bind(ctx);
        ctx[method] = (text, x, y) => {
            const size = parseFloat(/([\d.]+)px/.exec(ctx.font)[1]);
            for (const run of text.match(RUNS) ?? []) {
                draw(run, x, /[0-9%!()<>]/.test(run) ? y - size * RAISE : y);
                x += ctx.measureText(run).width;
            }
        };
    }
}

// All in-game text goes through here so it looks the same everywhere
export function addText(scene, x, y, message, size, color = COLORS.text, style = {}) {
    const label = scene.add.text(x, y, "", { fontFamily: FONT, fontSize: `${size}px`, color, ...style });
    raiseDigits(label.context);
    return label.setText(message);
}

// Centred container for menu screens, scaled so the same layout fits any window.
// Positions inside it are relative to the middle of the screen.
const MENU_W = 520;
const MENU_H = 540;

export function addMenu(scene) {
    const { width, height } = scene.scale;
    const scale = Math.min(width / MENU_W, height / MENU_H);
    const menu = scene.add.container(width / 2, height / 2).setScale(scale);
    const style = { resolution: Math.max(1, scale) }; // below 1 Phaser cuts button backgrounds short
    menu.addText = (x, y, message, size, color) => {
        const label = addText(scene, x, y, message, size, color, style).setOrigin(0.5);
        menu.add(label);
        return label;
    };
    // look: other text style settings. They only all work when given here, not with setStyle().
    menu.addButton = (y, message, onClick, look) => {
        const button = addButton(scene, 0, y, message, onClick, { ...style, ...look });
        menu.add(button);
        return button;
    };
    menu.addBadge = (x, y, size) => {
        scene.textures.get("badge").setFilter(Phaser.Textures.FilterMode.LINEAR); // shrunk a lot
        const badge = scene.add.image(x, y, "badge").setDisplaySize(size, size);
        menu.add(badge);
        return badge;
    };
    return menu;
}

// Things remembered between games. Storage can be blocked (private window etc.) or
// corrupted, then the defaults are used and nothing is remembered.
export function readSaved(key, defaults) {
    try {
        return { ...defaults, ...JSON.parse(localStorage.getItem(key)) };
    } catch {
        return { ...defaults };
    }
}

export function writeSaved(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        // not remembered
    }
}

const BEST_KEY = "bunker-best";

export function getBest() {
    return readSaved(BEST_KEY, { wave: 0, kills: 0 });
}

// Saves the run if it beats the best one. Returns true on a new record.
export function saveBest(run) {
    const best = getBest();
    const better = run.wave > best.wave || (run.wave === best.wave && run.kills > best.kills);
    if (!better) return false;
    writeSaved(BEST_KEY, run);
    return true;
}

function addButton(scene, x, y, label, onClick, style) {
    const button = addText(scene, x, y, label, 28, COLORS.text, {
        backgroundColor: "#5a1714",
        padding: { x: 24, y: 10 },
        ...style,
    })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });

    button.on("pointerover", () => button.setStyle({ color: COLORS.gold, backgroundColor: "#7d211c" }));
    button.on("pointerout", () => button.setStyle({ color: COLORS.text, backgroundColor: "#5a1714" }));
    button.on("pointerdown", onClick);
    return button;
}
