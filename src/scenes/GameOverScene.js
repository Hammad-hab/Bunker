import Phaser from "phaser";
import { COLORS, addMenu, getBest, saveBest } from "../gameobjects/ui";
import { getBadge } from "../objects/Badge";

// Drawn on top of the level after the player dies, or shown by itself (won: true)
// after the last boss
export class GameOverScene extends Phaser.Scene {
    constructor() {
        super("GameOverScene");
    }

    create({ run, level, won = false }) {
        if (getBadge().pending) return this.scene.start("BadgeScene", { run, level, won });

        const { width, height } = this.scale;
        const { wave, kills, bosses } = run;
        const record = saveBest({ wave, kills });
        const best = getBest();

        this.add.rectangle(width / 2, height / 2, width, height, 0x0b0710, 0.7);
        const menu = addMenu(this);
        if (won) menu.addText(0, -150, "You beat the house!", 46, COLORS.gold);
        else menu.addText(0, -150, "The house wins", 56, COLORS.red);
        menu.addText(0, -85, won ? `All bosses beaten on wave ${wave}` : `You reached wave ${wave}`, 28);
        menu.addText(0, -45, `Zombies killed: ${kills}`, 24);
        if (!won) menu.addText(0, -12, `Bosses beaten: ${bosses}`, 24);
        menu.addText(
            0,
            25,
            record ? "New best run!" : `Best: wave ${best.wave}, ${best.kills} kills`,
            22,
            record ? COLORS.gold : COLORS.dim,
        );

        // Winners can play on: the bosses come back stronger
        const play = () => {
            if (level) this.scene.stop(level);
            this.scene.start("Level1", { run: won ? run : null });
        };
        menu.addButton(90, won ? "Keep playing (Enter)" : "Try again (Enter)", play);
        menu.addButton(160, "Main menu", () => {
            if (level) this.scene.stop(level);
            this.scene.start("StartMenu");
        });
        this.input.keyboard.once("keydown-ENTER", play);
    }
}
