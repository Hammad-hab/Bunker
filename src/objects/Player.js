import Phaser from "phaser";
import { Entity } from "./Entity";
import { getPerk } from "./Badge";

// name: [file, frame count, fps, repeat, feetX]
const ANIMS = {
    idle: ['Idle', 6, 6, -1, 63],
    run: ['Run', 8, 12, -1, 53],
    walk: ['Walk', 8, 10, -1, 63],
    jump: ['Jump', 11, 12, 0, 64],
    shot: ['Shot', 12, 18, 0, 35],
    melee: ['Attack_1', 6, 14, 0, 59],
    stab: ['Attack_2', 3, 10, 0, 59],
    reload: ['Recharge', 12, 10, 0, 60],
    hurt: ['Hurt', 2, 8, 0, 58],
    dead: ['Dead', 4, 6, 0, 63],

    // with the pistol. Running, jumping and dying show no gun, so they are shared.
    'pistol-idle': ['Pistol_Idle', 1, 1, -1, 63],
    'pistol-walk': ['Pistol_Walk', 8, 10, -1, 63],
    'pistol-shot': ['Pistol_Shot', 5, 18, 0, 59],
    'pistol-melee': ['Pistol_Melee', 4, 12, 0, 59],
    'pistol-reload': ['Pistol_Reload', 6, 9, 0, 63],
    'pistol-hurt': ['Pistol_Idle', 1, 8, 0, 63],
};

// const MAX_HEALTH = 120;
// const INVULNERABLE_MS = 500;
// const MAG_SIZE = 8;
// const START_RESERVE = 50;
// changed these a few times, current values felt better

const MAX_HEALTH = 100;
const INVULNERABLE_MS = 1000;
const START_RESERVE = 36;

const CLIMB_SPEED = 70;

// frame: the one of the shot animation where the bullet leaves
// reloadFrame: the one of the reload animation where its sound starts
export const GUNS = {
    shotgun: { damage: 60, range: 200, mag: 6, frame: 3, reloadFrame: 5, prefix: "" },
    pistol: { damage: 75, range: 240, mag: 10, frame: 1, reloadFrame: 1, prefix: "pistol-" }, // Ruletka prize, more than twice as fast
};
// What the player keeps when going through a door
const CARRIED = ["gunName", "ammo", "reserve", "damageMult", "defense", "baseHealth", "health", "moveSpeed"];

const MELEE = { damage: 50, range: 30, frame: 2 };

// const SHOT = { damage: 100, range: 300, frame: 5 };
// one shotting everything was getting boring

export function preloadRaider(scene) {
    for (const [name, [file]] of Object.entries(ANIMS)) {
        scene.load.spritesheet(`raider-${name}`, `/spritesheets/Raider_1/${file}.png`, {
            frameWidth: 128,
            frameHeight: 128,
        });

        // scene.load.image(`raider-${name}`, `/spritesheets/Raider_1/${file}.png`);
        // spritesheet needed for the animation frames
    }
}

export function createRaiderAnims(scene) {
    for (const [name, [, count, frameRate, repeat]] of Object.entries(ANIMS)) {
        const key = `raider-${name}`;
        if (scene.anims.exists(key)) continue;

        // const range = { start: 0, end: count };
        // one frame too many

        const range = name === 'jump' ? { start: 4, end: 8 } : { start: 0, end: count - 1 };

        scene.anims.create({
            key,
            frames: scene.anims.generateFrameNumbers(key, range),
            frameRate,
            repeat,
        });

        // scene.anims.create({ key, frames: scene.anims.generateFrameNumbers(key), frameRate });
        // repeat wasn't being set so everything just stopped
    }
}

export class Player extends Entity {
    constructor({scene, x, y, moveSpeed, jumpSpeed}){
        super(scene, x, y, 'raider-idle');

        this.perk = getPerk(); // from the badge, on top of everything won in this run
        this.moveSpeed = moveSpeed;
        this.jumpSpeed = jumpSpeed;
        this.lastGrounded = -1000;
        this.lastJumpPressed = -1000;
        this.busy = false;
        this.ladder = null; // set while climbing
        this.click = null; // mouse click waiting to be handled, see onClick()
        this.gunName = "shotgun";
        this.ammo = this.gun.mag;
        this.reserve = START_RESERVE + this.perk.ammo;
        this.damageMult = 1;
        this.defense = 0; // part of the damage that is blocked
        this.baseHealth = MAX_HEALTH;
        this.health = this.maxHealth;
        this.isDead = false;
        this.baseDepth = scene.isArena ? 6 : 0; // in front of the bosses
        this.setDepth(this.baseDepth);
        this.hurtAt = -INVULNERABLE_MS;

        this.setScale(0.5);
        this.body.setSize(24, 64);

        // this.body.setSize(128, 128);
        // hitbox was basically the entire sprite

        this.on('animationstart', () => this.alignFrame());

        this.on('animationupdate', (anim, frame) => {
            if (anim.key === this.animKey('shot') && frame.textureFrame === this.gun.frame) this.shoot();
            if (anim.key === this.animKey('reload') && frame.textureFrame === this.gun.reloadFrame) scene.sfx.reload();
            if (anim.key === this.animKey('melee') && frame.textureFrame === MELEE.frame) this.melee();

            // if (anim.key === 'raider-shot') this.shoot();
            // shot animation has 12 frames...
        });

        this.play('raider-idle');
    }

    get gun() {
        const gun = GUNS[this.gunName];
        const { mag, range, damage } = this.perk;
        return { ...gun, mag: gun.mag * mag, range: gun.range * range, damage: gun.damage * damage };
    }

    get maxHealth() {
        return this.baseHealth + this.perk.health;
    }

    // Animations that show a gun have a version for each one
    animKey(name) {
        const own = this.gun.prefix + name;
        return `raider-${own in ANIMS ? own : name}`;
    }

    equip(gunName) {
        this.gunName = gunName;
        this.ammo = this.gun.mag;
        this.play(this.animKey('idle'));
    }

    save() {
        return Object.fromEntries(CARRIED.map((key) => [key, this[key]]));
    }

    load(saved) {
        Object.assign(this, saved);
        // the badge may have another perk now
        this.health = Math.min(this.health, this.maxHealth);
        this.ammo = Math.min(this.ammo, this.gun.mag);
        this.play(this.animKey('idle'));
    }

    update(cursors, time){
        if (this.isDead) return;
        super.update(cursors, time);

        if (this.body.top > this.scene.mapH) {
            if (this.scene.onPlayerFell()) return;
            this.die();
            this.body.enable = false;
            return;

            // this.setVelocityY(0);
            // still fell forever
        }

        this.handleActions();
        if (!this.handleLadder(cursors)) this.handleMovement(cursors, time);
        this.handleAnimation();
        this.alignFrame();
    }

    freeze() {
        this.setVelocityX(0);
        if (this.ladder) this.setVelocityY(0);
        if (!this.busy) this.anims.play(this.animKey('idle'), true);
        this.alignFrame();

        // this.setVelocity(0, 0);
        // don't want to cancel vertical physics here
    }

    takeDamage(amount) {
        const now = this.scene.time.now;
        if (this.isDead || now - this.hurtAt < INVULNERABLE_MS) return;

        this.hurtAt = now;
        this.health = Math.max(0, this.health - Math.max(1, Math.round(amount * (1 - this.defense))));

        // this.health -= amount;
        // could go below zero

        if (this.health === 0) return this.die();

        this.scene.vignette.flash();
        this.scene.sfx.hurt();
        this.setTint(0xff6666);
        this.scene.time.delayedCall(200, () => this.clearTint());

        // this.setTint(0xff0000);
    }

    die() {
        if (this.isDead) return;

        this.isDead = true;
        this.health = 0;
        this.leaveLadder();
        this.clearTint();
        this.setVelocityX(0);
        this.play('raider-dead');
        this.scene.vignette.die();
        this.scene.sfx.death();
        this.scene.onPlayerDeath();

        // this.destroy();
    }

    // keeps feet aligned between spritesheets
    alignFrame() {
        const name = this.anims.currentAnim?.key.replace('raider-', '');
        if (!name) return;

        let feetX = ANIMS[name][4];
        if (this.flipX) feetX = 128 - feetX;

        this.setOrigin(feetX / 128, 0.5);
        this.body.setOffset(feetX - 12, 64);

        // this.setOrigin(0.5, 0.5);
    }

    get isReloading() {
        return this.busy && this.anims.currentAnim?.key === this.animKey('reload');
    }

    get grounded() {
        return this.body.blocked.down || this.body.touching.down;

        // return this.body.blocked.down;
    }

    // Right click shoots, left click is melee. Both turn the player towards the cursor.
    onClick(pointer) {
        const button = pointer.rightButtonDown() ? 'right' : pointer.leftButtonDown() ? 'left' : null;
        if (button) this.click = { button, x: pointer.worldX };
    }

    handleActions(){
        const { E, Q, R } = this.scene.keys;
        const { JustDown } = Phaser.Input.Keyboard;
        const click = this.click;
        this.click = null;

        const fire = JustDown(E) || click?.button === 'right';
        const hit = JustDown(Q) || click?.button === 'left';
        const reload = JustDown(R);

        if (this.busy) return;
        if (click) this.setFlipX(click.x < this.x);

        if (hit) this.act('melee');
        else if (fire && this.ammo > 0) {
            this.ammo--;
            this.act('shot');
        } else if (this.reserve > 0 && ((reload && this.ammo < this.gun.mag) || fire)) {
            this.act('reload', () => {
                const rounds = Math.min(this.gun.mag - this.ammo, this.reserve);
                this.ammo += rounds;
                this.reserve -= rounds;
            });

            // this.ammo = MAG_SIZE;
        }
    }

    act(name, onDone) {
        this.busy = true;

        const key = this.animKey(name);
        this.once(`animationcomplete-${key}`, () => {
            this.busy = false;
            onDone?.();
        });

        const { frameRate } = this.scene.anims.get(key);
        this.play({ key, frameRate: frameRate * (name === 'reload' ? this.perk.reload : 1) });

        // this.anims.play(`raider-${name}`, true);
    }

    targets(range) {
        const dir = this.flipX ? -1 : 1;
        const gunY = this.body.top + 10;

        return this.scene.enemies.getChildren()
            .filter((e) => {
                const dist = (e.x - this.x) * dir;
                const wide = e.isBoss ? e.body.halfWidth : 0; // bosses are hit at their edge
                return !e.isDead && !e.hidden && dist > -6 - wide && dist - wide <= range &&
                    gunY >= e.body.top - 4 && gunY <= e.body.bottom;
            })
            .sort((a, b) => Math.abs(a.x - this.x) - Math.abs(b.x - this.x));

        // return this.scene.enemies.getChildren().filter(e => !e.isDead);
    }

    shoot() {
        // const ray = new Phaser.Geom.Line(
        //     this.x,
        //     gunY,
        //     target.x,
        //     target.y
        // );

        const SHOT = this.gun;
        this.scene.sfx.shot(this.gunName);
        this.scene.cameras.main.shake(90, 0.002);
        const target = this.targets(SHOT.range)[0];
        const gunY = this.body.top + 10;
        const facing = this.flipX ? -1 : 1;

        // whatever is closest takes the hit: a zombie or an explosive
        const hit = this.scene.explosiveInLine(this.x, gunY, facing, SHOT.range);
        const explosive = hit && (!target || hit.distance < Math.abs(target.x - this.x)) ? hit.explosive : null;
        if (!target && !explosive) return;

        const dir = explosive ? facing : Math.sign(target.x - this.x) || facing;
        const endX = explosive ? this.x + dir * hit.distance : target.x;

        // walls stop the shot
        for (let x = this.x; (endX - x) * dir > 0; x += dir * 8) {
            if (this.scene.isSolidAt(x, gunY)) return;
        }

        if (explosive) return this.scene.explode(explosive);

        target.takeDamage(SHOT.damage * this.damageMult, dir);

        // target.health -= SHOT.damage;
    }

    melee() {
        const dir = this.flipX ? -1 : 1;
        this.targets(MELEE.range).forEach((e) => e.takeDamage(MELEE.damage * this.perk.damage * this.damageMult, dir));

        // this.targets(100).forEach(e => e.takeDamage(100));
    }

    // Returns true while the player is on a ladder and normal movement should be skipped
    handleLadder(cursors) {
        const { W, S, A, D, SPACE } = this.scene.keys;
        const { JustDown } = Phaser.Input.Keyboard;
        const move = (cursors.down.isDown || S.isDown ? 1 : 0) - (cursors.up.isDown || W.isDown ? 1 : 0);
        const feet = this.body.bottom;

        if (!this.ladder) {
            const ladder = move && !this.busy && this.scene.ladderAt(this.body.center.x, feet);
            if (!ladder) return false;
            // at the top only down makes sense, at the bottom only up
            if (move < 0 ? feet <= ladder.top + 2 : feet >= ladder.bottom - 2) return false;
            this.ladder = ladder;
            this.body.setAllowGravity(false);
            this.setDepth(10); // in front of the rungs and the floor we climb through
        }

        const { x, top, bottom } = this.ladder;
        const inWall = this.scene.isSolidAt(x, feet - 2) || this.scene.isSolidAt(x, this.body.top + 2);
        const side = (D.isDown || cursors.right.isDown ? 1 : 0) - (A.isDown || cursors.left.isDown ? 1 : 0);

        if (!inWall && JustDown(SPACE)) {
            this.leaveLadder();
            this.setVelocityY(-this.jumpSpeed);
            return false;
        }
        if (!inWall && side && !move && !this.busy) {
            this.leaveLadder();
            return false;
        }
        if ((move < 0 && feet <= top) || (move > 0 && feet >= bottom && !this.ladder.hangs)) {
            this.body.y = (move < 0 ? top : bottom) - this.body.height;
            this.leaveLadder();
            this.setVelocityY(0);
            // the same key press shouldn't turn into a jump
            JustDown(W);
            JustDown(cursors.up);
            return true;
        }

        // Never overshoot the ends
        const dt = this.scene.game.loop.delta / 1000;
        const room = move < 0 ? feet - top : bottom - feet;
        const speed = this.busy ? 0 : Math.min(CLIMB_SPEED, Math.max(0, room / dt) + (this.ladder.hangs && move > 0 ? 0 : 1));
        this.setVelocity((x - this.body.center.x) * 10, move * speed);
        return true;
    }

    leaveLadder() {
        if (!this.ladder) return;
        this.ladder = null;
        this.body.setAllowGravity(true);
        this.setDepth(this.baseDepth);
    }

    handleMovement(cursors, time){
        const now = time.now;
        const scene = this.scene;
        const left = cursors.left.isDown || scene.keys.A.isDown;
        const right = cursors.right.isDown || scene.keys.D.isDown;

        if (left && !right) {
            this.setVelocityX(-this.moveSpeed * this.perk.speed);
            if (!this.busy) this.setFlipX(true);
        } else if (right && !left) {
            this.setVelocityX(this.moveSpeed * this.perk.speed);
            if (!this.busy) this.setFlipX(false);
        } else {
            this.setVelocityX(0);
        }

        if (this.busy && this.grounded) this.setVelocityX(0);
        if (this.grounded) this.lastGrounded = now;

        const jumpPressed =
            Phaser.Input.Keyboard.JustDown(cursors.up) ||
            Phaser.Input.Keyboard.JustDown(scene.keys.W) ||
            Phaser.Input.Keyboard.JustDown(scene.keys.SPACE);

        if (jumpPressed) this.lastJumpPressed = now;

        if (!this.busy && now - this.lastJumpPressed < 120 && now - this.lastGrounded < 100) {
            this.setVelocityY(-this.jumpSpeed);
            this.lastJumpPressed = -1000;
            this.lastGrounded = -1000;
        }

        // if (jumpPressed && this.grounded) this.setVelocityY(-this.jumpSpeed);

        const jumpReleased =
            Phaser.Input.Keyboard.JustUp(cursors.up) ||
            Phaser.Input.Keyboard.JustUp(scene.keys.W) ||
            Phaser.Input.Keyboard.JustUp(scene.keys.SPACE);

        if (jumpReleased && this.body.velocity.y < 0) {
            this.setVelocityY(this.body.velocity.y * 0.5);
        }

        // this.setVelocityY(-this.jumpSpeed * 0.5);
    }

    handleAnimation() {
        if (this.busy) return;

        if (this.ladder) {
            // no climbing sprites, so walk the rungs and stand still between steps
            if (this.body.velocity.y) this.anims.play(this.animKey('walk'), true);
            else this.anims.play(this.animKey('idle'), true);
            return;
        }

        let name = 'idle';

        if (this.scene.time.now - this.hurtAt < 250) name = 'hurt';
        else if (!this.grounded) name = 'jump';
        else if (this.body.velocity.x !== 0) name = 'run';

        this.anims.play(this.animKey(name), true);

        if (this.grounded && this.body.velocity.x !== 0) {
            this.scene.sfx.footstep(this.scene.time.now);
        }

        // if (this.body.velocity.x > 0) name = 'run';
    }
}