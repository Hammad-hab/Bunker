/**
 * Base class, subsequent enemies should inherit from this
 */
import Phaser from "phaser";

class Enemy extends Phaser.Physics.Arcade.Sprite {
    constructor(scene, x, y) {
        super(scene, x, y)

        scene.add.existing(this) // add the current thingie into the scene
        scene.physics.add.existing(this);

        this.createAnimations();
        this.play('walk');
        this.setCollideWorldBounds(true);
    }

    createAnimations() {
        const anims = this.scene.anims;

        if (!anims.exists('idle')) {
            anims.create({
                key: 'idle',
                frames: anims.generateFrameNumbers('sample-spritesheet-2', {
                    start: 0,
                    end: 3
                }),
                frameRate: 6,
                repeat: -1
            });
        }

        if (!anims.exists('walk')) {
            anims.create({
                key: 'walk',
                frames: anims.generateFrameNumbers('sample-spritesheet-1', {
                    start: 4,
                    end: 9
                }),
                frameRate: 10,
                repeat: -1
            });
        }
    }

    update(cursors) {
        if (cursors.left.isDown) {
            this.setVelocityX(-160);
            this.setFlipX(true);
            this.play('walk', true);
        } 
        else if (cursors.right.isDown) {
            this.setVelocityX(160);
            this.setFlipX(false);
            this.play('walk', true);
        } 
        else {
            this.setVelocityX(0);
            this.play('idle', true);
        }
    }

}

export {Enemy}