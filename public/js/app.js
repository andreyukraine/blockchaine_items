class BlockchainApp {
    constructor() {
        this.apiBase = '/blockchain';
        this.loadChains();
        setInterval(() => this.loadChains(), 5000);
    }

    async loadChains() {
        const res = await fetch(`${this.apiBase}/blocks`);
        const data = await res.json();
        this.renderChains(data.chains || {});
    }

    renderChains(chains) {
        const user = document.getElementById('currentUser').value;
        const container = document.getElementById('blocksList');

        container.innerHTML = Object.keys(chains).map(itemId => {
            const chain = chains[itemId];
            const genesis = chain[0].transactions[0]; // Genesis транзакція
            const itemName = genesis.item || "Невідомо";
            const lastTx = chain[chain.length - 1].transactions[0];
            let actions = "";

            if (lastTx.type === "transfer" && lastTx.to === user) {
                actions = `
                    <button onclick="acceptItem('${itemId}', '${user}')">✅ Прийняти</button>
                    <button onclick="rejectItem('${itemId}', '${user}')">❌ Відхилити</button>
                `;
            }
            if (lastTx.type === "transfer" && lastTx.from === user) {
                actions = `<button onclick="cancelItem('${itemId}', '${user}')">🚫 Скасувати</button>`;
            }
            if (lastTx.type === "accept" && lastTx.by === user) {
                actions = `<button onclick="retransferItem('${itemId}', '${user}')">📤 Передати далі</button>`;
            }
            if (lastTx.type === "reject" && lastTx.returnedTo === user) {
                actions = `<button onclick="retransferItem('${itemId}', '${user}')">📤 Передати далі</button>`;
            }

            return `
                <div class="blockchain">
                    <h3>🔗 Ланцюг для предмета: ${itemName} (Штрихкод: ${itemId})</h3>
                    ${chain.map(block => `
                        <div class="block">
                            <h4>Блок #${block.index}</h4>
                            <p><strong>Хеш:</strong> <code>${block.hash}</code></p>
                            <p><strong>Попередній:</strong> <code>${block.previousHash}</code></p>
                            <p><strong>Подія:</strong> ${block.transactions[0].type}</p>
                            <p><strong>Дані:</strong> ${JSON.stringify(block.transactions[0])}</p>
                        </div>
                    `).join('')}
                    <div class="actions">${actions}</div>
                </div>
            `;
        }).join('');
    }

    async transferItem(from, to, itemName, barcode) {
        // Перевіряємо чи існує Genesis
        const res = await fetch(`${this.apiBase}/chain/${barcode}`);
        const result = await res.json();

        if (result.success && result.chain.length === 0) {
            // якщо Genesis ще немає → створюємо
            await fetch('/blockchain/create-item', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    itemId: barcode,
                    owner: from,
                    itemName
                })
            });
        }

        // робимо transfer
        const transferRes = await fetch('/blockchain/transfer-item', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ itemId: barcode, from, to })
        });

        const transferResult = await transferRes.json();

        if (!transferResult.success) {
            alert(`❌ Помилка: ${transferResult.error}`);
            return;
        }

        alert(`📤 Предмет "${itemName}" передано користувачу ${to}`);
        this.loadChains();
    }


    async acceptItem(itemId, user) {
        await fetch(`${this.apiBase}/accept-item`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ itemId, user })
        });
        this.loadChains();
    }

    async cancelItem(itemId, user) {
        await fetch(`${this.apiBase}/cancel-transfer`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ itemId, user })
        });
        this.loadChains();
    }

    async rejectItem(itemId, user) {
        await fetch(`${this.apiBase}/reject-transfer`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ itemId, user })
        });
        this.loadChains();
    }

    async retransferItem(itemId, from) {
        const to = prompt("Введіть адресу нового власника:");
        if (!to) return;
        await fetch(`${this.apiBase}/retransfer-item`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ itemId, from, to })
        });
        this.loadChains();
    }
}

let app;
document.addEventListener('DOMContentLoaded', () => {
    app = new BlockchainApp();
});

function createItemTransfer(event) {
    event.preventDefault();
    const barcode = document.getElementById('itemBarcode').value;
    const name = document.getElementById('itemName').value;
    const from = document.getElementById('transferFrom').value;
    const to = document.getElementById('transferTo').value;

    app.transferItem(from, to, name, barcode);

    document.getElementById('itemTransferModal').style.display = 'none';
    document.getElementById('itemBarcode').value = '';
    document.getElementById('itemName').value = '';
    document.getElementById('transferFrom').value = '';
    document.getElementById('transferTo').value = '';
}

function acceptItem(itemId, user) { app.acceptItem(itemId, user); }
function retransferItem(itemId, from) { app.retransferItem(itemId, from); }
function cancelItem(itemId, user) { app.cancelItem(itemId, user); }
function rejectItem(itemId, user) { app.rejectItem(itemId, user); }
