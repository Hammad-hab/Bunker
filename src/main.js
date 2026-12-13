import { Game } from "phaser";
import { Preloader } from "./preloader";
import { StartMenu } from "./scenes/StartMenu";
import { SplashScene } from "./scenes/SplashScene";
import { Player } from "./objects/Player";
import { Level1 } from "./scenes/Lvl1";
import { Arena } from "./scenes/Arena";
import { PauseScene } from "./scenes/PauseScene";
import { GameOverScene } from "./scenes/GameOverScene";
import { BadgeScene } from "./scenes/BadgeScene";
import { SettingsScene } from "./scenes/SettingsScene";
import { CreditsScene } from "./scenes/CreditsScene";

// More information about config: https://newdocs.phaser.io/docs/3.70.0/Phaser.Types.Core.GameConfig
const config = {
    type: Phaser.AUTO,
    parent: "phaser-container",
    width: window.innerWidth,
    height: window.innerHeight,
    backgroundColor: "#1c172e",
    pixelArt: true,
    roundPixel: false,
    max: {
        width: window.innerWidth,
        height: window.innerHeight,
    },
    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH
    },
    physics: {
        default: "arcade",
        arcade: {
            gravity: { y: 0 },
             debug: false
        }
    },
    scene: [
        Preloader,
        StartMenu,
        Level1,
        Arena,
        PauseScene,
        GameOverScene,
        BadgeScene,
        SettingsScene,
        CreditsScene,
        // SplashScene,
    ]
};

new Game(config);