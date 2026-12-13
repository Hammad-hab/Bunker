import Phaser from "phaser";
import { addMenu } from "../gameobjects/ui";

// Drawn on top of the paused level
export class PauseScene extends Phaser.Scene {
    constructor() {
        super("PauseScene");
    }

    create() {
        const { width, height } = this.scale;

        this.add.rectangle(width / 2, height / 2, width, height, 0x0b0710, 0.75);
        const menu = addMenu(this);
        menu.addText(0, -130, "Paused", 56);

        const resume = () => {
            this.scene.get("Level1").input.keyboard.resetKeys(); // forget keys held when pausing
            this.sound.resumeAll();
            this.scene.resume("Level1");
            this.scene.stop();
        };

        menu.addButton(-40, "Resume", resume);
        menu.addButton(30, "Restart", () => {
            this.sound.stopAll();
            this.scene.start("Level1");
        });
        menu.addButton(100, "Main menu", () => {
            this.sound.stopAll();
            this.scene.stop("Level1");
            this.scene.start("StartMenu");
        });

        const onKey = (event) => !event.repeat && resume();
        this.input.keyboard.on("keydown-ESC", onKey);
        this.input.keyboard.on("keydown-P", onKey);
    }
}
