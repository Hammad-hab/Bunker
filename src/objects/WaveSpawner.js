import Phaser from "phaser";
import { ZOMBIE_TYPES, Boss } from "./Zombies";
import { COLORS } from "../gameobjects/ui";

// const SLOTS_DELAY_MS = 1500;
// const NEXT_WAVE_MS = 3000;
// const MIN_DIST = 200; 
const SLOTS_DELAY_MS = 1200;
// const ZOMBIE_LIMIT = 10;
const NEXT_WAVE_MS = 3000;
const MIN_DIST = 150;
// const MAX_DIST = 600;
const MAX_DIST = 500;
// const WAVE_START_COUNT = 5;
// const SPAWN_RADIUS = 300;

// Difficulty curve
const FIRST_WAVE_COUNT = 3;
const EXTRA_PER_WAVE = 1.5; // 3, 4, 6, 7, 9, 10...
const UNLOCK_WAVE = [1, 2, 4, 6]; // wave each entry of ZOMBIE_TYPES first appears on

const BOSS_EVERY = 5;
const BOSS_HEADROOM = 62;
const CURSE = { speed: 1.15, damage: 1.25 };

// Gap between spawns: starts slow, gets 150ms shorter every wave
const spawnGap = (wave) => {
    const min = Math.max(600, 1800 - (wave - 1) * 150);
    return Phaser.Math.Between(min, min + 1000);
};

export class WaveSpawner {
    constructor(scene, zoom) {
        this.scene = scene;
        this.wave = 0;
        this.toSpawn = 0;
        this.rolled = false;
        this.bossPending = false;
        this.cursed = false;
        this.curseNext = false; // set by Ruletka
        this.timer = 2000;
        this.spots = this.findSpawnSpots();
        
        // this.spots = [];
        // was testing manual spawn positions instead

        const { width, height } = scene.scale;
        this.label = scene.add
            .text(width / 2, height / 2 - height / (2 * zoom) + 8, "Get ready!", {
                fontSize: "10px",
                color: "#ffffff",
                stroke: "#000000",
                strokeThickness: 2,
                resolution: zoom,
                fontFamily: "russianfaded"
            })
            .setOrigin(0.5, 0)
            .setScrollFactor(0)
            .setDepth(1000);

        // this.label.setOrigin(0.5);
        // text was sitting in the wrong place
    }

    // Tops of solid tiles with free space above them
    findSpawnSpots() {
        const { solids, physics } = this.scene;

        return solids
            .getChildren()
            .map((tile) => tile.body)
            .filter(
                (b) =>
                    b.y >= 40 &&
                    physics.overlapRect(b.x + 2, b.y - 40, b.width - 4, 38, false, true)
                        .length === 0,
            )
            .map((b) => ({ x: b.x + b.width / 2, y: b.y }));

        // return solids.getChildren().map(t => ({x: t.x, y: t.y}));
        // spawned zombies inside walls. obviously.

        // return solids.getChildren().filter(t => t.y > 100);
        // not every tile is a valid spawn spot
    }

    // Spots where the boss fits under the ceiling
    roomySpots() {
        return this.spots.filter(
            (s) =>
                s.y >= BOSS_HEADROOM &&
                this.scene.physics.overlapRect(s.x - 18, s.y - BOSS_HEADROOM, 36, BOSS_HEADROOM - 2, false, true)
                    .length === 0,
        );
    }

    spawnOne() {
        const { scene } = this;
        const { x: px, y: py } = scene.player;
        const boss = this.bossPending;
        const all = boss ? this.roomySpots() : this.spots;
        const dist = (s) => Phaser.Math.Distance.Between(px, py, s.x, s.y);

        let spots = all.filter((s) => dist(s) >= MIN_DIST && dist(s) <= MAX_DIST);

        // let spots = this.spots.filter(s => dist(s) < MAX_DIST);
        // forgot the minimum distance, zombies spawned right next to me

        if (!spots.length) spots = all.filter((s) => dist(s) >= MIN_DIST);
        if (!spots.length) return false;

        const spot = Phaser.Utils.Array.GetRandom(spots);

        // const Type = ZOMBIE_TYPES[this.wave - 1];
        // only ever spawned one type per wave

        const Type = boss ? Boss : Phaser.Utils.Array.GetRandom(
            ZOMBIE_TYPES.filter((_, i) => this.wave >= UNLOCK_WAVE[i]),
        );
        const zombie = new Type(scene, spot.x, spot.y, this.wave / BOSS_EVERY);
        this.bossPending = false;

        if (this.cursed) {
            zombie.stats.walkSpeed *= CURSE.speed;
            zombie.stats.damage = Math.round(zombie.stats.damage * CURSE.damage);
            zombie.setTint(0xc58cff);
        }

        zombie.y = spot.y - zombie.displayHeight / 2 - 1;

        // zombie.y = spot.y;
        // half the sprite was inside the floor

        scene.enemies.add(zombie);
        scene.addSlopeCollider(zombie);

        // scene.enemies.add(new Type(scene, spot.x, spot.y));
        // forgot to add the slope collider here

        return true;
    }

    update(delta) {
        const { enemies, mapH } = this.scene;

        // Fallen off the map: remove so the wave can still end
        for (const z of [...enemies.getChildren()]) {
            if (z.y > mapH) z.destroy();
        }

        // for (const z of enemies.getChildren()) {
        //     if (z.y > mapH) enemies.remove(z);
        // }
        // remove doesn't actually destroy the enemy

        this.timer -= delta;

        if (this.toSpawn > 0) {
            if (this.timer <= 0) {
                if (this.spawnOne()) this.toSpawn--;
                this.timer = spawnGap(this.wave);
            }
            return;
        }

        if (enemies.getChildren().some((z) => !z.isDead)) {
            this.timer = SLOTS_DELAY_MS;
            return;
        }

        if (this.timer <= 0) {
            if (this.wave > 0 && !this.rolled) {
                this.rolled = true;
                this.scene.slots.open(() => (this.timer = NEXT_WAVE_MS));
                return;

                // this.scene.slots.open(this.timer = NEXT_WAVE_MS);
                // passed a number instead of a callback. took a while.
            }

            this.rolled = false;
            this.wave++;
            this.toSpawn = FIRST_WAVE_COUNT + Math.floor((this.wave - 1) * EXTRA_PER_WAVE);

            this.bossPending = this.wave % BOSS_EVERY === 0;
            if (this.bossPending) this.toSpawn = Math.floor(this.toSpawn / 2) + 1;

            this.cursed = this.curseNext;
            this.curseNext = false;

            this.label.setText(`Wave ${this.wave}`);
            if (this.bossPending) this.scene.hud.banner("The Pit Boss", COLORS.red);
            else if (this.cursed) this.scene.hud.banner("Cursed wave", COLORS.purple);
            else this.scene.hud.banner(`Wave ${this.wave}`);

            // this.toSpawn = this.wave * 3;
            // was getting a bit ridiculous after a few rounds

            // this.label.setText("Wave " + this.toSpawn);
            // wrong number on the screen
        }
    }
}