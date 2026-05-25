class GameScene extends Phaser.Scene {
    constructor() {
        super('GameScene');
    }

    preload() {
        const colors = ['blue', 'green', 'pink', 'purple', 'red', 'yellow'];
        const shapes = ['circle', 'rhombus', 'square'];
        colors.forEach(color => {
            shapes.forEach(shape => {
                this.load.image(`${color}_body_${shape}`, `assets/${color}_body_${shape}.png`);
            });
        });
        [
            'face_smile_open_eye', 'face_smile_open_eye_2', 'face_smile_open_eye_3',
            'face_smile_closed_eye',
            'face_frown_open_eye', 'face_frown_open_eye_2',
            'face_frown_closed_eye', 'face_frown_closed_eye_2',
            'face_grimace_open_eye'
        ].forEach(key => this.load.image(key, `assets/${key}.png`));
    }

    create() {
        this.score = 0;
        this.timeLeft = 120;
        this.combo = 0;
        this.bestCombo = 0;
        this.correctClicks = 0;
        this.wrongClicks = 0;
        this.faceObjects = [];
        this.gameOver = false;
        this.FACE_COUNT = 12;
        this.UI_HEIGHT = 100;
        this.speedMultiplier = 1;

        this.colorOptions = [
            { key: 'purple', label: 'Purple', hex: '#9b59b6' },
            { key: 'pink', label: 'Pink', hex: '#e91e8e' },
            { key: 'blue', label: 'Blue', hex: '#2980b9' },
            { key: 'yellow', label: 'Yellow', hex: '#d4ac0d' },
            { key: 'red', label: 'Red', hex: '#c0392b' },
            { key: 'green', label: 'Green', hex: '#27ae60' },
        ];

        this.faceCategories = [
            { category: 'smile_open', label: 'Smile with Eyes Open', keys: ['face_smile_open_eye', 'face_smile_open_eye_2', 'face_smile_open_eye_3'] },
            { category: 'smile_closed', label: 'Smile with Eyes Closed', keys: ['face_smile_closed_eye'] },
            { category: 'frown_open', label: 'Frown with Eyes Open', keys: ['face_frown_open_eye', 'face_frown_open_eye_2'] },
            { category: 'frown_closed', label: 'Frown with Eyes Closed', keys: ['face_frown_closed_eye', 'face_frown_closed_eye_2'] },
            { category: 'grimace_open', label: 'Grimace with Eyes Open', keys: ['face_grimace_open_eye'] },
        ];

        this.bodyShapes = ['circle', 'rhombus', 'square'];

        this.createUI();
        this.generateCriteria();

        for (let i = 0; i < this.FACE_COUNT; i++) {
            this.spawnFace();
        }

        this.faceObjects.forEach((f, i) => {
            f.age = Phaser.Math.Between(0, f.lifespan - 1000);
        });

        this.timerEvent = this.time.addEvent({
            delay: 1000,
            callback: this.tick,
            callbackScope: this,
            loop: true
        });

        this.criteriaTimer = this.time.addEvent({
            delay: 15000,
            callback: this.changeCriteria,
            callbackScope: this,
            loop: true
        });

        const hint = this.add.text(400, this.UI_HEIGHT + 20, 'Click the faces that match the criteria above!', {
            fontSize: '16px', fontFamily: 'Arial', color: '#7f8c8d', fontStyle: 'italic'
        }).setOrigin(0.5, 0).setDepth(50);

        this.time.delayedCall(5000, () => {
            this.tweens.add({
                targets: hint,
                alpha: 0,
                duration: 1000,
                onComplete: () => hint.destroy()
            });
        });
    }

    createUI() {
        this.add.rectangle(400, this.UI_HEIGHT / 2, 800, this.UI_HEIGHT, 0xf5f5f5, 0.92).setDepth(100);
        this.add.rectangle(400, this.UI_HEIGHT, 800, 2, 0xbdc3c7).setDepth(100);

        this.scoreText = this.add.text(400, 10, 'Score: 0', {
            fontSize: '32px', fontFamily: 'Arial', color: '#2c3e50', fontStyle: 'bold'
        }).setOrigin(0.5, 0).setDepth(101);

        this.criteriaText = this.add.text(400, 50, '', {
            fontSize: '20px', fontFamily: 'Arial', fontStyle: 'bold'
        }).setOrigin(0.5, 0).setDepth(101);

        this.updateCriteriaText();

        this.timerText = this.add.text(780, 15, '2:00', {
            fontSize: '26px', fontFamily: 'Arial', color: '#2c3e50', fontStyle: 'bold'
        }).setOrigin(1, 0).setDepth(101);

        this.comboText = this.add.text(20, 15, '', {
            fontSize: '20px', fontFamily: 'Arial', color: '#e67e22', fontStyle: 'bold'
        }).setDepth(101);

        this.announcementText = this.add.text(400, this.UI_HEIGHT + 40, '', {
            fontSize: '32px', fontFamily: 'Arial', color: '#e74c3c', fontStyle: 'bold',
            stroke: '#ffffff', strokeThickness: 4
        }).setOrigin(0.5).setAlpha(0).setDepth(101);
    }

    generateCriteria() {
        this.criteria = {
            color: Phaser.Utils.Array.GetRandom(this.colorOptions),
            face: Phaser.Utils.Array.GetRandom(this.faceCategories)
        };
        this.updateCriteriaText();
    }

    updateCriteriaText() {
        if (!this.criteria || !this.criteriaText) return;
        this.criteriaText.setText(`Find: ${this.criteria.color.label} with ${this.criteria.face.label}`);
        this.criteriaText.setColor(this.criteria.color.hex);
    }

    changeCriteria() {
        if (this.gameOver) return;
        this.generateCriteria();
        this.ensureMatchingFaces();

        this.tweens.add({
            targets: this.criteriaText,
            scaleX: 1.2, scaleY: 1.2, duration: 100, yoyo: true
        });

        this.announcementText.setText('NEW CRITERIA!');
        this.announcementText.setAlpha(1).setY(this.UI_HEIGHT + 40);
        this.tweens.add({
            targets: this.announcementText,
            alpha: 0, y: this.UI_HEIGHT + 10, duration: 1500, ease: 'Power2'
        });
    }

    matchesCriteria(faceObj) {
        return faceObj.colorOption.key === this.criteria.color.key
            && faceObj.faceCategory.category === this.criteria.face.category;
    }

    ensureMatchingFaces() {
        const matchCount = this.faceObjects.filter(f => !f.cycling && this.matchesCriteria(f)).length;
        const needed = 2 - matchCount;
        if (needed <= 0) return;

        const nonMatching = this.faceObjects.filter(f => !f.cycling && !f.removed && !this.matchesCriteria(f));
        Phaser.Utils.Array.Shuffle(nonMatching);

        for (let i = 0; i < needed && i < nonMatching.length; i++) {
            this.convertFaceToMatch(nonMatching[i]);
        }
    }

    convertFaceToMatch(faceObj) {
        if (faceObj.cycling || faceObj.removed) return;
        const newFaceKey = Phaser.Utils.Array.GetRandom(this.criteria.face.keys);
        const shape = Phaser.Utils.Array.GetRandom(this.bodyShapes);
        const newBodyKey = `${this.criteria.color.key}_body_${shape}`;

        faceObj.body.setTexture(newBodyKey);
        faceObj.face.setTexture(newFaceKey);
        faceObj.colorOption = this.criteria.color;
        faceObj.faceCategory = this.criteria.face;
    }

    spawnFace(forceMatch) {
        const matchCount = this.faceObjects.filter(f => this.matchesCriteria(f)).length;
        const shouldMatch = forceMatch || matchCount < 2 || Math.random() < 0.3;

        let colorOption, faceCategory, faceKey;

        if (shouldMatch && this.criteria) {
            colorOption = this.criteria.color;
            faceCategory = this.criteria.face;
            faceKey = Phaser.Utils.Array.GetRandom(faceCategory.keys);
        } else {
            colorOption = Phaser.Utils.Array.GetRandom(this.colorOptions);
            faceCategory = Phaser.Utils.Array.GetRandom(this.faceCategories);
            faceKey = Phaser.Utils.Array.GetRandom(faceCategory.keys);
        }

        const shape = Phaser.Utils.Array.GetRandom(this.bodyShapes);
        const bodyKey = `${colorOption.key}_body_${shape}`;

        const padding = 50;
        const x = Phaser.Math.Between(padding, 800 - padding);
        const y = Phaser.Math.Between(this.UI_HEIGHT + padding, 600 - padding);

        const container = this.add.container(x, y);
        const body = this.add.image(0, 0, bodyKey).setScale(0.45);
        const face = this.add.image(0, -5, faceKey).setScale(0.45);
        container.add([body, face]);

        const hitW = body.displayWidth;
        const hitH = body.displayHeight;
        container.setInteractive(
            new Phaser.Geom.Rectangle(-hitW / 2, -hitH / 2, hitW, hitH),
            Phaser.Geom.Rectangle.Contains,
            { cursor: 'pointer' }
        );

        const speed = Phaser.Math.Between(25, 65) * this.speedMultiplier;
        const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);

        const faceObj = {
            container, body, face,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            colorOption, faceCategory,
            wobbleOffset: Phaser.Math.FloatBetween(0, Math.PI * 2),
            wobbleSpeed: Phaser.Math.FloatBetween(1.5, 3),
            lifespan: Phaser.Math.Between(4000, 8000),
            age: 0,
            cycling: false,
            removed: false
        };

        container.on('pointerdown', () => this.onFaceClick(faceObj));
        this.faceObjects.push(faceObj);
    }

    onFaceClick(faceObj) {
        if (this.gameOver) return;
        if (!faceObj.container.input.enabled) return;
        if (faceObj.cycling || faceObj.removed) return;

        const isCorrect = this.matchesCriteria(faceObj);
        const x = faceObj.container.x;
        const y = faceObj.container.y;

        if (isCorrect) {
            faceObj.cycling = true;
            faceObj.container.input.enabled = false;
            this.correctClicks++;
            this.combo++;
            if (this.combo > this.bestCombo) this.bestCombo = this.combo;

            let points = 1;
            if (this.combo >= 5) points = 3;
            else if (this.combo >= 3) points = 2;

            this.score += points;
            this.addScorePopup(x, y, `+${points}`, '#27ae60');

            this.tweens.add({
                targets: faceObj.container,
                scaleX: 1.4, scaleY: 1.4, duration: 150, yoyo: true,
                onComplete: () => {
                    this.removeFace(faceObj);
                    this.spawnFace();
                }
            });
        } else {
            this.wrongClicks++;
            this.combo = 0;
            this.score = Math.max(0, this.score - 1);
            this.addScorePopup(x, y, '-1', '#c0392b');

            const origX = faceObj.container.x;
            this.tweens.add({
                targets: faceObj.container,
                x: origX + 8, duration: 50, yoyo: true, repeat: 3,
                onComplete: () => { faceObj.container.x = origX; }
            });

            faceObj.body.setTint(0xff4444);
            faceObj.face.setTint(0xff4444);
            this.time.delayedCall(250, () => {
                if (faceObj.container && faceObj.container.active) {
                    faceObj.body.clearTint();
                    faceObj.face.clearTint();
                }
            });
        }

        this.updateUI();
    }

    randomizeFaceAppearance(faceObj) {
        const colorOption = Phaser.Utils.Array.GetRandom(this.colorOptions);
        const faceCategory = Phaser.Utils.Array.GetRandom(this.faceCategories);
        const faceKey = Phaser.Utils.Array.GetRandom(faceCategory.keys);
        const shape = Phaser.Utils.Array.GetRandom(this.bodyShapes);
        const bodyKey = `${colorOption.key}_body_${shape}`;

        faceObj.body.setTexture(bodyKey);
        faceObj.face.setTexture(faceKey);
        faceObj.colorOption = colorOption;
        faceObj.faceCategory = faceCategory;
    }

    cycleFace(faceObj) {
        if (faceObj.removed) return;
        faceObj.cycling = true;
        faceObj.container.input.enabled = false;

        this.tweens.add({
            targets: faceObj.container,
            alpha: 0, scaleX: 0.3, scaleY: 0.3,
            duration: 300, ease: 'Power2',
            onComplete: () => {
                if (faceObj.removed) return;
                this.randomizeFaceAppearance(faceObj);
                this.ensureMatchingFaces();

                this.tweens.add({
                    targets: faceObj.container,
                    alpha: 1, scaleX: 1, scaleY: 1,
                    duration: 300, ease: 'Power2',
                    onComplete: () => {
                        if (faceObj.removed) return;
                        faceObj.cycling = false;
                        faceObj.container.input.enabled = true;
                        faceObj.age = 0;
                        faceObj.lifespan = Phaser.Math.Between(4000, 8000);
                    }
                });
            }
        });
    }

    removeFace(faceObj) {
        faceObj.removed = true;
        faceObj.cycling = true;
        this.tweens.killTweensOf(faceObj.container);
        const index = this.faceObjects.indexOf(faceObj);
        if (index > -1) this.faceObjects.splice(index, 1);
        faceObj.container.destroy();
    }

    addScorePopup(x, y, text, color) {
        const popup = this.add.text(x, y, text, {
            fontSize: '26px', fontFamily: 'Arial', color: color, fontStyle: 'bold',
            stroke: '#ffffff', strokeThickness: 3
        }).setOrigin(0.5).setDepth(50);

        this.tweens.add({
            targets: popup, y: y - 50, alpha: 0, duration: 800, ease: 'Power2',
            onComplete: () => popup.destroy()
        });
    }

    updateUI() {
        this.scoreText.setText(`Score: ${this.score}`);

        if (this.combo >= 3) {
            let label = `Streak: ${this.combo}`;
            if (this.combo >= 5) label += ' (x3!)';
            else if (this.combo >= 3) label += ' (x2!)';
            this.comboText.setText(label);
            this.comboText.setColor(this.combo >= 5 ? '#c0392b' : '#e67e22');
        } else {
            this.comboText.setText('');
        }
    }

    tick() {
        if (this.gameOver) return;
        this.timeLeft--;

        this.speedMultiplier = 1 + (120 - this.timeLeft) * 0.004;

        const minutes = Math.floor(this.timeLeft / 60);
        const seconds = this.timeLeft % 60;
        this.timerText.setText(`${minutes}:${seconds.toString().padStart(2, '0')}`);

        if (this.timeLeft <= 10) {
            this.timerText.setColor('#c0392b');
            if (this.timeLeft === 10 && !this.timerPulsing) {
                this.timerPulsing = true;
                this.tweens.add({
                    targets: this.timerText,
                    scaleX: 1.2, scaleY: 1.2, duration: 400, yoyo: true, repeat: -1
                });
            }
        } else if (this.timeLeft <= 30) {
            this.timerText.setColor('#e67e22');
        }

        if (this.timeLeft <= 0) {
            this.endGame();
        }
    }

    endGame() {
        this.gameOver = true;
        this.timerEvent.remove();
        this.criteriaTimer.remove();
        this.faceObjects.forEach(f => { f.vx = 0; f.vy = 0; });

        this.add.rectangle(400, 300, 800, 600, 0x000000, 0.75).setDepth(200);

        this.add.text(400, 150, "TIME'S UP!", {
            fontSize: '48px', fontFamily: 'Arial', color: '#e74c3c', fontStyle: 'bold',
            stroke: '#ffffff', strokeThickness: 4
        }).setOrigin(0.5).setDepth(201);

        this.add.text(400, 220, `Final Score: ${this.score}`, {
            fontSize: '36px', fontFamily: 'Arial', color: '#f1c40f', fontStyle: 'bold'
        }).setOrigin(0.5).setDepth(201);

        this.add.text(400, 290, `Correct: ${this.correctClicks}   Wrong: ${this.wrongClicks}`, {
            fontSize: '22px', fontFamily: 'Arial', color: '#ecf0f1'
        }).setOrigin(0.5).setDepth(201);

        this.add.text(400, 330, `Best Streak: ${this.bestCombo}`, {
            fontSize: '22px', fontFamily: 'Arial', color: '#e67e22'
        }).setOrigin(0.5).setDepth(201);

        const accuracy = this.correctClicks + this.wrongClicks > 0
            ? Math.round((this.correctClicks / (this.correctClicks + this.wrongClicks)) * 100)
            : 0;
        this.add.text(400, 370, `Accuracy: ${accuracy}%`, {
            fontSize: '22px', fontFamily: 'Arial', color: '#2ecc71'
        }).setOrigin(0.5).setDepth(201);

        const playAgain = this.add.text(400, 440, '[ Play Again ]', {
            fontSize: '28px', fontFamily: 'Arial', color: '#3498db', fontStyle: 'bold'
        }).setOrigin(0.5).setInteractive({ cursor: 'pointer' }).setDepth(201);

        playAgain.on('pointerover', () => playAgain.setColor('#2980b9'));
        playAgain.on('pointerout', () => playAgain.setColor('#3498db'));
        playAgain.on('pointerdown', () => this.scene.restart());
    }

    update(time, delta) {
        if (this.gameOver) return;

        const dt = delta / 1000;
        const pad = 30;
        const minY = this.UI_HEIGHT + pad;
        const maxY = 600 - pad;
        const minX = pad;
        const maxX = 800 - pad;

        for (const f of this.faceObjects) {
            f.container.x += f.vx * dt;
            f.container.y += f.vy * dt;

            f.container.angle = Math.sin(time * 0.001 * f.wobbleSpeed + f.wobbleOffset) * 8;

            if (f.container.x < minX) { f.container.x = minX; f.vx = Math.abs(f.vx); }
            else if (f.container.x > maxX) { f.container.x = maxX; f.vx = -Math.abs(f.vx); }

            if (f.container.y < minY) { f.container.y = minY; f.vy = Math.abs(f.vy); }
            else if (f.container.y > maxY) { f.container.y = maxY; f.vy = -Math.abs(f.vy); }

            if (!f.cycling && !f.removed) {
                f.age += delta;
                if (f.age >= f.lifespan) {
                    this.cycleFace(f);
                }
            }
        }
    }
}
