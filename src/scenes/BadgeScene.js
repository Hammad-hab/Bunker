
import Phaser from "phaser";
import { COLORS, addMenu } from "../gameobjects/ui";
import { playSound } from "../gameobjects/Sfx";
import { PERKS, getBadge, getPerk, pickPerk } from "../objects/Badge";

// Handles the perk selection after earning a badge.
// GameOverScene opens this, or StartMenu if the last run was interrupted.
export class BadgeScene extends Phaser.Scene {
    constructor() {
        super("BadgeScene");
    }

    preload() {
        this.load.image("badge", "/badge.png");
    }

    create(data) {
        const { width, height } = this.scale;
        const { perk: previousPerk } = getBadge();

        this.add.rectangle(
            width / 2,
            height / 2,
            width,
            height,
            0x0b0710,
            0.7
        );

        const menu = addMenu(this);

        menu.addText(0, -235, "You earned the badge!", 42, COLORS.gold);

        const badgeImage = menu.addBadge(0, -125, 160);

        this.tweens.add({
            targets: badgeImage,
            scale: { from: 0, to: badgeImage.scale },
            duration: 500,
            ease: "Back.easeOut"
        });

        menu.addText(0, -25, "Pick one perk. You keep it in every game.", 20);

        const buttonStyle = {
            fontSize: "19px",
            fixedWidth: 248,
            align: "center",
            padding: { x: 4, y: 12 }
        };

        Object.entries(PERKS).forEach(([perkName, perkInfo], index) => {
            const selectPerk = () => this.pick(perkName, data);

            menu.addButton(
                30 + Math.floor(index / 2) * 60,
                `${index + 1}) ${perkInfo.label}`,
                selectPerk,
                buttonStyle
            ).setX(index % 2 ? 128 : -128);

            const keyName = ["ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX"][index];

            this.input.keyboard.once(`keydown-${keyName}`, selectPerk);
        });

        if (previousPerk) {
            menu.addText(
                0,
                205,
                `Replaces your ${PERKS[previousPerk].label}`,
                18,
                COLORS.dim
            );
        }

        if (this.cache.audio.exists("prize")) {
            playSound(this, "prize", { volume: 0.5 });
        }

        // Maybe show the previous perk's icon here later.
        // menu.addText(0, 250, "Choose carefully", 16);
    }

    pick(perkName, data) {
        pickPerk(perkName);

        // If the player continues the same run, apply the new perk immediately.
        const { health, ammo } = getPerk();
        const currentPlayer = data.run?.player;

        if (currentPlayer) {
            currentPlayer.health += health;
            currentPlayer.reserve += ammo;
        }

        this.scene.start(data.run ? "GameOverScene" : "StartMenu", data);
    }
}
