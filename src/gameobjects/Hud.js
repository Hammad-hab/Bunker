import Phaser from "phaser";
import { COLORS, addText, getBest } from "./ui";
import { PERKS, getBadge } from "../objects/Badge";

const HP_W = 76;
const BOSS_W = 120;

export class Hud {
    constructor(scene, zoom) {
        this.scene = scene;
        this.zoom = zoom;

        // The camera is zoomed in, so only this part of the screen is visible
        const { width, height } = scene.scale;
        this.cx = width / 2;
        this.left = width / 2 - width / (2 * zoom);
        this.right = width / 2 + width / (2 * zoom);
        this.top = height / 2 - height / (2 * zoom);
        this.bottom = height / 2 + height / (2 * zoom);

        this.bars = scene.add.graphics().setScrollFactor(0).setDepth(1000);
        this.worldBars = scene.add.graphics().setDepth(500);

        const x = this.left + 6;
        const y = this.top + 6;
        this.hp = this.text(x + HP_W / 2, y + 5.2, 7).setOrigin(0.5);
        this.ammo = this.text(x, y + 11, 8);
        this.buffs = this.text(x, y + 23, 6, COLORS.gold);
        this.remaining = this.text(this.cx, this.top + 21, 7, COLORS.dim).setOrigin(0.5, 0);
        this.kills = this.text(this.right - 6, y, 8).setOrigin(1, 0);
        this.best = this.text(this.right - 6, y + 11, 6, COLORS.dim).setOrigin(1, 0);
        this.bossName = this.text(this.cx, this.bottom - 18, 8, COLORS.red).setOrigin(0.5, 1);

        const best = getBest();
        this.best.setText(best.wave ? `Best: wave ${best.wave}` : "");
        this.baseSpeed = scene.moveSpeed;
    }

    text(x, y, size, color = COLORS.text) {
        return addText(this.scene, x, y, "", size, color, {
            stroke: "#000000",
            strokeThickness: 2,
            resolution: this.zoom,
        })
            .setScrollFactor(0)
            .setDepth(1000);
    }

    // Big text that fades out by itself, e.g. "Wave 3"
    banner(message, color = COLORS.text) {
        const label = this.text(this.cx, this.scene.scale.height / 2 - 38, 20, color)
            .setOrigin(0.5)
            .setText(message)
            .setAlpha(0);
        this.scene.tweens.add({
            targets: label,
            alpha: 1,
            y: "-=8",
            duration: 350,
            hold: 1100,
            yoyo: true,
            onComplete: () => label.destroy(),
        });
    }

    // Damage number that floats up from a zombie
    popup(x, y, message, color = COLORS.text) {
        const label = this.text(x, y, 8, color)
            .setScrollFactor(1)
            .setOrigin(0.5, 1)
            .setText(message);
        this.scene.tweens.add({
            targets: label,
            y: y - 16,
            alpha: 0,
            duration: 700,
            onComplete: () => label.destroy(),
        });
    }

    // setColor redraws the text even if nothing changed, so don't call it every frame
    recolor(label, color) {
        if (label.style.color !== color) label.setColor(color);
    }

    bar(g, x, y, w, h, fraction, color) {
        g.fillStyle(0x000000, 0.75).fillRect(x - 1, y - 1, w + 2, h + 2);
        g.fillStyle(color, 1).fillRect(x, y, w * Phaser.Math.Clamp(fraction, 0, 1), h);
    }

    update() {
        const { player, enemies, waves, kills, cameras, slowMs } = this.scene;
        const alive = enemies.getChildren().filter((e) => !e.isDead);
        const g = this.bars.clear();
        if (slowMs > 0 && alive.length) { // everything looks a bit blue in slow motion
            g.fillStyle(0x5a8cff, 0.12).fillRect(this.left, this.top, this.right - this.left, this.bottom - this.top);
        }
        const x = this.left + 6;
        const y = this.top + 6;

        const hp = player.health / player.maxHealth;
        this.bar(g, x, y, HP_W, 9, hp, hp > 0.3 ? 0xb3322b : 0xff5a4f);
        this.hp.setText(`${player.health}/${player.maxHealth}`);

        const { mag } = player.gun;
        this.ammo.x = x + mag * 5 + 3;
        for (let i = 0; i < mag; i++) {
            g.fillStyle(0x000000, 0.75).fillRect(x + i * 5 - 1, y + 12, 5, 9);
            g.fillStyle(i < player.ammo ? 0xffcc4d : 0x4a4347, 1).fillRect(x + i * 5, y + 13, 3, 7);
        }
        const empty = player.ammo + player.reserve === 0;
        this.ammo.setText(player.isReloading ? "Reloading" : empty ? "No ammo" : `${player.reserve}`);
        this.recolor(this.ammo, empty ? COLORS.red : COLORS.text);

        const dmg = Math.round((player.damageMult - 1) * 100);
        const spd = Math.round((player.moveSpeed / this.baseSpeed - 1) * 100);
        const def = Math.round(player.defense * 100);
        const badge = PERKS[getBadge().perk];
        this.buffs.setText([badge && `Badge ${badge.label}`, player.gunName === "pistol" && "Pistol", dmg && `Damage +${dmg}%`, spd && `Speed +${spd}%`, def && `Defense ${def}%`].filter(Boolean).join("\n"));

        const left = waves.toSpawn + alive.length;
        const slow = slowMs > 0 && `slow ${Math.ceil(slowMs / 1000)}s`;
        this.remaining.setText(left ? [`${left} left`, waves.cursed && "cursed", slow].filter(Boolean).join(" - ") : "");
        this.recolor(this.remaining, waves.cursed ? COLORS.purple : COLORS.dim);
        this.kills.setText(`Kills ${kills}`);

        const boss = alive.find((e) => e.isBoss);
        this.bossName.setText(boss ? boss.name : "");
        if (boss) {
            this.bar(g, this.cx - BOSS_W / 2, this.bottom - 15, BOSS_W, 6, boss.health / boss.stats.health, 0xd0342c);
        }

        const view = cameras.main.worldView;
        for (const z of alive) this.drawArrow(g, z.body.center, view, 0xff5a4f);
        const { door } = this.scene;
        if (door) this.drawArrow(g, { x: door.x, y: door.y - 30 }, view, 0xffcc4d);

        const wg = this.worldBars.clear();
        for (const e of alive) {
            if (e.isBoss || e.health >= e.stats.health) continue;
            this.bar(wg, e.body.center.x - 10, e.body.top - 7, 20, 2, e.health / e.stats.health, 0xd0342c);
        }
    }

    // Arrow on the screen edge towards something that is out of view
    drawArrow(g, { x, y }, view, color) {
        if (view.contains(x, y)) return;

        const ax = Phaser.Math.Clamp(x - view.left + this.left, this.left + 10, this.right - 10);
        const ay = Phaser.Math.Clamp(y - view.top + this.top, this.top + 46, this.bottom - 30);
        const a = Phaser.Math.Angle.Between(view.centerX, view.centerY, x, y);
        const p = (angle, r) => [ax + Math.cos(a + angle) * r, ay + Math.sin(a + angle) * r];
        const corners = [...p(0, 9), ...p(2.5, 6), ...p(-2.5, 6)];
        g.fillStyle(color, 1).lineStyle(1, 0x000000, 1);
        g.fillTriangle(...corners).strokeTriangle(...corners);
    }
}
