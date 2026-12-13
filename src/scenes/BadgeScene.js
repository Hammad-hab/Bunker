import Phaser from "phaser";
import { COLORS, addMenu } from "../gameobjects/ui";
import { playSound } from "../gameobjects/Sfx";
import { PERKS, getBadge, getPerk, pickPerk } from "../objects/Badge";

// Picks the perk of a badge that was just won. Opened by GameOverScene, or by StartMenu
// if the game was closed before picking. Goes back there with the same data afterwards.
export class BadgeScene extends Phaser.Scene {
    constructor() {
        super("BadgeScene");
    }

    preload() {
        this.load.image("badge", "/badge.png");
    }

    create(data) {
        const { width, height } = this.scale;
        const { perk: current } = getBadge();

        this.add.rectangle(width / 2, height / 2, width, height, 0x0b0710, 0.7);
        const menu = addMenu(this);
        menu.addText(0, -235, "You earned the badge!", 42, COLORS.gold);
        const badge = menu.addBadge(0, -125, 160);
        this.tweens.add({ targets: badge, scale: { from: 0, to: badge.scale }, duration: 500, ease: "Back.easeOut" });
        menu.addText(0, -25, "Pick one perk. You keep it in every game.", 20);

        const look = { fontSize: "19px", fixedWidth: 248, align: "center", padding: { x: 4, y: 12 } };
        Object.entries(PERKS).forEach(([perk, { label }], i) => {
            const pick = () => this.pick(perk, data);
            menu.addButton(30 + Math.floor(i / 2) * 60, `${i + 1}) ${label}`, pick, look)
                .setX(i % 2 ? 128 : -128);
            this.input.keyboard.once(`keydown-${["ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX"][i]}`, pick);
        });
        if (current) menu.addText(0, 205, `Replaces your ${PERKS[current].label}`, 18, COLORS.dim);

        if (this.cache.audio.exists("prize")) playSound(this, "prize", { volume: 0.5 });
    }

    pick(perk, data) {
        pickPerk(perk);

        // Winners can play on with the same character, so it gets the perk too
        const { health, ammo } = getPerk();
        const player = data.run?.player;
        if (player) {
            player.health += health;
            player.reserve += ammo;
        }
        this.scene.start(data.run ? "GameOverScene" : "StartMenu", data);
    }
}
