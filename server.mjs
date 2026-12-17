import { MongoClient, ServerApiVersion, ObjectId } from 'mongodb';
import 'dotenv/config';
import fileUpload from "express-fileupload";
import express from "express";
import bodyParser from 'body-parser';
import expressSession from 'express-session';
import { v4 as uuidv4 } from "uuid";
import axios from "axios";

// MongoDB Setup
const userName = "ss5164_db_user";
const server = "cluster0.h0feokf.mongodb.net";

const encodedUsername = encodeURIComponent(userName);
const encodedPassword = encodeURIComponent(process.env.password);

const connectionURI = `mongodb+srv://${encodedUsername}:${encodedPassword}@${server}/?retryWrites=true&w=majority`;

const client = new MongoClient(connectionURI, {
    serverApi: {
        version: ServerApiVersion.v1,
        strict: false,
        deprecationErrors: true,
    }
});

const database = client.db("CST2120_CW2");
const usersCollection = database.collection("Users");
const postsCollection = database.collection("Posts");

// Express Setup
const app = express();
app.use(bodyParser.json());
app.use(fileUpload());
app.use(express.static("public"));

app.use(
    expressSession({
        secret: 'cst2120 secret',
        cookie: { maxAge: 60 * 60 * 1000 },
        resave: false,
        saveUninitialized: false
    })
);

// FUNCTIONS

// Checks for session
function requireLogin(request, response, next) {
    if (!("email" in request.session)) {
        response.send({ login: false, message: "You must be logged in." });
        return;
    }
    next();
}

// Adds the author's name to each post
async function addAuthorNames(posts) {
    const userIds = posts
        .map((post) => post.user_id)
        .filter((id) => ObjectId.isValid(id))
        .map((id) => new ObjectId(id));

    const authors = await usersCollection
        .find({ _id: { $in: userIds } }, { projection: { name: 1 } })
        .toArray();

    for (const post of posts) {
        const author = authors.find((user) => user._id.toString() === post.user_id);
        post.authorName = author ? author.name : "Unknown user";
    }
}

// GROQ AI
async function askGroq(systemPrompt, userMessage) {
    const result = await axios.post(
        "https://api.groq.com/openai/v1/chat/completions",
        {
            model: "openai/gpt-oss-120b",
            messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: userMessage }
            ],
            max_tokens: 1000,
            reasoning_effort: "low"
        },
        { headers: { Authorization: "Bearer " + process.env.GROQ_API_KEY } }
    );

    return result.data.choices[0].message.content;
}

// Register
app.post("/M01088086/users", async (request, response) => {
    const newUser = request.body;

    if (newUser.email === undefined || newUser.password === undefined || newUser.name === undefined ||
        newUser.dob === undefined || newUser.gender === undefined) {
        response.send({ error: true, message: "New user must have completed given fields." });
        return;
    }

    try {
        const existingUser = await usersCollection.findOne({ email: newUser.email });
        if (existingUser) {
            response.send({ error: true, message: "Email is already registered." });
            return;
        }

        await usersCollection.insertOne({
            name: newUser.name,
            email: newUser.email,
            dob: newUser.dob,
            gender: newUser.gender,
            password: newUser.password,
            following: []
        });

        response.send({ registration: true, email: newUser.email });
    } catch (error) {
        response.send({ error: true, message: "Database error." });
    }
});

// Search users
app.get("/M01088086/users", async (request, response) => {
    const searchTerm = request.query.q || "";

    try {
        const users = await usersCollection
            .find({ name: { $regex: searchTerm, $options: "i" } }, { projection: { name: 1 } })
            .toArray();

        response.send({ users: users });
    } catch (error) {
        response.send({ error: true, message: "Database error." });
    }
});

// Login Status
app.get("/M01088086/login", (request, response) => {
    if (!("email" in request.session)) {
        response.send({ login: false });
    } else {
        response.send({ login: true, userId: request.session.userId, email: request.session.email, name: request.session.name });
    }
});

// Log In
app.post("/M01088086/login", async (request, response) => {
    const userLogin = request.body;

    try {
        const user = await usersCollection.findOne({ email: userLogin.email });

        if (user && user.password === userLogin.password) {
            request.session.userId = user._id.toString();
            request.session.email = user.email;
            request.session.name = user.name;

            response.send({ login: true, userId: request.session.userId, email: user.email, name: user.name });
            return;
        }

        response.send({ login: false, message: "Email or password incorrect." });
    } catch (error) {
        response.send({ login: false, message: "Database error." });
    }
});

// Log Out
app.delete("/M01088086/login", (request, response) => {
    request.session.destroy((error) => {
        if (error) {
            response.send({ error: true, message: "Could not log out." });
        } else {
            response.send({ login: false });
        }
    });
});

// Posting
app.post("/M01088086/contents", requireLogin, async (request, response) => {
    const newPost = request.body;

    if (newPost.content === undefined || newPost.content.trim() === "") {
        response.send({ error: true, message: "Post must have some content." });
        return;
    }

    try {
        await postsCollection.insertOne({
            user_id: request.session.userId,
            content: newPost.content.trim(),
            media_type: ".txt",
            time_stamp: new Date().toISOString()
        });

        response.send({ posted: true, message: "Post created." });
    } catch (error) {
        response.send({ error: true, message: "Database error." });
    }
});

// Search / List Posts
app.get("/M01088086/contents", async (request, response) => {
    const searchTerm = request.query.q || "";

    try {
        const posts = await postsCollection
            .find({ content: { $regex: searchTerm, $options: "i" } })
            .sort({ time_stamp: -1 })
            .toArray();

        await addAuthorNames(posts);

        response.send({ posts: posts });
    } catch (error) {
        response.send({ error: true, message: "Database error." });
    }
});

// Posting with an image
app.post("/M01088086/upload", requireLogin, async (request, response) => {
    if (!request.files || !request.files.myFile) {
        response.send({ upload: false, message: "File missing." });
        return;
    }

    const myFile = request.files.myFile;

    if (!myFile.mimetype.startsWith("image/")) {
        response.send({ upload: false, message: "Only image files are allowed." });
        return;
    }

    const newFileName = uuidv4() + "-" + myFile.name;
    const mediaType = myFile.name.slice(myFile.name.lastIndexOf("."));
    const caption = request.body.content || "";

    try {
        await myFile.mv("./public/uploads/" + newFileName);

        await postsCollection.insertOne({
            user_id: request.session.userId,
            content: caption.trim(),
            media_type: mediaType,
            media_path: "/uploads/" + newFileName,
            time_stamp: new Date().toISOString()
        });

        response.send({ upload: true, posted: true, serverPath: "/uploads/" + newFileName });
    } catch (error) {
        response.send({ upload: false, message: "Could not save file." });
    }
});

// Follow a user
app.post("/M01088086/follow/:userId", requireLogin, async (request, response) => {
    const userToFollow = request.params.userId;

    if (!ObjectId.isValid(userToFollow)) {
        response.send({ error: true, message: "Invalid user ID." });
        return;
    }

    if (userToFollow === request.session.userId) {
        response.send({ error: true, message: "You cannot follow yourself." });
        return;
    }

    try {
        const user = await usersCollection.findOne({ _id: new ObjectId(userToFollow) });
        if (!user) {
            response.send({ error: true, message: "User not found." });
            return;
        }

        await usersCollection.updateOne(
            { _id: new ObjectId(request.session.userId) },
            { $addToSet: { following: userToFollow } }
        );

        response.send({ followed: true, message: "You are now following " + user.name + "." });
    } catch (error) {
        response.send({ error: true, message: "Database error." });
    }
});

// Unfollow a user
app.delete("/M01088086/follow/:userId", requireLogin, async (request, response) => {
    const userToUnfollow = request.params.userId;

    try {
        await usersCollection.updateOne(
            { _id: new ObjectId(request.session.userId) },
            { $pull: { following: userToUnfollow } }
        );

        response.send({ unfollowed: true, message: "User unfollowed." });
    } catch (error) {
        response.send({ error: true, message: "Database error." });
    }
});

// Feed: posts only from users you follow
app.get("/M01088086/feed", requireLogin, async (request, response) => {
    try {
        const currentUser = await usersCollection.findOne({ _id: new ObjectId(request.session.userId) });
        const following = currentUser.following || [];

        const posts = await postsCollection
            .find({ user_id: { $in: following } })
            .sort({ time_stamp: -1 })
            .toArray();

        await addAuthorNames(posts);

        response.send({ posts: posts });
    } catch (error) {
        response.send({ error: true, message: "Database error." });
    }
});

// Profile: the logged-in user's own following and followers
app.get("/M01088086/profile", requireLogin, async (request, response) => {
    try {
        const me = await usersCollection.findOne(
            { _id: new ObjectId(request.session.userId) },
            { projection: { password: 0 } }
        );

        const followingIds = (me.following || [])
            .filter((id) => ObjectId.isValid(id))
            .map((id) => new ObjectId(id));

        const following = await usersCollection
            .find({ _id: { $in: followingIds } }, { projection: { name: 1 } })
            .toArray();

        const followers = await usersCollection
            .find({ following: request.session.userId }, { projection: { name: 1 } })
            .toArray();

        response.send({ name: me.name, following: following, followers: followers });
    } catch (error) {
        response.send({ error: true, message: "Database error." });
    }
});

// Like or unlike a post
app.post("/M01088086/like/:postId", requireLogin, async (request, response) => {
    const postId = request.params.postId;

    if (!ObjectId.isValid(postId)) {
        response.send({ error: true, message: "Invalid post ID." });
        return;
    }

    try {
        const post = await postsCollection.findOne({ _id: new ObjectId(postId) });
        if (!post) {
            response.send({ error: true, message: "Post not found." });
            return;
        }

        const likes = post.likes || [];
        const alreadyLiked = likes.includes(request.session.userId);
        const update = alreadyLiked
            ? { $pull: { likes: request.session.userId } }
            : { $addToSet: { likes: request.session.userId } };

        await postsCollection.updateOne({ _id: new ObjectId(postId) }, update);

        response.send({ liked: !alreadyLiked, likeCount: likes.length + (alreadyLiked ? -1 : 1) });
    } catch (error) {
        response.send({ error: true, message: "Database error." });
    }
});

// Comment on a post
app.post("/M01088086/comments/:postId", requireLogin, async (request, response) => {
    const postId = request.params.postId;
    const text = (request.body.text || "").trim();

    if (!ObjectId.isValid(postId) || text === "") {
        response.send({ error: true, message: "Comment must have some text." });
        return;
    }

    const comment = {
        user_id: request.session.userId,
        name: request.session.name,
        text: text,
        time_stamp: new Date().toISOString()
    };

    try {
        const result = await postsCollection.updateOne(
            { _id: new ObjectId(postId) },
            { $push: { comments: comment } }
        );

        if (result.matchedCount === 0) {
            response.send({ error: true, message: "Post not found." });
            return;
        }

        response.send({ commented: true, comment: comment });
    } catch (error) {
        response.send({ error: true, message: "Database error." });
    }
});

// Third-party data: a random recipe from TheMealDB
app.get("/M01088086/meal", async (request, response) => {
    try {
        const result = await axios.get("https://www.themealdb.com/api/json/v1/1/random.php");
        const meal = result.data.meals[0];

        response.send({
            name: meal.strMeal,
            category: meal.strCategory,
            area: meal.strArea,
            image: meal.strMealThumb,
            link: meal.strSource || meal.strYoutube || ""
        });
    } catch (error) {
        response.send({ error: true, message: "Could not get a recipe right now." });
    }
});

// AI feature 1: cooking assistant chat
app.post("/M01088086/ai/chat", async (request, response) => {
    const message = (request.body.message || "").trim();

    if (message === "") {
        response.send({ error: true, message: "Please type a question." });
        return;
    }

    try {
        const reply = await askGroq(
            "You are a friendly cooking assistant for The Cooking Corner, a recipe-sharing website. " +
            "Give short, practical answers about recipes, ingredients and cooking tips in under 100 words.",
            message
        );
        response.send({ reply: reply });
    } catch (error) {
        response.send({ error: true, message: "The AI is not available right now." });
    }
});

// Server Start
async function startServer() {
    await client.connect();
    console.log("Connected to MongoDB");

    app.listen(8080, () => console.log("Listening on http://localhost:8080"));
}

startServer();