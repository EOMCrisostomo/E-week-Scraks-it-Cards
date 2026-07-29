// --- Game State Variables ---
let cardDataStore = [];
let activeCardIndex = null;
let scratchedSpotsCount = 0;
let isEvaluatingResult = false;

// Game feature metrics
let currentLevelTier = 1; 
let playerExtraLives = 0; 

// --- DOM References ---
const mainMenu = document.getElementById('main-menu');
const gameScreen = document.getElementById('game-screen');
const headerLabelText = document.getElementById('header-label-text');
const tierSelectPanel = document.getElementById('tier-select-panel');
const tierSelectText = document.getElementById('tier-select-text');
const proceedBtn = document.getElementById('proceed-btn');
const scratchModal = document.getElementById('scratch-modal');
const modalCardInner = document.getElementById('modal-card-inner');
const modalSpotsContainer = document.getElementById('modal-spots-container');
const resultOverlay = document.getElementById('result-overlay');
const resultBox = document.querySelector('.result-box');
const resultTitle = document.getElementById('result-title');
const resultDescription = document.getElementById('result-description');
const actionBtn = document.getElementById('action-btn');
const upgradeBtn = document.getElementById('upgrade-btn');
const upgradeBtnText = document.getElementById('upgrade-btn-text');
const cardGrid = document.getElementById('card-grid');
const gameLogo = document.querySelector('.menu-left-logo');

// --- Navigation & Action Event Listeners ---
mainMenu.addEventListener('click', () => {
    playSound('click');
    showTierSelect();
});

proceedBtn.addEventListener('click', () => {
    playSound('click');
    startGameLoop();
});

actionBtn.addEventListener('click', () => {
    playSound('click');
    processClaimAndReset();
});

upgradeBtn.addEventListener('click', () => {
    playSound('click');
    processUpgradePath();
});

// --- Show Upgrade Prompt Before Card Selection ---
function showTierSelect() {
    switchPanels(mainMenu, gameScreen);
    headerLabelText.innerText = "CHOOSE YOUR TIER";
    cardGrid.classList.add('hidden');
    tierSelectPanel.classList.remove('hidden');
    updateTierSelectUI();
    renderTierInfoBox();
    const infoBox = document.getElementById('tier-info-box');
    if (infoBox) infoBox.classList.remove('show');
    oddsButton.classList.remove('hidden');
    if (gameLogo) gameLogo.classList.remove('hidden');
}

// --- Refresh Tier-Select Panel Display ---
function updateTierSelectUI() {
    tierSelectText.innerText = `CURRENT TIER: ${currentLevelTier}`;
    if (currentLevelTier >= 3) {
        upgradeBtn.classList.add('hidden');
    } else {
        upgradeBtn.classList.remove('hidden');
        upgradeBtnText.innerText = "UPGRADE";
    }
    renderTierInfoBox();
}

// --- Tier Odds & Pricing Reference Data ---
// winPct/losePct are derived directly from rollCardPatternOutcome()'s
// loseThreshold values (65, 45, 25) — keep this in sync if those change.
const TIER_INFO = [
    { tier: 1, price: 'FREE',   winPct: 35, losePct: 65, prize: 'Extra Life' },
    { tier: 2, price: '\u20b110.00', winPct: 55, losePct: 45, prize: 'Sticker Pack' },
    { tier: 3, price: '\u20b115.00', winPct: 75, losePct: 25, prize: 'Sticker Pack + Pin' }
];

// --- Build/Update the Tier Odds Info Box on the Tier Select Screen ---
// Styling for #tier-info-box lives in panels.css, alongside .tier-select-panel.
function renderTierInfoBox() {
    let infoBox = document.getElementById('tier-info-box');
    if (!infoBox) {
        infoBox = document.createElement('div');
        infoBox.id = 'tier-info-box';
        document.body.appendChild(infoBox);
    }

    infoBox.innerHTML = `
        <div id="tier-info-title">TIER ODDS</div>
        <div id="tier-info-tiers">
            ${TIER_INFO.map(info => `
                <div class="tier-info-item${info.tier === currentLevelTier ? ' active-tier' : ''}">
                    <div class="tier-info-name">TIER ${info.tier} &mdash; ${info.price}</div>
                    <div>Win: ${info.winPct}% &nbsp;|&nbsp; Lose: ${info.losePct}%</div>
                    <div class="tier-info-reward">Reward: ${info.prize}</div>
                </div>
            `).join('')}
        </div>
    `;
}

// --- Initialize Game Board ---
function startGameLoop() {
    headerLabelText.innerText = "PICK A CARD";
    tierSelectPanel.classList.add('hidden');
    cardGrid.classList.remove('hidden');
    cardGrid.innerHTML = "";
    cardDataStore = [];
    const infoBox = document.getElementById('tier-info-box');
    if (infoBox) infoBox.classList.remove('show');
    oddsButton.classList.remove('hidden');
    if (gameLogo) gameLogo.classList.add('hidden');
    // Build 9 Interactive Blank Landscape Cards
    for (let i = 0; i < 9; i++) {
        const rolledOutcome = rollCardPatternOutcome(currentLevelTier);
        cardDataStore.push(rolledOutcome);
        const card = document.createElement('div');
        card.classList.add('scratch-card');
        card.addEventListener('click', () => openCardModal(i));
        cardGrid.appendChild(card);
    }
}

// --- Dynamic Odds System Generator Engine ---
function rollCardPatternOutcome(tier) {
    const roll = Math.random() * 100;
    let spotImages = [];

    // Decoy icons - can appear on any card (win or lose), but NEVER count toward a win
    const decoyImagesPool = [
        'assets/images/raks 2.PNG',
        'assets/images/RAKS SAD.png',
        'assets/images/raksie sad.png',
        'assets/images/raksie seryos.PNG',
        'assets/images/raksie Topak.png',
        'assets/images/RAKXIII topak.png',
        'assets/images/RAKXIII sad.png',
        'assets/images/RAKXIII pout.png'
    ];

    // Each tier has exactly ONE possible winning icon, and its own lose-odds threshold
    let winImage, winType, loseThreshold;
    if (tier === 1) {
        winImage = 'assets/images/RAKS.png';
        winType = 'win-raks';
        loseThreshold = 65; // 50% lose / 50% win
    } else if (tier === 2) {
        winImage = 'assets/images/RAKSIE.png';
        winType = 'win-raksie';
        loseThreshold = 45; // 35% lose / 65% win
    } else {
        winImage = 'assets/images/RAKXIII.png';
        winType = 'win-rakxiii';
        loseThreshold = 25; // 25% lose / 75% win
    }

    const type = (roll < loseThreshold) ? 'lose' : winType;

    // Filler pool for this tier = ONLY this tier's winning icon + decoys (other tiers' icons never appear)
    const fillerPool = [winImage].concat(decoyImagesPool);

    let validPatternCombination = false;

    while (!validPatternCombination) {
        spotImages = [];
        let winCount = 0;

        if (type !== 'lose') {
            // Step 1: Guaranteed 3-of-a-kind for the win
            spotImages = [winImage, winImage, winImage];
            winCount = 3;

            // Step 2: Randomly populate remaining slots (this tier's win icon + decoys)
            for (let j = 0; j < 3; j++) {
                let randImg = fillerPool[Math.floor(Math.random() * fillerPool.length)];
                spotImages.push(randImg);
                if (randImg === winImage) winCount++;
            }

            // Any extra copies of winImage don't break the win, so this is always valid
            validPatternCombination = true;
        } else {
            // Generate a losing card: fill all 6 slots, but the win icon must NOT reach 3
            for (let j = 0; j < 6; j++) {
                let randImg = fillerPool[Math.floor(Math.random() * fillerPool.length)];
                spotImages.push(randImg);
                if (randImg === winImage) winCount++;
            }
            if (winCount < 3) {
                validPatternCombination = true;
            }
        }
    }

    spotImages.sort(() => Math.random() - 0.5);

    return {
        type: type,
        isWin: type !== 'lose',
        spots: spotImages
    };
}

// --- Open & Flip Landscape Card ---
function openCardModal(index) {
    playSound('click');
    const tierInfoBox = document.getElementById('tier-info-box');
    if (tierInfoBox) tierInfoBox.classList.remove('show');
    oddsButton.classList.add('hidden');
    activeCardIndex = index;
    scratchedSpotsCount = 0;
    isEvaluatingResult = false;
    resultOverlay.classList.add('hidden');
    const cardData = cardDataStore[index];
    modalSpotsContainer.innerHTML = '';
    modalCardInner.classList.remove('flipped');
    
    cardData.spots.forEach((imagePath) => {
        const spotWrapper = document.createElement('div');
        spotWrapper.className = 'spot-wrapper';
        spotWrapper.style.backgroundImage = `url('${imagePath}')`;
        const canvas = document.createElement('canvas');
        canvas.className = 'scratch-canvas';
        spotWrapper.appendChild(canvas);
        modalSpotsContainer.appendChild(spotWrapper);
        setTimeout(() => setupSmoothScratch(canvas), 50);
    });

    switchPanels(null, scratchModal);
    setTimeout(() => {
        playSound('flip');
        modalCardInner.classList.add('flipped');
    }, 250);

}
// --- Check When All 6 Circles are Scratched ---
function checkScratchProgress() {
    scratchedSpotsCount++;
    if (scratchedSpotsCount >= 6 && !isEvaluatingResult) {
        isEvaluatingResult = true;
        setTimeout(evaluateAndPromptResult, 500);
    }
}
// Custom Result UI presentation customization rules engine
function evaluateAndPromptResult() {
    const cardData = cardDataStore[activeCardIndex];
    const actionBtnSurface = actionBtn.querySelector('.btn-surface');

    if (cardData.isWin) {
        resultBox.classList.remove('defeat-style-box');
        if (actionBtnSurface) actionBtnSurface.innerText = "REDEEM REWARDS";
        if (cardData.type === 'win-raks') {
            resultTitle.innerText = "RAKS WIN!";
            resultDescription.innerText = "You found 3 Smiling RAKS! Reward: One (1) Extra Life added to your pool.";
        } else if (cardData.type === 'win-raksie') {
            resultTitle.innerText = "RAKSIE WIN!";
            resultDescription.innerText = "You found 3 Smiling RAKSIE! Reward: You are granted One (1) Extra Life and an official Musikalista Sticker Pack!";
        } else if (cardData.type === 'win-rakxiii') {
            resultTitle.innerText = "RAXIII WIN!";
            resultDescription.innerText = "Ultimate Prize! Reward: You are granted One (1) Extra Life and an official Musikalista Sticker Pack + Custom Merch Pin!";
        }
        playSound('win');
    } else {
        resultBox.classList.add('defeat-style-box');
        resultTitle.innerText = "NO MATCH";
        resultDescription.innerText = "Better Luck Next Time! Thank you for playing!";
        if (actionBtnSurface) actionBtnSurface.innerText = "MAIN MENU";
        playSound('lose');
    }
    resultOverlay.classList.remove('hidden');
}

// --- Reward Processing Workflow ---
function processClaimAndReset() {
    const cardData = cardDataStore[activeCardIndex];
    if (cardData && cardData.type === 'win-raks') {
        playerExtraLives++;
    }
    currentLevelTier = 1;
    returnToMainMenu();
}

// --- Upgrade Tier Workflow ---
function processUpgradePath() {
    if (currentLevelTier < 3) {
        currentLevelTier++;
        updateTierSelectUI();
    }
}

// --- Navigation Back to Main Menu ---
function returnToMainMenu() {
    resultOverlay.classList.add('hidden');
    scratchModal.classList.add('hidden');
    tierSelectPanel.classList.add('hidden');
    gameScreen.classList.add('hidden');
    switchPanels(null, mainMenu);
    const infoBox = document.getElementById('tier-info-box');
    if (infoBox) infoBox.classList.remove('show');
    oddsButton.classList.add('hidden');
}

function switchPanels(outgoing, incoming) {
    if (outgoing) {
        outgoing.classList.remove('active');
        outgoing.classList.add('hidden');
    }
    if (incoming) {
        incoming.classList.remove('hidden');
        incoming.classList.add('active');
    }
}
const oddsButton = document.getElementById("odds-toggle");

oddsButton.addEventListener("click", () => {

    const infoBox = document.getElementById("tier-info-box");

    if (!infoBox) return;

    infoBox.classList.toggle("show");

});
