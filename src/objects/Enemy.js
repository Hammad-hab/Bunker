/**
 * Base class, subsequent enemies should inherit from this
 */
import Phaser from "phaser";
import { Entity } from './Entity'; // NEW

// TODO: rn it's still controlled by the players input
// I spent too much time building BaseLevel, I'll probably get back to this
// Basically the structure I was hoping for was a single enemy class with a
// simple chase behavior that other enemies could extend.
// class Enemy extends Phaser.Physics.Arcade.Sprite {
class Enemy extends Entity { // NEW
    constructor(scene, x, y) {
        // super(scene, x, y, '', 0);
        super(scene, x, y, '')
    
        // Entity does these now
        // scene.add.existing(this);
        // scene.physics.add.existing(this);
        this.oldSign = 0
        this.setOrigin(0.5, 0.5);
        this.attackActive = false
        this.stats = {
            sight: 300,
            loseRange: 1000,
            walkSpeed: 60,
            jumpSpeed: 60,
        }
    
        const frame = scene.textures.getFrame('sample-spritesheet-1', 0);
    
        this.body.setSize(frame.width-10, frame.height);
        this.body.setOffset(0, 0);
    
        this.createAnimations();
        this.play('idle');
        // this.setCollideWorldBounds(true);
    }
    createAnimations() {
        const anims = this.scene.anims;

        if (!anims.exists('idle')) {
            anims.create({
                key: 'idle',
                frames: anims.generateFrameNumbers('sample-spritesheet-2', {
                    start: 0,
                    end: 11,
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


    canJump(dir, layer) {
        if (!this.body.blocked.down) return false; 
    
        const aheadX = dir > 0 ? this.body.right + 4 : this.body.left - 4;
        const feetY = this.body.bottom - 4;
        const tileH = layer.tilemap.tileHeight * layer.scaleY;
        const solid = y => layer.getTileAtWorldXY(aheadX, y)?.collides;
    
        return solid(feetY) && !solid(feetY - tileH * 2);
    }
    
    update(cursors, time, player) {
        // const playerDir = new Phaser.Math.Vector2(
        //     player.flipX ? -Math.cos(player.rotation) :  Math.cos(player.rotation),
        //     Math.sin(player.rotation)
        // );
        // const enemyDir = new Phaser.Math.Vector2(
        //     this.flipX ? -Math.cos(this.rotation) :  Math.cos(this.rotation),
        //     Math.sin(this.rotation)
        // );
        // const dot = enemyDir.dot(playerDir)
        const playerPos = new Phaser.Math.Vector2(
            player.x, player.y
        )
        const enemyPos = new Phaser.Math.Vector2(this.x, this.y)
        const diff = enemyPos.subtract(playerPos)
        const sign = Math.sign(diff.x)
        if (this.oldSign === 0) {
            this.oldSign = sign
        }
        console.log(diff.length())
        
        if (diff.length() < this.stats.sight) {
            this.attackActive = true
            this.play('walk', true);
        } 

        
        
        if (this.attackActive) {
            
            if (diff.length() >= this.stats.loseRange) {
                this.attackActive = false
                this.setVelocityX(0) // NEW, or it keeps sliding
                this.play('idle', true)
            } else {
                if (this.canJump(-sign, this.scene.groundLayer)) {
                    this.setVelocityY(-400); // tune this
                }
                if (sign !== 0) this.setFlipX(sign > 0);
                // this.x -= 1 * sign
                this.setVelocityX(-this.stats.walkSpeed * sign) // NEW
            }
        }
    }

}

export {Enemy}