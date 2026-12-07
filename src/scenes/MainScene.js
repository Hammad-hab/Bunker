import Phaser from 'phaser';

const WORLD_W = 2400;
const WORLD_H = 600;
const SPAWN = { x: 80, y: 480 };

export class MainScene extends Phaser.Scene {
  constructor() {
    super('MainScene');
    this.score = 0;
    this.won = false;
    this.lastGrounded = -1000;
    this.lastJumpPressed = -1000;
  }

  create() {
    this.score = 0;
    this.won = false;
    this.lastGrounded = -1000;
    this.lastJumpPressed = -1000;
    this.cameras.main.setBackgroundColor('#20202a');

    this.makeTextures();

    // World & camera
    this.physics.world.setBounds(0, 0, WORLD_W, WORLD_H);
    this.physics.world.setBoundsCollision(true, true, true, false); // let player fall out the bottom
    this.cameras.main.setBounds(0, 0, WORLD_W, WORLD_H);

    // Level
    this.platforms = this.physics.add.staticGroup();
    this.buildLevel();

    // Player
    this.player = this.physics.add.sprite(SPAWN.x, SPAWN.y, 'player');
    this.player.setCollideWorldBounds(true);
    this.cameras.main.startFollow(this.player, true, 0.1, 0.1);

    // Coins
    this.coins = this.physics.add.group({ allowGravity: false, immovable: true });
    const coinSpots = [
      [330, 410], [370, 410], [550, 320], [590, 320],
      [970, 390], [1170, 290], [1210, 290],
      [1420, 380], [1720, 400], [1920, 300], [1960, 300], [2170, 390],
    ];
    for (const [x, y] of coinSpots) this.coins.create(x, y, 'coin');

    // Enemies
    this.enemies = this.physics.add.group();
    this.spawnEnemy(950, 540, 880, 1250);
    this.spawnEnemy(1650, 540, 1560, 1800);
    this.spawnEnemy(2000, 540, 1900, 2300);
    this.spawnEnemy(1900, 300, 1860, 1990);

    // Goal flag
    const flag = this.physics.add.staticImage(2340, 536, 'flag');
    this.physics.add.overlap(this.player, flag, () => this.win());

    // Collisions
    this.physics.add.collider(this.player, this.platforms);
    this.physics.add.collider(this.enemies, this.platforms);
    this.physics.add.overlap(this.player, this.coins, (_p, coin) => {
      coin.destroy();
      this.score += 10;
      this.updateHud();
    });
    this.physics.add.overlap(this.player, this.enemies, (_p, enemy) => {
      this.onEnemyTouch(enemy);
    });

    // Input
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys('A,D,W,SPACE');

    // HUD
    this.scoreText = this.add
      .text(16, 16, '', { fontFamily: 'monospace', fontSize: '20px', color: '#ffffff' })
      .setScrollFactor(0)
      .setDepth(10);
    this.updateHud();
    this.add
      .text(16, 44, 'Arrows / WASD to move, Up / W / Space to jump. Stomp enemies!', {
        fontFamily: 'monospace',
        fontSize: '14px',
        color: '#aaaaaa',
      })
      .setScrollFactor(0)
      .setDepth(10);
  }

  update() {
    const body = this.player.body;
    const now = this.time.now;
    const speed = 220;

    // Horizontal movement
    const left = this.cursors.left.isDown || this.keys.A.isDown;
    const right = this.cursors.right.isDown || this.keys.D.isDown;
    if (left && !right) {
      this.player.setVelocityX(-speed);
      this.player.setFlipX(true);
    } else if (right && !left) {
      this.player.setVelocityX(speed);
      this.player.setFlipX(false);
    } else {
      this.player.setVelocityX(0);
    }

    // Jumping: coyote time + jump buffering + variable height
    if (body.blocked.down || body.touching.down) this.lastGrounded = now;

    const jumpPressed =
      Phaser.Input.Keyboard.JustDown(this.cursors.up) ||
      Phaser.Input.Keyboard.JustDown(this.keys.W) ||
      Phaser.Input.Keyboard.JustDown(this.keys.SPACE);
    if (jumpPressed) this.lastJumpPressed = now;

    if (now - this.lastJumpPressed < 120 && now - this.lastGrounded < 100) {
      this.player.setVelocityY(-620); // ~175px jump height
      this.lastJumpPressed = -1000;
      this.lastGrounded = -1000;
    }

    // Short hop: cut the jump in half when the key is released while rising
    const jumpReleased =
      Phaser.Input.Keyboard.JustUp(this.cursors.up) ||
      Phaser.Input.Keyboard.JustUp(this.keys.W) ||
      Phaser.Input.Keyboard.JustUp(this.keys.SPACE);
    if (jumpReleased && body.velocity.y < 0) {
      this.player.setVelocityY(body.velocity.y * 0.5);
    }

    // Enemy patrol
    for (const e of this.enemies.getChildren()) {
      const minX = e.getData('minX');
      const maxX = e.getData('maxX');
      if (e.x <= minX) e.setVelocityX(70);
      else if (e.x >= maxX) e.setVelocityX(-70);
      e.setFlipX(e.body.velocity.x < 0);
    }

    // Fell into a pit
    if (this.player.y > WORLD_H + 80) this.respawn();
  }

  // ---------- helpers ----------

  makeTextures() {
    const g = this.make.graphics({ x: 0, y: 0 }, false);

    // Player (blue box with eyes)
    g.fillStyle(0x00aaff);
    g.fillRect(0, 0, 28, 40);
    g.fillStyle(0xffffff);
    g.fillRect(16, 8, 8, 8);
    g.fillStyle(0x000000);
    g.fillRect(20, 10, 4, 4);
    g.generateTexture('player', 28, 40);

    // Tile (brown with grass top)
    g.clear();
    g.fillStyle(0x6b4a2b);
    g.fillRect(0, 0, 32, 32);
    g.fillStyle(0x4caf50);
    g.fillRect(0, 0, 32, 8);
    g.generateTexture('tile', 32, 32);

    // Coin
    g.clear();
    g.fillStyle(0xffd700);
    g.fillCircle(8, 8, 8);
    g.fillStyle(0xffec80);
    g.fillCircle(6, 6, 3);
    g.generateTexture('coin', 16, 16);

    // Enemy (red blob)
    g.clear();
    g.fillStyle(0xe53935);
    g.fillRect(0, 6, 32, 24);
    g.fillRect(4, 0, 24, 8);
    g.fillStyle(0xffffff);
    g.fillRect(18, 8, 8, 8);
    g.fillStyle(0x000000);
    g.fillRect(22, 10, 4, 4);
    g.generateTexture('enemy', 32, 30);

    // Goal flag
    g.clear();
    g.fillStyle(0xcccccc);
    g.fillRect(0, 0, 6, 64);
    g.fillStyle(0xffeb3b);
    g.fillTriangle(6, 0, 34, 12, 6, 24);
    g.generateTexture('flag', 34, 64);

    g.destroy();
  }

  addPlatform(x, y, w, h = 32) {
    const p = this.platforms.create(x + w / 2, y + h / 2, 'tile');
    p.setDisplaySize(w, h);
    p.refreshBody();
  }

  buildLevel() {
    // Ground with two pits
    this.addPlatform(0, 568, 600);
    this.addPlatform(760, 568, 540);
    this.addPlatform(1500, 568, 900);

    // Floating platforms
    this.addPlatform(250, 450, 160, 24);
    this.addPlatform(480, 360, 140, 24);
    this.addPlatform(640, 460, 100, 24); // helps cross first pit
    this.addPlatform(900, 430, 140, 24);
    this.addPlatform(1100, 330, 140, 24);
    this.addPlatform(1350, 420, 120, 24); // helps cross second pit
    this.addPlatform(1650, 440, 160, 24);
    this.addPlatform(1860, 330, 140, 24);
    this.addPlatform(2100, 430, 140, 24);
  }

  spawnEnemy(x, y, minX, maxX) {
    const e = this.enemies.create(x, y, 'enemy');
    e.setData('minX', minX);
    e.setData('maxX', maxX);
    e.setVelocityX(70);
    e.setCollideWorldBounds(true);
  }

  onEnemyTouch(enemy) {
    if (this.won) return;
    const pBody = this.player.body;
    const eBody = enemy.body;
    const stomped = pBody.velocity.y > 0 && pBody.bottom < eBody.center.y + 6;

    if (stomped) {
      enemy.destroy();
      this.player.setVelocityY(-320);
      this.score += 25;
      this.updateHud();
    } else {
      this.cameras.main.shake(120, 0.01);
      this.cameras.main.flash(200, 255, 40, 40);
      this.score = Math.max(0, this.score - 10);
      this.updateHud();
      this.respawn();
    }
  }

  respawn() {
    this.player.setPosition(SPAWN.x, SPAWN.y);
    this.player.setVelocity(0, 0);
  }

  win() {
    if (this.won) return;
    this.won = true;
    this.player.setVelocity(0, 0);
    this.add
      .text(400, 280, `You win!\nScore: ${this.score}`, {
        fontFamily: 'monospace',
        fontSize: '48px',
        color: '#ffffff',
        align: 'center',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(20);
    this.time.delayedCall(2500, () => this.scene.restart());
  }

  updateHud() {
    this.scoreText.setText(`Score: ${this.score}`);
  }
}
