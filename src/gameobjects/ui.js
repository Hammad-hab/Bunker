
import Phaser from "phaser";

// shared menu / hud stuff
const FONT = "russianfaded, typedigits, monospace";

export const COLORS = {
    text: "#f2e9dc",
    dim: "#c9beb3",
    gold: "#ffcc4d",
    red: "#ff5a4f",
    green: "#7ddc6a",
    purple: "#d29bff",
};

// old palette, maybe bring this back for the pause menu
// const COLORS = { text: "#eee1d0", gold: "#e6b94b", red: "#d94b45" };

const RAISE = 0.12;
const RUNS = /[0-9%!()<>]+|[^0-9%!()<>]+/g;

function raiseDigits(ctx) {
    if (ctx.raisesDigits) return;
    ctx.raisesDigits = true;

    for (const method of ["fillText", "strokeText"]) {
        const originalDraw = ctx[method].bind(ctx);

        ctx[method] = (text, x, y) => {
            const fontSize = parseFloat(/([\d.]+)px/.exec(ctx.font)[1]);

            // tried splitting every character instead of grouping runs
            // for (const char of text) { ... }

            for (const run of text.match(RUNS) ?? []) {
                const isDigitOrSymbol = /[0-9%!()<>]/.test(run);
                originalDraw(run, x, isDigitOrSymbol ? y - fontSize * RAISE : y);
                x += ctx.measureText(run).width;
            }
        };
    }
}

// don't use scene.add.text directly for game labels anymore
export function addText(scene, x, y, message, size, color = COLORS.text, style = {}) {
    const label = scene.add.text(x, y, "", {
        fontFamily: FONT,
        fontSize: `${size}px`,
        color,
        ...style,
    });

    raiseDigits(label.context);

    // label.setFontSize(size); // doesn't fix the mixed font baseline
    return label.setText(message);
}

// menu layout is based around the center, not the top-left corner
const MENU_W = 520;
const MENU_H = 540;

// const MENU_W = 480;
// const MENU_H = 600;

export function addMenu(scene) {
    const { width: screenWidth, height: screenHeight } = scene.scale;
    const menuScale = Math.min(screenWidth / MENU_W, screenHeight / MENU_H);

    const menu = scene.add.container(
        screenWidth / 2,
        screenHeight / 2
    ).setScale(menuScale);

    const textStyle = {
        resolution: Math.max(1, menuScale),
    };

    menu.addText = (x, y, message, size, color) => {
        const textLabel = addText(
            scene, x, y, message, size, color, textStyle
        ).setOrigin(0.5);

        menu.add(textLabel);
        return textLabel;
    };

    menu.addButton = (y, message, onClick, look = {}) => {
        const menuButton = addButton(
            scene, 0, y, message, onClick,
            { ...textStyle, ...look }
        );

        menu.add(menuButton);
        return menuButton;
    };

    menu.addBadge = (x, y, size) => {
        const badgeTexture = scene.textures.get("badge");
        badgeTexture.setFilter(Phaser.Textures.FilterMode.LINEAR);

        const badgeImage = scene.add.image(x, y, "badge")
            .setDisplaySize(size, size);

        menu.add(badgeImage);
        return badgeImage;
    };

    // menu.addText(0, -200, "THE BUNKER", 42);
    // menu.setSize(MENU_W, MENU_H); // tried this, didn't really help

    return menu;
}

// local save data. defaults are merged in case an older save is missing fields.
export function readSaved(key, defaults) {
    try {
        const storedValue = JSON.parse(localStorage.getItem(key));
        return { ...defaults, ...storedValue };
    } catch (error) {
        // localStorage can throw here too, not just JSON.parse
        return { ...defaults };
    }
}

export function writeSaved(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
        // private browsing? quota? just carry on without saving
    }
}

const BEST_KEY = "bunker-best";

// const BEST_KEY = "bunker-records"; // previous key, don't use

export function getBest() {
    return readSaved(BEST_KEY, {
        wave: 0,
        kills: 0,
    });
}

export function saveBest(run) {
    const previousBest = getBest();

    const isNewRecord =
        run.wave > previousBest.wave ||
        (run.wave === previousBest.wave && run.kills > previousBest.kills);

    if (!isNewRecord) return false;

    writeSaved(BEST_KEY, run);
    return true;
}

function addButton(scene, x, y, label, onClick, style = {}) {
    const buttonText = addText(scene, x, y, label, 28, COLORS.text, {
        backgroundColor: "#5a1714",
        padding: { x: 24, y: 10 },
        ...style,
    })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });

    buttonText.on("pointerover", () => {
        buttonText.setStyle({
            color: COLORS.gold,
            backgroundColor: "#7d211c",
        });
    });

    buttonText.on("pointerout", () => {
        buttonText.setStyle({
            color: COLORS.text,
            backgroundColor: "#5a1714",
        });
    });

    buttonText.on("pointerdown", onClick);

    // buttonText.on("pointerup", onClick); // double-triggered with pointerdown
    // buttonText.setAlpha(0.9);

    return buttonText;
}
