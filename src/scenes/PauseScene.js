import Phaser from "phaser";
import { addMenu } from "../gameobjects/ui";

// Drawn on top of the paused level
export class PauseScene extends Phaser.Scene {
    constructor() {
        super("PauseScene");
    }

    create({ level }) {
        const { width, height } = this.scale;

        this.add.rectangle(width / 2, height / 2, width, height, 0x0b0710, 0.75);
        const menu = addMenu(this);
        menu.addText(0, -160, "Paused", 56);

        const resume = () => {
            this.scene.get(level).input.keyboard.resetKeys(); // forget keys held when pausing
            this.sound.resumeAll();
            this.scene.resume(level);
            this.scene.stop();
        };

        menu.addButton(-75, "Resume", resume);
        menu.addButton(-5, "Settings", () => this.scene.start("SettingsScene", { back: "PauseScene", level }));
        menu.addButton(65, "Restart", () => {
            this.sound.stopAll();
            this.scene.stop(level);
            this.scene.start("Level1", { run: null });
        });
        menu.addButton(135, "Main menu", () => {
            this.sound.stopAll();
            this.scene.stop(level);
            this.scene.start("StartMenu");
        });

        const onKey = (event) => !event.repeat && resume();
        this.input.keyboard.on("keydown-ESC", onKey);
        this.input.keyboard.on("keydown-P", onKey);
    }
}
