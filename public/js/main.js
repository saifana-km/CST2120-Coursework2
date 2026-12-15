// Page switching

const pages = document.querySelectorAll(".page");
const pageButtons = document.querySelectorAll("[data-page]");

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

// Validation patterns

const nameRegex = /^[A-Za-z][A-Za-z' -]{1,49}$/;
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const strongPasswordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d\s]).{8,}$/;

// Error messages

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

// Navbar Login State

// Shows navbar respective to login status
function updateLoginState(isLoggedIn, name) {
    for (const item of document.querySelectorAll(".logged-in")) {
        item.classList.toggle("hidden", !isLoggedIn);
    }
    for (const item of document.querySelectorAll(".logged-out")) {
        item.classList.toggle("hidden", isLoggedIn);
    }
    if (isLoggedIn) {
        document.getElementById("profile-name").textContent = name;
    }
}

// Check login status
async function checkLoginStatus() {
    try {
        const response = await fetch(`/M01088086/login`);
        const result = await response.json();
        updateLoginState(result.login, result.name);
    } catch (error) {
        updateLoginState(false);
    }
}

// Register

const registerForm = document.getElementById("register-form");

registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearErrors(registerForm);

    const name = document.getElementById("register-name").value.trim();
    const email = document.getElementById("register-email").value.trim();
    const dob = document.getElementById("register-dob").value;
    const gender = document.getElementById("register-gender").value;
    const password = document.getElementById("register-password").value;
    const message = document.getElementById("register-message");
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

    try {
        const response = await fetch("/M01088086/users", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, email, dob, gender, password })
        });
        const result = await response.json();

        if (result.registration) {
            message.classList.add("success");
            message.textContent = "Account created! Taking you to login...";
            registerForm.reset();
            setTimeout(() => showPage("login-page"), 1500);
        } else {
            message.textContent = result.message;
        }
    } catch (error) {
        message.textContent = "Could not reach the server. Please try again.";
    }
});

// Login

const loginForm = document.getElementById("login-form");

loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearErrors(loginForm);

    const email = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value;
    const message = document.getElementById("login-message");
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

    try {
        const response = await fetch("/M01088086/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password })
        });
        const result = await response.json();

        if (result.login) {
            loginForm.reset();
            updateLoginState(true, result.name);
            showPage("home-page");
        } else {
            message.textContent = result.message;
        }
    } catch (error) {
        message.textContent = "Could not reach the server. Please try again.";
    }
});

// Logout

document.getElementById("logout-btn").addEventListener("click", async () => {
    try {
        await fetch("/M01088086/login", { method: "DELETE" });
    } finally {
        updateLoginState(false);
        showPage("home-page");
    }
});

checkLoginStatus();

// POSTS

const postsContainer = document.getElementById("posts-container");
const postTemplate = document.getElementById("post-template");

// Time stamp
function timeAgo(timeStamp) {
    const minutes = Math.floor((Date.now() - new Date(timeStamp)) / 60000);

    if (minutes < 1) {
        return "Just now";
    }
    if (minutes < 60) {
        return minutes + " min ago";
    }

    const hours = Math.floor(minutes / 60);
    if (hours < 24) {
        return hours + (hours === 1 ? " hour ago" : " hours ago");
    }

    const days = Math.floor(hours / 24);
    return days + (days === 1 ? " day ago" : " days ago");
}

// Show messages
function showPostsMessage(text) {
    const message = document.createElement("p");
    message.className = "posts-message";
    message.textContent = text;
    postsContainer.replaceChildren(message);
}

// Post template
function createPostElement(post) {
    const postElement = postTemplate.content.cloneNode(true);

    postElement.querySelector(".post-name").textContent = post.authorName;
    postElement.querySelector(".post-time").textContent = timeAgo(post.time_stamp);
    postElement.querySelector(".post-text").textContent = post.content;

    const likeButton = postElement.querySelector(".like-btn");
    likeButton.addEventListener("click", () => {
        const count = likeButton.querySelector(".like-count");
        const liked = likeButton.classList.toggle("liked");
        count.textContent = Number(count.textContent) + (liked ? 1 : -1);
    });

    return postElement;
}

// Fetching posts
async function loadPosts() {
    try {
        const response = await fetch("/M01088086/contents");
        const result = await response.json();

        if (result.error) {
            showPostsMessage(result.message);
            return;
        }

        if (result.posts.length === 0) {
            showPostsMessage("No posts yet.");
            return;
        }

        postsContainer.replaceChildren();
        for (const post of result.posts) {
            postsContainer.append(createPostElement(post));
        }
    } catch (error) {
        showPostsMessage("Could not load posts: " + error.message);
    }
}

loadPosts();