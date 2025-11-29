let express = require("express");
let multer = require("multer");
let { MongoClient, ObjectId } = require("mongodb");
let cors = require("cors");
let bcrypt = require("bcryptjs");
let cloudinary = require("cloudinary").v2;
let { CloudinaryStorage } = require("multer-storage-cloudinary");

// Your Cloudinary Config
cloudinary.config({ 
   cloud_name: "dadtq7ars",  // ← Replace with your cloud name
  api_key: "299324626487925",        // ← Replace with your API key  
  api_secret: "NIRxf6fdjtf4rDdmNQq8IUOBoZw"   // ← Replace with your API secret
});

const app = express();
app.use(express.json());
app.use(cors());

// Your MongoDB Atlas Connection (use your actual connection string)
const url = "mongodb+srv://sayali2005:Jud15873@cluster0.b7mdrky.mongodb.net/memorybook?retryWrites=true&w=majority";
let storage = new CloudinaryStorage({ cloudinary });
let upload = multer({ storage });

// ================= AUTHENTICATION ROUTES =================

// User Signup
app.post("/signup", async (req, res) => {
  let client = new MongoClient(url);
  
  try {
    await client.connect();
    let db = client.db("memorybook");
    let usersCollection = db.collection("users");
    
    const { username, password } = req.body;
    
    // Check if user already exists
    const existingUser = await usersCollection.findOne({ username });
    if (existingUser) {
      return res.status(400).json({ message: "Username already exists" });
    }
    
    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);
    
    // Create user
    const newUser = {
      username,
      password: hashedPassword,
      created_at: new Date()
    };
    
    await usersCollection.insertOne(newUser);
    res.json({ message: "User created successfully!", username });
    
  } catch (error) {
    console.error("Signup error:", error);
    res.status(500).json({ message: "Error creating user" });
  } finally {
    await client.close();
  }
});

// User Login
app.post("/login", async (req, res) => {
  let client = new MongoClient(url);
  
  try {
    await client.connect();
    let db = client.db("memorybook");
    let usersCollection = db.collection("users");
    
    const { username, password } = req.body;
    
    // Find user
    const user = await usersCollection.findOne({ username });
    if (!user) {
      return res.status(400).json({ message: "User not found" });
    }
    
    // Check password
    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res.status(400).json({ message: "Invalid password" });
    }
    
    res.json({ 
      message: "Login successful!", 
      username: user.username,
      user_id: user._id 
    });
    
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ message: "Error logging in" });
  } finally {
    await client.close();
  }
});

// ================= PROTECTED ROUTES =================

// Upload post (now user-specific)
app.post("/upload", upload.single("file"), async (req, res) => {
  let client = new MongoClient(url);
  
  try {
    await client.connect();
    let db = client.db("memorybook");
    let postsCollection = db.collection("posts");
    
    let post = {
      username: req.body.username,
      caption: req.body.caption,
      file_url: req.file.path,
      file_name: req.file.filename,
      upload_time: new Date(),
      user_id: req.body.user_id // Now storing user_id
    };
    
    let result = await postsCollection.insertOne(post);
    res.send(result);
  } catch (error) {
    console.error("Upload error:", error);
    res.status(500).send("Error uploading post");
  } finally {
    await client.close();
  }
});

// Get posts (only for logged-in user)
app.get("/files", async (req, res) => {
  let client = new MongoClient(url);
  
  try {
    await client.connect();
    let db = client.db("memorybook");
    let postsCollection = db.collection("posts");
    
    const user_id = req.query.user_id;
    
    if (!user_id) {
      return res.status(400).json({ message: "User ID required" });
    }
    
    // Only get posts for this specific user
    let posts = await postsCollection.find({ user_id }).toArray();
    res.json(posts);
  } catch (error) {
    console.error("Fetch error:", error);
    res.status(500).send("Error fetching posts");
  } finally {
    await client.close();
  }
});

// Delete post (user-specific)
app.delete("/delete/:id", async (req, res) => {
  let client = new MongoClient(url);
  
  try {
    await client.connect();
    let db = client.db("memorybook");
    let postsCollection = db.collection("posts");
    
    let id = req.params.id;
    let _id = new ObjectId(id);

    let post = await postsCollection.findOne({ _id });
    if (post) {
      await cloudinary.uploader.destroy(post.file_name);
    }
    
    let result = await postsCollection.deleteOne({ _id });
    res.send(result);
  } catch (error) {
    console.error("Delete error:", error);
    res.status(500).send("Error deleting post");
  } finally {
    await client.close();
  }
});

app.listen(3000, () => {
  console.log("🚀 MemoryBook with AUTH running on http://localhost:3000");
  console.log("🔐 Authentication System Ready!");
});