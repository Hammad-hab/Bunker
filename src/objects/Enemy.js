
/**
 * Base class, subsequent enemies should inherit from this
 */
import Phaser from "phaser";
import { Entity } from './Entity'; // NEW
import { DamageSystem } from '../systems/DamageSystem.js'; // NEW

// TODO: rn it's still controlled by the players input
// I spent too much time building BaseLevel, I'll probably get back to this
// Basically the structure I was hoping for was a single enemy class with a
// simple chase behavior that other enemies could extend.
// class Enemy extends Phaser.Physics.Arcade.Sprite {
class Enemy extends Entity { // NEW
    constructor(scene, x, y) {
        // super(scene, x, y, '', 0);
        super(scene, x, y, 'Idle',40)// 4th parameter is health
    
        // Entity does these now
        // scene.add.existing(this);
        // scene.physics.add.existing(this);
        this.oldSign = 0
        this.setOrigin(0.5, 0.5);
        this.attackActive = false;
        this.lastAttack = -Infinity;
        this.attackCooldown = 800; // milliseconds
        this.stats = {
            sight: 300,
            loseRange: 1000,
            walkSpeed: 200,
            jumpTiles: -20,
            jumpPower: 20,  
            attackRange: 70,
        }
    
        const frame = scene.textures.getFrame('Run', 0);
    
        // this.body.setSize(frame.width-10, frame.height);
        // this.body.setOffset(0, 0);
        this.body.setSize(60, 58); // smaller?
        this.body.setOffset(34, 70); // smaller size, should jump?
        
        this.createAnimations();
        this.play('idle');
        // this.setCollideWorldBounds(true);
    }

    /*takeDamage(amount) {
        if (this.isDead) return;
        this.health -= amount;
        if (this.health > 0) return;
    
        this.isDead = true;
        this.body.stop();
        this.body.enable = false; 
        // this.once('animationcomplete-dead', () => this.destroy());
        this.once('animationcomplete-dead', () => {
            this.scene.time.delayedCall(2000, () => this.destroy()); // 2 seconds
        });
        this.play('dead');
    }*/ 
    
    //replacement for takeDamage() method utilizing entity class's takeDamage() method instead
    die(){
        this.setVelocity(0,0)
        this.body.enable = false; 
        this.once('animationcomplete-dead', () => {
            this.scene.time.delayedCall(2000, () => this.destroy()); // 2 seconds
        });
        this.play('dead');
    }
    
    createAnimations() {
        const anims = this.scene.anims;

        if (!anims.exists('idle')) {
            anims.create({
                key: 'idle',
                // frames: anims.generateFrameNumbers('Idle', {
                //     start: 0,
                //     end: 11,
                // }),
                frames: anims.generateFrameNumbers('Idle'), // NEW: all frames
                frameRate: 6,
                repeat: -1
            });
        }

        if (!anims.exists('dead')) {
            anims.create({
                key: 'dead',
                frames: anims.generateFrameNumbers('Die'),
                frameRate: 4,
                repeat: 0
            });
        }
        
        if (!anims.exists('run')) {
            anims.create({
                key: 'run',
                // frames: anims.generateFrameNumbers('Run', {
                //     start: 0,
                //     end: 11,
                // }),
                frames: anims.generateFrameNumbers('Run'), // NEW
                frameRate: 10,
                repeat: -1
            });
        }

        // NEW
        if (!anims.exists('attack')) {
            anims.create({
                key: 'attack',
                frames: anims.generateFrameNumbers('Attack'),
                frameRate: 10,
                repeat: -1
            });
        }

        // NEW
        if (!anims.exists('jump')) {
            anims.create({
                key: 'jump',
                frames: anims.generateFrameNumbers('Jump'),
                frameRate: 10,
                repeat: 0
            });
        }

        for (const key of ['idle', 'run', 'attack', 'jump', 'dead']) {  
            const anim = anims.get(key);
            console.log(key,
                'exists:', !!anim,
                'frames:', anim?frames.length:0
            )
        }
    }

    setAnim(key) {
        if (this.anims.currentAnim?.key !== key) this.play(key);
    }

    canJump(dir) {
        if (!this.body.blocked.down && !this.body.touching.down) return false;
    
        const { solids, tileH, physics } = this.scene;
        const aheadX = dir > 0 ? this.body.right + 4 : this.body.left - 4;
        const feetY = this.body.bottom - 4;
    
        const solidAt = y => physics
            .overlapRect(aheadX - 1, y - 1, 2, 2, false, true)
            .some(body => solids.contains(body.gameObject));
    
        const wall = solidAt(feetY);
         //     const tooTall = solidAt(feetY - tileH * 2);??
        const tooTall = solidAt(feetY - tileH * this.stats.jumpTiles);
    
        if (this.body.blocked.left || this.body.blocked.right) {
            console.log({ wall, tooTall, dir, tileH }); // Debug log, will remove this later
        }
    
        return wall && !tooTall;
    }
    
    update(cursors, time, player) {
        if (this.isDead) return;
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
        const onGround = this.body.blocked.down || this.body.touching.down // NEW
        if (this.oldSign === 0) {
            this.oldSign = sign
        }
        console.log(diff.length())
        
        if (diff.length() < this.stats.sight) {
            this.attackActive = true
            // this.play('walk', true);
        } 

        // NEW
        const inReach = Math.abs(diff.x) < this.stats.attackRange
            && Math.abs(diff.y) < 80
        
        
        if (this.attackActive) {
            
            if (diff.length() >= this.stats.loseRange) {
                this.attackActive = false
                this.setVelocityX(0) // NEW, or it keeps sliding
                // this.play('idle', true)
            } else {
                if (sign !== 0) this.setFlipX(sign > 0);
                // this.x -= 1 * sign
                if (inReach) { // NEW: stop and attack
                    this.setVelocityX(0)
                    const now = this.scene.time.now;
                    if (now -this.lastAttack > this.attackCooldown){
                        this.lastAttack = now;
                        DamageSystem.dealDamage(this,player,{
                            damage: 10,
                            knockback: {x: 40, y: 20}
                        })
                    }
                } else {
                    if (this.canJump(-sign)) {
                        // this.setVelocityY(this.stats.jumpTiles * this.scene.tileH); // just enough for about 2 tiles
                        this.setVelocityY(-this.stats.jumpPower * this.scene.tileH); // NEW
                    }
                    this.setVelocityX(-this.stats.walkSpeed * sign) // NEW
                }
            }
        }

        // NEW: one place decides the animation
        if (!onGround) this.setAnim('jump')
        else if (this.attackActive && inReach) {
            this.setAnim('attack');
            /*DamageSystem.dealDamage(this, player, {
                damage: 10,
                knockback: { x: 40, y: 20 }
            });*/
        }
        else if (this.attackActive) this.setAnim('run')
        else this.setAnim('idle')
    }

}

export {Enemy}