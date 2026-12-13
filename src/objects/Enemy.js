import Phaser from "phaser";
import { Entity } from "./Entity";

class Enemy extends Entity {
    constructor(scene, x, y, config) {
        const idle = `${config.type}-idle`;
        super(scene, x, y, idle);

        this.type = config.type;
        this.stats = {
            health: 100,
            damage: 10,
            walkSpeed: 40,
            attackRange: 20,
            jumpPower: 15,
            maxJumpTiles: 3,
            scale: 0.5,
            ...config.stats,
        };

        // this.stats = config.stats || {};
        // lost all the default values doing this

        this.health = this.stats.health;
        this.isDead = false;
        this.stunnedUntil = 0;

        this.setTexture(idle, 0);
        this.setOrigin(0.5, 0.5);
        this.setScale(this.stats.scale);

        const size = this.frame.height;
        const w = Math.round(size * 0.3);
        const h = Math.round(size * 0.5);

        this.body.setSize(w, h);
        this.body.setOffset((size - w) / 2, size - h);

        // this.body.setSize(size * 0.5, size * 0.5);
        // hitbox was floating around

        this.on("animationupdate", (anim, frame) => {
            if (
                anim.key === `${this.type}-attack` &&
                frame.textureFrame === Math.floor(anim.frames.length / 2)
            )
                this.hit();
        });

        // this.on("animationupdate", () => this.hit());
        // attacked every frame. not ideal

        this.play(idle);
        this.once("destroy", () => scene.slopeBodies.delete(this));
    }

    setAnim(name) {
        this.anims.play(`${this.type}-${name}`, true);
        // this.anims.play(name, true);
    }

    takeDamage(amount) {
        if (this.isDead) return;

        this.health -= amount;
        this.setVelocityX(0);

        // this.health = Math.max(0, amount);

        if (this.health > 0) {
            this.stunnedUntil = this.scene.time.now + 300;
            this.setAnim("hurt");
            return;
        }

        this.isDead = true;
        this.scene.sfx.zombieDeath();
        this.body.stop();
        this.body.enable = false;

        // this.destroy();

        this.once(`animationcomplete-${this.type}-dead`, () => {
            this.scene.time.delayedCall(2000, () => this.destroy());
        });

        this.setAnim("dead");
    }

    inReach(player) {
        return (
            Math.abs(player.x - this.x) < this.stats.attackRange &&
            Math.abs(player.y - this.y) < 40
        );

        // return Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y) < 20;
    }

    hit() {
        if (this.isDead || !this.target || !this.inReach(this.target)) return;

        const before = this.target.health;
        this.target.takeDamage(this.stats.damage);

        if (this.target.health < before) this.scene.sfx.bite();

        // this.scene.sfx.bite();
    }

    canJump(dir) {
        if (!this.body.blocked.down && !this.body.touching.down) return false;

        const { solids, tileH, physics } = this.scene;
        const aheadX = dir > 0 ? this.body.right + 4 : this.body.left - 4;
        const feetY = this.body.bottom - 4;

        const solidAt = (y) =>
            physics
                .overlapRect(aheadX - 1, y - 1, 2, 2, false, true)
                .some((body) => solids.contains(body.gameObject));

        // const solidAt = (y) => physics.overlapRect(aheadX, y, 2, 2);
        // wasn't filtering out other bodies

        return solidAt(feetY) && !solidAt(feetY - tileH * this.stats.maxJumpTiles);
    }

    update(player) {
        if (this.isDead || this.scene.time.now < this.stunnedUntil) return;

        this.target = player;

        if (player.isDead) {
            this.setVelocityX(0);
            this.setAnim("idle");
            return;
        }

        const dir = Math.sign(player.x - this.x);

        if (dir !== 0) this.setFlipX(dir < 0);

        if (this.inReach(player)) {
            this.setVelocityX(0);
            this.setAnim("attack");
            return;
        }

        if (this.canJump(dir)) {
            this.setVelocityY(-this.stats.jumpPower * this.scene.tileH);
        }

        this.setVelocityX(this.stats.walkSpeed * dir);
        this.setAnim(dir === 0 ? "idle" : "walk");

        // this.setVelocityX(this.stats.walkSpeed);
        // everyone was going right
    }
}

export { Enemy };