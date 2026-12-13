import Phaser from "phaser";
import { COLORS, addMenu } from "../gameobjects/ui";

const TEAM = "Freefall-studios";
const MEMBERS = ["Ghulam Hussain Khan", "Hammad Ali Butt", "Bryan"];

// [what, who, where to find it]. CREDITS.md has the licences, keep both up to date.
const CREDITS = {
    Art: [
        ["Zombies, The Tengu", "CraftPix", "https://craftpix.net"],
        ["The Executioner", "Kronovi-, itch.io", "https://darkpixel-kronovi.itch.io/undead-executioner"],
        ["The Demon (CC BY 4.0, edited)", "chierit, itch.io", "https://chierit.itch.io/boss-demon-slime"],
        ["Player, city and arena", "CraftPix and itch.io", "https://craftpix.net"],
    ],
    "Sounds, from Pixabay": [
        ["Shotgun, player death", "Universfield", "https://pixabay.com/sound-effects/"],
        ["Zombie scream", "DRAGON-STUDIO", "https://pixabay.com/sound-effects/"],
        ["Zombie bite and death, hurt", "freesound_community", "https://pixabay.com/sound-effects/"],
        ["Prize", "vadim_makes_sound", "https://pixabay.com/sound-effects/"],
    ],
    "And also": [
        ["Footsteps", "Kenney", "https://kenney.nl/assets/impact-sounds"],
        ["Blade Runner Screenplay font", "Gary Stephens", "https://www.dafont.com/bladerunnerscreenplay.font"],
        ["Made with", "Phaser", "https://phaser.io"],
    ],
};

export class CreditsScene extends Phaser.Scene {
    constructor() {
        super("CreditsScene");
    }

    create() {
        const { width, height } = this.scale;
        this.add.rectangle(width / 2, height / 2, width, height, 0x0b0710, 0.75);
        const menu = addMenu(this);
        menu.addText(0, -235, "Credits", 42);
        menu.addText(0, -196, `Made by team ${TEAM}`, 22, COLORS.gold);
        menu.addText(0, -170, MEMBERS.join(", "), 18);

        let y = -134;
        for (const [title, rows] of Object.entries(CREDITS)) {
            menu.addText(0, y, title, 20, COLORS.red);
            y += 23;
            for (const [what, who, url] of rows) {
                menu.addText(-245, y, what, 16).setOrigin(0, 0.5);
                const link = menu.addText(245, y, who, 16, COLORS.gold).setOrigin(1, 0.5).setInteractive({ useHandCursor: true });
                link.on("pointerover", () => link.setColor(COLORS.text));
                link.on("pointerout", () => link.setColor(COLORS.gold));
                link.on("pointerup", () => window.open(url, "_blank", "noopener"));
                y += 20;
            }
            y += 10;
        }

        const close = () => this.scene.start("StartMenu");
        menu.addButton(225, "Back (Esc)", close);
        this.input.keyboard.once("keydown-ESC", close);
    }
}
