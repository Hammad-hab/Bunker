import Phaser from 'phaser';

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
        this.add.rectangle(viewW/2,viewH/2,viewW,viewH, 0x000000,0.2); //adjust last param for opactiy


        //title
        this.add.text(viewW/2,viewH/2 - 50,'Bunker',{fontSize:'86px',fill:'#ffffff', fontFamily: "russianfaded"})
            .setOrigin(.5,.5)
            .setDepth(1);
        
        //start button
        const startButton = this.add.text(viewW/2, viewH/2 + 50, 'Start Game',
            {
                fontSize: '32px', fontStyle: 'bold', color:'#ffffff', backgroundColor:'#333333', fontFamily: "russianfaded"
            })
            .setOrigin(.5,.5)
            .setDepth(1)
            .setInteractive({useHandCursor:true})

        //effect on hover
        startButton.on('pointerover',()=>{
            startButton.setStyle({color:'#555555'});
        });

        startButton.on('pointerout',()=>{
            startButton.setStyle({color:'#ffffff'});
        });

        //logic
        startButton.on('pointerdown',()=>{
            this.scene.start('Level1');//replace with levelname variable or something if we're doing levels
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