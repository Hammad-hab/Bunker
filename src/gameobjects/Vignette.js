// Screen edge thing. red when hurt, dark when dead
export class Vignette {
    constructor(scene, zoom) {
        this.scene = scene;
        const { width, height } = scene.scale;

        const add = (key, color, inner) => {
            makeTexture(scene, key, color, inner);

            return scene.add
                .image(width / 2, height / 2, key)
                .setDisplaySize((width / zoom) * 1.08, (height / zoom) * 1.08) // a bit bigger, the camera shakes
                .setScrollFactor(0)
                .setDepth(999)
                .setAlpha(0);

            // const img = scene.add.image(0, 0, key);
            // img.setPosition(width / 2, height / 2);
            // return img;
        };

        this.hurt = add("vignette-hurt", "170,0,0", 0.35);
        this.death = add("vignette-death", "40,0,0", 0);

        // this.hurt.setBlendMode(Phaser.BlendModes.MULTIPLY);
    }

    flash() {
        this.scene.tweens.killTweensOf(this.hurt);
        this.hurt.setAlpha(1);

        this.scene.tweens.add({
            targets: this.hurt,
            alpha: 0,
            duration: 500
        });

        // this.hurt.setAlpha(0.5);
    }

    die() {
        this.scene.tweens.killTweensOf(this.hurt);
        this.hurt.setAlpha(1);

        this.scene.tweens.add({
            targets: this.death,
            alpha: 1,
            duration: 1500
        });

        // this.scene.tweens.add({
        //     targets: this.death,
        //     alpha: 0,
        //     duration: 1500
        // });

        // this.death.setAlpha(1);
    }
}

// Transparent centre fading to color at the corners
// inner = where the fade starts, roughly
function makeTexture(scene, key, color, inner) {
    if (scene.textures.exists(key)) return;

    const size = 256;
    const texture = scene.textures.createCanvas(key, size, size);
    const ctx = texture.getContext();
    const c = size / 2;

    const gradient = ctx.createRadialGradient(
        c, c, c * inner,
        c, c, c * Math.SQRT2
    );

    // gradient.addColorStop(0, `rgba(${color}, 0.1)`);
    // gradient.addColorStop(1, `rgba(${color}, 1)`);
    
    // gradient.addColorStop(0, `rgba(${color}, ${inner ? 0 : 0.7})`);
    // gradient.addColorStop(1, `rgba(${color}, 0.7)`);
    
    // gradient.addColorStop(0, `rgba(${color}, 0.5)`);
    // gradient.addColorStop(0.6, `rgba(${color}, 0.2)`);
    // gradient.addColorStop(1, `rgba(${color}, 1)`);
    // 
    gradient.addColorStop(0, `rgba(${color},${inner ? 0 : 0.35})`);
    gradient.addColorStop(1, `rgba(${color},0.95)`);

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
    texture.refresh();

    // ctx.fillStyle = `rgb(${color})`;
    // ctx.fillRect(0, 0, size, size);
    // this just made a giant red square

    // const gradient = ctx.createRadialGradient(c, c, 0, c, c, size / 2);
    // gradient.addColorStop(0, "transparent");
    // gradient.addColorStop(1, `rgba(${color},1)`);
    // didn't cover the corners properly

    // texture.update();
    // method doesn't exist here, use refresh
}