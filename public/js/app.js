// Login / Register modals

const loginModal = document.getElementById("login-modal");
const registerModal = document.getElementById("register-modal");
const loginForm = document.getElementById("login-form");
const registerForm = document.getElementById("register-form");

// Hides modals
function closeAllModals() {
    for (const modal of document.querySelectorAll(".modal-overlay")) {
        modal.classList.add("hidden");
    }
    document.body.classList.remove("modal-open");
}

// Shows modals
function openModal(modal) {
    closeAllModals();
    modal.classList.remove("hidden");
    document.body.classList.add("modal-open");
    modal.querySelector("input").focus();
}

// Open buttons in the navbar
document.getElementById("login-open-btn").addEventListener("click", () => openModal(loginModal));
document.getElementById("register-open-btn").addEventListener("click", () => openModal(registerModal));

// Links to switch between the two forms
document.getElementById("switch-to-register").addEventListener("click", () => openModal(registerModal));
document.getElementById("switch-to-login").addEventListener("click", () => openModal(loginModal));

// Close button
for (const button of document.querySelectorAll(".modal-close")) {
    button.addEventListener("click", closeAllModals);
}

// Stop the forms reloading the page; data will be sent with fetch() once the server is built
loginForm.addEventListener("submit", (event) => {
    event.preventDefault();
});

registerForm.addEventListener("submit", (event) => {
    event.preventDefault();
});