
import Phaser from "phaser";
import { COLORS, addText, getBest } from "./ui";
import { PERKS, getBadge } from "../objects/Badge";

const HEALTH_BAR_WIDTH = 76;
const BOSS_HEALTH_WIDTH = 120;

// const HEALTH_BAR_HEIGHT = 12;
// const ARROW_SIZE = 12;

export class CombatOverlay {
    constructor(scene, zoom) {
        this.scene = scene;
        this.zoom = zoom;

        const { width, height } = scene.scale;

        this.cx = width / 2;
        this.left = width / 2 - width / (2 * zoom);
        this.right = width / 2 + width / (2 * zoom);
        this.top = height / 2 - height / (2 * zoom);
        this.bottom = height / 2 + height / (2 * zoom);

        this.bars = scene.add.graphics().setScrollFactor(0).setDepth(1000);
        this.worldBars = scene.add.graphics().setDepth(500);

        const startX = this.left + 6;
        const startY = this.top + 6;

        this.hp = this.text(startX + HEALTH_BAR_WIDTH / 2, startY + 5.2, 7).setOrigin(0.5);
        this.ammo = this.text(startX, startY + 11, 8);
        this.buffs = this.text(startX, startY + 23, 6, COLORS.gold);
        this.remaining = this.text(this.cx, this.top + 21, 7, COLORS.dim).setOrigin(0.5, 0);
        this.kills = this.text(this.right - 6, startY, 8).setOrigin(1, 0);
        this.best = this.text(this.right - 6, startY + 11, 6, COLORS.dim).setOrigin(1, 0);
        this.bossName = this.text(this.cx, this.bottom - 18, 8, COLORS.red).setOrigin(0.5, 1);

        const bestResult = getBest();
        this.best.setText(bestResult.wave ? `Best: wave ${bestResult.wave}` : "");

        this.baseSpeed = scene.moveSpeed;

        // this.hp.setText("100/100");
        // this.ammo.setText("30");
        // this.best.setText("Best: 0");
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

    banner(message, color = COLORS.text) {
        const bannerText = this.text(this.cx, this.scene.scale.height / 2 - 38, 20, color)
            .setOrigin(0.5)
            .setText(message)
            .setAlpha(0);

        this.scene.tweens.add({
            targets: bannerText,
            alpha: 1,
            y: "-=8",
            duration: 350,
            hold: 1100,
            yoyo: true,
            onComplete: () => bannerText.destroy(),
        });

        // this.scene.time.delayedCall(1000, () => bannerText.destroy());
    }

    popup(x, y, message, color = COLORS.text) {
        const damageLabel = this.text(x, y, 8, color)
            .setScrollFactor(1)
            .setOrigin(0.5, 1)
            .setText(message);

        this.scene.tweens.add({
            targets: damageLabel,
            y: y - 16,
            alpha: 0,
            duration: 700,
            onComplete: () => damageLabel.destroy(),
        });

        // damageLabel.setDepth(1001);
        // damageLabel.setScrollFactor(0);
    }

    recolor(label, color) {
        if (label.style.color !== color) label.setColor(color);

        // label.setStyle({ color });
    }

    bar(graphics, x, y, width, height, fraction, color) {
        graphics.fillStyle(0x000000, 0.75).fillRect(x - 1, y - 1, width + 2, height + 2);
        graphics.fillStyle(color, 1).fillRect(
            x,
            y,
            width * Phaser.Math.Clamp(fraction, 0, 1),
            height
        );

        // graphics.fillRect(x, y, width * fraction, height);
    }

    update() {
        const { player, enemies, waves, kills, cameras, slowMs } = this.scene;
        const livingEnemies = enemies.getChildren().filter((enemy) => !enemy.isDead);
        const graphics = this.bars.clear();

        if (slowMs > 0 && livingEnemies.length) {
            graphics.fillStyle(0x5a8cff, 0.12).fillRect(
                this.left,
                this.top,
                this.right - this.left,
                this.bottom - this.top
            );
        }

        const startX = this.left + 6;
        const startY = this.top + 6;

        const healthFraction = player.health / player.maxHealth;
        this.bar(
            graphics,
            startX,
            startY,
            HEALTH_BAR_WIDTH,
            9,
            healthFraction,
            healthFraction > 0.3 ? 0xb3322b : 0xff5a4f
        );

        this.hp.setText(`${player.health}/${player.maxHealth}`);

        const { mag } = player.gun;
        this.ammo.x = startX + mag * 5 + 3;

        for (let i = 0; i < mag; i++) {
            graphics.fillStyle(0x000000, 0.75).fillRect(startX + i * 5 - 1, startY + 12, 5, 9);
            graphics.fillStyle(i < player.ammo ? 0xffcc4d : 0x4a4347, 1)
                .fillRect(startX + i * 5, startY + 13, 3, 7);
        }

        const outOfAmmo = player.ammo + player.reserve === 0;
        this.ammo.setText(
            player.isReloading ? "Reloading" : outOfAmmo ? "No ammo" : `${player.reserve}`
        );
        this.recolor(this.ammo, outOfAmmo ? COLORS.red : COLORS.text);

        const damageBonus = Math.round((player.damageMult - 1) * 100);
        const speedBonus = Math.round((player.moveSpeed / this.baseSpeed - 1) * 100);
        const defenseBonus = Math.round(player.defense * 100);
        const badgeInfo = PERKS[getBadge().perk];

        this.buffs.setText([
            badgeInfo && `Badge ${badgeInfo.label}`,
            player.gunName === "pistol" && "Pistol",
            damageBonus && `Damage +${damageBonus}%`,
            speedBonus && `Speed +${speedBonus}%`,
            defenseBonus && `Defense ${defenseBonus}%`,
        ].filter(Boolean).join("\n"));

        const enemiesLeft = waves.toSpawn + livingEnemies.length;
        const slowText = slowMs > 0 && `slow ${Math.ceil(slowMs / 1000)}s`;

        this.remaining.setText(
            enemiesLeft
                ? [`${enemiesLeft} left`, waves.cursed && "cursed", slowText].filter(Boolean).join(" - ")
                : ""
        );

        this.recolor(this.remaining, waves.cursed ? COLORS.purple : COLORS.dim);
        this.kills.setText(`Kills ${kills}`);

        const boss = livingEnemies.find((enemy) => enemy.isBoss);
        this.bossName.setText(boss ? boss.name : "");

        if (boss) {
            this.bar(
                graphics,
                this.cx - BOSS_HEALTH_WIDTH / 2,
                this.bottom - 15,
                BOSS_HEALTH_WIDTH,
                6,
                boss.health / boss.stats.health,
                0xd0342c
            );
        }

        const cameraView = cameras.main.worldView;
        for (const zombie of livingEnemies) {
            this.drawArrow(graphics, zombie.body.center, cameraView, 0xff5a4f);
        }

        const { door } = this.scene;
        if (door) {
            this.drawArrow(graphics, { x: door.x, y: door.y - 30 }, cameraView, 0xffcc4d);
        }

        const worldGraphics = this.worldBars.clear();

        for (const enemy of livingEnemies) {
            if (enemy.isBoss || enemy.health >= enemy.stats.health) continue;

            this.bar(
                worldGraphics,
                enemy.body.center.x - 10,
                enemy.body.top - 7,
                20,
                2,
                enemy.health / enemy.stats.health,
                0xd0342c
            );
        }

        // for (const enemy of enemies.getChildren()) {
        //     this.drawArrow(graphics, enemy, cameraView, COLORS.red);
        // }
    }

    drawArrow(graphics, { x, y }, view, color) {
        if (view.contains(x, y)) return;

        const arrowX = Phaser.Math.Clamp(
            x - view.left + this.left,
            this.left + 10,
            this.right - 10
        );
        const arrowY = Phaser.Math.Clamp(
            y - view.top + this.top,
            this.top + 46,
            this.bottom - 30
        );

        const angle = Phaser.Math.Angle.Between(view.centerX, view.centerY, x, y);
        const getPoint = (offset, radius) => [
            arrowX + Math.cos(angle + offset) * radius,
            arrowY + Math.sin(angle + offset) * radius,
        ];

        const trianglePoints = [
            ...getPoint(0, 9),
            ...getPoint(2.5, 6),
            ...getPoint(-2.5, 6),
        ];

        graphics.fillStyle(color, 1).lineStyle(1, 0x000000, 1);
        graphics.fillTriangle(...trianglePoints).strokeTriangle(...trianglePoints);

        // graphics.fillCircle(arrowX, arrowY, 4);
        // graphics.lineBetween(this.cx, this.cy, arrowX, arrowY);
    }
}
