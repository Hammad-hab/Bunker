import Phaser from "phaser";

export class MainScene extends Phaser.Scene {
    constructor() {
        super("MainScene");
    }

    create() {
        this.scene.launch("Level1");
    }
}
