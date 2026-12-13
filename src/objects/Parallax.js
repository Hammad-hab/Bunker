import Phaser from "phaser";

// yay seperate parallax class or smthn
export class Parallax extends Phaser.GameObjects.Container {
    constructor({ scene, vw, vh, textures, speeds }) {
        super(scene, 0, 0)
        scene.add.existing(this)
        this.scene = scene
        this.vw = vw
        this.vh = vh
        this.minDepth = -1000

        this.layers = textures.map((t, i) => {
            const source = this.scene.textures.get(t).getSourceImage()
            const sh = source.height

            const scale = Math.ceil(vh / sh)
            const width = source.width * scale

            const images = Array.from(
                { length: Math.ceil(vw / width) + 2 },
                (_, index) => scene.add.image(index * width, vh, t)
                    .setOrigin(0, 1)
                    .setScale(scale)
                    .setScrollFactor(0)
                    .setDepth(this.minDepth + i)
            )

            // sprite.setOrigin(0, 0) // CENTRED!
            // sprite.setScrollFactor(0) // why?
            // sprite.baseY = sprite.y;
            // sprite.setDepth(this.minDepth + i);

            // return { images, width, x: 0 }
            return { images, width, scale, x: 0, y: 0 }
        })

        this.speeds = speeds ? speeds : Array.from({
            length: this.layers.length,
        }).fill(0.1)
    }

    update() {
        const cam = this.scene.cameras.main
        // const maxScrollY = cam.getBounds().bottom - cam.height
        // const climbed = maxScrollY - cam.scrollY
        const maxTop = cam.getBounds().bottom - cam.worldView.height
        const climbed = maxTop - cam.worldView.y

        const z = cam.zoom
        const hw = cam.width / 2
        const hh = cam.height / 2
        const worldY = hh + (this.vh - hh) / z

        this.layers.forEach((layer, i) => {
            const t = i / Math.max(1, this.layers.length - 1)
            // Never negative: a layer that moves up leaves a gap at the bottom
            const ySpeed = Phaser.Math.Linear(0, 0.2, t)

            // layer.tilePositionX = this.speeds[i] * cam.scrollX
            // layer.x = (this.speeds[i] * cam.scrollX) % layer.width
            // scrollX is negative at the left edge when zoomed in, which left a gap there
            layer.x = (this.speeds[i] * cam.worldView.x) % layer.width

            // layer.y = layer.baseY + climbed * ySpeed
            layer.y = climbed * ySpeed // NEW

            layer.images.forEach((img, n) => {
                // img.x = Math.round(n * layer.width - layer.x)
                const screenX = Math.round(n * layer.width - layer.x) // NEW
                img.setScale(layer.scale / z)
                img.x = hw + (screenX - hw) / z - 10
                img.y = worldY + layer.y 
            })
        })
    }
}