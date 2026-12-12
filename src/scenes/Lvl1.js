import { BaseLevel } from "./BaseLevel";
import { Enemy } from "../objects/Enemy";
import { Player } from "../objects/Player";
import { Parallax } from "../objects/Parallax";
import {weaponSystem} from '../systems/WeaponSystem.js'; // NEW

const ZOOM = 1;
const BG_KEYS = ['bg-00', 'bg-11', 'bg-22', 'bg-33', 'bg-44'];

export class Level1 extends BaseLevel {
    constructor() {
        super("Level1", { mapUrl: "/Map.json" });
    }

    preloadExtra() {
        // this.load.image("bg-00", "/bg00.png");
        // this.load.image("bg-11", "/bg11.png");
        BG_KEYS.forEach(key => this.load.image(key, `/${key}.png`));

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
        
        
        this.load.spritesheet('Jump', '/placeholders/Jump.png', {
            frameWidth: 128,
            frameHeight: 128
        })
        this.load.spritesheet('makarov','weapons/makarov.png',{
            frameWidth: 128,
            frameHeight: 88
        });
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
        const playerW = Math.round(th * 0.6);
        const playerH = Math.round(th * 0.9);
        this.moveSpeed = th * 7;
        this.jumpSpeed = th * 20;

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
            weaponName: 'makarov'
        });
        this.ammoText = this.add.text(20, 50, '', {
            fontSize: '24px',
            fill: 0xffffff,
            backroundColor: '#000000'
        }).setScrollFactor(0)
        this.healthText = this.add.text(20,20,'',{
            fontSize:'24px',
            fill:0xffffff,
            backroundColor:'#000000'
        }).setScrollFactor(0)
        this.events.on('playerHealthChanged',() => {
            this.healthText.setText(
                `Health: ${this.player.health}/${this.player.maxHealth}`
            );
        });
        this.events.emit('playerHealthChanged');
        this.enemy = new Enemy(this, 600, 0);
        this.enemyHealthBar=this.add.rectangle(this.enemy.x,this.enemy.y-50,100,10,0xff0000).setOrigin(0.5,0.5).setDepth(10);
        this.enemyFillHealthBar=this.add.rectangle(this.enemy.x,this.enemy.y-50,100,10,0x00ff00).setOrigin(0.5,0.5).setDepth(11);

        this.physics.add.collider(this.player, this.solids);
        this.physics.add.collider(this.enemy, this.solids);
        this.physics.add.overlap(this.player, this.spikes, () =>
            this.player.takeDamage(this.player.health),
        );
        this.physics.add.overlap(this.enemy, this.spikes, () => {
            this.enemy.takeDamage(this.enemy.health); // instant death
        });

        const cam = this.cameras.main;
        cam.setBounds(0, 0, this.mapW, this.mapH);
        cam.setZoom(ZOOM);
        cam.startFollow(this.player, true, 0.1, 0.1);

        this.cursors = this.input.keyboard.createCursorKeys();
        this.keys = this.input.keyboard.addKeys("A,D,W,SPACE");
    }

    updateLevel() {
        if (!this.player) return;
        const weapon = this.player.weaponSystem.weapon;
        this.ammoText.setText(`Ammo: ${weapon.ammo}/${weapon.maxAmmo}`);

        this.player.update(this.cursors, this.time);
        // this.enemy.update(this.cursors, this.time, this.player);
        if (this.enemy.active) this.enemy.update(this.cursors, this.time, this.player);
        if(this.enemy.active){
            const ratio = Phaser.Math.Clamp(this.enemy.health / this.enemy.maxHealth, 0, 1);
            const x = this.enemy.x-25;
            const y = this.enemy.y-48;

            this.enemyHealthBar.setPosition(x,y);
            this.enemyFillHealthBar.setPosition(x,y).setDisplaySize(50*ratio,6);
        }else{
            this.enemyHealthBar.setVisible(false);
            this.enemyFillHealthBar.setVisible(false);
        }
        this.parallax.update();
        
    }

    //moved to baselevel
    /*respawn() {
        this.player.setPosition(this.spawn.x, this.spawn.y);
        this.player.setVelocity(0, 0);
    }*/ 
}