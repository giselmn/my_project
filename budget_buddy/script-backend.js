
const API_URL = "http://127.0.0.1:8000";

let authToken = null;
let incomeIsSet = false;

// ==========================================
// LOGIN
// ==========================================

async function login(username, password) {
    const response = await fetch(`${API_URL}/token`, {
        method: "POST",
        headers: {
            "Content-Type": "application/x-www-form-urlencoded"
        },
        body: new URLSearchParams({ username, password })
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.detail || "Login failed");
    }

    authToken = data.access_token;
    console.log("Login successful!");
}

// Reusable function for authenticated requests
function getAuthHeaders() {
    return {
        Authorization: `Bearer ${authToken}`
    };
}

// ==========================================
// LOGIN FORM EVENT
// ==========================================

document.getElementById("login-form").addEventListener("submit", async function (e) {
    e.preventDefault();

    const username = document.getElementById("username").value;
    const password = document.getElementById("password").value;

    const loginMessage = document.getElementById("login-message");

    try {
        await login(username, password);

        loginMessage.style.display = "none";

        // Switch from login to budget screen
        document.getElementById("login-form").style.display = "none";
        document.getElementById("budget-section").style.display = "block";

        // Load the user's saved budget
        await fetchInitialData();

    } catch (error) {
        loginMessage.textContent = error.message;
        loginMessage.style.display = "block";

        console.error("Login error:", error);
    }
});

// ==========================================
// LOAD SAVED BUDGET DATA
// ==========================================

async function fetchInitialData() {
    try {
        // Get saved income and remaining balance
        const balanceResponse = await fetch(`${API_URL}/balance`, {
            headers: getAuthHeaders()
        });

        if (!balanceResponse.ok) {
            throw new Error("Could not retrieve your saved balance.");
        }

        const balanceData = await balanceResponse.json();

        const initialIncome = Number(balanceData.totalIncome) || 0;
        const remainingBalance = Number(balanceData.remainingBalance) || 0;

        // Update income and balance on the page
        document.getElementById("initial-income").textContent =
            initialIncome.toFixed(2);

        document.getElementById("remaining-balance").textContent =
            remainingBalance.toFixed(2);

        // Determine whether the user already has income saved
        incomeIsSet = initialIncome > 0;

        // Clear income input if income already exists
        if (incomeIsSet) {
            document.getElementById("income").value = initialIncome;
        }

        // Get saved expenses
        const expensesResponse = await fetch(`${API_URL}/expenses`, {
            headers: getAuthHeaders()
        });

        if (!expensesResponse.ok) {
            throw new Error("Could not retrieve your saved expenses.");
        }

        const expensesData = await expensesResponse.json();

        // Display saved expenses
        updateExpenseReport(expensesData.expenses);

        console.log("Saved budget loaded successfully!");

    } catch (error) {
        console.error("Error loading budget:", error);
        document.getElementById("result").textContent =
            "Unable to load your saved budget. Please try again.";
        throw error;
    }
}

// ==========================================
// BUDGET FORM
// ==========================================

document.getElementById("budget-form").addEventListener("submit", async function (e) {
    e.preventDefault();

    const income = parseFloat(document.getElementById("income").value);
    const expenseAmount = parseFloat(document.getElementById("expenses").value);
    const expenseCategory = document.getElementById("expense-category").value.trim();

    const result = document.getElementById("result");

    // Check that an expense was entered
    if (!Number.isFinite(expenseAmount) || expenseAmount <= 0 || !expenseCategory) {
        result.textContent = "Please enter a valid expense amount and category.";
        return;
    }

    try {
        // Set income only if the user does not already have income
        if (!incomeIsSet) {

            if (!Number.isFinite(income) || income <= 0) {
                result.textContent = "Please enter a valid initial income.";
                return;
            }

            const incomeResponse = await fetch(`${API_URL}/set-income`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    ...getAuthHeaders()
                },
                body: JSON.stringify({ income })
            });

            const incomeData = await incomeResponse.json();

            if (!incomeResponse.ok) {
                throw new Error(incomeData.detail || "Failed to set income.");
            }

            incomeIsSet = true;

            console.log("Income saved:", incomeData.initialIncome);

            document.getElementById("income").value = "";
        }

        // Add expense
        const expenseResponse = await fetch(`${API_URL}/add-expense`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                ...getAuthHeaders()
            },
            body: JSON.stringify({
                expense: expenseAmount,
                category: expenseCategory
            })
        });

        const expenseData = await expenseResponse.json();

        if (!expenseResponse.ok) {
            throw new Error(expenseData.detail || "Failed to add expense.");
        }

        result.textContent =
            `You spent $${expenseAmount.toFixed(2)} on ${expenseCategory}.`;

        await fetchInitialData();

        const remainingBalance = parseFloat(
            document.getElementById("remaining-balance").textContent
        );
        
        if (remainingBalance <= 0) {
            document.getElementById("character-img").src = "assets/remie_work.gif";
        } else {
            document.getElementById("character-img").src = "assets/remie_proud.webp";
        }

        // Refresh balance and expense report using backend data
        await fetchInitialData();

        // Clear expense inputs
        document.getElementById("expenses").value = "";
        document.getElementById("expense-category").value = "";

    } catch (error) {
        console.error("Budget error:", error);
        result.textContent = error.message;
        document.getElementById("character-img").src = "assets/remie_work.gif";
    }
});

// ==========================================
// EXPENSE REPORT
// ==========================================

function updateExpenseReport(expenses) {
    const reportDiv = document.getElementById("expense-report");

    // Clear previous report
    reportDiv.innerHTML = "";

    if (!expenses || expenses.length === 0) {
        reportDiv.textContent = "No expenses recorded yet.";
        return;
    }

    // Group expenses by category
    const categoryTotals = {};

    expenses.forEach((expense) => {
        if (!categoryTotals[expense.category]) {
            categoryTotals[expense.category] = 0;
        }

        categoryTotals[expense.category] += Number(expense.amount) || 0;
    });

    // Display category totals
    for (const [category, total] of Object.entries(categoryTotals)) {
        const reportItem = document.createElement("p");

        reportItem.textContent =
            `${category}: $${total.toFixed(2)}`;

        reportDiv.appendChild(reportItem);
    }
}

// ==========================================
// RESET BUDGET
// ==========================================

document.getElementById("Clear-button").addEventListener("click", async function () {
    try {
        const response = await fetch(`${API_URL}/reset`, {
            method: "POST",
            headers: getAuthHeaders()
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || "Failed to reset budget.");
        }

        console.log(data.message);

        // Reset income state
        incomeIsSet = false;

        // Clear inputs
        document.getElementById("income").value = "";
        document.getElementById("expenses").value = "";
        document.getElementById("expense-category").value = "";

        // Reset displayed balance
        document.getElementById("initial-income").textContent = "0.00";
        document.getElementById("remaining-balance").textContent = "0.00";

        // Clear result
        document.getElementById("result").textContent = "";

        // Reset character
        document.getElementById("character-img").src = "assets/remie_think.gif";

        // Clear expense report
        document.getElementById("expense-report").innerHTML = "";

        alert("Your budget has been reset!");

    } catch (error) {
        console.error("Error resetting budget:", error);
        alert(error.message);
    }
});
