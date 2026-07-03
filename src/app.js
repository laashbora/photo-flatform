const express = require("express");
const cookieParser = require("cookie-parser"); // required — refresh token lives in a cookie
const helmet = require("helmet");
const cors = require("cors");

const mediaRoutes = require("./routes/media.routes");

const authRoutes = require("./modules/auth/auth.routes");

const errorHandler = require("./middleware/errorHandler");

const app = express();


app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_URL, // your frontend's origin, not "*" — cookies require this
    credentials: true, // required for httpOnly cookies to be sent cross-origin
  })
);

app.use(express.json());
app.use(cookieParser());

app.use("/api/media", mediaRoutes);
app.use("/api/auth", authRoutes);

// Other module routes go here as you build them:
// app.use("/api/media", mediaRoutes);
// app.use("/api/albums", albumRoutes);

// MUST be registered last — Express identifies error handlers by their 4-arg signature
app.use(errorHandler);

module.exports = app;