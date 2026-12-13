import Phaser from "phaser";
import { WaveSpawner } from "./WaveSpawner";
import { Boss, BOSSES } from "./Boss";
import { COLORS } from "../gameobjects/ui";

// Three sub-waves of weak zombies, then the boss on the last one
export const SUB_WAVES = 4;
const WEAK = { health: 0.5, damage: 0.6 };
const BOSS_HELP_MS = 6000; // between the zombies that join the boss fight
const MIN_PLATFORM = 5; // zombies only spawn on platforms at least this many tiles wide

export class ArenaWaves extends WaveSpawner {
    constructor(scene, zoom) {
        super(scene, zoom);
        const { bosses } = scene.run;
        this.number = bosses + 1;
        this.def = BOSSES[bosses % BOSSES.length];
        this.round = Math.floor(bosses / BOSSES.length); // times all of them were beaten
        this.sub = 0;
        this.zombieSpots = this.spots.filter((s) => this.platformWidth(s) >= MIN_PLATFORM);
    }

    platformWidth({ x, y }) {
        const { tileW } = this.scene;
        const has = (px) => this.spots.some((s) => s.x === px && s.y === y);
        let width = 1;
        for (const dir of [-1, 1]) {
            for (let px = x + dir * tileW; has(px); px += dir * tileW) width++;
        }
        return width;
    }

    get gap() {
        return this.sub === SUB_WAVES ? BOSS_HELP_MS : super.gap;
    }

    makeZombie(spot) {
        const zombie = super.makeZombie(spot);
        zombie.stats.health = zombie.health = Math.round(zombie.stats.health * WEAK.health);
        zombie.stats.damage = Math.round(zombie.stats.damage * WEAK.damage);
        return zombie;
    }

    summon(count) {
        for (let i = 0; i < count; i++) this.spawnOne();
    }

    spawnBoss() {
        const { scene } = this;
        const [w, h] = this.def.body.map((size) => size * this.def.scale);
        const { x, y } = scene.player;
        const dist = (s) => Phaser.Math.Distance.Between(x, y, s.x, s.y);
        const rooms = this.roomySpots(w, h).filter((s) => this.zombieSpots.includes(s));
        // close enough to see him arrive, but not on top of the player
        const spot = rooms.sort((a, b) => Math.abs(dist(a) - 170) - Math.abs(dist(b) - 170))[0];
        const boss = new Boss(scene, spot.x, spot.y, this.def, this.round);
        scene.enemies.add(boss);
        boss.setAlpha(0);
        scene.tweens.add({ targets: boss, alpha: 1, duration: 600 });
        scene.sfx.roar();
        scene.cameras.main.shake(500, 0.006);
    }

    onBossKilled() {
        this.toSpawn = 0;
        for (const enemy of this.scene.enemies.getChildren().slice()) {
            if (!enemy.isBoss && !enemy.isDead) enemy.takeDamage(enemy.health);
        }
    }

    advance() {
        const { hud } = this.scene;
        if (this.sub === SUB_WAVES) return this.openDoor("The way out is open");

        this.rolled = false;
        this.sub++;
        this.scene.sfx.waveStart();
        this.startCurse();
        this.toSpawn = 2 + this.sub + Math.min(this.number - 1, 3);
        this.label.setText(`Boss ${this.number}: ${this.sub} of ${SUB_WAVES}`);

        if (this.sub === SUB_WAVES) {
            this.toSpawn = 3;
            this.timer = BOSS_HELP_MS;
            this.spawnBoss();
            hud.banner(this.def.name, COLORS.red);
        } else {
            hud.banner(this.cursed ? "Cursed wave" : `Wave ${this.sub} of ${SUB_WAVES}`, this.cursed ? COLORS.purple : undefined);
        }
    }
}
