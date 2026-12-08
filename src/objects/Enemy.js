/**
 * Base class, subsequent enemies should inherit from this
 */
import Phaser from "phaser";

// TODO: rn it's still controlled by the players input
// I spent too much time building BaseLevel, I'll probably get back to this
// Basically the structure I was hoping for was a single enemy class with a
// simple chase behavior that other enemies could extend.
class Enemy extends Phaser.Physics.Arcade.Sprite {
    constructor(scene, x, y) {
        super(scene, x, y, '', 0);
    
        scene.add.existing(this);
        scene.physics.add.existing(this);
    
        this.setOrigin(0.5, 0.5);
    
        const frame = scene.textures.getFrame('sample-spritesheet-1', 0);
    
        this.body.setSize(frame.width-10, frame.height);
        this.body.setOffset(0, 0);
    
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
                    end: 8
                }),
                frameRate: 6,
                repeat: -1
            });
        }

        if (!anims.exists('walk')) {
            anims.create({
                key: 'walk',
                frames: anims.generateFrameNumbers('sample-spritesheet-1', {
                    start: 0,
                    end: 11,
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