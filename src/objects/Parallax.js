
import Phaser from "phaser";

// yay seperate parallax class or smthn
export class Parallax extends Phaser.GameObjects.Container {
    constructor({ scene, vw, vh, textures, speeds }) {
        super(scene, 0, 0)
        scene.add.existing(this)
        this.scene = scene
        this.minDepth = -1000

        this.layers = textures.map((t, i) => {
            const source = this.scene.textures.get(t).getSourceImage()
            const sh = source.height

            // const sprite = scene.add.tileSprite(0, 0, vw, sh, t)
            const scale = Math.ceil(vh / sh)
            const width = source.width * scale

            const images = Array.from(
                { length: Math.ceil(vw / width) + 2 },
                (_, n) => scene.add.image(n * width, vh, t)
                    .setOrigin(0, 1)
                    .setScale(scale)
                    .setScrollFactor(0)
                    .setDepth(this.minDepth + i)
            )

            // sprite.setOrigin(0, 0) // CENTRED!
            // sprite.setScrollFactor(0) // why?
            // sprite.baseY = sprite.y;
            // sprite.setDepth(this.minDepth + i);

            return { images, width, x: 0 }
        })

        this.speeds = speeds ? speeds : Array.from({
            length: this.layers.length,
        }).fill(0.1)
    }

    update() {
        const cam = this.scene.cameras.main
        const maxScrollY = cam.getBounds().bottom - cam.height
        const climbed = maxScrollY - cam.scrollY

        this.layers.forEach((layer, i) => {
            const t = i / Math.max(1, this.layers.length - 1)
            const ySpeed = Phaser.Math.Linear(-0.1, 0.1, t)

            // layer.tilePositionX = this.speeds[i] * cam.scrollX
            layer.x = (this.speeds[i] * cam.scrollX) % layer.width

            layer.images.forEach((img, n) => {
                img.x = Math.round(n * layer.width - layer.x)
            })

            // layer.y = layer.baseY + climbed * ySpeed
        })
    }
}
