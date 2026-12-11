import Phaser from 'phaser';

export class Entity extends Phaser.Physics.Arcade.Sprite {
    constructor(scene, x, y, texture, health = 100) {
        super(scene, x, y, texture);
        scene.add.existing(this);
        scene.physics.add.existing(this);
        this.setCollideWorldBounds(true);
        this.health = health;
        this.maxHealth = health;
        this.isDead = false;
    }

    takeDamage(amount) {
        if(this.isDead) return;

        this.health -= amount;
        if (this.health <= 0) {
            this.isDead = true;
            this.die();
        }
    }

    die() {
        this.destroy();
    }
}