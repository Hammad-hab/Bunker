import Phaser from "phaser";
import { COLORS, addMenu, getBest } from "../gameobjects/ui";

// Drawn on top of the level after the player dies
export class GameOverScene extends Phaser.Scene {
    constructor() {
        super("GameOverScene");
    }

    create({ wave, kills, record }) {
        const { width, height } = this.scale;
        const best = getBest();

        this.add.rectangle(width / 2, height / 2, width, height, 0x0b0710, 0.7);
        const menu = addMenu(this);
        menu.addText(0, -150, "The house wins", 56, COLORS.red);
        menu.addText(0, -75, `You reached wave ${wave}`, 28);
        menu.addText(0, -35, `Zombies killed: ${kills}`, 24);
        menu.addText(
            0,
            10,
            record ? "New best run!" : `Best: wave ${best.wave}, ${best.kills} kills`,
            22,
            record ? COLORS.gold : COLORS.dim,
        );

        const retry = () => this.scene.start("Level1");
        menu.addButton(80, "Try again (Enter)", retry);
        menu.addButton(150, "Main menu", () => {
            this.scene.stop("Level1");
            this.scene.start("StartMenu");
        });
        this.input.keyboard.once("keydown-ENTER", retry);
    }
}
