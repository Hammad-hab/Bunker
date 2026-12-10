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
            const sprite = scene.add.tileSprite(0, 0, vw, sh, t)
            // sprite.setTileScale();
            sprite.setOrigin(0, 0) // CENTRED!
            sprite.setScrollFactor(0) // why?
            // sprite.
            sprite.baseY = sprite.y;
            sprite.setDepth(this.minDepth + i); // deepest layer is -1000, then -999 and so on
            return sprite
        })
        this.speeds = speeds ? speeds : Array.from({length: this.layers.length, }).fill(0.1) // fanccy :), hopefully this won't bite future hammad
    }

    update() {
            const cam = this.scene.cameras.main;
            const maxScrollY = cam.getBounds().bottom - cam.height;
            const climbed = maxScrollY - cam.scrollY;
        
            this.layers.forEach((layer, i) => {
                const t = i / Math.max(1, this.layers.length - 1); // 0 = farthest, 1 = closest
                const ySpeed = Phaser.Math.Linear(-0.1, 0.1, t); 
                layer.tilePositionX = this.speeds[i] * cam.scrollX;
                // layer.y = layer.baseY + (maxScrollY - cam.scrollY) * this.speeds[i] * 0.3;
                layer.y = layer.baseY + climbed * ySpeed; 
            });
    }
}

export {Parallax}