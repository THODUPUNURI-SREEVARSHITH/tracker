const API = "http://localhost:8053/api/expenses";
const AUTH_API = "http://localhost:8053/api/auth";

let allExpenses = []; // Global store array
let isListening = false; // Flag to prevent multiple voice triggers
let myPieChart = null; // Chart references
let myBarChart = null;

/* ================= NOTIFICATIONS ================= */
function showNotification(message, type = "success") {
    const notif = document.getElementById("notification");
    if (!notif) return;
    notif.textContent = message;
    notif.className = `notification ${type}`;
    notif.classList.remove("hidden");

    setTimeout(() => {
        notif.classList.add("hidden");
    }, 3000);
}

/* ================= CATEGORY AUTO-DETECTION ================= */
function autoDetectCategory(text) {
    if (!text) return;

    const rules = {
        "Food": ["pizza", "burger", "food", "restaurant", "swiggy", "zomato", "lunch", "dinner", "breakfast"],
        "Travel": ["bus", "train", "uber", "travel", "flight", "taxi", "metro", "cab"],
        "Shopping": ["amazon", "shopping", "clothes", "flipkart", "shoes", "mall", "myntra"],
        "Bills": ["electricity", "water", "rent", "internet", "wifi", "bill", "recharge"],
        "Entertainment": ["movie", "cinema", "netflix", "prime", "game", "spotify"]
    };

    const lowerText = text.toLowerCase();
    const categoryInput = document.getElementById("category");

    for (const [catName, keywords] of Object.entries(rules)) {
        for (let keyword of keywords) {
            if (lowerText.includes(keyword)) {
                categoryInput.value = catName;
                return;
            }
        }
    }
}

/* ================= AUTHENTICATION ================= */
async function register() {
    const username = document.getElementById("reg-username").value.trim();
    const password = document.getElementById("reg-password").value.trim();

    if (!username || !password) {
        alert("Please enter username and password");
        return;
    }

    try {
        const res = await fetch(`${AUTH_API}/register`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username, password })
        });
        const data = await res.json();
        
        if (res.ok) {
            alert("Registration successful! Please login.");
            window.location.href = "login.html";
        } else {
            alert(data.message || "Registration failed");
        }
    } catch (error) {
        console.error(error);
        alert("Error registering user");
    }
}

async function login() {
    const username = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value.trim();

    if (!username || !password) {
        alert("Please enter username and password");
        return;
    }

    try {
        const res = await fetch(`${AUTH_API}/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username, password })
        });
        
        if (res.ok) {
            const data = await res.json();
            localStorage.setItem("token", data.token);
            window.location.href = "index.html";
        } else {
            alert("Invalid username or password");
        }
    } catch (error) {
        console.error(error);
        alert("Error logging in");
    }
}

function logout() {
    localStorage.removeItem("token");
    window.location.href = "login.html";
}

/* ================= ADD EXPENSE ================= */
async function addExpense() {
    const title = document.getElementById("title").value.trim();
    const amount = document.getElementById("amount").value.trim();
    const category = document.getElementById("category").value.trim();

    if (!title || !amount || !category) {
        alert("Please fill all fields");
        return;
    }

    const data = { title, amount, category };
    const token = localStorage.getItem("token");

    try {
        const res = await fetch(API, {
            method: "POST",
            headers: { 
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}` 
            },
            body: JSON.stringify(data)
        });

        if (!res.ok) throw new Error("Failed to add expense");

        document.getElementById("title").value = "";
        document.getElementById("amount").value = "";
        document.getElementById("category").value = "";

        showNotification("Expense added successfully!", "success");
        loadExpenses();
    } catch (error) {
        console.error(error);
        showNotification("Error adding expense", "error");
    }
}

/* ================= LOAD EXPENSES ================= */
async function loadExpenses() {
    const token = localStorage.getItem("token");
    if (!token) return;

    try {
        const res = await fetch(API, {
            headers: { "Authorization": `Bearer ${token}` }
        });
        
        if (res.status === 401) {
            logout();
            return;
        }
        
        allExpenses = await res.json();
        
        updateCategoryDropdown();
        updateDashboard(allExpenses); // Update charts and summary

        // Only render UI if we are on index
        if (document.getElementById("list")) {
            renderExpenses(allExpenses);
        }

    } catch (error) {
        console.error(error);
        showNotification("Error loading expenses", "error");
    }
}

/* ================= RENDER EXPENSES ================= */
function renderExpenses(expensesToRender) {
    const list = document.getElementById("list");
    const emptyState = document.getElementById("empty-state");
    const searchInput = document.getElementById("search-input").value.toLowerCase();
    
    list.innerHTML = "";

    if (expensesToRender.length === 0) {
        emptyState.classList.remove("hidden");
        return;
    } else {
        emptyState.classList.add("hidden");
    }

    expensesToRender.forEach(e => {
        const li = document.createElement("li");

        // Highlight matching text using regex
        let titleDisplayed = e.title;
        if (searchInput && e.title.toLowerCase().includes(searchInput)) {
            const regex = new RegExp(`(${searchInput})`, 'gi');
            titleDisplayed = e.title.replace(regex, '<mark>$1</mark>');
        }

        const expenseInfo = document.createElement("div");
        expenseInfo.className = "expense-info";
        
        const titleSpan = document.createElement("div");
        titleSpan.className = "expense-title";
        titleSpan.innerHTML = titleDisplayed;

        const metaDiv = document.createElement("div");
        metaDiv.className = "expense-meta";
        
        const categorySpan = document.createElement("span");
        categorySpan.className = "expense-cat";
        categorySpan.textContent = e.category || 'Uncategorized';
        
        metaDiv.appendChild(categorySpan);
        
        expenseInfo.appendChild(titleSpan);
        expenseInfo.appendChild(metaDiv);

        const amountSpan = document.createElement("div");
        amountSpan.className = "expense-amount";
        amountSpan.textContent = `₹${parseFloat(e.amount).toFixed(2)}`;

        const delBtn = document.createElement("button");
        delBtn.textContent = "Delete";
        delBtn.className = "btn btn-danger";
        delBtn.style.display = "none";

        delBtn.onclick = async () => {
            try {
                const token = localStorage.getItem("token");
                await fetch(`${API}/${e.id}`, {
                    method: "DELETE",
                    headers: { "Authorization": `Bearer ${token}` }
                });

                showNotification("Deleted successfully!", "success");
                loadExpenses();
            } catch (error) {
                console.error(error);
                showNotification("Error deleting expense", "error");
            }
        };

        li.appendChild(expenseInfo);
        li.appendChild(amountSpan);
        
        // Add delete button on hover
        li.onmouseenter = () => { delBtn.style.display = "block"; };
        li.onmouseleave = () => { delBtn.style.display = "none"; };
        
        li.appendChild(delBtn);
        list.appendChild(li);
    });
}

/* ================= DASHBOARD & CHARTS ================= */
function updateDashboard(expenses) {
    // 1. Update Summary Cards
    const totalAmount = expenses.reduce((acc, curr) => acc + curr.amount, 0);
    const transactionCount = expenses.length;
    // Note: Since the backend Expense model lacks a Date field, we map "This Month" to Total.
    const monthAmount = totalAmount; 

    if (document.getElementById("total-expenses")) {
        document.getElementById("total-expenses").textContent = `₹${totalAmount.toFixed(2)}`;
        document.getElementById("month-expenses").textContent = `₹${monthAmount.toFixed(2)}`; 
        document.getElementById("count-expenses").textContent = transactionCount;
    }

    // 2. Prepare Data for Charts
    if (!document.getElementById("pieChart") || !document.getElementById("barChart")) return;

    let categoryCount = {};
    expenses.forEach(e => {
        let cName = e.category && e.category.trim() !== "" ? e.category : "Uncategorized";
        categoryCount[cName] = (categoryCount[cName] || 0) + e.amount;
    });

    const labels = Object.keys(categoryCount);
    const data = Object.values(categoryCount);
    // Premium color palette: muted golds, grays, and whites
    const bgColors = ['#c6a96b', '#a47148', '#7a8a8a', '#8b7355', '#8d7a6b', '#9e9d9d', '#b5a896'];
    const borderColors = ['#f5f5f5', '#f5f5f5', '#f5f5f5', '#f5f5f5', '#f5f5f5', '#f5f5f5', '#f5f5f5'];

    // 3. Render Pie Chart
    const ctxPie = document.getElementById('pieChart').getContext('2d');
    if (myPieChart) myPieChart.destroy();
    
    myPieChart = new Chart(ctxPie, {
        type: 'doughnut',
        data: {
            labels: labels.length > 0 ? labels : ["No Data"],
            datasets: [{
                data: data.length > 0 ? data : [1],
                backgroundColor: data.length > 0 ? bgColors : ['#383838'],
                borderColor: data.length > 0 ? borderColors : ['#1c1c1c'],
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: { 
                    position: 'bottom',
                    labels: {
                        color: '#f5f5f5',
                        font: { family: "'Inter', sans-serif", size: 13 },
                        padding: 15
                    }
                },
                title: { 
                    display: false
                }
            }
        }
    });

    // 4. Render Bar Chart (Amount per Expense or Top Expenses)
    // For visual spread, let's group by title if few, or just map top 10 titles
    let titles = expenses.map(e => e.title);
    let amounts = expenses.map(e => e.amount);

    if (titles.length > 10) {
        titles = titles.slice(0, 10);
        amounts = amounts.slice(0, 10);
    }

    const ctxBar = document.getElementById('barChart').getContext('2d');
    if (myBarChart) myBarChart.destroy();

    myBarChart = new Chart(ctxBar, {
        type: 'bar',
        data: {
            labels: titles.length > 0 ? titles : ["No Data"],
            datasets: [{
                label: 'Amount (₹)',
                data: amounts.length > 0 ? amounts : [0],
                backgroundColor: '#c6a96b',
                borderColor: '#a47148',
                borderWidth: 1,
                borderRadius: 6,
                barThickness: 'flex'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            indexAxis: 'x',
            scales: {
                y: { 
                    beginAtZero: true,
                    ticks: { color: '#a1a1aa', font: { size: 12 } },
                    grid: { color: '#2a2a2a', drawBorder: false }
                },
                x: {
                    ticks: { color: '#a1a1aa', font: { size: 12 } },
                    grid: { display: false }
                }
            },
            plugins: {
                legend: { 
                    labels: { color: '#f5f5f5', font: { family: "'Inter', sans-serif", size: 13 } }
                },
                title: { display: false }
            }
        }
    });

}

/* ================= FILTER / SEARCH ================= */
function updateCategoryDropdown() {
    const categoryFilter = document.getElementById("category-filter");
    if (!categoryFilter) return;

    const currentVal = categoryFilter.value;
    const uniqueCategories = [...new Set(allExpenses.map(e => e.category).filter(Boolean))];
    
    categoryFilter.innerHTML = `<option value="All">All Categories</option>`;
    uniqueCategories.forEach(cat => {
        const option = document.createElement("option");
        option.value = cat;
        option.textContent = cat;
        categoryFilter.appendChild(option);
    });

    if (uniqueCategories.includes(currentVal)) {
        categoryFilter.value = currentVal;
    }
}

function filterExpenses() {
    const searchInput = document.getElementById("search-input").value.toLowerCase();
    const selectedCategory = document.getElementById("category-filter").value;

    const filtered = allExpenses.filter(e => {
        const matchesSearch = (e.title && e.title.toLowerCase().includes(searchInput)) || 
                              (e.category && e.category.toLowerCase().includes(searchInput));
        const matchesCategory = selectedCategory === "All" || e.category === selectedCategory;

        return matchesSearch && matchesCategory;
    });

    renderExpenses(filtered);
}

/* ================= VOICE INPUT ================= */
function startVoice() {
    if (isListening) return; // Prevent multiple triggers

    if (window.location.protocol === 'file:') {
        alert("Voice recognition requires HTTP/HTTPS. Please run using http://localhost.");
        return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
        alert("Speech recognition not supported in this browser. Please try Google Chrome.");
        return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.continuous = false; // Strictly false
    recognition.interimResults = false;

    const voiceBtn = document.getElementById("voice-btn");
    const titleInput = document.getElementById("title");
    const originalPlaceholder = titleInput.placeholder;

    recognition.onstart = function () {
        isListening = true;
        titleInput.placeholder = "Listening...";
        titleInput.value = "";
        
        // Disable button while listening to prevent interactions
        if (voiceBtn) {
            voiceBtn.disabled = true;
            voiceBtn.textContent = "Listening...";
        }
    };

    recognition.onresult = function (event) {
        const text = event.results[0][0].transcript;
        
        // Feed FULL spoken text directly into title
        document.getElementById("title").value = text;
        
        // Auto categorize utilizing keyword matching function
        autoDetectCategory(text);

        // Map trailing numbers to amount via regex
        const numberMatch = text.match(/\d+/);
        if (numberMatch) {
            document.getElementById("amount").value = numberMatch[0];
        }
    };

    recognition.onerror = function (event) {
        console.error("Voice error:", event.error);
        if (event.error === 'aborted') return; // Ignore aborted calls safely

        if (event.error === 'not-allowed') {
            alert("Microphone permission denied. Please allow microphone access in your browser preferences.");
        } else if (event.error === 'no-speech') {
            alert("No voice detected. Please click to try again and speak clearly.");
        } else if (event.error === 'network') {
            alert("Network error: Voice services require an internet connection.");
        } else {
            alert("Voice error: " + event.error);
        }
    };

    recognition.onend = function () {
        isListening = false;
        titleInput.placeholder = "Expense title"; // Reset Placeholder purely
        
        // Re-enable and reset button
        if (voiceBtn) {
            voiceBtn.disabled = false;
            voiceBtn.textContent = "Voice Input";
        }
    };

    try {
        recognition.start();
    } catch (e) {
        console.error(e);
        isListening = false;
        if (voiceBtn) {
            voiceBtn.disabled = false;
            voiceBtn.textContent = "Voice Input";
        }
    }
}