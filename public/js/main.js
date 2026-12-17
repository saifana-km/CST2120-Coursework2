// Logged-in user details
let currentUserId = null;
let followingIds = [];

// Sends a request to the server and returns the JSON reply
async function sendRequest(url, method, data) {
    const options = { method: method };

    if (data !== undefined) {
        options.headers = { "Content-Type": "application/json" };
        options.body = JSON.stringify(data);
    }

    try {
        const response = await fetch(url, options);
        return await response.json();
    } catch (error) {
        return { error: true, message: "Could not reach the server." };
    }
}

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

// Load logged user
async function refreshSession() {
    const result = await sendRequest("/M01088086/login", "GET");

    currentUserId = result.login ? result.userId : null;
    followingIds = [];

    if (currentUserId) {
        await loadProfile();
    }

    await refreshSession();
    loadPosts();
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
        document.getElementById("post-form").classList.add("hidden");
        await refreshSession();
        showPage("home-page");
    }
});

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

// Copy the template and fill it with one post's data
function createPostElement(post) {
    const postElement = postTemplate.content.cloneNode(true);
    const isLoggedIn = currentUserId !== null;
    const likes = post.likes || [];
    const comments = post.comments || [];

    postElement.querySelector(".post-name").textContent = post.authorName;
    postElement.querySelector(".post-time").textContent = post.time_stamp;
    postElement.querySelector(".post-text").textContent = post.content;

    if (post.media_path) {
        const image = document.createElement("img");
        image.src = post.media_path;
        image.alt = "Post image";
        image.className = "post-image";
        postElement.querySelector(".post-text").after(image);
    }

    // Follow button: hidden when logged out or on your own posts
    const followButton = postElement.querySelector(".follow-btn");
    if (!isLoggedIn || post.user_id === currentUserId) {
        followButton.remove();
    } else {
        setFollowButton(followButton, followingIds.includes(post.user_id));
        followButton.addEventListener("click", () => toggleFollow(post.user_id));
    }

    // Likes
    const likeButton = postElement.querySelector(".like-btn");
    const likeCount = postElement.querySelector(".like-count");
    likeCount.textContent = likes.length;
    likeButton.classList.toggle("liked", likes.includes(currentUserId));
    likeButton.disabled = !isLoggedIn;

    likeButton.addEventListener("click", async () => {
        const result = await sendRequest(`/M01088086/like/${post._id}`, "POST");
        if (result.likeCount !== undefined) {
            likeCount.textContent = result.likeCount;
            likeButton.classList.toggle("liked", result.liked);
        }
    });

    // Comments
    const commentsList = postElement.querySelector(".comments-list");
    const commentCount = postElement.querySelector(".comment-count");
    commentCount.textContent = comments.length;

    for (const comment of comments) {
        commentsList.append(createCommentElement(comment));
    }

    const commentForm = postElement.querySelector(".comment-form");
    if (!isLoggedIn) {
        commentForm.remove();
    } else {
        const commentInput = commentForm.querySelector(".comment-input");

        commentForm.querySelector(".comment-send").addEventListener("click", async () => {
            const text = commentInput.value.trim();
            if (text === "") {
                return;
            }

            const result = await sendRequest(`/M01088086/comments/${post._id}`, "POST", { text });
            if (result.commented) {
                commentsList.append(createCommentElement(result.comment));
                commentCount.textContent = Number(commentCount.textContent) + 1;
                commentInput.value = "";
            }
        });
    }

    return postElement;
}

// Build one comment line
function createCommentElement(comment) {
    const commentElement = document.createElement("p");
    commentElement.className = "comment";

    const name = document.createElement("span");
    name.className = "comment-name";
    name.textContent = comment.name;

    commentElement.append(name, comment.text);
    return commentElement;
}

// Show "Follow" or "Following" on a button
function setFollowButton(button, isFollowing) {
    button.textContent = isFollowing ? "Following" : "Follow";
    button.classList.toggle("following", isFollowing);
}

// Follow or unfollow a user, then refresh the profile and posts
async function toggleFollow(userId) {
    const isFollowing = followingIds.includes(userId);
    const result = await sendRequest(`/M01088086/follow/${userId}`, isFollowing ? "DELETE" : "POST");

    if (!result.error) {
        await loadProfile();
    }
}

// Fill a following or followers list on the profile page
function fillUserList(list, users, canUnfollow) {
    list.replaceChildren();

    if (users.length === 0) {
        const empty = document.createElement("li");
        empty.className = "empty-list";
        empty.textContent = "No one yet";
        list.append(empty);
        return;
    }

    for (const user of users) {
        const item = document.createElement("li");
        const name = document.createElement("span");
        name.textContent = user.name;
        item.append(name);

        if (canUnfollow) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "follow-btn following";
            button.textContent = "Unfollow";
            button.addEventListener("click", () => toggleFollow(user._id));
            item.append(button);
        }

        list.append(item);
    }
}

// Load the logged-in user's profile from the server
async function loadProfile() {
    const result = await sendRequest("/M01088086/profile", "GET");
    if (result.error || result.login === false) {
        return;
    }

    followingIds = result.following.map((user) => user._id);

    document.getElementById("profile-name").textContent = result.name;
    document.getElementById("following-count").textContent = result.following.length;
    document.getElementById("follower-count").textContent = result.followers.length;

    fillUserList(document.getElementById("following-list"), result.following, true);
    fillUserList(document.getElementById("followers-list"), result.followers, false);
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

// New post form

const postButton = document.getElementById("post-btn");
const postForm = document.getElementById("post-form");
const postContent = document.getElementById("post-content");
const postImage = document.getElementById("post-image");
const postImageName = document.getElementById("post-image-name");
const postMessage = document.getElementById("post-message");

// Open and close the form
postButton.addEventListener("click", () => {
    postForm.classList.toggle("hidden");
    postContent.focus();
});

// Show the chosen photo's file name
postImage.addEventListener("change", () => {
    postImageName.textContent = postImage.files.length > 0 ? postImage.files[0].name : "";
});

// Send the post: image posts go to /upload, text posts go to /contents
postForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    postMessage.textContent = "";

    const content = postContent.value.trim();
    const imageFile = postImage.files[0];

    if (content === "" && !imageFile) {
        postMessage.textContent = "Write something or add a photo.";
        return;
    }

    try {
        let response;

        if (imageFile) {
            const formData = new FormData();
            formData.append("myFile", imageFile);
            formData.append("content", content);
            response = await fetch("/M01088086/upload", { method: "POST", body: formData });
        } else {
            response = await fetch("/M01088086/contents", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ content })
            });
        }

        const result = await response.json();

        if (result.posted) {
            postForm.reset();
            postImageName.textContent = "";
            postForm.classList.add("hidden");
            loadPosts();
        } else {
            postMessage.textContent = result.message;
        }
    } catch (error) {
        postMessage.textContent = "Could not reach the server. Please try again.";
    }
});

// Fetching users
async function loadUsers() {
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

// Uploading images
async function uploadFile() {
    const serverResponse = document.getElementById("ServerResponse");

    serverResponse.innerHTML = "";

    let fileArray = document.getElementById("FileInput").files;
    if(fileArray.length !== 1){
        serverResponse.innerHTML = "Please select file to upload.";
        return;
    }
    const formData = new FormData();
    formData.append('myFile', fileArray[0]);

try {
    const response = await fetch("/M01088086/upload", {
        method: "POST",
        body: formData,
    });

    const result = await response.json();
    if(!result.upload){
        serverResponse.innerHTML = "Error uploading file: " + result.error;
        return;
    }

    serverResponse.innerHTML = `File uploaded successfully: ${result.filename}.`;

    document.querySelector('#UploadedImage').innerHTML = `<img src="uploads/${result.filename}">`;
}
catch (error){
    console.error("Error:", error);}
}

refreshSession();