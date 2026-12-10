import Phaser from 'phaser';

export class StartMenu extends Phaser.Scene {
    constructor() {
        super('StartMenu');
    }

    preload(){
        this.load.image(
        `bg-00`,
        `/bg00.png`
        );

        this.load.image(
        `bg-11`,
        `/bg11.png`
        );
    }

    create(){
        
        const viewW = this.scale.width;
        const viewH = this.scale.height;

        const bgBack = this.textures.get('bg-00').getSourceImage();
        const bgFront = this.textures.get('bg-11').getSourceImage();

        this.layerBack = this.add.tileSprite(0, viewH - bgBack.height, viewW, bgBack.height, 'bg-00')
            .setOrigin(0, 0)
            .setScrollFactor(0)   // pinned to screen; parallax comes from tilePositionX
            .setDepth(-1000);
            
        this.layerFront = this.add.tileSprite(0, viewH - bgFront.height, viewW, bgFront.height, 'bg-11')
            .setOrigin(0, 0)
            .setScrollFactor(0)
            .setDepth(-999);

        
        //opacity layer
        this.add.rectangle(viewW/2,viewH/2,viewW,viewH, 0x000000,0.2); //adjust last param for opactiy


        //title
        this.add.text(viewW/2,viewH/2,'Bunker',{fontSize:'64px',fill:'#ffffff', stroke:'#000000',strokeThickness:6})
            .setOrigin(.5,.5)
            .setDepth(1);
        
        //start button
        const startButton = this.add.text(viewW/2, viewH/2 + 100, 'Start Game',
            {
                fontSize: '32px', fontStyle: 'bold', color:'#ffffff', backgroundColor:'#333333'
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
            this.scene.start('MainScene');//replace with levelname variable or something if we're doing levels
        });
    }

    //animated background
    update(time, delta){
        const dt = delta / 1000; //seconds

        this.layerBack.tilePositionX += 5*dt;
        this.layerFront.tilePositionX += 15*dt;
    }
}