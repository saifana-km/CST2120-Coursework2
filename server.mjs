import { MongoClient, ServerApiVersion, ObjectId } from 'mongodb';
import 'dotenv/config';
import fileUpload from "express-fileupload";
import express from "express";
import bodyParser from 'body-parser';
import expressSession from 'express-session';

// MongoDB Setup
const userName = "ss5164_db_user";
const server = "cluster0.h0feokf.mongodb.net";

const encodedUsername = encodeURIComponent(userName);
const encodedPassword = encodeURI(process.env.password);

const connectionURI = `mongodb+srv://${encodedUsername}:${encodedPassword}@${server}/?retryWrites=true&w=majority`

const client = new MongoClient(connectionURI, {
    serverApi: {
        version: ServerApiVersion.v1,
        strict: false,
        deprecationErrors: true,
    }
});

// Express Setup
const database = client.db("CST2120_CW2");
const usersCollection = database.collection("Users");
const postsCollection = database.collection("Posts");
const contentsCollection = database.collection("Posts")

const app = express();
app.use(bodyParser.json());
app.use(express.static("public"));

app.use(
    expressSession({
        secret: 'cst2120 secret',
        cookie: {maxAge: 60000},
        resave: false,
        saveUninitialized: true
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

// Log out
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


// Posts
app.get("/M01088086/contents", async (request, response) => {
    const searchTerm = request.query.q || "";

    try {
        const posts = await postsCollection
            .find({ content: { $regex: searchTerm, $options: "i" } })
            .sort({ time_stamp: -1 })
            .toArray();

        // Look up the name of each post's author
        const userIds = posts
            .map((post) => post.user_id)
            .filter((id) => ObjectId.isValid(id))
            .map((id) => new ObjectId(id));

        const authors = await usersCollection
            .find({ _id: { $in: userIds } }, { projection: { name: 1 } })
            .toArray();

        for (const post of posts) {
            const author = authors.find((user) => user._id.toString() === post.user_id);
            post.authorName = author ? author.name : "Judie";
        }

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
        await myFile.mv("./public/images/" + newFileName);

        await contentsCollection.insertOne({
            user_id: request.session.userId,
            content: caption.trim(),
            media_type: mediaType,
            media_path: "/images/" + newFileName,
            time_stamp: new Date().toISOString()
        });

        response.send({ upload: true, posted: true, serverPath: "/images/" + newFileName });
    } catch (error) {
        response.send({ upload: false, message: "Could not save file." });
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

// Server start
async function startServer() {
    await client.connect();
    console.log("Connected to MongoDB");

    app.listen(8080, () => console.log("Listening on http://localhost:8080"));
}

startServer();