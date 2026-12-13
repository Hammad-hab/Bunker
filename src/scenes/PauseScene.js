import Phaser from "phaser";
import { FONT, COLORS, addButton } from "../gameobjects/ui";

// Drawn on top of the paused level
export class PauseScene extends Phaser.Scene {
    constructor() {
        super("PauseScene");
    }

    create() {
        const { width, height } = this.scale;
        const x = width / 2;
        const y = height / 2;

        this.add.rectangle(x, y, width, height, 0x0b0710, 0.75);
        this.add.text(x, y - 130, "Paused", { fontFamily: FONT, fontSize: "56px", color: COLORS.text }).setOrigin(0.5);

        const resume = () => {
            this.scene.get("Level1").input.keyboard.resetKeys(); // forget keys held when pausing
            this.sound.resumeAll();
            this.scene.resume("Level1");
            this.scene.stop();
        };

        addButton(this, x, y - 40, "Resume", resume);
        addButton(this, x, y + 30, "Restart", () => {
            this.sound.stopAll();
            this.scene.start("Level1");
        });
        addButton(this, x, y + 100, "Main menu", () => {
            this.sound.stopAll();
            this.scene.stop("Level1");
            this.scene.start("StartMenu");
        });

        const onKey = (event) => !event.repeat && resume();
        this.input.keyboard.on("keydown-ESC", onKey);
        this.input.keyboard.on("keydown-P", onKey);
    }
}
