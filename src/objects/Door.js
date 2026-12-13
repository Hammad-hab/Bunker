import Phaser from "phaser";
import { COLORS } from "../gameobjects/ui";

const SCALE = 0.5;
const RISE_MS = 2200;
const NEAR = 20;

export function preloadDoor(scene) {
    scene.load.spritesheet("door", "/spritesheets/Door/door.png", { frameWidth: 128, frameHeight: 128 });
}

// Comes out of the floor at (x, floorY). enter() is up to the scene, see Level1.useDoor
export class Door {
    constructor(scene, x, floorY) {
        this.scene = scene;
        this.x = x;
        this.y = floorY;
        this.open = false;

        if (!scene.anims.exists("door")) {
            scene.anims.create({ key: "door", frames: scene.anims.generateFrameNumbers("door"), frameRate: 8, repeat: -1 });
        }
        this.image = scene.add.sprite(x, floorY, "door").setOrigin(0.5, 0).setScale(SCALE).setDepth(-1).play("door");
        this.label = scene.hud.text(x, floorY - 128 * SCALE - 4, 8, COLORS.gold).setScrollFactor(1).setOrigin(0.5, 1);

        this.rise(0);
        scene.sfx.rumble();
        scene.cameras.main.shake(RISE_MS, 0.003);
        scene.tweens.addCounter({
            from: 0,
            to: 1,
            duration: RISE_MS,
            onUpdate: (tween) => {
                this.rise(tween.getValue());
                if (Math.random() < 0.5) this.dust();
            },
            onComplete: () => (this.open = true),
        });
    }

    // Only the part above the floor is drawn
    rise(t) {
        const shown = Math.round(128 * t);
        this.image.y = this.y - shown * SCALE;
        this.image.setCrop(0, 0, 128, shown);
    }

    dust() {
        const size = Phaser.Math.Between(2, 4);
        const bit = this.scene.add
            .rectangle(this.x + Phaser.Math.Between(-24, 24), this.y, size, size, 0x8a7f86)
            .setDepth(6);
        this.scene.tweens.add({
            targets: bit,
            x: bit.x + Phaser.Math.Between(-14, 14),
            y: bit.y - Phaser.Math.Between(8, 26),
            alpha: 0,
            duration: 500,
            ease: "Cubic.easeOut",
            onComplete: () => bit.destroy(),
        });
    }

    update(player) {
        const body = player.body;
        this.near =
            this.open && !player.isDead &&
            Math.abs(body.center.x - this.x) < NEAR && Math.abs(body.bottom - this.y) < 12;
        const text = this.near ? "E: enter" : "";
        if (this.label.text !== text) this.label.setText(text);
    }
}
