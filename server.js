import { MongoClient, ServerApiVersion, ObjectId } from 'mongodb';
import 'dotenv/config';

export const password = process.env.password;

const userName = "ss5164_db_user";
const server = "cluster0.h0feokf.mongodb.net";

const encodedUsername = encodeURIComponent(userName);
const encodedPassword = encodeURI(password);

const connectionURI = `mongodb+srv://${encodedUsername}:${encodedPassword}@${server}/?retryWrites=true&w=majority`
console.log(connectionURI);

const client = new MongoClient(connectionURI, {
    serverApi: {
        version: ServerApiVersion.v1,
        strict: false,
        deprecationErrors: true,
    }
});

const database = client.db("CST2120_CW2");
const collection = database.collection("Users");

async function find(){
    const query = {};

    const results = await collection.find(query).toArray();
    console.log(results);

    await client.close();
}

find()

async function findSort(){
    const query = {};

    const options = {
        sort: {age: -1}
    }

    const results = await collection.find(query, options).toArray();
    console.log(results);
    await client.close();
}

async function insertOne(){
    const newUser = {name: "Saifana", age: 22};

    const result = await collection.insertOne(newUser);
    console.log(result);

    await client.close();
}

async function insertMany(){
    const newUser = [
        {name: "Raphael", age: 19},
        {name: "Shaiah", age:18},
    ];

    const result = await collection.insertMany(newUserArray);
    console.log(result);

    await client.close();
}

async function replaceOne() {
    const query = { _id: new ObjectId('657333ccb73ef09d7611395a')};

    const newDocument = { name: "New Name", age: 100, email: "d@d.com"};

    try {
        const result = await collection.replaceOne(query, newDocument);
        console.log(`Modified ${result.modifiedCount} document(s)`);
    }

    catch(err) {
        console.error(`Failed to replace document: ${err}`)
    }

    await client.close();
}

async function updateOne(){
    const query = { age:24 };
    const updateDoc = { $set: { age: 25, email: "d@d.com" }};

    const result = await collection.updateOne(query, updateDoc);

    console.log(`Updated ${result.modifiedCount} document(s)`);

    await client.close();
}

async function updateMany(){
    const query = { age: 24 };
    const updateDoc = { $set: { age: 25 }};

    const result = await collection.updateMany(query, updateDoc);

    console.log(`Updated ${result.modifiedCount} document(s)`);

    await client.close();
}

async function deleteOne(){
    const query = { age: 27 };
    const result = await collection.deleteOne(query);

    console.log(`${result.deletedCount} documents deleted.`)

    await client.close();
}

async function deleteMany(){
    const query = { age: 20 };
    const result = await collection.deleteMany(query);

    console.log(`${result.deletedCount} documents deleted.`)

    await client.close();
}