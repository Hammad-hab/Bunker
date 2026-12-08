import Phaser from 'phaser';
import { Enemy } from '../objects/Enemy';

const ZOOM = 1;
const FILENAMES = [
  'Bonus',
  'Brick 01',
  'Brick 02',
  'Bridge Part 01',
  'Bridge Part 02',
  'Ground 01',
  'Ground 02',
  'Ground 03',
  'Ground 04',
  'Ground 05',
  'Ground 06',
  'Ground 07',
  'Ground 08',
  'Ground 09',
  'Ground 10',
  'Ground 11',
  'Ground 12',
  'Ground 13',
  'Ground Additional 01',
  'Ground Additional 02',
  'Ground Additional 03',
  'Ground Additional 04',
  'Ground Additional 05',
  'Ground Additional 06',
  'Ground Additional 07',
  'Ladder',
  'Spike',
  'Stone',
  'Wooden Barrel',
  'Wooden Box',
];

export class MainScene extends Phaser.Scene {
  constructor() {
    super('MainScene');
    this.lastGrounded = -1000;
    this.lastJumpPressed = -1000;
  }

  preload() {
    this.load.json('levelData', '/Map.json');

    FILENAMES.forEach((name, id) => {
      this.load.image(
        `tile-${id}`,
        `/Platformer/Plague_Town_2D_Platformer_Tileset_Platformer - ${name}.png`
      );
    });
    this.load.image(
      `bg-00`,
      `/bg00.png`
      );
    this.load.image(
      `bg-11`,
      `/bg11.png`
    );
    
  }

  create() {
    this.lastGrounded = -1000;
    this.lastJumpPressed = -1000;

    const data = this.cache.json.get('levelData');
    const tileset = data.tilesets[0];
    const layer = data.layers.find((l) => l.type === 'tilelayer');

    const tw = data.tilewidth;
    const th = data.tileheight;
    this.tileH = th;
    this.mapW = data.width * tw;
    this.mapH = data.height * th;

    const playerW = Math.round(th * 0.6);
    const playerH = Math.round(th * 0.9);
    this.moveSpeed = th * 7;
      this.jumpSpeed = th * 30; 
      
    const bgBack = this.textures.get('bg-00').getSourceImage();
    const bgFront = this.textures.get('bg-11').getSourceImage();
    
    const viewW = this.scale.width;
    const viewH = this.scale.height;
    
    this.layerBack = this.add.tileSprite(0, viewH - bgBack.height, viewW, bgBack.height, 'bg-00')
      .setOrigin(0, 0)
      .setScrollFactor(0)   // pinned to screen; parallax comes from tilePositionX
      .setDepth(-1000);
    
    this.layerFront = this.add.tileSprite(0, viewH - bgFront.height, viewW, bgFront.height, 'bg-11')
      .setOrigin(0, 0)
      .setScrollFactor(0)
          .setDepth(-999);
      

    this.physics.world.setBounds(0, 0, this.mapW, this.mapH);
    this.physics.world.setBoundsCollision(true, true, true, false); // can fall out the bottom
    this.physics.world.gravity.y = th * 35;
    this.solids = this.physics.add.staticGroup();
    this.spikes = this.physics.add.staticGroup();
    const columnTop = new Map()

    for (let i = 0; i < layer.data.length; i++) {
      const raw = layer.data[i];
      if (!raw) continue;

      const gid = raw & 0x1fffffff;
      const tileId = gid - tileset.firstgid;
      const key = `tile-${tileId}`;
      if (!this.textures.exists(key)) continue;

      const tileX = i % layer.width;
      const tileY = Math.floor(i / layer.width);
      const x = tileX * tw;
      const y = (tileY + 1) * th;
      const name = FILENAMES[tileId];

      if (name === 'Ladder') {
        this.add.image(x, y, key).setOrigin(0, 1);
        continue;
      }

      const group = name === 'Spike' ? this.spikes : this.solids;
      const tile = group.create(x, y, key).setOrigin(0, 1);
      tile.refreshBody();

      if (group === this.solids) {
        const top = y - tile.height;
        if (!columnTop.has(tileX) || top < columnTop.get(tileX)) columnTop.set(tileX, top);
      }
    }

    const cols = [...columnTop.keys()].sort((a, b) => a - b);
    if (cols.length) {
      const c = cols[Math.min(2, cols.length - 1)];
      this.spawn = { x: c * tw + tw / 2, y: columnTop.get(c) - playerH - 20 };
    } else {
      this.spawn = { x: 100, y: 100 };
    }

    if (true) {
      const g = this.make.graphics({ x: 0, y: 0 }, false);
      g.fillStyle(0x00aaff);
      g.fillRect(0, 0, playerW, playerH);
      g.fillStyle(0xffffff);
      g.fillRect(playerW * 0.55, playerH * 0.15, playerW * 0.3, playerH * 0.18);
      g.generateTexture('player', playerW, playerH);
      g.destroy();
    }

    this.player = this.physics.add.sprite(this.spawn.x, this.spawn.y, 'player');
    this.player.setCollideWorldBounds(true);
    this.enemy = new Enemy(this, 0, 0)

    this.physics.add.collider(this.player, this.solids);
    this.physics.add.collider(this.enemy, this.solids);
    this.physics.add.overlap(this.player, this.spikes, () => this.respawn());

    // ---- Camera ----
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.mapW, this.mapH);
    cam.setZoom(ZOOM);
    cam.startFollow(this.player, true, 0.1, 0.1);

      

    // ---- Input ----
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys('A,D,W,SPACE');
    
    
  }

  update() {
    if (!this.player) return;

    const body = this.player.body;
    const now = this.time.now;

    const left = this.cursors.left.isDown || this.keys.A.isDown;
    const right = this.cursors.right.isDown || this.keys.D.isDown;
    if (left && !right) {
      this.player.setVelocityX(-this.moveSpeed);
      this.player.setFlipX(true);
    } else if (right && !left) {
      this.player.setVelocityX(this.moveSpeed);
      this.player.setFlipX(false);
    } else {
      this.player.setVelocityX(0);
    }

    if (body.blocked.down || body.touching.down) this.lastGrounded = now;

    const jumpPressed =
      Phaser.Input.Keyboard.JustDown(this.cursors.up) ||
      Phaser.Input.Keyboard.JustDown(this.keys.W) ||
      Phaser.Input.Keyboard.JustDown(this.keys.SPACE);
    if (jumpPressed) this.lastJumpPressed = now;

    if (now - this.lastJumpPressed < 120 && now - this.lastGrounded < 100) {
      this.player.setVelocityY(-this.jumpSpeed);
      this.lastJumpPressed = -1000;
      this.lastGrounded = -1000;
    }

    const jumpReleased =
      Phaser.Input.Keyboard.JustUp(this.cursors.up) ||
      Phaser.Input.Keyboard.JustUp(this.keys.W) ||
      Phaser.Input.Keyboard.JustUp(this.keys.SPACE);
    if (jumpReleased && body.velocity.y < 0) {
      this.player.setVelocityY(body.velocity.y * 0.5);
    }

      if (this.player.y > this.mapH + this.tileH * 3) this.respawn();
      const scrollX = this.cameras.main.scrollX;
      this.layerBack.tilePositionX  = scrollX * 0.1;  // far: moves slowly
      this.layerFront.tilePositionX = scrollX * 0.3;  // nearer: moves faster
    this.enemy.update(this.cursors)
  }

  respawn() {
    this.player.setPosition(this.spawn.x, this.spawn.y);
    this.player.setVelocity(0, 0);
  }
}