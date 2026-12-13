import Phaser from "phaser";
import { ZOMBIE_TYPES } from "./Zombies";
import { COLORS, addText } from "../gameobjects/ui";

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

export const WAVES_PER_DOOR = 3; // a boss door comes up after every this many waves
const CURSE = { speed: 1.15, damage: 1.25 };

// Gap between spawns: starts slow, gets 150ms shorter every wave
const spawnGap = (wave) => {
    const min = Math.max(600, 1800 - (wave - 1) * 150);
    return Phaser.Math.Between(min, min + 1000);
};

export class WaveSpawner {
    constructor(scene, zoom) {
        this.scene = scene;
        this.wave = scene.run.wave;
        this.toSpawn = 0;
        this.rolled = true; // Ruletka opens after a wave, not before the first one
        this.waiting = false; // a door is open, nothing happens until the player takes it
        this.cursed = false;
        this.curseNext = scene.run.curseNext; // set by Ruletka
        this.timer = 2000;
        this.spots = this.findSpawnSpots();
        this.zombieSpots = this.spots;
        
        // this.spots = [];
        // was testing manual spawn positions instead

        const { width, height } = scene.scale;
        const top = height / 2 - height / (2 * zoom);
        this.label = addText(scene, width / 2, top + 8, "Get ready!", 10, COLORS.text, {
            stroke: "#000000",
            strokeThickness: 2,
            resolution: zoom,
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

    // Spots where something this big fits under the ceiling
    roomySpots(width, height) {
        return this.spots.filter(
            (s) =>
                s.y >= height &&
                this.scene.physics.overlapRect(s.x - width / 2, s.y - height, width, height - 2, false, true)
                    .length === 0,
        );
    }

    // Flat floor for a door, close to the player and not behind a crate
    doorSpot() {
        const { player, explosives, tileW } = this.scene;
        const { x } = player;
        const y = player.body.bottom;
        const flat = (s) => [-1, 1].every((d) => this.spots.some((o) => o.y === s.y && o.x === s.x + d * tileW));
        const free = (s) =>
            !explosives.some(({ bounds: b }) => Math.abs(b.centerX - s.x) < 45 && Math.abs(b.bottom - s.y) < 8);
        // other floors count as further away, and it shouldn't come up right under the player
        const score = (s) => Math.abs(Math.abs(s.x - x) - 60) + 3 * Math.abs(s.y - y);
        const roomy = this.roomySpots(40, 66);
        const best = [roomy.filter((s) => flat(s) && free(s)), roomy].find((list) => list.length) ?? this.spots;
        return best.slice().sort((a, b) => score(a) - score(b))[0];
    }

    openDoor(message) {
        this.waiting = true;
        this.label.setText(message);
        this.scene.openDoor(this.doorSpot());
    }

    spawnOne() {
        const { scene } = this;
        const { x: px, y: py } = scene.player;
        const all = this.zombieSpots;
        const dist = (s) => Phaser.Math.Distance.Between(px, py, s.x, s.y);

        let spots = all.filter((s) => dist(s) >= MIN_DIST && dist(s) <= MAX_DIST);

        // let spots = this.spots.filter(s => dist(s) < MAX_DIST);
        // forgot the minimum distance, zombies spawned right next to me

        if (!spots.length) spots = all.filter((s) => dist(s) >= MIN_DIST);
        if (!spots.length) return false;

        const spot = Phaser.Utils.Array.GetRandom(spots);

        // const Type = ZOMBIE_TYPES[this.wave - 1];
        // only ever spawned one type per wave

        const zombie = this.makeZombie(spot);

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

    makeZombie(spot) {
        const Type = Phaser.Utils.Array.GetRandom(
            ZOMBIE_TYPES.filter((_, i) => this.wave >= UNLOCK_WAVE[i]),
        );
        return new Type(this.scene, spot.x, spot.y);
    }

    get gap() {
        return spawnGap(this.wave);
    }

    startCurse() {
        this.cursed = this.curseNext;
        this.curseNext = false;
    }

    update(delta) {
        const { enemies, mapH } = this.scene;

        // Fallen off the map: remove so the wave can still end
        for (const z of [...enemies.getChildren()]) {
            if (z.y > mapH && !z.isBoss) z.destroy();
        }

        // for (const z of enemies.getChildren()) {
        //     if (z.y > mapH) enemies.remove(z);
        // }
        // remove doesn't actually destroy the enemy

        if (this.waiting) return;

        this.timer -= delta;

        if (this.toSpawn > 0) {
            if (this.timer <= 0) {
                if (this.spawnOne()) this.toSpawn--;
                this.timer = this.gap;
            }
            return;
        }

        if (enemies.getChildren().some((z) => !z.isDead)) {
            this.timer = SLOTS_DELAY_MS;
            return;
        }

        if (this.timer <= 0) {
            if (!this.rolled) {
                this.rolled = true;
                this.scene.slots.open(() => (this.timer = NEXT_WAVE_MS));
                return;

                // this.scene.slots.open(this.timer = NEXT_WAVE_MS);
                // passed a number instead of a callback. took a while.
            }

            this.advance();
        }
    }

    // What comes after a cleared wave: the next one, or a boss door
    advance() {
        if (Math.floor(this.wave / WAVES_PER_DOOR) > this.scene.run.bosses) {
            this.scene.hud.banner("A door rises", COLORS.red);
            return this.openDoor("Enter the door");
        }

        this.rolled = false;
        this.wave++;
        this.scene.sfx.waveStart();
        this.toSpawn = FIRST_WAVE_COUNT + Math.floor((this.wave - 1) * EXTRA_PER_WAVE);
        this.startCurse();

        this.label.setText(`Wave ${this.wave}`);
        if (this.cursed) this.scene.hud.banner("Cursed wave", COLORS.purple);
        else this.scene.hud.banner(`Wave ${this.wave}`);

        // this.toSpawn = this.wave * 3;
        // was getting a bit ridiculous after a few rounds

        // this.label.setText("Wave " + this.toSpawn);
        // wrong number on the screen
    }
}