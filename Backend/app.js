import { promises as dnsPromises } from "node:dns";
dnsPromises.setServers(["1.1.1.1", "8.8.8.8"]);

import "dotenv/config"; // Initialize environment variables
import express from "express";
import cors from "cors";
import connect from "./config/db.config.js";

// Use lowercase route imports to ensure compatibility across operating systems
import Userrouter from "./routes/user.routes.js";
import postRouter from "./routes/post.route.js";
import commentRouter from "./routes/comment.route.js";
import voteRouter from "./routes/vote.route.js";
import reportRouter from "./routes/report.route.js";
import followRouter from "./routes/follow.route.js";
import adminRouter from "./routes/admin.route.js";
import messageRouter from "./routes/message.routes.js";

import { app, server } from "./socket/socket.js";

// Global middleware
app.use(cors()); // Enable CORS for API requests
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// API routes
app.use("/api/user", Userrouter);
app.use("/api/post", postRouter);
app.use("/api/comment", commentRouter);
app.use("/api/vote", voteRouter);
app.use("/api/report", reportRouter);
app.use("/api/follow", followRouter);
app.use("/api/admin", adminRouter);
app.use("/api/message", messageRouter);

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  connect()
    .then(() => {
      console.log(
        `⚙️  Server and WebSockets started cleanly at port: ${PORT}`,
      );
    })
    .catch((err) => {
      console.log(`❌ Server start failed:`, err.message);
      process.exit(1); // Exit if database connection fails
    });
});