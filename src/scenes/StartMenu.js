import Phaser from 'phaser';
import { COLORS, addMenu, getBest } from '../gameobjects/ui';
import { PERKS, getBadge } from '../objects/Badge';

// this is cleaner
const BG_KEYS = ['bg-00', 'bg-11', 'bg-22', 'bg-33', 'bg-44'];

export class StartMenu extends Phaser.Scene {
    constructor() {
        super('StartMenu');
    }

    preload(){
        // this.load.image(
        // `bg-00`,
        // `/bg-00.png`
        // );

        // this.load.image(
        // `bg-11`,
        // `/bg-11.png`
        // );
        // this.load.image(
        // `bg-22`,
        // `/bg-22.png`
        // );

        // this.load.image(
        // `bg-33`,
        // `/bg-33.png`
        // );

        // this.load.image(
        // `bg-44`,
        // `/bg-44.png`
        // );

        BG_KEYS.forEach(key => this.load.image(key, `/parallax/${key}.png`)); // NEW
        this.load.image('badge', '/badge.png');
    }

    create(){
        const { perk, pending } = getBadge();
        if (pending) return this.scene.start('BadgeScene', {}); // closed the game before picking

        const viewW = this.scale.width;
        const viewH = this.scale.height;

        // const bgBack = this.textures.get('bg-00').getSourceImage();
        // const bgFront = this.textures.get('bg-11').getSourceImage();

        // this.layerBack = this.add.tileSprite(0, viewH - bgBack.height - 50, viewW, bgBack.height, 'bg-00')
        //     .setOrigin(0, 0)
        //     .setScrollFactor(0)   // pinned to screen; parallax comes from tilePositionX
        //     .setDepth(-1000);
            
        // this.layerFront = this.add.tileSprite(0, viewH - bgFront.height, viewW, bgFront.height, 'bg-11')
        //     .setOrigin(0, 0)
        //     .setScrollFactor(0)
        //     .setDepth(-999);

         this.layers = BG_KEYS.map((key, i) => {
            //     const sourceH = this.textures.get(key).getSourceImage().height;
            const src = this.textures.get(key).getSourceImage();
            //     layer.setTileScale(viewH / sourceH);
            //     return layer;
            const scale = Math.ceil(viewH / src.height); // whole number
            const width = src.width * scale;
            //     const layer = this.add.tileSprite(0, viewH, viewW, viewH, key)
            //         .setOrigin(0, 1)
            //         .setScrollFactor(0)
            //         .setDepth(-1000 + i);
            const images = Array.from({ length: Math.ceil(viewW / width) + 1 }, (_, n) =>
                this.add.image(n * width, viewH, key)
                    .setOrigin(0, 1).setScale(scale).setDepth(-1000 + i));
            return { images, width, x: 0 };
        });

        
        //opacity layer
        this.add.rectangle(viewW/2,viewH/2,viewW,viewH, 0x0b0710,0.45); //adjust last param for opactiy

        const menu = addMenu(this);

        //title
        menu.addText(0, -190, 'Bunker', 96).setShadow(0, 4, '#000000', 0, true, true);
        menu.addText(0, -115, 'Survive. Gamble. Repeat.', 22, COLORS.red).setShadow(0, 2, '#000000', 0, true, true);

        //start button
        const start = () => this.scene.start('Level1', { run: null });//replace with levelname variable or something if we're doing levels
        menu.addButton(-45, 'Start Game (Enter)', start);
        this.input.keyboard.once('keydown-ENTER', start);

        const best = getBest();
        if (best.wave) menu.addText(0, 10, `Best: wave ${best.wave}, ${best.kills} kills`, 18, COLORS.gold);

        if (perk) {
            menu.addBadge(-212, -62, 80);
            menu.addText(-212, -8, PERKS[perk].label, 14, COLORS.gold);
        }

        const small = { fontSize: '16px', fixedWidth: 84, align: 'center', padding: { x: 4, y: 7 } };
        menu.addButton(-65, 'Settings', () => this.scene.start('SettingsScene', { back: 'StartMenu' }), small).setX(218);
        menu.addButton(-25, 'Credits', () => this.scene.start('CreditsScene'), small).setX(218);

        menu.addText(0, 261, 'Made by Freefall-studios', 14, COLORS.dim);

        //controls
        const controls = [
            ['A / D', 'Move'],
            ['W / Space', 'Jump'],
            ['W / S', 'Climb ladders'],
            ['Right click / E', 'Shoot'],
            ['E at a door', 'Go through'],
            ['Left click / Q', 'Melee'],
            ['R', 'Reload'],
            ['Esc / P', 'Pause'],
        ];
        menu.add(this.add.rectangle(0, 145, 420, 210, 0x000000, 0.55).setStrokeStyle(2, 0x5a1714));
        controls.forEach(([key, action], i) => {
            const rowY = 57 + i * 25;
            menu.addText(-190, rowY, key, 18, COLORS.gold).setOrigin(0, .5);
            menu.addText(190, rowY, action, 18).setOrigin(1, .5);
        });
    }

    //animated background
    update(time, delta){
        const dt = delta / 1000; //seconds

        // this.layerBack.tilePositionX += 5*dt;
        // this.layerFront.tilePositionX += 15*dt;

        this.layers?.forEach((layer, i) => {
            //     layer.tilePositionX += 5 * (i + 1) * dt / layer.tileScaleX;
            layer.x = (layer.x + 5 * (i + 1) * dt) % layer.width;
            layer.images.forEach((img, n) => img.x = Math.round(n * layer.width - layer.x));
        });
       
    }
}