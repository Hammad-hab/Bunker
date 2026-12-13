
import Phaser from "phaser";
import { BaseLevel } from "./BaseLevel";
import { Player, preloadRaider, createRaiderAnims } from "../objects/Player";
import { Parallax } from "../objects/Parallax";
import { preloadZombies, createZombieAnims } from "../objects/Zombies";
import { preloadBosses, createBossAnims } from "../objects/Boss";
import { Door, preloadDoor } from "../objects/Door";
import { WaveSpawner } from "../objects/WaveSpawner";
import { SlotMachine } from "../gameobjects/SlotMachine";
import { Vignette } from "../gameobjects/Vignette";
import { CombatOverlay } from "../gameobjects/CombatOverlay";
import { Sfx, preloadSfx } from "../gameobjects/Sfx";

// How much of the level is visible, in world pixels from top to bottom. The zoom is
// rounded to a whole number to keep the pixel art sharp, so this is approximate.
const VIEW_HEIGHT = 256;

// LDtk stored "../Downloads/texture.png", which the browser can't reach.
// Load the atlases by file name from the same folder as the map.
export const mapFile = (relPath) => "/maps/" + encodeURIComponent(relPath.split("/").pop());

const CITY = {
    mapUrl: "/maps/map.ldtk",
    levelId: "Level_0",
    decorLayers: ["Trees"], // drawn only, no collision
    tilesetUrl: mapFile,
    blast: { radius: 54, zombies: 90, player: 20 }, // half as strong as in the boss arena
};

// Everything that has to survive going through a door
const newRun = () => ({
    wave: 0, // last city wave reached
    bosses: 0, // beaten so far
    kills: 0,
    curseNext: false,
    slowMs: 0, // slow motion left
    player: {}, // see Player.save()
});

const SLOW_PACE = 0.5; // of the enemies, in slow motion

// The city, and the base of the boss arena (see Arena.js)
export class Level1 extends BaseLevel {
    constructor(key = "Level1", config = CITY) {
        super(key, config);
    }

    init({ run } = {}) {
        this.run = run ?? newRun();
    }

    preloadExtra() {
        preloadZombies(this);
        preloadRaider(this);
        preloadSfx(this);
        preloadBosses(this);
        preloadDoor(this);

        this.load.image("slot-machine", "/placeholders/slot-machine.png");
       
        const ICONS = {
            AMMO: "ammo.png",
            HP: "heal.png",
            DMG: "dmg.png",
            SPD: "speed.png",
            VIT: "maxhp.png",
            EXPLOSIVE: "explosive.png",
            PISTOL: "pistol.png",
            DEF: "defense.png",
            SLOW: "slowmo.png",
            SKULL: "badluck.png",
        
            // ARMOR: "armor.png",
            // CRIT: "crit.png",
            // LIFESTEAL: "lifesteal.png",
            // RELOAD: "reload.png",
            // SHOTGUN: "shotgun.png",
            // REGEN: "regen.png",
            // DOUBLESHOT: "double-shot.png",
            // KNOCKBACK: "knockback.png",
            // POISON: "poison.png",
        };
        for (const [name, file] of Object.entries(ICONS)) {
            this.load.image(`slot-${name}`, `/skills/${file}`);
        }

        // this.load.spritesheet("slot-icons", "/skills/icons.png", {
        //     frameWidth: 32,
        //     frameHeight: 32
        // });
        // this.load.image("health-icon", "/skills/health.png");
        // this.load.image("ammo-icon", "/assets/ammo.png");
        // this.load.image("slot-background", "/skills/slot.png");
    }

    createBackground() {
        this.parallax = new Parallax({
            scene: this,
            vw: this.scale.width,
            vh: this.scale.height,
            textures: ["bg-00", "bg-11", "bg-22", "bg-33", "bg-44"],
            speeds: [0.05, 0.1, 0.2, 0.3, 0.45],
        });
    }

    onLevelLoaded() {
        const th = this.tileH;
        this.moveSpeed = th * 2;
        this.jumpSpeed = th * 15;

        this.spawn = this.getSpawnPoint(32);
        createRaiderAnims(this);

        this.player = new Player({
            scene: this,
            x: this.spawn.x,
            y: this.spawn.y,
            moveSpeed: this.moveSpeed,
            jumpSpeed: this.jumpSpeed,
        });


        this.player.load(this.run.player);

        createZombieAnims(this);
        createBossAnims(this);
        this.slopeBodies.clear(); // drop bodies left over from before a restart
        this.enemies = this.add.group();

        // ladders lead through floors, so nothing blocks the player while climbing
        const notClimbing = () => !this.player.ladder;
        this.physics.add.collider(this.player, this.solids, null, notClimbing);
        this.physics.add.collider(this.player, this.ladderTops, null, notClimbing);
        const solidFor = (enemy) => !enemy.ghost; // some bosses go through walls
        this.physics.add.collider(this.enemies, this.solids, null, solidFor);
        this.physics.add.collider(this.enemies, this.ladderTops, null, solidFor);
        this.addSlopeCollider(this.player);
        this.physics.add.overlap(this.player, this.spikes, () => {
            this.player.takeDamage(25);
            if (!this.player.isDead) this.respawn();
        });
        this.physics.add.overlap(this.enemies, this.spikes, (enemy) => {
            enemy.takeDamage(enemy.health); // instant death
        });

        // this.physics.add.collider(this.player, this.enemies);
        // this.physics.add.overlap(this.player, this.enemies, this.player.takeDamage(10));
        // this.physics.world.setBounds(0, 0, this.mapW, this.mapH);

        const cam = this.cameras.main;
        const zoom = Math.max(2, Math.round(this.scale.height / VIEW_HEIGHT));
        cam.setBounds(0, 0, this.mapW, this.mapH);
        cam.setZoom(zoom);
        cam.startFollow(this.player, true, 0.04, 0.08);

        // cam.centerOn(this.spawn.x, this.spawn.y);
        // cam.setLerp(0.1, 0.1);
        // cam.setFollowOffset(0, -100);

        this.door = null;
        this.leaving = false;
        this.kills = this.run.kills;
        this.slowMs = this.run.slowMs ?? 0;
        this.waves = this.createWaves(zoom);
        this.vignette = new Vignette(this, zoom);
        this.sfx = new Sfx(this);
        this.sfx.playMusic(this.isArena ? "boss" : "normal");
        this.slots = new SlotMachine(this, zoom);

        this.hud = new CombatOverlay(this, zoom);

        this.cursors = this.input.keyboard.createCursorKeys();
        this.keys = this.input.keyboard.addKeys("A,D,W,S,SPACE,E,Q,R");

        this.input.mouse.disableContextMenu(); // right click is the gun
        this.input.on("pointerdown", (pointer) => {
            if (!this.slots.isOpen && !this.leaving) this.player.onClick(pointer);
        });

        const pause = (event) => {
            if (event.repeat || this.player.isDead || this.leaving) return;
            this.sound.pauseAll();
            this.scene.launch("PauseScene", { level: this.scene.key });
            this.scene.pause();
        };
        this.input.keyboard.on("keydown-ESC", pause);
        this.input.keyboard.on("keydown-P", pause);

        cam.fadeIn(500);

        // this.input.keyboard.on("keydown-SPACE", () => this.player.jump());
        // this.keys = this.input.keyboard.addKeys("LEFT,RIGHT,UP");
    }

    updateLevel(time, delta) {
        // if (this.player == null) return;
        // if (this.scene.isPaused) return;

        if (!this.player) return;

        this.door?.update(this.player);

        if (this.leaving) {
            this.player.freeze();
        } else if (this.slots.isOpen) {
            this.player.freeze();
            this.slots.update(delta);
        } else if (this.door?.near && Phaser.Input.Keyboard.JustDown(this.keys.E)) {
            this.useDoor();
        } else {
            this.player.update(this.cursors, this.time);
        }

        if (!this.player.isDead && !this.slots.isOpen) {
            this.waves.update(delta);
            if (this.enemies.getChildren().some((e) => !e.isDead)) this.slowMs = Math.max(0, this.slowMs - delta);
            this.sfx.update(delta, this.enemies.getChildren(), this.player);
        }

        for (const enemy of this.enemies.getChildren()) {
            enemy.update(this.player);
        }

        this.hud.update();
        this.parallax.update();

        // this.player.update(this.keys, delta);
        // this.waves.update(time);
        // this.slots.update(time);
        // this.sfx.update(delta, this.enemies.children.entries, this.player);
        // this.hud.setText(this.player.getStats());
        // this.parallax.update(delta);
    }

    onExplosion(x, y, { radius, zombies, player }) {
        this.sfx.explosion();

        const hurt = (target, damage) => {
            const { x: tx, y: ty } = target.body.center;
            const wide = target.isBoss ? target.body.halfWidth : 0;
            const distance = Math.max(0, Phaser.Math.Distance.Between(x, y, tx, ty) - wide);
            if (distance > radius) return;
            target.takeDamage(Math.round(damage * (1 - distance / radius / 2)), Math.sign(tx - x));
        };
        this.enemies.getChildren().filter((e) => !e.isDead).forEach((e) => hurt(e, zombies));
        hurt(this.player, player);
    }

    get enemyPace() {
        return this.slowMs > 0 ? SLOW_PACE : 1;
    }

    onEnemyKilled(enemy) {
        this.kills++;
    }

    createWaves(zoom) {
        return new WaveSpawner(this, zoom);
    }

    openDoor({ x, y }) {
        this.door = new Door(this, x, y);
    }

    useDoor() {
        this.leave("Arena");
    }

    // Fades out and starts another scene with the same run
    leave(key, data = {}) {
        if (this.leaving) return;
        this.leaving = true;
        this.syncRun();
        this.sfx.rumble();
        this.sfx.fadeMusic(0, 600);

        const cam = this.cameras.main;
        cam.fadeOut(600);
        cam.once("camerafadeoutcomplete", () => this.scene.start(key, { run: this.run, ...data }));
    }

    syncRun() {
        Object.assign(this.run, {
            wave: this.waves.wave,
            kills: this.kills,
            curseNext: this.waves.curseNext,
            slowMs: this.slowMs,
            player: this.player.save(),
        });
    }

    // Return true to handle it here, otherwise the player dies
    onPlayerFell() {
        return false;
    }

    onPlayerDeath() {
        // this.waves.label.setText("GAME OVER");
        // this.scene.ui.showDeathScreen();
        // this.scene.sound.stopAll();

        // this.time.delayedCall(3000, () => {
        //     this.scene.restart();
        // });

        // this.scene.cameras.main.fadeOut(1000);
        // this.scene.restartLevel();

        // this.waves.stop();
        // this.player.destroy();
        // this.scene.gameOver = true;

        this.syncRun();
        this.time.delayedCall(1500, () =>
            this.scene.launch("GameOverScene", { run: this.run, level: this.scene.key }),
        );
    }

    respawn() {
        // this.player.setPosition(this.spawn.x, this.spawn.y);
        // this.player.body.reset(this.spawn.x, this.spawn.y);
        // this.player.setVelocityX(0);
        // this.player.setVelocityY(-this.jumpSpeed);

        // this.scene.physics.resume();
        // this.player.health = this.player.maxHealth;
        // this.player.setAlpha(1);

        // this.player.teleport(this.spawn);
        // this.player.resetStats();

        this.player.setPosition(this.spawn.x, this.spawn.y);
        this.player.setVelocity(0, 0);
    }
}
