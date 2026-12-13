
import { BaseLevel } from "./BaseLevel";
import { Player, preloadRaider, createRaiderAnims } from "../objects/Player";
import { Parallax } from "../objects/Parallax";
import { preloadZombies, createZombieAnims } from "../objects/Zombies";
import { WaveSpawner } from "../objects/WaveSpawner";
import { SlotMachine } from "../gameobjects/SlotMachine";
import { Vignette } from "../gameobjects/Vignette";
import { Hud } from "../gameobjects/Hud";
import { saveBest } from "../gameobjects/ui";
import { Sfx, preloadSfx } from "../gameobjects/Sfx";

// How much of the level is visible, in world pixels from top to bottom. The zoom is
// rounded to a whole number to keep the pixel art sharp, so this is approximate.
const VIEW_HEIGHT = 256;

// Damage in the middle of an explosion, half as much at its edge
const BLAST_ZOMBIE = 180;
const BLAST_PLAYER = 40;

export class Level1 extends BaseLevel {
    constructor() {
        super("Level1", {
            mapUrl: "/maps/map.ldtk",
            levelId: "Level_0",
            decorLayers: ["Trees"], // drawn only, no collision
            // LDtk stored "../Downloads/texture.png", which the browser can't reach.
            // Load the atlases by file name from the same folder as the map.
            tilesetUrl: (relPath) =>
                "/maps/" + encodeURIComponent(relPath.split("/").pop()),
        });
    }

    preloadExtra() {
        preloadZombies(this);
        preloadRaider(this);
        preloadSfx(this);

        this.load.image("slot-machine", "/placeholders/slot-machine.png");
       
        const ICONS = {
            AMMO: "ammo.png",
            HP: "heal.png",
            DMG: "dmg.png",
            SPD: "speed.png",
            VIT: "maxhp.png",
        
            // ARMOR: "armor.png",
            // CRIT: "crit.png",
            // LIFESTEAL: "lifesteal.png",
            // RELOAD: "reload.png",
            // SHOTGUN: "shotgun.png",
            // EXPLOSIVE: "explosive.png",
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


        createZombieAnims(this);
        this.slopeBodies.clear(); // drop bodies left over from before a restart
        this.enemies = this.add.group();

        // ladders lead through floors, so nothing blocks the player while climbing
        const notClimbing = () => !this.player.ladder;
        this.physics.add.collider(this.player, this.solids, null, notClimbing);
        this.physics.add.collider(this.player, this.ladderTops, null, notClimbing);
        this.physics.add.collider(this.enemies, this.solids);
        this.physics.add.collider(this.enemies, this.ladderTops);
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

        this.waves = new WaveSpawner(this, zoom);
        this.vignette = new Vignette(this, zoom);
        this.sfx = new Sfx(this);
        this.slots = new SlotMachine(this, zoom);

        this.kills = 0;
        this.hud = new Hud(this, zoom);

        this.cursors = this.input.keyboard.createCursorKeys();
        this.keys = this.input.keyboard.addKeys("A,D,W,S,SPACE,E,Q,R");

        this.input.mouse.disableContextMenu(); // right click is the gun
        this.input.on("pointerdown", (pointer) => {
            if (!this.slots.isOpen) this.player.onClick(pointer);
        });

        const pause = (event) => {
            if (event.repeat || this.player.isDead) return;
            this.sound.pauseAll();
            this.scene.launch("PauseScene");
            this.scene.pause();
        };
        this.input.keyboard.on("keydown-ESC", pause);
        this.input.keyboard.on("keydown-P", pause);

        // this.input.keyboard.on("keydown-SPACE", () => this.player.jump());
        // this.keys = this.input.keyboard.addKeys("LEFT,RIGHT,UP");
    }

    updateLevel(time, delta) {
        // if (this.player == null) return;
        // if (this.scene.isPaused) return;

        if (!this.player) return;

        if (this.slots.isOpen) {
            this.player.freeze();
            this.slots.update(delta);
        } else {
            this.player.update(this.cursors, this.time);
        }

        if (!this.player.isDead && !this.slots.isOpen) {
            this.waves.update(delta);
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

    onExplosion(x, y, radius) {
        this.sfx.explosion();

        const hurt = (target, damage) => {
            const { x: tx, y: ty } = target.body.center;
            const distance = Phaser.Math.Distance.Between(x, y, tx, ty);
            if (distance > radius) return;
            target.takeDamage(Math.round(damage * (1 - distance / radius / 2)), Math.sign(tx - x));
        };
        this.enemies.getChildren().filter((e) => !e.isDead).forEach((e) => hurt(e, BLAST_ZOMBIE));
        hurt(this.player, BLAST_PLAYER);
    }

    onEnemyKilled(enemy) {
        this.kills++;
        if (enemy.isBoss) this.slots.bounty = true;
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

        const run = { wave: this.waves.wave, kills: this.kills };
        const record = saveBest(run);
        this.time.delayedCall(1500, () => this.scene.launch("GameOverScene", { ...run, record }));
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
