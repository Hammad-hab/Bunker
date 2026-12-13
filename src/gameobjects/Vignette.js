
import Phaser from "phaser";

// red edges when hit, almost black when dead
export class Vignette {
    constructor(scene, zoom) {
        this.scene = scene;

        const { width: screenWidth, height: screenHeight } = scene.scale;

        const createOverlay = (textureKey, rgb, fadeStart) => {
            makeTexture(scene, textureKey, rgb, fadeStart);

            const overlay = scene.add.image(
                screenWidth / 2,
                screenHeight / 2,
                textureKey
            )
                .setDisplaySize(
                    (screenWidth / zoom) * 1.08,
                    (screenHeight / zoom) * 1.08
                )
                .setScrollFactor(0)
                .setDepth(999)
                .setAlpha(0);

            return overlay;

            // const overlay = scene.add.image(0, 0, textureKey);
            // overlay.setOrigin(0);
            // overlay.setScale(zoom);
        };

        this.hurt = createOverlay("vignette-hurt", "170,0,0", 0.35);
        this.death = createOverlay("vignette-death", "40,0,0", 0);

        // this.death.setBlendMode(Phaser.BlendModes.MULTIPLY);
    }

    flash() {
        this.scene.tweens.killTweensOf(this.hurt);
        this.hurt.setAlpha(1);

        this.scene.tweens.add({
            targets: this.hurt,
            alpha: 0,
            duration: 500,
        });

        // this.hurt.setAlpha(0.65);
        // this.scene.time.delayedCall(500, () => this.hurt.setAlpha(0));
    }

    die() {
        this.scene.tweens.killTweensOf(this.hurt);
        this.hurt.setAlpha(1);

        this.scene.tweens.add({
            targets: this.death,
            alpha: 1,
            duration: 1500,
        });

        // this.scene.tweens.killTweensOf(this.death);
        // this.death.setAlpha(0.8);

        // this.scene.tweens.add({
        //     targets: this.hurt,
        //     alpha: 1,
        //     duration: 1500,
        // });
    }
}

// transparent in the middle, color around the edges
// fadeStart controls how far the transparent area reaches
function makeTexture(scene, textureKey, rgb, fadeStart) {
    if (scene.textures.exists(textureKey)) return;

    const textureSize = 256;
    const texture = scene.textures.createCanvas(
        textureKey,
        textureSize,
        textureSize
    );

    const context = texture.getContext();
    const center = textureSize / 2;

    const edgeGradient = context.createRadialGradient(
        center,
        center,
        center * fadeStart,
        center,
        center,
        center * Math.SQRT2
    );

    // edgeGradient.addColorStop(0, `rgba(${rgb}, 0)`);
    // edgeGradient.addColorStop(1, `rgba(${rgb}, 1)`);

    // edgeGradient.addColorStop(0, `rgba(${rgb}, 0.5)`);
    // edgeGradient.addColorStop(0.6, `rgba(${rgb}, 0.2)`);
    // edgeGradient.addColorStop(1, `rgba(${rgb}, 1)`);

    edgeGradient.addColorStop(
        0,
        `rgba(${rgb}, ${fadeStart ? 0 : 0.35})`
    );
    edgeGradient.addColorStop(1, `rgba(${rgb},0.95)`);

    context.fillStyle = edgeGradient;
    context.fillRect(0, 0, textureSize, textureSize);

    texture.refresh();

    // context.fillStyle = `rgb(${rgb})`;
    // context.fillRect(0, 0, textureSize, textureSize);
    // whole screen turned red. not quite the effect.

    // const edgeGradient = context.createRadialGradient(
    //     center, center, 0, center, center, textureSize / 2
    // );
    // corners were still transparent with this radius

    // texture.update();
    // texture.refresh() is the canvas texture method
}
