import Phaser from "phaser";
import { Entity } from "./Entity";

const LEAP_SPEED = 90; // sideways, when jumping over a hole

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
            stunMs: 450,
            knockback: 40,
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

    // Slow motion from Ruletka also slows the animations, and with them the attacks
    preUpdate(time, delta) {
        super.preUpdate(time, delta * this.scene.enemyPace);
    }

    setAnim(name) {
        this.anims.play(`${this.type}-${name}`, true);
        // this.anims.play(name, true);
    }

    // dir: which way the hit pushes, -1 or 1
    takeDamage(amount, dir = 0) {
        if (this.isDead) return;

        this.health -= amount;
        this.scene.hud.popup(this.body.center.x, this.body.top - 8, Math.round(amount));

        // this.health = Math.max(0, amount);

        if (this.health > 0) {
            if (this.stats.stunMs > 0) {
                this.setVelocityX(dir * this.stats.knockback);
                this.stunnedUntil = this.scene.time.now + this.stats.stunMs;
                this.setAnim("hurt");
            }
            return;
        }

        this.isDead = true;
        this.scene.sfx.zombieDeath();
        this.scene.onEnemyKilled(this);
        this.body.stop();
        this.body.enable = false;

        // this.destroy();

        this.once(`animationcomplete-${this.type}-dead`, () => {
            this.scene.time.delayedCall(2000, () => this.destroy());
        });

        this.setAnim("dead");
    }

    inReach(player) {
        // Space between the two bodies, so it works for zombies of any size
        const a = this.body;
        const b = player.body;
        const gapY = Math.max(a.top - b.bottom, b.top - a.bottom);

        return Math.abs(player.x - this.x) < this.stats.attackRange && gapY < 8;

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

        if (!solidAt(feetY)) return false;

        // Any gap we fit through within jump height will do. Only checking the highest
        // tile left zombies stuck behind low steps that have a roof above them.
        const tall = Math.ceil(this.body.height / tileH);
        for (let up = 1; up <= this.stats.maxJumpTiles; up++) {
            let clear = true;
            for (let i = 0; i < tall; i++) clear &&= !solidAt(feetY - tileH * (up + i));
            if (clear) return true;
        }
        return false;
    }

    // Straight above the player we'd turn around on the spot forever, so pick a
    // side and keep walking until we drop off the ledge.
    chaseDir(player) {
        const dx = player.x - this.x;
        const below = player.body.bottom - this.body.bottom > 40;

        if (!below || Math.abs(dx) > 250) this.dropDir = 0;
        else if (!this.dropDir && Math.abs(dx) < 8) this.dropDir = this.flipX ? -1 : 1;

        if (this.dropDir) {
            const { left, right } = this.body.blocked;
            const wall = this.dropDir > 0 ? right : left;
            if (wall && !this.canJump(this.dropDir)) this.dropDir *= -1;
            return this.dropDir;
        }
        return Math.abs(dx) < 4 ? 0 : Math.sign(dx);
    }

    // True if walking on would mean falling off the map
    pitAhead(dir) {
        const { mapH } = this.scene;
        const feet = this.body.bottom;
        const x = dir > 0 ? this.body.right + 3 : this.body.left - 3;
        return !this.floorIn(x - 1, feet, 2, mapH - feet);
    }

    floorIn(x, y, width, height) {
        const { solids, physics } = this.scene;
        return physics.overlapRect(x, y, width, height, false, true).some((b) => solids.contains(b.gameObject));
    }

    // At the edge of a hole: jump over it if it's narrow enough, otherwise wait there.
    // Returns true if that took care of this frame's movement.
    avoidPit(dir) {
        if (!this.body.blocked.down) {
            if (!this.leaping) return false;
            this.setVelocityX(this.leaping * LEAP_SPEED);
            return true;
        }
        this.leaping = 0;
        if (!dir || !this.pitAhead(dir)) return false;

        const edge = dir > 0 ? this.body.right : this.body.left;
        const near = dir > 0 ? edge + 8 : edge - 8 - 40;
        if (this.floorIn(near, this.body.bottom - 4, 40, this.scene.tileH * 3)) {
            this.leaping = dir;
            this.setVelocity(dir * LEAP_SPEED, -this.stats.jumpPower * this.scene.tileH * 0.8);
        } else {
            this.setVelocityX(0);
            this.setAnim("idle");
        }
        return true;
    }

    update(player) {
        if (this.isDead || this.scene.time.now < this.stunnedUntil) return;

        this.target = player;

        if (player.isDead) {
            this.setVelocityX(0);
            this.setAnim("idle");
            return;
        }

        const dir = this.inReach(player) ? Math.sign(player.x - this.x) : this.chaseDir(player);

        if (dir !== 0) this.setFlipX(dir < 0);

        if (this.inReach(player)) {
            this.setVelocityX(0);
            this.setAnim("attack");
            return;
        }

        if (this.scene.avoidPits && this.avoidPit(dir)) return;

        if (this.canJump(dir)) {
            this.setVelocityY(-this.stats.jumpPower * this.scene.tileH);
            // Step back a little: pressed flat against the wall, Arcade cancels the jump
            this.setVelocityX(-dir * 60);
            return;
        }

        this.setVelocityX(this.stats.walkSpeed * this.scene.enemyPace * dir);
        this.setAnim(dir === 0 ? "idle" : "walk");

        // this.setVelocityX(this.stats.walkSpeed);
        // everyone was going right
    }
}

export { Enemy };