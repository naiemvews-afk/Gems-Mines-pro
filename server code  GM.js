const express = require('express');
const { initializeApp, applicationDefault } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const cors = require('cors'); // CORS middleware for handling cross-origin requests

const app = express();
app.use(express.json());

// Enable CORS for all routes
app.use(cors());

// Load your Firebase Admin SDK configuration
// Remember to download 'service-account.json' from your Firebase console
// and place it in the same directory as this server file.
// IMPORTANT: Never upload this file to a public repository.
const serviceAccount = require('./service-account.json');
initializeApp({
  credential: applicationDefault()
});

const db = getFirestore();

// Your custom multiplier table
const customMultipliers = {
    1: [1.07, 1.3, 1.5, 2.0, 4.0, 5.0, 10.0, 20.0, 40.0, 80.0, 160.0, 320.0, 640.0, 1280.0],
    2: [1.11, 1.25, 1.4, 1.6, 1.84, 2.15, 2.54, 3.0, 3.59, 4.34, 5.25, 6.45, 7.9, 9.8, 12.3, 15.6, 19.9, 25.6, 33.3, 44.4, 60.0, 82.5, 116.0, 169.0],
    3: [1.1, 1.2, 1.4, 1.7, 2.3, 3.0, 3.7, 4.6, 5.8, 7.4, 9.4, 12.0, 15.6, 20.6, 27.5, 37.0, 50.0, 68.0, 93.0, 129.0, 183.0, 266.0, 400.0, 640.0, 1280.0],
    4: [1.25, 1.56, 1.96, 2.5, 3.19, 4.15, 5.4, 7.15, 9.5, 12.8, 17.5, 24.3, 34.0, 48.0, 68.0, 98.0, 142.0, 210.0, 318.0, 490.0, 780.0, 1290.0],
    5: [1.34, 1.78, 2.38, 3.2, 4.3, 5.8, 7.9, 10.9, 15.3, 21.6, 30.7, 44.5, 65.0, 96.0, 145.0, 222.0, 345.0, 550.0, 900.0, 1530.0],
    6: [2.38, 3.6, 5.5, 8.4, 13.0, 20.3, 31.8, 50.0, 79.5, 127.0, 207.0, 345.0, 590.0, 1030.0, 1860.0, 3450.0, 6600.0],
    7: [2.8, 4.6, 7.5, 12.3, 20.3, 34.0, 57.0, 96.0, 165.0, 285.0, 500.0, 890.0, 1650.0, 3200.0, 6400.0, 13200.0],
    8: [3.4, 5.9, 10.4, 18.2, 32.5, 58.0, 105.0, 192.0, 355.0, 670.0, 1280.0, 2520.0, 5100.0, 10600.0, 23000.0],
    9: [4.15, 7.9, 15.3, 29.0, 55.0, 106.0, 208.0, 415.0, 840.0, 1750.0, 3700.0, 8000.0, 18000.0, 40000.0],
    10: [5.25, 10.9, 22.8, 48.0, 102.0, 220.0, 480.0, 1080.0, 2480.0, 5800.0, 13800.0, 34000.0, 87000.0],
    11: [6.45, 14.5, 33.0, 76.0, 177.0, 420.0, 1000.0, 2450.0, 6100.0, 15600.0, 41000.0, 115000.0],
    12: [7.9, 19.5, 48.0, 119.0, 300.0, 760.0, 1950.0, 5100.0, 13800.0, 39000.0, 120000.0],
    13: [9.8, 26.5, 70.0, 188.0, 520.0, 1460.0, 4200.0, 12500.0, 39000.0, 130000.0],
    14: [12.3, 36.5, 105.0, 310.0, 950.0, 3000.0, 10000.0, 35000.0, 140000.0],
    15: [15.6, 51.0, 160.0, 510.0, 1750.0, 6400.0, 24000.0, 95000.0],
    16: [19.9, 74.0, 255.0, 900.0, 3500.0, 15000.0, 70000.0],
    17: [25.6, 110.0, 410.0, 1600.0, 7500.0, 40000.0],
    18: [33.3, 165.0, 680.0, 3300.0, 18000.0],
    19: [44.4, 250.0, 1200.0, 7000.0],
    20: [60.0, 390.0, 2200.0],
    21: [82.5, 670.0],
    22: [116.0],
    23: [169.0],
    24: [21.0],
};
const initialMultipliers = {
    3: [1.1, 1.2, 1.4, 1.7, 2.3, 3.0, 3.7, 4.6, 5.8, 7.4, 9.4, 12.0, 15.6, 20.6, 27.5, 37.0, 50.0, 68.0, 93.0, 129.0, 183.0, 266.0]
};

// Helper function to calculate multipliers
function calculateMultiplier(mines, gemsFound) {
    const multipliersTable = initialMultipliers[mines] || customMultipliers[mines];
    return multipliersTable ? multipliersTable[gemsFound - 1] : 0;
}

// API endpoint to start a new game
app.post('/api/start-game', async (req, res) => {
  const { betAmount, mines } = req.body;
  const userId = req.headers['x-user-id'];

  if (!userId || !betAmount || !mines) {
    return res.status(400).send({ success: false, message: 'Invalid request data.' });
  }

  try {
    const userRef = db.collection('users').doc(userId);
    const userDoc = await userRef.get();
    let userData = userDoc.data();

    // Check if user has sufficient balance. If not, initialize with a starting balance.
    if (!userData || userData.balance < betAmount) {
      if (!userData) {
        await userRef.set({ balance: 500 });
        userData = { balance: 500 };
      }
      if (userData.balance < betAmount) {
        return res.status(403).send({ success: false, message: 'Insufficient balance.' });
      }
    }

    const board = Array(25).fill('gem');
    let mineIndices = new Set();
    while (mineIndices.size < mines) {
      const randomIndex = Math.floor(Math.random() * 25);
      if (!mineIndices.has(randomIndex)) {
        mineIndices.add(randomIndex);
        board[randomIndex] = 'mine';
      }
    }

    // Atomically decrement balance
    await userRef.update({ balance: FieldValue.increment(-betAmount) });

    const gameRef = db.collection('games').doc();
    await gameRef.set({
      userId,
      betAmount,
      mines,
      board,
      revealedTiles: [],
      winnings: 0,
      isActive: true,
      createdAt: new Date()
    });

    res.send({
      success: true,
      newBalance: userData.balance - betAmount,
      gameId: gameRef.id
    });
  } catch (error) {
    console.error('Error starting game:', error);
    res.status(500).send({ success: false, message: 'Server error.' });
  }
});

// API endpoint to reveal a tile
app.post('/api/reveal-tile', async (req, res) => {
  const { gameId, tileIndex } = req.body;
  const userId = req.headers['x-user-id'];

  if (!gameId || !userId || tileIndex === undefined) {
    return res.status(400).send({ success: false, message: 'Invalid request data.' });
  }

  try {
    const gameRef = db.collection('games').doc(gameId);
    const gameDoc = await gameRef.get();
    const gameData = gameDoc.data();

    if (!gameData || gameData.userId !== userId || !gameData.isActive) {
      return res.status(403).send({ success: false, message: 'Invalid game or not active.' });
    }

    const item = gameData.board[tileIndex];
    if (gameData.revealedTiles.includes(tileIndex)) {
        return res.status(400).send({ success: false, message: 'Tile already revealed.' });
    }

    if (item === 'mine') {
      await gameRef.update({ isActive: false, revealedTiles: [...gameData.revealedTiles, tileIndex] });
      return res.send({ success: true, outcome: 'mine', item, isGameOver: true });
    } else {
      const newRevealedCount = gameData.revealedTiles.length + 1;
      const newMultiplier = calculateMultiplier(gameData.mines, newRevealedCount);
      const newWinnings = gameData.betAmount * newMultiplier;
      
      await gameRef.update({
        revealedTiles: FieldValue.arrayUnion(tileIndex),
        winnings: newWinnings
      });

      const userRef = db.collection('users').doc(userId);
      const userDoc = await userRef.get();
      const newBalance = userDoc.data().balance;
      const multipliers = customMultipliers[gameData.mines] || [];

      return res.send({ success: true, outcome: 'gem', newWinnings, isGameOver: false, newBalance, revealedTiles: newRevealed, multipliers });
    }
  } catch (error) {
    console.error('Error revealing tile:', error);
    res.status(500).send({ success: false, message: 'Server error.' });
  }
});

// API endpoint to cash out
app.post('/api/cash-out', async (req, res) => {
  const { gameId } = req.body;
  const userId = req.headers['x-user-id'];

  if (!gameId || !userId) {
    return res.status(400).send({ success: false, message: 'Invalid request data.' });
  }

  try {
    const gameRef = db.collection('games').doc(gameId);
    const gameDoc = await gameRef.get();
    const gameData = gameDoc.data();

    if (!gameData || gameData.userId !== userId || !gameData.isActive) {
      return res.status(403).send({ success: false, message: 'Invalid game or not active.' });
    }

    const userRef = db.collection('users').doc(userId);
    const winnings = gameData.winnings;
    
    // Atomically increment user balance and end the game
    await userRef.update({ balance: FieldValue.increment(winnings) });
    await gameRef.update({ isActive: false });

    const updatedUserDoc = await userRef.get();
    const newBalance = updatedUserDoc.data().balance;

    res.send({ success: true, newBalance, winnings });
  } catch (error) {
    console.error('Error cashing out:', error);
    res.status(500).send({ success: false, message: 'Server error.' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
