// ===== Page switching =====

const pages = document.querySelectorAll(".page");
const pageButtons = document.querySelectorAll("[data-page]");

// Show one page, hide the rest, and highlight the matching nav button
function showPage(pageId) {
    for (const page of pages) {
        page.classList.toggle("hidden", page.id !== pageId);
    }
    for (const button of pageButtons) {
        button.classList.toggle("current", button.dataset.page === pageId);
    }
    window.scrollTo(0, 0);
}

for (const button of pageButtons) {
    button.addEventListener("click", () => showPage(button.dataset.page));
}

// ===== Validation patterns =====

// Letters, spaces, hyphens and apostrophes; 2–50 characters
const nameRegex = /^[A-Za-z][A-Za-z' -]{1,49}$/;

// Something@something.something with no spaces
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// At least 8 characters with a lower-case, upper-case, number and special character
const strongPasswordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d\s]).{8,}$/;

// ===== Error messages =====

function showError(fieldId, message) {
    document.getElementById(fieldId + "-error").textContent = message;
}

function clearErrors(form) {
    for (const error of form.querySelectorAll(".field-error")) {
        error.textContent = "";
    }
    const message = form.querySelector(".form-message");
    message.textContent = "";
    message.classList.remove("success");
}

// ===== Register form =====

const registerForm = document.getElementById("register-form");

registerForm.addEventListener("submit", (event) => {
    event.preventDefault();
    clearErrors(registerForm);

    const name = document.getElementById("register-name").value.trim();
    const email = document.getElementById("register-email").value.trim();
    const dob = document.getElementById("register-dob").value;
    const gender = document.getElementById("register-gender").value;
    const password = document.getElementById("register-password").value;
    let hasError = false;

    if (name === "") {
        showError("register-name", "Missing name");
        hasError = true;
    } else if (!nameRegex.test(name)) {
        showError("register-name", "Name can only contain letters, spaces, hyphens and apostrophes");
        hasError = true;
    }

    if (email === "") {
        showError("register-email", "Missing email");
        hasError = true;
    } else if (!emailRegex.test(email)) {
        showError("register-email", "Please enter a valid email address");
        hasError = true;
    }

    if (dob === "") {
        showError("register-dob", "Missing date of birth");
        hasError = true;
    } else if (new Date(dob) > new Date()) {
        showError("register-dob", "Date of birth can't be in the future");
        hasError = true;
    }

    if (gender === "") {
        showError("register-gender", "Missing gender");
        hasError = true;
    }

    if (password === "") {
        showError("register-password", "Missing password");
        hasError = true;
    } else if (!strongPasswordRegex.test(password)) {
        showError("register-password", "Password needs 8+ characters, an upper-case and lower-case letter, a number and a special character");
        hasError = true;
    }

    if (hasError) {
        return;
    }

    // Details are valid: send them to POST /{ID}/users with fetch() once the server is built
    const message = document.getElementById("register-message");
    message.classList.add("success");
    message.textContent = "All details are valid!";
});

// ===== Login form =====

const loginForm = document.getElementById("login-form");

loginForm.addEventListener("submit", (event) => {
    event.preventDefault();
    clearErrors(loginForm);

    const email = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value;
    let hasError = false;

    if (email === "") {
        showError("login-email", "Missing email");
        hasError = true;
    } else if (!emailRegex.test(email)) {
        showError("login-email", "Please enter a valid email address");
        hasError = true;
    }

    if (password === "") {
        showError("login-password", "Missing password");
        hasError = true;
    }

    if (hasError) {
        return;
    }

    // Details are valid: send them to POST /{ID}/login with fetch() once the server is built
    const message = document.getElementById("login-message");
    message.classList.add("success");
    message.textContent = "All details are valid!";
});