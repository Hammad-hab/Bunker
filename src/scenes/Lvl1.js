import { BaseLevel } from "./BaseLevel";
import { Enemy } from "../objects/Enemy";
import { Player } from "../objects/Player";
import { Parallax } from "../objects/Parallax";

// null = scale the camera so the level's height fills the screen.
// Or set a fixed number (e.g. 3) to override.
const ZOOM = 4;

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
        this.load.spritesheet('Run', '/placeholders/run.png', {
            frameWidth: 128,
            frameHeight: 128
        })
        this.load.spritesheet('Idle', '/placeholders/idle.png', {
            frameWidth: 128,
            frameHeight: 128
        })

        this.load.spritesheet('Attack', '/placeholders/attack.png', {
            frameWidth: 128,
            frameHeight: 128
        })
        this.load.spritesheet('Die', '/placeholders/dead.png', {
            frameWidth: 128,
            frameHeight: 128
        })
        
        
        this.load.spritesheet('Jump', '/placeholders/jump.png', {
            frameWidth: 128,
            frameHeight: 128
        })
    }

    createBackground() {
        this.parallax = new Parallax({
            scene: this,
            vw: this.scale.width,
            vh: this.scale.height,
            textures: [
                "bg-00",
                "bg-11",
                "bg-22",
                "bg-33",
                "bg-44",
            ],
            speeds: [0.05, 0.1, 0.2, 0.3, 0.45],
        });
    }

    onLevelLoaded() {
        const th = this.tileH;
        const playerW = Math.round(th * 0.2);
        const playerH = Math.round(th * 0.5);
        this.moveSpeed = th * 2;
        this.jumpSpeed = th * 15;

        // Uses a "PlayerStart" entity from LDtk if present, else the first solid column
        this.spawn = this.getSpawnPoint(playerH);

        const g = this.make.graphics({ x: 0, y: 0 }, false);
        g.fillStyle(0x00aaff);
        g.fillRect(0, 0, playerW, playerH);
        g.fillStyle(0xffffff);
        g.fillRect(
            playerW * 0.55,
            playerH * 0.15,
            playerW * 0.3,
            playerH * 0.18,
        );
        g.generateTexture("player", playerW, playerH);
        g.destroy();

        this.player = new Player({
            scene: this,
            x: this.spawn.x,
            y: this.spawn.y,
            moveSpeed: this.moveSpeed,
            jumpSpeed: this.jumpSpeed,
            texture: "player",
        });

        // Uses an "Enemy" entity from LDtk if present, else the old hardcoded spot
        const enemyStart = this.getEntities("Enemy")[0];
        this.enemy = enemyStart
            ? new Enemy(this, enemyStart.x, enemyStart.y)
            : new Enemy(this, 600, 0);

        this.physics.add.collider(this.player, this.solids);
        this.physics.add.collider(this.enemy, this.solids);
        // NEW: slope tiles have no box collider; these make bodies follow their surface
        this.addSlopeCollider(this.player);
        this.addSlopeCollider(this.enemy);
        this.physics.add.overlap(this.player, this.spikes, () =>
            this.respawn(),
        );
        this.physics.add.overlap(this.enemy, this.spikes, () => {
            this.enemy.takeDamage(this.enemy.health); // instant death
        });

        const cam = this.cameras.main;
        cam.setBounds(0, 0, this.mapW, this.mapH);
        cam.setZoom(ZOOM ?? this.scale.height / this.mapH);
        cam.startFollow(this.player, true, 0.1, 0.1);

        this.cursors = this.input.keyboard.createCursorKeys();
        this.keys = this.input.keyboard.addKeys("A,D,W,SPACE");
    }

    updateLevel() {
        if (!this.player) return;

        this.player.update(this.cursors, this.time);
        // this.enemy.update(this.cursors, this.time, this.player);
        if (this.enemy.active) this.enemy.update(this.cursors, this.time, this.player);
        this.parallax.update();
        
    }

    respawn() {
        this.player.setPosition(this.spawn.x, this.spawn.y);
        this.player.setVelocity(0, 0);
    }
}