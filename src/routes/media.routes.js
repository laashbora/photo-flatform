const express = require("express");
const router = express.Router();

const { getUploadUrl } = require("../controllers/media.controller");
const authenticate = require("../middleware/authenticate");

router.post("/upload-url",authenticate , getUploadUrl);

module.exports = router;