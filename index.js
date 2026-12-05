import "dotenv/config";
import express from "express";
import cors from "cors";
import { MongoClient, ObjectId } from "mongodb";
import { toNodeHandler, fromNodeHeaders } from "better-auth/node";
import { auth } from "./auth.js";

const app = express();
const port = process.env.PORT || 8000;

const uri = process.env.MONGODB_URI;

if (!uri) {
  throw new Error("MONGODB_URI is missing from environment variables.");
}

const client = new MongoClient(uri);

let eventsCollection;
let joinedEventsCollection;

// CORS configuration
const allowedOrigins = [process.env.CLIENT_URL, "http://localhost:3000"].filter(
  Boolean,
);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error("Origin not allowed by CORS"));
    },
    credentials: true,
  }),
);

// BetterAuth handler must come before express.json()
app.all("/api/auth/*splat", toNodeHandler(auth));

// JSON middleware
app.use(express.json());

// Authentication middleware
async function verifyToken(req, res, next) {
  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!session || !session.user) {
      return res.status(401).send({
        success: false,
        message: "Unauthorized. Please login first.",
      });
    }

    req.user = session.user;
    req.session = session.session;

    next();
  } catch (error) {
    console.error("Authentication error:", error);

    return res.status(401).send({
      success: false,
      message: "Invalid or expired session. Please login again.",
    });
  }
}

// Validate future date
function isFutureDate(date) {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return false;
  }

  const parsedDate = new Date(`${date}T00:00:00.000Z`);

  if (
    Number.isNaN(parsedDate.getTime()) ||
    parsedDate.toISOString().slice(0, 10) !== date
  ) {
    return false;
  }

  const today = new Date().toISOString().slice(0, 10);

  return date > today;
}

// Validate event information
function validateEvent(data) {
  const requiredFields = [
    "title",
    "description",
    "eventType",
    "thumbnail",
    "location",
    "date",
  ];

  for (const field of requiredFields) {
    if (typeof data[field] !== "string" || !data[field].trim()) {
      return `${field} is required.`;
    }
  }

  if (!isFutureDate(data.date)) {
    return "Event date must be a valid future date in YYYY-MM-DD format.";
  }

  return null;
}

// Connect to MongoDB
async function connectToMongoDB() {
  try {
    await client.connect();

    const db = client.db("assignment8");

    eventsCollection = db.collection("events");
    joinedEventsCollection = db.collection("joinedEvents");

    await joinedEventsCollection.createIndex(
      { eventId: 1, userEmail: 1 },
      { unique: true },
    );

    console.log("Successfully connected to MongoDB!");

    app.listen(port, () => {
      console.log(`Server is running on port ${port}`);
    });
  } catch (error) {
    console.error("MongoDB connection failed:", error);
    process.exit(1);
  }
}

connectToMongoDB();

// Home route
app.get("/", (req, res) => {
  res.send("Hello World from Assignment 8 Server!");
});

// Get current authenticated user
app.get("/api/me", verifyToken, (req, res) => {
  res.status(200).send({
    success: true,
    user: req.user,
  });
});

// Create Event - Login required
app.post("/events", verifyToken, async (req, res) => {
  try {
    const eventData = req.body;

    const validationError = validateEvent(eventData);

    if (validationError) {
      return res.status(400).send({
        success: false,
        message: validationError,
      });
    }

    const cleanEventData = {
      title: eventData.title.trim(),
      description: eventData.description.trim(),
      eventType: eventData.eventType.trim(),
      thumbnail: eventData.thumbnail.trim(),
      location: eventData.location.trim(),
      date: eventData.date,
      creatorEmail: req.user.email.toLowerCase(),
      createdAt: new Date(),
    };

    const result = await eventsCollection.insertOne(cleanEventData);

    res.status(201).send({
      success: true,
      message: "Event created successfully!",
      insertedId: result.insertedId,
    });
  } catch (error) {
    res.status(500).send({
      success: false,
      message: "Failed to create event.",
      error: error.message,
    });
  }
});

// Get All Events - Public
app.get("/events", async (req, res) => {
  try {
    const events = await eventsCollection.find().toArray();

    res.status(200).send({
      success: true,
      message: "Events fetched successfully!",
      events,
    });
  } catch (error) {
    res.status(500).send({
      success: false,
      message: "Failed to fetch events.",
      error: error.message,
    });
  }
});

// Get Single Event - Public
app.get("/events/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      return res.status(400).send({
        success: false,
        message: "Invalid event ID.",
      });
    }

    const event = await eventsCollection.findOne({
      _id: new ObjectId(id),
    });

    if (!event) {
      return res.status(404).send({
        success: false,
        message: "Event not found.",
      });
    }

    res.status(200).send({
      success: true,
      message: "Event fetched successfully!",
      event,
    });
  } catch (error) {
    res.status(500).send({
      success: false,
      message: "Failed to fetch event.",
      error: error.message,
    });
  }
});

// Update Event - Owner only
app.patch("/events/:id", verifyToken, async (req, res) => {
  try {
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      return res.status(400).send({
        success: false,
        message: "Invalid event ID.",
      });
    }

    const allowedFields = [
      "title",
      "description",
      "eventType",
      "thumbnail",
      "location",
      "date",
    ];

    const updatedData = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updatedData[field] = req.body[field];
      }
    }

    if (Object.keys(updatedData).length === 0) {
      return res.status(400).send({
        success: false,
        message: "No valid event information provided.",
      });
    }

    const existingEvent = await eventsCollection.findOne({
      _id: new ObjectId(id),
    });

    if (!existingEvent) {
      return res.status(404).send({
        success: false,
        message: "Event not found.",
      });
    }

    if (existingEvent.creatorEmail !== req.user.email.toLowerCase()) {
      return res.status(403).send({
        success: false,
        message: "You can only update your own events.",
      });
    }

    const updatedEvent = {
      ...existingEvent,
      ...updatedData,
    };

    const validationError = validateEvent(updatedEvent);

    if (validationError) {
      return res.status(400).send({
        success: false,
        message: validationError,
      });
    }

    for (const field of Object.keys(updatedData)) {
      if (typeof updatedData[field] === "string") {
        updatedData[field] = updatedData[field].trim();
      }
    }

    await eventsCollection.updateOne(
      {
        _id: new ObjectId(id),
        creatorEmail: req.user.email.toLowerCase(),
      },
      {
        $set: updatedData,
      },
    );

    res.status(200).send({
      success: true,
      message: "Event updated successfully!",
    });
  } catch (error) {
    res.status(500).send({
      success: false,
      message: "Failed to update event.",
      error: error.message,
    });
  }
});

// Delete Event - Owner only
app.delete("/events/:id", verifyToken, async (req, res) => {
  try {
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      return res.status(400).send({
        success: false,
        message: "Invalid event ID.",
      });
    }

    const result = await eventsCollection.deleteOne({
      _id: new ObjectId(id),
      creatorEmail: req.user.email.toLowerCase(),
    });

    if (result.deletedCount === 0) {
      return res.status(404).send({
        success: false,
        message: "Event not found or you are not its owner.",
      });
    }

    await joinedEventsCollection.deleteMany({
      eventId: new ObjectId(id),
    });

    res.status(200).send({
      success: true,
      message: "Event deleted successfully!",
    });
  } catch (error) {
    res.status(500).send({
      success: false,
      message: "Failed to delete event.",
      error: error.message,
    });
  }
});

// Get Home Page Upcoming Events - Public (Maximum 6)
app.get("/home-upcoming-events", async (req, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10);

    const events = await eventsCollection
      .find({ date: { $gte: today } })
      .sort({ date: 1 })
      .limit(6)
      .toArray();

    res.status(200).send({
      success: true,
      message: "Home page upcoming events fetched successfully!",
      events,
    });
  } catch (error) {
    res.status(500).send({
      success: false,
      message: "Failed to fetch home page upcoming events.",
      error: error.message,
    });
  }
});

// Get All Upcoming Events - Public
app.get("/upcoming-events", async (req, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10);

    const events = await eventsCollection
      .find({ date: { $gte: today } })
      .sort({ date: 1 })
      .toArray();

    res.status(200).send({
      success: true,
      message: "Upcoming events fetched successfully!",
      events,
    });
  } catch (error) {
    res.status(500).send({
      success: false,
      message: "Failed to fetch upcoming events.",
      error: error.message,
    });
  }
});

// Get Events by Creator Email - Authenticated owner only
app.get("/my-events/:email", verifyToken, async (req, res) => {
  try {
    const requestedEmail = req.params.email.toLowerCase();
    const authenticatedEmail = req.user.email.toLowerCase();

    if (requestedEmail !== authenticatedEmail) {
      return res.status(403).send({
        success: false,
        message: "You can only view your own events.",
      });
    }

    const events = await eventsCollection
      .find({ creatorEmail: authenticatedEmail })
      .sort({ date: 1 })
      .toArray();

    res.status(200).send({
      success: true,
      message: "Your events fetched successfully!",
      events,
    });
  } catch (error) {
    res.status(500).send({
      success: false,
      message: "Failed to fetch your events.",
      error: error.message,
    });
  }
});

// Join Event - Login required
app.post("/join-event/:id", verifyToken, async (req, res) => {
  try {
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      return res.status(400).send({
        success: false,
        message: "Invalid event ID.",
      });
    }

    const event = await eventsCollection.findOne({
      _id: new ObjectId(id),
    });

    if (!event) {
      return res.status(404).send({
        success: false,
        message: "Event not found.",
      });
    }

    const joinData = {
      eventId: new ObjectId(id),
      userName: req.user.name,
      userEmail: req.user.email.toLowerCase(),
      userPhoto: typeof req.user.photoURL === "string" ? req.user.photoURL : "",
      joinedAt: new Date(),
    };

    await joinedEventsCollection.insertOne(joinData);

    res.status(201).send({
      success: true,
      message: "You joined the event successfully!",
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).send({
        success: false,
        message: "You have already joined this event.",
      });
    }

    res.status(500).send({
      success: false,
      message: "Failed to join event.",
      error: error.message,
    });
  }
});

// Get Joined Events - Authenticated user only
app.get("/joined-events/:email", verifyToken, async (req, res) => {
  try {
    const requestedEmail = req.params.email.toLowerCase();
    const authenticatedEmail = req.user.email.toLowerCase();

    if (requestedEmail !== authenticatedEmail) {
      return res.status(403).send({
        success: false,
        message: "You can only view your own joined events.",
      });
    }

    const joinedEvents = await joinedEventsCollection
      .aggregate([
        {
          $match: {
            userEmail: authenticatedEmail,
          },
        },
        {
          $lookup: {
            from: "events",
            localField: "eventId",
            foreignField: "_id",
            as: "event",
          },
        },
        {
          $unwind: "$event",
        },
        {
          $sort: {
            "event.date": 1,
          },
        },
      ])
      .toArray();

    res.status(200).send({
      success: true,
      message: "Joined events fetched successfully!",
      joinedEvents,
    });
  } catch (error) {
    res.status(500).send({
      success: false,
      message: "Failed to fetch joined events.",
      error: error.message,
    });
  }
});
