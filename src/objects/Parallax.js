import Phaser from "phaser";

// yay seperate parallax class or smthn
class Parallax extends Phaser.GameObjects.Container {
    constructor({ scene, vw, vh, textures, speeds }) {
        super(scene, 0, 0)
        scene.add.existing(this)
        this.scene = scene
        this.minDepth = -1000
        this.layers = textures.map((t, i) => {
            const source = this.scene.textures.get(t).getSourceImage()
            const sh = source.height
            const sprite = scene.add.tileSprite(0, vh - sh, vw, sh, t)
            sprite.setOrigin(0, 0) // CENTRED!
            sprite.setScrollFactor(0) // why?
            sprite.setDepth(this.minDepth + i); // deepest layer is -1000, then -999 and so on
            return sprite
        })
        this.speeds = speeds ? speeds : Array.from({length: this.layers.length, }).fill(0.1) // fanccy :), hopefully this won't bite future hammad
    }

    update() {
        for (const layer of this.layers) {
            layer.tilePositionX  = this.speeds[this.layers.indexOf(layer)] * this.scene.cameras.main.scrollX;
        }
    }
}

export {Parallax}