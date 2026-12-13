import Phaser from "phaser";
import { COLORS, addMenu } from "../gameobjects/ui";
import { settings, changeSetting } from "../settings";
import { blip } from "../gameobjects/Sfx";

const BAR_W = 180;
const LABEL_X = -245;
const CONTROL_X = -30;

// Opened from the main menu, or from the pause menu on top of the level.
// back: the scene to return to. level: the paused level, if there is one.
export class SettingsScene extends Phaser.Scene {
    constructor() {
        super("SettingsScene");
    }

    create({ back = "StartMenu", level }) {
        const { width, height } = this.scale;
        this.add.rectangle(width / 2, height / 2, width, height, 0x0b0710, 0.75);
        this.menu = addMenu(this);
        this.menu.addText(0, -200, "Settings", 56);

        // The level's music is paused with it. Play it here, to hear what changes.
        const sfx = level && this.scene.get(level).sfx;
        sfx?.music?.resume();
        const changed = () => sfx?.updateMusic();

        this.addToggle(-125, "Music", () => settings.music, (on) => {
            changeSetting("music", on);
            changed();
        });
        this.addSlider(-70, "Music volume", "musicVolume", changed);
        this.addSlider(-15, "Effects volume", "sfxVolume", () => blip(this, 1200, 0.05, 0.25));
        this.addToggle(40, "Screen shake", () => settings.shake, (on) => changeSetting("shake", on));

        const fullscreen = this.addToggle(95, "Fullscreen", () => this.scale.isFullscreen, (on) =>
            on ? this.scale.startFullscreen() : this.scale.stopFullscreen(),
        );
        // Esc also leaves fullscreen, without using the button
        const events = [Phaser.Scale.Events.ENTER_FULLSCREEN, Phaser.Scale.Events.LEAVE_FULLSCREEN];
        events.forEach((event) => this.scale.on(event, fullscreen));
        this.events.once("shutdown", () => events.forEach((event) => this.scale.off(event, fullscreen)));

        const close = () => {
            sfx?.music?.pause();
            this.scene.start(back, { level });
        };
        this.menu.addButton(180, "Back (Esc)", close);
        this.input.keyboard.once("keydown-ESC", close);
    }

    // Returns a function that shows the current value again
    addToggle(y, label, get, set) {
        this.menu.addText(LABEL_X, y, label, 24).setOrigin(0, 0.5);
        const button = this.menu.addButton(y, "", () => {
            set(!get());
            show();
        }, { fontSize: "20px", fixedWidth: 80, align: "center", padding: { x: 4, y: 8 } });
        button.setX(CONTROL_X + 40);
        const show = () => button.setText(get() ? "On" : "Off");
        show();
        return show;
    }

    // Bar to click or drag, in steps of 10%
    addSlider(y, label, name, onChange) {
        const left = CONTROL_X;
        this.menu.addText(LABEL_X, y, label, 24).setOrigin(0, 0.5);
        const track = this.add.rectangle(left, y, BAR_W, 14, 0x000000, 0.6).setOrigin(0, 0.5).setStrokeStyle(2, 0x5a1714);
        const fill = this.add.rectangle(left, y, BAR_W, 10, 0xffcc4d).setOrigin(0, 0.5);
        // taller than the bar, so it's easy to hit
        const area = this.add.rectangle(left - 10, y, BAR_W + 20, 40, 0, 0).setOrigin(0, 0.5).setInteractive({ useHandCursor: true });
        this.menu.add([track, fill, area]);
        const percent = this.menu.addText(left + BAR_W + 12, y, "", 18, COLORS.gold).setOrigin(0, 0.5);

        const show = () => {
            fill.setDisplaySize(BAR_W * settings[name], 10).setVisible(settings[name] > 0);
            percent.setText(`${Math.round(settings[name] * 100)}%`);
        };
        const drag = (pointer) => {
            const x = (pointer.x - this.menu.x) / this.menu.scale - left;
            const value = Math.round(Phaser.Math.Clamp(x / BAR_W, 0, 1) * 10) / 10;
            if (value === settings[name]) return;
            changeSetting(name, value);
            show();
            onChange();
        };
        // once grabbed, the mouse can leave the bar
        area.on("pointerdown", (pointer) => {
            drag(pointer);
            this.input.on("pointermove", drag);
            this.input.once("pointerup", () => this.input.off("pointermove", drag));
            this.input.once("pointerupoutside", () => this.input.off("pointermove", drag));
        });
        show();
    }
}
