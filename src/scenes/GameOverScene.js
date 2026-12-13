import Phaser from "phaser";
import { FONT, COLORS, addButton, getBest } from "../gameobjects/ui";

// Drawn on top of the level after the player dies
export class GameOverScene extends Phaser.Scene {
    constructor() {
        super("GameOverScene");
    }

    create({ wave, kills, record }) {
        const { width, height } = this.scale;
        const x = width / 2;
        const y = height / 2;
        const best = getBest();

        const text = (dy, message, size, color = COLORS.text) =>
            this.add.text(x, y + dy, message, { fontFamily: FONT, fontSize: `${size}px`, color }).setOrigin(0.5);

        this.add.rectangle(x, y, width, height, 0x0b0710, 0.7);
        text(-150, "The house wins", 56, COLORS.red);
        text(-75, `You reached wave ${wave}`, 28);
        text(-35, `Zombies killed: ${kills}`, 24);
        text(
            10,
            record ? "New best run!" : `Best: wave ${best.wave}, ${best.kills} kills`,
            22,
            record ? COLORS.gold : COLORS.dim,
        );

        const retry = () => this.scene.start("Level1");
        addButton(this, x, y + 80, "Try again (Enter)", retry);
        addButton(this, x, y + 150, "Main menu", () => {
            this.scene.stop("Level1");
            this.scene.start("StartMenu");
        });
        this.input.keyboard.once("keydown-ENTER", retry);
    }
}
