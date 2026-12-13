import Phaser from "phaser";
import { Enemy } from "./Enemy";

const DIR = "/spritesheets/Bosses/";

// One entry per boss, in the order you meet them. Sizes are in spritesheet pixels.
//   facing  which way the art looks: 1 right, -1 left
//   foot    how far down the frame the feet are
//   anims   name: [frame count, frames per second, repeat, x of the feet]
//   rest    pause after every move in ms, the player's chance to hit back
//   moves   tried in this order whenever the boss is free, see the methods of Boss
export const BOSSES = [
    {
        name: "The Tengu", type: "tengu", facing: 1, scale: 0.7,
        frame: [128, 128], foot: 128, body: [34, 84], rest: 1300,
        stats: { health: 800, walkSpeed: 42, damage: 11 },
        anims: {
            idle: [6, 7, -1, 66], walk: [8, 10, -1, 68], attack: [6, 9, 0, 52],
            slash: [4, 9, 0, 55], fly: [15, 14, -1, 66], dead: [6, 7, 0, 54],
        },
        moves: [
            { name: "swing", anim: "attack", hits: [4], reach: 46, every: 1100 },
            { name: "leap", anim: "fly", arc: 70, then: "slash", every: 4200 },
        ],
    },
    {
        name: "The Executioner", type: "executioner", facing: 1, scale: 1.05, floats: true,
        frame: [100, 100], foot: 83, body: [24, 60], rest: 1100,
        stats: { health: 1150, walkSpeed: 36, damage: 14 },
        anims: {
            idle: [8, 8, -1, 40], walk: [8, 8, -1, 40], attack: [13, 12, 0, 40],
            spikes: [12, 12, 0, 40], summon: [5, 5, 0, 40], dead: [18, 10, 0, 45],
        },
        moves: [
            { name: "summon", every: 13000 },
            { name: "spikes", every: 5000 },
            { name: "swing", anim: "attack", hits: [2, 9], reach: 54, every: 900 },
            { name: "blink", every: 6000 },
        ],
    },
    {
        name: "The Demon", type: "demon", facing: -1, scale: 0.85,
        frame: [212, 160], foot: 160, body: [50, 86], rest: 1200,
        stats: { health: 1750, walkSpeed: 42, damage: 25 },
        anims: {
            idle: [6, 8, -1, 130], walk: [12, 12, -1, 130], attack: [15, 12, 0, 130], dead: [19, 11, 0, 130],
        },
        moves: [
            { name: "fire", every: 5000 },
            // the cleaver sweeps the floor: jump over it or get behind him
            { name: "swing", anim: "attack", hits: [9], reach: 95, low: 40, every: 1000 },
            { name: "leap", anim: "idle", arc: 110, slam: 70, every: 5500 },
        ],
    },
];

export function preloadBosses(scene) {
    for (const { type, frame, anims } of BOSSES) {
        for (const name of Object.keys(anims)) {
            if (name === "walk" && !hasWalk(type)) continue;
            scene.load.spritesheet(`${type}-${name}`, `${DIR}${type}-${name}.png`, {
                frameWidth: frame[0],
                frameHeight: frame[1],
            });
        }
    }
}

// The executioner floats, so he uses his idle frames to move
const hasWalk = (type) => type !== "executioner";

export function createBossAnims(scene) {
    for (const { type, anims } of BOSSES) {
        for (const [name, [count, frameRate, repeat]] of Object.entries(anims)) {
            const key = `${type}-${name}`;
            if (scene.anims.exists(key)) continue;
            const sheet = name === "walk" && !hasWalk(type) ? `${type}-idle` : key;
            scene.anims.create({
                key,
                frames: scene.anims.generateFrameNumbers(sheet, { start: 0, end: count - 1 }),
                frameRate,
                repeat,
            });
        }
    }
}

const SUMMONED = 2;
const MAX_ZOMBIES = 4;

export class Boss extends Enemy {
    // level: 0 the first time around, +1 every time all bosses have been beaten
    constructor(scene, x, y, def, level = 0) {
        super(scene, x, y, {
            type: def.type,
            stats: {
                ...def.stats,
                health: Math.round(def.stats.health * (1 + level * 0.6)),
                damage: Math.round(def.stats.damage * (1 + level * 0.25)),
                scale: def.scale,
                stunMs: 0,
            },
        });
        this.def = def;
        this.name = def.name;
        this.isBoss = true;
        this.dir = -1;
        this.busy = false;
        this.ghost = false; // passes through floors and walls
        this.hidden = false; // can't be hit
        this.ready = {}; // move name -> time it can be used again
        this.restUntil = scene.time.now + 900;

        this.body.setSize(...def.body);
        if (def.floats) {
            this.ghost = true;
            this.body.setAllowGravity(false);
        }

        this.on("animationstart", () => this.align());
        this.on("animationupdate", (anim, frame) => this.onFrame?.(anim.key, frame.textureFrame));
        this.align();
        this.setDepth(5);
    }

    get enraged() {
        return this.health < this.stats.health / 2;
    }

    // The sprite's position is always the middle of its feet, whatever the animation
    align() {
        const { frame, foot, body, anims, facing, type } = this.def;
        const name = this.anims.currentAnim?.key.replace(`${type}-`, "") ?? "idle";
        this.setFlipX(this.dir * facing < 0);
        let x = anims[name][3];
        if (this.flipX) x = frame[0] - x;
        this.setOrigin(x / frame[0], foot / frame[1]);
        this.body.setOffset(x - body[0] / 2, foot - body[1]);
    }

    face(dir) {
        if (!dir || dir === this.dir) return;
        this.dir = dir;
        this.align();
    }

    hit() {} // the zombies' bite, bosses use strike()

    takeDamage(amount) {
        if (this.hidden || this.isDead) return;
        super.takeDamage(amount);
        this.setTintFill(0xffffff);
        this.scene.time.delayedCall(60, () => this.active && this.clearTint());
        if (!this.isDead) return;

        this.onFrame = null;
        this.setAlpha(1);
        this.anims.timeScale = 1;
    }

    update(player) {
        if (this.isDead) return;
        const { now } = this.scene.time;

        if (player.isDead) {
            if (!this.busy) this.stand();
            return;
        }
        if (this.busy) return;

        const dx = player.x - this.x;
        this.face(Math.sign(dx));
        if (now < this.restUntil) return this.stand();

        for (const move of this.def.moves) {
            if (now < (this.ready[move.name] ?? 0)) continue;
            if (!this[`can_${move.name}`](player, move)) continue;
            this.ready[move.name] = now + move.every * (this.enraged ? 0.65 : 1);
            this.busy = true;
            this.setVelocity(0, this.def.floats ? 0 : this.body.velocity.y);
            this[move.name](player, move);
            return;
        }
        this.approach(player, dx);
    }

    stand() {
        this.setVelocityX(0);
        if (this.def.floats) this.setVelocityY(0);
        this.setAnim("idle");
    }

    approach(player, dx) {
        const speed = this.stats.walkSpeed * this.scene.enemyPace * (this.enraged ? 1.3 : 1);

        if (this.def.floats) {
            const x = dx - Math.sign(dx) * 30;
            const y = this.feetOf(player) - this.y;
            const far = Math.hypot(x, y);
            if (far < 6) return this.stand();
            this.setVelocity((x / far) * speed, (y / far) * speed);
            this.setAnim("walk");
            return;
        }

        const ahead = this.x + this.dir * (this.body.halfWidth + 4);
        this.atLedge = !this.scene.isSolidAt(ahead, this.y + 6);
        const close = this.body.halfWidth + 14; // don't stand on top of the player
        if (Math.abs(dx) < close || this.atLedge) return this.stand();
        this.setVelocityX(this.dir * speed);
        this.setAnim("walk");
    }

    // Plays an animation once. at: { frame number: what to do on it }
    perform(anim, at, then = () => this.free()) {
        this.onFrame = (key, frame) => key === `${this.type}-${anim}` && at[frame]?.();
        this.once(`animationcomplete-${this.type}-${anim}`, () => {
            if (!this.isDead) then();
        });
        this.play(`${this.type}-${anim}`);
        this.anims.timeScale = this.enraged ? 1.2 : 1;
    }

    free() {
        this.onFrame = null;
        this.busy = false;
        this.anims.timeScale = 1;
        this.restUntil = this.scene.time.now + (this.def.rest * (this.enraged ? 0.65 : 1)) / this.scene.enemyPace;
        this.stand();
    }

    // Hits the player if they are in front, up to `reach` away.
    // low: only reaches this high above the floor. around: both sides.
    strike(reach, { low, around } = {}) {
        const player = this.scene.player;
        const ahead = (player.x - this.x) * this.dir;
        const inFront = around ? Math.abs(ahead) <= reach : ahead > -14 && ahead <= reach;
        const top = low ? this.body.bottom - low : this.body.top - 6;
        if (!inFront || player.body.bottom < top || player.body.top > this.body.bottom + 4) return;
        player.takeDamage(this.stats.damage);
    }

    // Where the player's feet are, but never below the map while they fall into a hole
    feetOf(player) {
        return Math.min(player.body.bottom, this.scene.mapH - 16);
    }

    // ---- moves: can_x says if it makes sense now, x does it

    can_swing(player, { reach }) {
        return Math.abs(player.x - this.x) < reach * 0.85 && Math.abs(player.body.bottom - this.y) < 50;
    }

    swing(player, { anim, hits, reach, low }) {
        this.perform(anim, Object.fromEntries(hits.map((f) => [f, () => this.strike(reach, { low })])));
    }

    can_spikes(player) {
        return Phaser.Math.Distance.Between(player.x, player.body.bottom, this.x, this.y) < 48;
    }

    spikes() {
        const hit = () => this.strike(48, { around: true });
        this.perform("spikes", { 6: hit, 7: hit, 8: hit });
    }

    can_summon() {
        const zombies = this.scene.enemies.getChildren().filter((e) => !e.isBoss && !e.isDead);
        return zombies.length + SUMMONED <= MAX_ZOMBIES;
    }

    summon() {
        this.scene.sfx.roar();
        this.perform("summon", { 3: () => this.scene.waves.summon(SUMMONED) });
    }

    can_blink(player) {
        return Math.abs(player.x - this.x) > 90 || Math.abs(player.body.bottom - this.y) > 60;
    }

    // Fades out and comes back behind the player
    blink(player) {
        this.setAnim("idle");
        const fade = (alpha, onComplete) =>
            this.scene.tweens.add({ targets: this, alpha, duration: 350, onComplete: () => this.active && !this.isDead && onComplete() });
        fade(0, () => {
            this.hidden = true;
            const back = player.flipX ? 1 : -1;
            const x = Phaser.Math.Clamp(player.x + back * 40, 20, this.scene.mapW - 20);
            this.body.reset(x, this.feetOf(player));
            this.face(Math.sign(player.x - x));
            this.scene.time.delayedCall(250, () => {
                if (!this.active) return;
                this.hidden = false;
                fade(1, () => this.free());
            });
        });
    }

    // Best place to land next to the player
    landingSpot(player) {
        const dist = (s) => Phaser.Math.Distance.Between(player.x, player.body.bottom, s.x, s.y);
        const spots = this.scene.waves.roomySpots(this.body.width, this.body.height);
        return spots.sort((a, b) => dist(a) - dist(b))[0];
    }

    can_leap(player) {
        const far = Math.abs(player.x - this.x) > 110 || Math.abs(player.body.bottom - this.y) > 50 || this.atLedge;
        if (!far || !this.body.blocked.down) return false;
        this.target = this.landingSpot(player);
        return this.target && Phaser.Math.Distance.Between(this.x, this.y, this.target.x, this.target.y) > 30;
    }

    // Jumps through the floors to the player. The spot is marked, so there is time to move.
    leap(player, { anim, arc, then, slam }) {
        const { scene } = this;
        const from = { x: this.x, y: this.y };
        const to = this.target;

        const mark = scene.add.ellipse(to.x, to.y, slam ? slam * 2 : 46, 10, 0xff3b2f, 0.45).setDepth(4);
        scene.tweens.add({ targets: mark, alpha: 0.15, duration: 140, yoyo: true, repeat: -1 });

        this.setAnim(anim);
        this.ghost = true;
        this.body.setAllowGravity(false);
        const far = Phaser.Math.Distance.Between(from.x, from.y, to.x, to.y);

        scene.tweens.addCounter({
            from: 0,
            to: 1,
            delay: 350,
            duration: Phaser.Math.Clamp(far * 2.2, 500, 950) / scene.enemyPace,
            onUpdate: (tween) => {
                if (!this.active) return;
                const t = tween.getValue();
                this.setPosition(
                    Phaser.Math.Linear(from.x, to.x, t),
                    Phaser.Math.Linear(from.y, to.y, t) - Math.sin(Math.PI * t) * arc,
                );
            },
            onComplete: () => {
                mark.destroy();
                if (!this.active || this.isDead) return;
                this.ghost = false;
                this.body.setAllowGravity(true);
                this.body.reset(to.x, to.y);
                this.face(Math.sign(player.x - this.x));
                if (slam) this.slam(slam);
                if (then) this.perform(then, { 2: () => this.strike(46) });
                else this.free();
            },
        });
    }

    slam(reach) {
        const { scene } = this;
        scene.sfx.explosion();
        scene.cameras.main.shake(250, 0.008);
        const wave = scene.add.ellipse(this.x, this.y, reach * 2, 24).setStrokeStyle(3, 0xff9a3c).setDepth(6).setScale(0.2);
        scene.tweens.add({
            targets: wave, scale: 1, alpha: 0, duration: 350, ease: "Cubic.easeOut", onComplete: () => wave.destroy(),
        });
        this.strike(reach, { around: true, low: 24 });
    }

    can_fire(player) {
        return this.enraged && player.grounded;
    }

    // Flames come out of the floor around the player
    fire(player) {
        this.scene.sfx.roar();
        this.setAnim("idle");
        for (const dx of [0, -52, 52]) {
            const x = player.x + dx;
            const y = player.body.bottom;
            if (this.scene.isSolidAt(x, y + 6)) eruption(this.scene, x, y, Math.round(this.stats.damage * 0.7));
        }
        this.scene.time.delayedCall(700, () => !this.isDead && this.active && this.free());
    }
}

const WARNING_MS = 750;

function eruption(scene, x, y, damage) {
    const glow = scene.add.ellipse(x, y, 30, 8, 0xff7a3c, 0.7).setDepth(4);
    scene.tweens.add({ targets: glow, alpha: 0.2, duration: 120, yoyo: true, repeat: -1 });

    scene.time.delayedCall(WARNING_MS, () => {
        glow.destroy();
        scene.cameras.main.shake(120, 0.004);
        for (const [color, width, height] of [[0xd0342c, 26, 56], [0xff9a3c, 17, 46], [0xfff1b8, 8, 34]]) {
            const flame = scene.add.ellipse(x, y, width, height, color, 0.9).setOrigin(0.5, 1).setDepth(6).setScale(1, 0.1);
            scene.tweens.add({
                targets: flame, scaleY: 1, duration: 120, yoyo: true, hold: 180, onComplete: () => flame.destroy(),
            });
        }
        const { player } = scene;
        const { bottom } = player.body;
        if (Math.abs(player.x - x) < 18 && bottom > y - 44 && bottom < y + 8) player.takeDamage(damage);
    });
}
