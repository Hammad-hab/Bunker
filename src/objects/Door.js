
import Phaser from "phaser";
import { COLORS } from "../gameobjects/ui";

const SCALE = 0.5;
const RISE_MS = 2200;
const NEAR = 20;

// const SCALE = 0.65;

export function preloadDoor(scene) {
    scene.load.spritesheet(
        "door",
        "/spritesheets/Door/door.png",
        {
            frameWidth: 128,
            frameHeight: 128,
        }
    );
}

// comes out of the floor. actual interaction is handled by the level
export class Door {
    constructor(scene, x, floorY) {
        this.scene = scene;
        this.x = x;
        this.y = floorY;
        this.open = false;

        if (!scene.anims.exists("door")) {
            scene.anims.create({
                key: "door",
                frames: scene.anims.generateFrameNumbers("door"),
                frameRate: 8,
                repeat: -1,
            });
        }

        this.image = scene.add.sprite(x, floorY, "door")
            .setOrigin(0.5, 0)
            .setScale(SCALE)
            .setDepth(-1)
            .play("door");

        this.label = scene.hud.text(
            x,
            floorY - 128 * SCALE - 4,
            8,
            COLORS.gold
        )
            .setScrollFactor(1)
            .setOrigin(0.5, 1);

        this.rise(0);

        scene.sfx.rumble();
        scene.shake(RISE_MS, 0.003);

        scene.tweens.addCounter({
            from: 0,
            to: 1,
            duration: RISE_MS,
            onUpdate: (tween) => {
                const progress = tween.getValue();

                this.rise(progress);

                if (Math.random() < 0.5) {
                    this.dust();
                }
            },
            onComplete: () => {
                this.open = true;
            },
        });

        // this.image.setAlpha(0);
    }

    // crop the sprite so the bit below the floor stays hidden
    rise(progress) {
        const visibleHeight = Math.round(128 * progress);

        this.image.y = this.y - visibleHeight * SCALE;
        this.image.setCrop(0, 0, 128, visibleHeight);

        // this.image.y = this.y - 128 * SCALE * progress;
    }

    dust() {
        const particleSize = Phaser.Math.Between(2, 4);

        const dustParticle = this.scene.add
            .rectangle(
                this.x + Phaser.Math.Between(-24, 24),
                this.y,
                particleSize,
                particleSize,
                0x8a7f86
            )
            .setDepth(6);

        this.scene.tweens.add({
            targets: dustParticle,
            x: dustParticle.x + Phaser.Math.Between(-14, 14),
            y: dustParticle.y - Phaser.Math.Between(8, 26),
            alpha: 0,
            duration: 500,
            ease: "Cubic.easeOut",
            onComplete: () => dustParticle.destroy(),
        });

        // dustParticle.setBlendMode(Phaser.BlendModes.ADD);
    }

    update(player) {
        const playerBody = player.body;

        this.near =
            this.open &&
            !player.isDead &&
            Math.abs(playerBody.center.x - this.x) < NEAR &&
            Math.abs(playerBody.bottom - this.y) < 12;

        const prompt = this.near ? "E: enter" : "";

        if (this.label.text !== prompt) {
            this.label.setText(prompt);
        }

        // this.label.setVisible(this.near);
    }
}
