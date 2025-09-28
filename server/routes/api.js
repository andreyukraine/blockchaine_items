const express = require('express');
const router = express.Router();
const SHA256 = require('crypto-js/sha256');

class Block {
    constructor(index, previousHash, itemId, transaction) {
        this.index = index;
        this.previousHash = previousHash;
        this.timestamp = Date.now();
        this.itemId = itemId;
        this.transactions = [transaction];
        this.hash = this.calculateHash();
    }

    calculateHash() {
        return SHA256(
            this.index +
            this.previousHash +
            this.timestamp +
            this.itemId +
            JSON.stringify(this.transactions)
        ).toString();
    }
}

class Blockchain {
    constructor() {
        this.items = {}; // { itemId: [blocks] }
    }

    // 🔹 Створення Genesis
    createGenesisBlock(itemId, owner, itemName) {
        if (this.items[itemId]) {
            throw new Error(`⛔ Genesis для предмета ${itemId} вже існує`);
        }

        const tx = {
            transactionId: SHA256(itemId + "genesis").toString().substring(0, 10),
            type: "genesis",
            item: itemName,
            owner,
            timestamp: Date.now()
        };

        const block = new Block(0, "0", itemId, tx);
        this.items[itemId] = [block];
        return block;
    }

    getLatestBlock(itemId) {
        const chain = this.items[itemId];
        if (!chain) throw new Error("Ланцюг предмета не знайдено");
        return chain[chain.length - 1];
    }

    // 🔹 Отримати поточного власника
    getCurrentOwner(itemId) {
        const chain = this.items[itemId];
        if (!chain) throw new Error("Ланцюг предмета не знайдено");

        for (let i = chain.length - 1; i >= 0; i--) {
            const tx = chain[i].transactions[0];
            if (tx.type === "accept") return tx.by;
            if (tx.type === "genesis") return tx.owner;
        }
        return null;
    }

    // 🔹 Чи є рішення по останньому transfer
    hasDecision(itemId) {
        const lastTx = this.getLatestBlock(itemId).transactions[0];
        return lastTx.type === "accept" || lastTx.type === "reject" || lastTx.type === "cancel";
    }

    // 🔹 Створення передачі
    createTransfer(itemId, from, to) {
        const owner = this.getCurrentOwner(itemId);
        if (owner !== from) {
            throw new Error(`⛔ Лише поточний власник (${owner}) може передавати предмет`);
        }

        const latestTx = this.getLatestBlock(itemId).transactions[0];
        if (latestTx.type === "transfer" && !this.hasDecision(itemId)) {
            throw new Error("⛔ Поточна передача ще не підтверджена або не відхилена");
        }

        const tx = {
            transactionId: SHA256(itemId + "transfer" + Date.now()).toString().substring(0, 10),
            type: "transfer",
            from,
            to,
            item: this.items[itemId][0].transactions[0].item,
            timestamp: Date.now()
        };

        const prevBlock = this.getLatestBlock(itemId);
        const block = new Block(prevBlock.index + 1, prevBlock.hash, itemId, tx);
        this.items[itemId].push(block);
        return block;
    }

    // 🔹 Прийняття
    acceptItem(itemId, user) {
        const lastTx = this.getLatestBlock(itemId).transactions[0];
        if (lastTx.type !== "transfer" || lastTx.to !== user) {
            throw new Error("Ви не є отримувачем цього предмета");
        }

        const tx = {
            transactionId: SHA256(itemId + "accept" + Date.now()).toString().substring(0, 10),
            type: "accept",
            by: user,
            item: lastTx.item,
            timestamp: Date.now()
        };

        const prevBlock = this.getLatestBlock(itemId);
        const block = new Block(prevBlock.index + 1, prevBlock.hash, itemId, tx);
        this.items[itemId].push(block);
        return block;
    }

    // 🔹 Скасування відправником
    cancelTransfer(itemId, user) {
        const lastTx = this.getLatestBlock(itemId).transactions[0];
        if (lastTx.type !== "transfer" || lastTx.from !== user) {
            throw new Error("Ви не можете скасувати цю передачу");
        }

        const tx = {
            transactionId: SHA256(itemId + "cancel" + Date.now()).toString().substring(0, 10),
            type: "cancel",
            by: user,
            item: lastTx.item,
            timestamp: Date.now()
        };

        const prevBlock = this.getLatestBlock(itemId);
        const block = new Block(prevBlock.index + 1, prevBlock.hash, itemId, tx);
        this.items[itemId].push(block);
        return block;
    }

    // 🔹 Відхилення отримувачем
    rejectTransfer(itemId, user) {
        const lastTx = this.getLatestBlock(itemId).transactions[0];
        if (lastTx.type !== "transfer" || lastTx.to !== user) {
            throw new Error("Ви не можете відхилити цю передачу");
        }

        const previousOwner = this.getCurrentOwner(itemId);

        const tx = {
            transactionId: SHA256(itemId + "reject" + Date.now()).toString().substring(0, 10),
            type: "reject",
            by: user,
            returnedTo: previousOwner,
            item: lastTx.item,
            timestamp: Date.now()
        };

        const prevBlock = this.getLatestBlock(itemId);
        const block = new Block(prevBlock.index + 1, prevBlock.hash, itemId, tx);
        this.items[itemId].push(block);
        return block;
    }

    // 🔹 Отримати весь ланцюг предмета
    getChain(itemId) {
        return this.items[itemId] || [];
    }

    // 🔹 Отримати всі ланцюги
    getAllChains() {
        return this.items;
    }

    // 🔹 Перевірка цілісності
    isChainValid(itemId) {
        const chain = this.items[itemId];
        if (!chain) return true;

        for (let i = 1; i < chain.length; i++) {
            const current = chain[i];
            const previous = chain[i - 1];
            if (current.hash !== current.calculateHash()) return false;
            if (current.previousHash !== previous.hash) return false;
        }
        return true;
    }
}

const blockchain = new Blockchain();

//
// ===== API =====
//

// створити Genesis
router.post('/create-item', (req, res) => {
    try {
        const { itemId, owner, itemName } = req.body;
        const block = blockchain.createGenesisBlock(itemId, owner, itemName);
        res.json({ success: true, block });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }
});

// передати
router.post('/transfer-item', (req, res) => {
    try {
        const { itemId, from, to } = req.body;
        const block = blockchain.createTransfer(itemId, from, to);
        res.json({ success: true, block });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }
});

// прийняти
router.post('/accept-item', (req, res) => {
    try {
        const { itemId, user } = req.body;
        const block = blockchain.acceptItem(itemId, user);
        res.json({ success: true, block });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }
});

// відхилити
router.post('/reject-transfer', (req, res) => {
    try {
        const { itemId, user } = req.body;
        const block = blockchain.rejectTransfer(itemId, user);
        res.json({ success: true, block });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }
});

// скасувати
router.post('/cancel-transfer', (req, res) => {
    try {
        const { itemId, user } = req.body;
        const block = blockchain.cancelTransfer(itemId, user);
        res.json({ success: true, block });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }
});

// отримати ланцюг предмета
router.get('/chain/:itemId', (req, res) => {
    const chain = blockchain.getChain(req.params.itemId);
    res.json({ success: true, chain });
});

// перевірка валідності
router.get('/validate/:itemId', (req, res) => {
    const valid = blockchain.isChainValid(req.params.itemId);
    res.json({ success: true, valid });
});

// всі предмети
router.get('/blocks', (req, res) => {
    res.json({ success: true, chains: blockchain.getAllChains() });
});

module.exports = router;
