
import Phaser from "phaser";
import { Enemy } from "./Enemy";

const DIR = "/spritesheets/Bosses/";

// boss stats and sprite offsets are mostly hand-tuned
// facing: direction the original artwork looks
// foot: vertical position of the feet inside the frame
// anims: [frames, fps, repeat, horizontal foot position]
// rest: time between attacks
// moves: checked in order whenever the boss isn't doing anything
export const BOSSES = [
    {
        name: "The Tengu",
        type: "tengu",
        facing: 1,
        scale: 0.7,
        frame: [128, 128],
        foot: 128,
        body: [34, 84],
        rest: 1300,
        stats: { health: 800, walkSpeed: 42, damage: 11 },
        anims: {
            idle: [6, 7, -1, 66],
            walk: [8, 10, -1, 68],
            attack: [6, 9, 0, 52],
            slash: [4, 9, 0, 55],
            fly: [15, 14, -1, 66],
            dead: [6, 7, 0, 54],
        },
        moves: [
            { name: "swing", anim: "attack", hits: [4], reach: 46, every: 1100 },
            { name: "leap", anim: "fly", arc: 70, then: "slash", every: 4200 },
        ],
    },
    {
        name: "The Executioner",
        type: "executioner",
        facing: 1,
        scale: 1.05,
        floats: true,
        frame: [100, 100],
        foot: 83,
        body: [24, 60],
        rest: 1100,
        stats: { health: 1150, walkSpeed: 36, damage: 14 },
        anims: {
            idle: [8, 8, -1, 40],
            walk: [8, 8, -1, 40],
            attack: [13, 12, 0, 40],
            spikes: [12, 12, 0, 40],
            summon: [5, 5, 0, 40],
            dead: [18, 10, 0, 45],
        },
        moves: [
            { name: "summon", every: 13000 },
            { name: "spikes", every: 5000 },
            { name: "swing", anim: "attack", hits: [2, 9], reach: 54, every: 900 },
            { name: "blink", every: 6000 },
        ],
    },
    {
        name: "The Demon",
        type: "demon",
        facing: -1,
        scale: 0.85,
        frame: [212, 160],
        foot: 160,
        body: [50, 86],
        rest: 1200,
        stats: { health: 1750, walkSpeed: 42, damage: 25 },
        anims: {
            idle: [6, 8, -1, 130],
            walk: [12, 12, -1, 130],
            attack: [15, 12, 0, 130],
            dead: [19, 11, 0, 130],
        },
        moves: [
            { name: "fire", every: 5000 },
            // floor sweep, should probably have a different animation
            { name: "swing", anim: "attack", hits: [9], reach: 95, low: 40, every: 1000 },
            { name: "leap", anim: "idle", arc: 110, slam: 70, every: 5500 },
        ],
    },
];

// function hasWalk(type) {
//     return type !== "executioner";
// }

// executioner floats, so his idle frames are reused for movement
const hasWalk = (type) => type !== "executioner";

export function preloadBosses(scene) {
    for (const { type, frame, anims } of BOSSES) {
        for (const animationName of Object.keys(anims)) {
            if (animationName === "walk" && !hasWalk(type)) continue;

            scene.load.spritesheet(
                `${type}-${animationName}`,
                `${DIR}${type}-${animationName}.png`,
                {
                    frameWidth: frame[0],
                    frameHeight: frame[1],
                }
            );
        }
    }
}

export function createBossAnims(scene) {
    for (const { type, anims } of BOSSES) {
        for (const [animationName, [frameCount, fps, repeat]] of Object.entries(anims)) {
            const animationKey = `${type}-${animationName}`;

            if (scene.anims.exists(animationKey)) continue;

            const spritesheetKey =
                animationName === "walk" && !hasWalk(type)
                    ? `${type}-idle`
                    : animationKey;

            scene.anims.create({
                key: animationKey,
                frames: scene.anims.generateFrameNumbers(spritesheetKey, {
                    start: 0,
                    end: frameCount - 1,
                }),
                frameRate: fps,
                repeat,
            });

            // scene.anims.create({ key: animationKey, frames: [0, 1, 2] });
        }
    }
}

const SUMMONED = 2;
const MAX_ZOMBIES = 4;

export class Boss extends Enemy {
    // level increases every time the full boss list is cleared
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
        this.ghost = false;
        this.hidden = false;

        this.ready = {};
        this.restUntil = scene.time.now + 900;

        this.body.setSize(...def.body);

        if (def.floats) {
            this.ghost = true;
            this.body.setAllowGravity(false);
        }

        this.on("animationstart", () => this.align());

        this.on("animationupdate", (animation, frame) => {
            this.onFrame?.(animation.key, frame.textureFrame);
        });

        this.align();
        this.setDepth(5);

        // this.setOrigin(0.5, 1);
    }

    get enraged() {
        return this.health < this.stats.health / 2;
    }

    // keep the physics body attached to the feet, not the sprite center
    align() {
        const { frame, foot, body, anims, facing, type } = this.def;

        const animationName =
            this.anims.currentAnim?.key.replace(`${type}-`, "") ?? "idle";

        this.setFlipX(this.dir * facing < 0);

        let footX = anims[animationName][3];

        if (this.flipX) {
            footX = frame[0] - footX;
        }

        this.setOrigin(footX / frame[0], foot / frame[1]);
        this.body.setOffset(
            footX - body[0] / 2,
            foot - body[1]
        );

        // this.body.setOffset(0, 0);
    }

    face(direction) {
        if (!direction || direction === this.dir) return;

        this.dir = direction;
        this.align();
    }

    hit() {} // bosses don't use the normal zombie bite

    takeDamage(amount) {
        if (this.hidden || this.isDead) return;

        super.takeDamage(amount);

        this.setTintFill(0xffffff);
        this.scene.time.delayedCall(60, () => {
            if (this.active) this.clearTint();
        });

        if (!this.isDead) return;

        this.onFrame = null;
        this.setAlpha(1);
        this.anims.timeScale = 1;

        // this.busy = false;
    }

    update(player) {
        if (this.isDead) return;

        const { now } = this.scene.time;

        if (player.isDead) {
            if (!this.busy) this.stand();
            return;
        }

        if (this.busy) return;

        const distanceX = player.x - this.x;

        this.face(Math.sign(distanceX));

        if (now < this.restUntil) {
            return this.stand();
        }

        for (const move of this.def.moves) {
            if (now < (this.ready[move.name] ?? 0)) continue;
            if (!this[`can_${move.name}`](player, move)) continue;

            this.ready[move.name] =
                now + move.every * (this.enraged ? 0.65 : 1);

            this.busy = true;
            this.setVelocity(0, this.def.floats ? 0 : this.body.velocity.y);

            this[move.name](player, move);
            return;
        }

        this.approach(player, distanceX);
    }

    stand() {
        this.setVelocityX(0);

        if (this.def.floats) {
            this.setVelocityY(0);
        }

        this.setAnim("idle");
    }

    approach(player, dx) {
        const movementSpeed =
            this.stats.walkSpeed *
            this.scene.enemyPace *
            (this.enraged ? 1.3 : 1);

        if (this.def.floats) {
            const targetX = dx - Math.sign(dx) * 30;
            const targetY = this.feetOf(player) - this.y;
            const distance = Math.hypot(targetX, targetY);

            if (distance < 6) return this.stand();

            this.setVelocity(
                (targetX / distance) * movementSpeed,
                (targetY / distance) * movementSpeed
            );

            this.setAnim("walk");
            return;
        }

        const nextX = this.x + this.dir * (this.body.halfWidth + 4);

        this.atLedge = !this.scene.isSolidAt(nextX, this.y + 6);

        const stoppingDistance = this.body.halfWidth + 14;

        if (Math.abs(dx) < stoppingDistance || this.atLedge) {
            return this.stand();
        }

        this.setVelocityX(this.dir * movementSpeed);
        this.setAnim("walk");

        // this.setVelocityY(-movementSpeed);
    }

    // play one animation and do things on specific frames
    perform(animationName, frameActions, then = () => this.free()) {
        this.onFrame = (key, frame) =>
            key === `${this.type}-${animationName}` &&
            frameActions[frame]?.();

        this.once(`animationcomplete-${this.type}-${animationName}`, () => {
            if (!this.isDead) then();
        });

        this.play(`${this.type}-${animationName}`);
        this.anims.timeScale = this.enraged ? 1.2 : 1;

        // this.play(`${this.type}-${animationName}`, true);
    }

    free() {
        this.onFrame = null;
        this.busy = false;
        this.anims.timeScale = 1;

        this.restUntil =
            this.scene.time.now +
            (this.def.rest * (this.enraged ? 0.65 : 1)) /
                this.scene.enemyPace;

        this.stand();
    }

    // check if the player is in the attack area
    // low limits the height, around lets the attack reach both sides
    strike(reach, { low, around } = {}) {
        const player = this.scene.player;
        const distanceAhead = (player.x - this.x) * this.dir;

        const inFront = around
            ? Math.abs(distanceAhead) <= reach
            : distanceAhead > -14 && distanceAhead <= reach;

        const attackTop = low
            ? this.body.bottom - low
            : this.body.top - 6;

        if (
            !inFront ||
            player.body.bottom < attackTop ||
            player.body.top > this.body.bottom + 4
        ) {
            return;
        }

        player.takeDamage(this.stats.damage);

        // player.takeDamage(this.stats.damage * 2);
    }

    feetOf(player) {
        return Math.min(player.body.bottom, this.scene.mapH - 16);
    }

    // ---- boss moves ----

    can_swing(player, { reach }) {
        return (
            Math.abs(player.x - this.x) < reach * 0.85 &&
            Math.abs(player.body.bottom - this.y) < 50
        );
    }

    swing(player, { anim, hits, reach, low }) {
        const frameActions = Object.fromEntries(
            hits.map((frameNumber) => [
                frameNumber,
                () => this.strike(reach, { low }),
            ])
        );

        this.perform(anim, frameActions);

        // this.strike(reach);
    }

    can_spikes(player) {
        return (
            Phaser.Math.Distance.Between(
                player.x, player.body.bottom,
                this.x, this.y
            ) < 48
        );
    }

    spikes() {
        const hitPlayer = () => this.strike(48, { around: true });

        this.perform("spikes", {
            6: hitPlayer,
            7: hitPlayer,
            8: hitPlayer,
        });
    }

    can_summon() {
        const aliveZombies = this.scene.enemies
            .getChildren()
            .filter((enemy) => !enemy.isBoss && !enemy.isDead);

        return aliveZombies.length + SUMMONED <= MAX_ZOMBIES;
    }

    summon() {
        this.scene.sfx.roar();

        this.perform("summon", {
            3: () => this.scene.waves.summon(SUMMONED),
        });

        // this.scene.waves.spawnOne();
    }

    can_blink(player) {
        return (
            Math.abs(player.x - this.x) > 90 ||
            Math.abs(player.body.bottom - this.y) > 60
        );
    }

    // fade away and reappear behind the player
    blink(player) {
        this.setAnim("idle");

        const fade = (alpha, onComplete) => {
            this.scene.tweens.add({
                targets: this,
                alpha,
                duration: 350,
                onComplete: () => {
                    if (this.active && !this.isDead) onComplete();
                },
            });
        };

        fade(0, () => {
            this.hidden = true;

            const behindPlayer = player.flipX ? 1 : -1;

            const newX = Phaser.Math.Clamp(
                player.x + behindPlayer * 40,
                20,
                this.scene.mapW - 20
            );

            this.body.reset(newX, this.feetOf(player));
            this.face(Math.sign(player.x - newX));

            this.scene.time.delayedCall(250, () => {
                if (!this.active) return;

                this.hidden = false;
                fade(1, () => this.free());
            });
        });

        // this.setPosition(player.x - 100, player.y);
    }

    landingSpot(player) {
        const distanceToPlayer = (spot) =>
            Phaser.Math.Distance.Between(
                player.x, player.body.bottom,
                spot.x, spot.y
            );

        const possibleSpots = this.scene.waves.roomySpots(
            this.body.width,
            this.body.height
        );

        return possibleSpots.sort(
            (a, b) => distanceToPlayer(a) - distanceToPlayer(b)
        )[0];
    }

    can_leap(player) {
        const farAway =
            Math.abs(player.x - this.x) > 110 ||
            Math.abs(player.body.bottom - this.y) > 50 ||
            this.atLedge;

        if (!farAway || !this.body.blocked.down) return false;

        this.target = this.landingSpot(player);

        return (
            this.target &&
            Phaser.Math.Distance.Between(
                this.x, this.y,
                this.target.x, this.target.y
            ) > 30
        );
    }

    // move through the map and land at the selected spot
    leap(player, { anim, arc, then, slam }) {
        const { scene } = this;

        const startPosition = { x: this.x, y: this.y };
        const landingPosition = this.target;

        const landingMarker = scene.add
            .ellipse(
                landingPosition.x,
                landingPosition.y,
                slam ? slam * 2 : 46,
                10,
                0xff3b2f,
                0.45
            )
            .setDepth(4);

        scene.tweens.add({
            targets: landingMarker,
            alpha: 0.15,
            duration: 140,
            yoyo: true,
            repeat: -1,
        });

        this.setAnim(anim);
        this.ghost = true;
        this.body.setAllowGravity(false);

        const travelDistance = Phaser.Math.Distance.Between(
            startPosition.x,
            startPosition.y,
            landingPosition.x,
            landingPosition.y
        );

        scene.tweens.addCounter({
            from: 0,
            to: 1,
            delay: 350,
            duration: Phaser.Math.Clamp(travelDistance * 2.2, 500, 950) / scene.enemyPace,
            onUpdate: (tween) => {
                if (!this.active) return;

                const progress = tween.getValue();

                this.setPosition(
                    Phaser.Math.Linear(startPosition.x, landingPosition.x, progress),
                    Phaser.Math.Linear(startPosition.y, landingPosition.y, progress) -
                        Math.sin(Math.PI * progress) * arc
                );
            },
            onComplete: () => {
                landingMarker.destroy();

                if (!this.active || this.isDead) return;

                this.ghost = false;
                this.body.setAllowGravity(true);
                this.body.reset(landingPosition.x, landingPosition.y);

                this.face(Math.sign(player.x - this.x));

                if (slam) {
                    this.slam(slam);
                }

                if (then) {
                    this.perform(then, {
                        2: () => this.strike(46),
                    });
                } else {
                    this.free();
                }
            },
        });

        // this.setVelocityY(-arc);
    }

    slam(reach) {
        const { scene } = this;

        scene.sfx.explosion();
        scene.shake(250, 0.008);

        const shockwave = scene.add
            .ellipse(this.x, this.y, reach * 2, 24)
            .setStrokeStyle(3, 0xff9a3c)
            .setDepth(6)
            .setScale(0.2);

        scene.tweens.add({
            targets: shockwave,
            scale: 1,
            alpha: 0,
            duration: 350,
            ease: "Cubic.easeOut",
            onComplete: () => shockwave.destroy(),
        });

        this.strike(reach, {
            around: true,
            low: 24,
        });

        // scene.sfx.roar();
    }

    can_fire(player) {
        return this.enraged && player.grounded;
    }

    // eruptions appear around the player's position
    fire(player) {
        this.scene.sfx.roar();
        this.setAnim("idle");

        for (const offsetX of [0, -52, 52]) {
            const eruptionX = player.x + offsetX;
            const floorY = player.body.bottom;

            if (this.scene.isSolidAt(eruptionX, floorY + 6)) {
                eruption(
                    this.scene,
                    eruptionX,
                    floorY,
                    Math.round(this.stats.damage * 0.7)
                );
            }
        }

        this.scene.time.delayedCall(700, () => {
            if (!this.isDead && this.active) this.free();
        });

        // this.perform("attack", {});
    }
}

const WARNING_MS = 750;

function eruption(scene, x, y, damage) {
    const warningGlow = scene.add
        .ellipse(x, y, 30, 8, 0xff7a3c, 0.7)
        .setDepth(4);

    scene.tweens.add({
        targets: warningGlow,
        alpha: 0.2,
        duration: 120,
        yoyo: true,
        repeat: -1,
    });

    scene.time.delayedCall(WARNING_MS, () => {
        warningGlow.destroy();

        scene.shake(120, 0.004);

        const flameLayers = [
            [0xd0342c, 26, 56],
            [0xff9a3c, 17, 46],
            [0xfff1b8, 8, 34],
        ];

        for (const [color, width, height] of flameLayers) {
            const flame = scene.add
                .ellipse(x, y, width, height, color, 0.9)
                .setOrigin(0.5, 1)
                .setDepth(6)
                .setScale(1, 0.1);

            scene.tweens.add({
                targets: flame,
                scaleY: 1,
                duration: 120,
                yoyo: true,
                hold: 180,
                onComplete: () => flame.destroy(),
            });
        }

        const { player } = scene;
        const { bottom } = player.body;

        if (
            Math.abs(player.x - x) < 18 &&
            bottom > y - 44 &&
            bottom < y + 8
        ) {
            player.takeDamage(damage);
        }

        // warningGlow.destroy(); // already destroyed above
    });
}
