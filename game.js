$(function () {

    const canvas = document.getElementById("game");
    const ctx = canvas.getContext("2d");

    const CELL = 40;
    const MAP_SIZE = 20;

    let map = [];
    let spawns = [];
    let bullets = [];
    let paused = true;
    let gameStarted = false;
    let mode = null;
    let keys = {
    forward: false,
    back: false,
    left: false,
    right: false,
    shoot: false
};

    let rightMouseDown = false;

    // Счетчик побед
    let wins = {
        p1: Number(localStorage.getItem("p1")) || 0,
        p2: Number(localStorage.getItem("p2")) || 0
    };

    $("#p1").text(wins.p1);
    $("#p2").text(wins.p2);

    class Tank {
        constructor(color) {
            this.color = color;
            this.radius = 12; // хитбокс
            this.angle = 0;
            this.speed = 1.2;
            this.turnSpeed = 0.05;
            this.alive = true;

            this.magSize = 3;
            this.ammo = this.magSize;

            this.shotDelay = 1000;      // 1 секунда между выстрелами
            this.reloadTime = 4000;     // 4 секунды перезарядка
            this.lastShot = 0;
            this.reloading = false;
        }

        spawn() {
        if (!spawns.length) {
            this.x = CELL;
            this.y = CELL;
            return;
        }

        let s = spawns[Math.floor(Math.random() * spawns.length)];
        this.x = s.x;
        this.y = s.y;
    }


        draw() {
            if (!this.alive) return;

            ctx.save();
            ctx.translate(this.x, this.y);
            ctx.rotate(this.angle);

            // тень
            ctx.fillStyle = "rgba(0, 0, 0, 0.25)";
            ctx.beginPath();
            ctx.ellipse(2, 4, 16, 12, 0, 0, Math.PI * 2);
            ctx.fill();

            // корпус
            ctx.fillStyle = this.color;
            ctx.beginPath();
            ctx.fillRect(-16, -12, 32, 24);
            ctx.fill();

            // башня
            ctx.fillStyle = "#313131";
            ctx.beginPath();
            ctx.arc(0, 0, 8, 0, Math.PI * 2);
            ctx.fill();

            // ствол
            ctx.fillStyle = "#ececec";
            ctx.fillRect(0, -3, 22, 6);

            ctx.rotate(-this.angle);
            ctx.fillStyle = "white";
            ctx.font = "12px Arial";
            ctx.textAlign = "center";
            ctx.fillText(this.ammo, 0, -22);

            if (this.reloading) {
                ctx.fillStyle = "orange";
                ctx.fillText("↻", 0, -22);
            }

            ctx.restore();
        }
        shoot() {
            if (this.reloading) return;

            const now = Date.now();

            if (this.ammo <= 0) {
                this.startReload();
                return;
            }

            if (now - this.lastShot < this.shotDelay) return;

            bullets.push(new Bullet(this.x, this.y, this.angle, this));
            this.lastShot = now;
            this.ammo--;

            if (this.ammo === 0) {
                this.startReload();
            }
        }
        startReload() {
            if (this.reloading) return;

            this.reloading = true;

            setTimeout(() => {
                this.ammo = this.magSize;
                this.reloading = false;
            }, this.reloadTime);
        }


        move(forward) {
            let nx = this.x + Math.cos(this.angle) * this.speed * forward;
            let ny = this.y + Math.sin(this.angle) * this.speed * forward;

            if (!isWall(nx, ny, this.radius)) {
                this.x = nx;
                this.y = ny;
            }
        }

        rotate(dir) {
            this.angle += this.turnSpeed * dir;
        }
    }

    class Bullet {
        constructor(x, y, angle, owner) {
            this.owner = owner;
            this.angle = angle;

            // вылет из ствола
            this.x = x + Math.cos(angle) * (owner.radius + 6);
            this.y = y + Math.sin(angle) * (owner.radius + 6);

            this.speed = 3;
            this.radius = 4;
            this.bounces = 0;
            this.active = true;
        }

        update() {
            let nx = this.x + Math.cos(this.angle) * this.speed;
            let ny = this.y + Math.sin(this.angle) * this.speed;

            let points = [
                { x: nx - this.radius, y: ny - this.radius },
                { x: nx + this.radius, y: ny - this.radius },
                { x: nx - this.radius, y: ny + this.radius },
                { x: nx + this.radius, y: ny + this.radius }
            ];

    for (let p of points) {
        let cx = Math.floor(p.x / CELL);
        let cy = Math.floor(p.y / CELL);

        if (map[cy]?.[cx] === 3) {
            map[cy][cx] = 0;
            this.active = false;
            return;
        }
    }


    // КАМЕНЬ И БЕТОН — РИКОШЕТ
    if (isWall(nx, ny, this.radius)) {
        this.bounces++;

        let hitX = isWall(nx, this.y, this.radius);
        let hitY = isWall(this.x, ny, this.radius);

        if (hitX) this.angle = Math.PI - this.angle;
        if (hitY) this.angle = -this.angle;

        if (this.bounces >= 4) this.active = false;
        return;
    }

    this.x = nx;
    this.y = ny;
}


        draw() {
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
            ctx.fillStyle = "#ffcc00";
            ctx.fill();
        }
    }

    let p1 = null;
    let p2 = null;

    // Карта и колизии

    function isWall(px, py, r) {
        let points = [
            { x: px - r, y: py - r },
            { x: px + r, y: py - r },
            { x: px - r, y: py + r },
            { x: px + r, y: py + r }
        ];

        return points.some(p => {
            let cx = Math.floor(p.x / CELL);
            let cy = Math.floor(p.y / CELL);

            if (cy < 0 || cx < 0 || cy >= map.length || cx >= map[0].length)
                return true; // считаем стеной

            return map[cy][cx] === 1 || map[cy][cx] === 2 || map[cy][cx] === 3;
        });
    }
    function shuffle(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
}


    function drawMap() {
        for (let y = 0; y < map.length; y++) {
            for (let x = 0; x < map[y].length; x++) {

                let tile = map[y][x];
                if (tile === 0) continue;

                if (tile === 1) ctx.fillStyle = "#2a2a2a";
                if (tile === 2) ctx.fillStyle = "rgba(180, 180, 180, 0.35)";
                if (tile === 3) ctx.fillStyle = "#884400";

                ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
                ctx.strokeStyle = "rgba(0,0,0,0.2)";
                ctx.strokeRect(x * CELL, y * CELL, CELL, CELL);
            }
        }
    }


    function checkHit(b, t) {
        if (!t || !t.alive) return false;
        let dx = b.x - t.x;
        let dy = b.y - t.y;
        return Math.sqrt(dx * dx + dy * dy) < t.radius;
    }

    // Игровой цикл

    function gameLoop() {
        requestAnimationFrame(gameLoop);
        if (!gameStarted || paused) return;

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#1b1b1b";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        for (let y = 0; y < map.length; y++) {
        for (let x = 0; x < map[y].length; x++) {
            let v = (x + y) % 2 === 0 ? "#1e1e1e" : "#202020";
            ctx.fillStyle = v;
            ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
        }
    }

        drawMap();

        bullets = bullets.filter(b => b.active);

        bullets.forEach(b => {
            b.update();
            b.draw();

            if (checkHit(b, p1) && b.owner !== p1) endRound(p2);
            if (checkHit(b, p2) && b.owner !== p2) endRound(p1);
        });
        if (p1 && p1.alive && !paused) {
        if (keys.left)  p1.rotate(-1);
        if (keys.right) p1.rotate(1);
        if (keys.forward) p1.move(1);
        if (keys.back)    p1.move(-1);
        if (keys.shoot)   p1.shoot();
    }

        if (p2 && p2.alive && !paused && rightMouseDown) {
            p2.move(1);
    }

        if (p1 && p1.alive) p1.draw();
        if (p2 && p2.alive) p2.draw();
    }

    // Конец раунда

    function endRound(winner) {
        paused = true;
        gameStarted = false;

        if (winner === p1) wins.p1++;
        if (winner === p2) wins.p2++;

        localStorage.setItem("p1", wins.p1);
        localStorage.setItem("p2", wins.p2);

        $("#p1").text(wins.p1);
        $("#p2").text(wins.p2);

        $("#menu").removeClass("hidden");
    }

    // Игрок на клавиатуре

    $(document).keydown(e => {
        if (e.code === "Escape") {
            paused = !paused;
            $("#menu").toggleClass("hidden");
        }

        if (e.code === "KeyW") keys.forward = true;
        if (e.code === "KeyS") keys.back = true;
        if (e.code === "KeyA") keys.left = true;
        if (e.code === "KeyD") keys.right = true;
        if (e.code === "KeyE") keys.shoot = true;
    });

    $(document).keyup(e => {
        if (e.code === "KeyW") keys.forward = false;
        if (e.code === "KeyS") keys.back = false;
        if (e.code === "KeyA") keys.left = false;
        if (e.code === "KeyD") keys.right = false;
        if (e.code === "KeyE") keys.shoot = false;
    });

    // Игрок на мышке

    canvas.addEventListener("contextmenu", e => e.preventDefault());

    canvas.addEventListener("mousemove", e => {
        if (!p2) return;

        const r = canvas.getBoundingClientRect();
        const mx = e.clientX - r.left;
        const my = e.clientY - r.top;

        p2.angle = Math.atan2(my - p2.y, mx - p2.x);
    });

    canvas.addEventListener("mousedown", e => {
        if (e.button === 2) rightMouseDown = true;

        if (e.button === 0 && p2 && !paused) {
            p2.shoot();
        }
    });

    canvas.addEventListener("mouseup", e => {
        if (e.button === 2) rightMouseDown = false;
    });

   

    // Меню

    $("#menu button").click(function () {
        mode = $(this).data("mode");
        startGame();
        $("#menu").addClass("hidden");
    });

    function startGame() {
    paused = true;
    gameStarted = false;
    bullets = [];
    spawns = [];

    let mapNum = Math.floor(Math.random() * 3) + 1;

    $.getJSON(`maps/map${mapNum}.json`, data => {
        map = data.map;
        for (let y = 0; y < map.length; y++) {
            for (let x = 0; x < map[y].length; x++) {
                if (map[y][x] === 9) {
                    spawns.push({
                        x: x * CELL + CELL / 2,
                        y: y * CELL + CELL / 2
                    });
                    map[y][x] = 0;
                }
            }
        }
        // создаём танки
        p1 = new Tank("#4CAF50");
        p2 = new Tank(mode === "pvp" ? "#2196F3" : "#fb07d2");

        // рандомные, НЕ повторяющиеся спавны
        let freeSpawns = [...spawns];
        shuffle(freeSpawns);

        p1.x = freeSpawns[0].x;
        p1.y = freeSpawns[0].y;

        p2.x = freeSpawns[1].x;
        p2.y = freeSpawns[1].y;

        paused = false;
        gameStarted = true;
    });
}

    gameLoop();
});
