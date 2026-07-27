// --- Smooth Scratch Canvas Engine ---
function setupSmoothScratch(canvas) {
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;

    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;

    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    // Dynamic Tier Color Mapping
    let circleColor = '#f4a000'; // Tier 1: Golden Yellow (Base Game)
    if (typeof currentLevelTier !== 'undefined') {
        if (currentLevelTier === 2) {
            circleColor = '#00f5ff'; // Tier 2: Cyan / Aqua (1st Upgrade)
        } else if (currentLevelTier >= 3) {
            circleColor = '#b300ff'; // Tier 3: Purple / Violet (2nd Upgrade)
        }
    }

    // Solid tier color fill for the scratch circle
    ctx.fillStyle = circleColor;
    ctx.fillRect(0, 0, rect.width, rect.height);

    // ==========================================
    // UNTOUCHED ORIGINAL SCRATCHING MECHANICS
    // ==========================================
    let isScratching = false;
    let isFullyCleared = false;
    let lastX = 0;
    let lastY = 0;

    function getPosition(e) {
        const bounds = canvas.getBoundingClientRect();
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        return {
            x: clientX - bounds.left,
            y: clientY - bounds.top
        };
    }

    function startScratch(e) {
        if (isFullyCleared) return;
        isScratching = true;
        const pos = getPosition(e);
        lastX = pos.x;
        lastY = pos.y;
        scratchLine(pos.x, pos.y);
    }

    function moveScratch(e) {
        if (!isScratching || isFullyCleared) return;
        e.preventDefault();
        const pos = getPosition(e);
        scratchLine(pos.x, pos.y);
        lastX = pos.x;
        lastY = pos.y;
        playSound('scratch');
    }

    function stopScratch() {
        if (!isScratching) return;
        isScratching = false;
        checkTransparency();
    }

    function scratchLine(targetX, targetY) {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.lineWidth = Math.max(34, rect.width * 0.28);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        ctx.beginPath();
        ctx.moveTo(lastX, lastY);
        ctx.lineTo(targetX, targetY);
        ctx.stroke();
    }

    function checkTransparency() {
        if (isFullyCleared) return;

        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const pixels = imgData.data;
        let transparentPixels = 0;

        for (let i = 3; i < pixels.length; i += 16) {
            if (pixels[i] === 0) {
                transparentPixels++;
            }
        }

        const totalSampled = pixels.length / 16;
        if (transparentPixels / totalSampled > 0.60) {
            isFullyCleared = true;
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            checkScratchProgress();
        }
    }

    canvas.addEventListener('mousedown', startScratch);
    canvas.addEventListener('mousemove', moveScratch);
    window.addEventListener('mouseup', stopScratch);

    canvas.addEventListener('touchstart', startScratch);
    canvas.addEventListener('touchmove', moveScratch, { passive: false });
    window.addEventListener('touchend', stopScratch);
}