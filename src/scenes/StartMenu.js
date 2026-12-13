import Phaser from 'phaser';
import { FONT, COLORS, addButton, getBest } from '../gameobjects/ui';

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
    }

    create(){
        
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

        const x = viewW / 2;
        const y = viewH / 2;
        const text = (dy, message, size, color = COLORS.text) =>
            this.add.text(x, y + dy, message, { fontFamily: FONT, fontSize: `${size}px`, color })
                .setOrigin(.5)
                .setShadow(0, 4, '#000000', 0, true, true);

        //title
        text(-190, 'Bunker', 96);
        text(-115, 'Survive. Gamble. Repeat.', 22, COLORS.red);

        //start button
        const start = () => this.scene.start('Level1');//replace with levelname variable or something if we're doing levels
        addButton(this, x, y - 45, 'Start Game (Enter)', start);
        this.input.keyboard.once('keydown-ENTER', start);

        const best = getBest();
        if (best.wave) text(10, `Best: wave ${best.wave}, ${best.kills} kills`, 18, COLORS.gold);

        //controls
        const controls = [
            ['A / D', 'Move'],
            ['W / Space', 'Jump'],
            ['Right click / E', 'Shoot'],
            ['Left click / Q', 'Melee'],
            ['R', 'Reload'],
            ['Esc / P', 'Pause'],
        ];
        this.add.rectangle(x, y + 135, 420, 190, 0x000000, 0.55).setStrokeStyle(2, 0x5a1714);
        controls.forEach(([key, action], i) => {
            const rowY = y + 65 + i * 28;
            const style = { fontFamily: FONT, fontSize: '18px' };
            this.add.text(x - 190, rowY, key, { ...style, color: COLORS.gold }).setOrigin(0, .5);
            this.add.text(x + 190, rowY, action, { ...style, color: COLORS.text }).setOrigin(1, .5);
        });
    }

    //animated background
    update(time, delta){
        const dt = delta / 1000; //seconds

        // this.layerBack.tilePositionX += 5*dt;
        // this.layerFront.tilePositionX += 15*dt;

        this.layers.forEach((layer, i) => {
            //     layer.tilePositionX += 5 * (i + 1) * dt / layer.tileScaleX;
            layer.x = (layer.x + 5 * (i + 1) * dt) % layer.width;
            layer.images.forEach((img, n) => img.x = Math.round(n * layer.width - layer.x));
        });
       
    }
}